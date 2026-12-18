import type {Route} from './+types/api.visualize';
import type {VisualizerProductQuery} from 'storefrontapi.generated';
import {validateEmail} from '~/lib/home-forms';
import {createZohoLead} from '~/lib/zoho';
import {SITE_URL} from '~/lib/seo';
import {COMPANY_NAME, CONTACT} from '~/lib/site';

/**
 * Resource route behind /visualizer ("See it in your space"). Three intents:
 *
 * - `check`    — a fast vision call: is this photo a space we can light? The
 *                approved photo's SHA-256 is pinned in the session, so
 *                `generate` only ever runs on a photo that passed (the client
 *                cannot skip the check and render a selfie on our bill).
 * - `generate` — first time: validates name/email/phone, sends the lead to
 *                Zoho, THEN starts the render. Later renders reuse the lead.
 * - `poll`     — the render runs as a background OpenAI response (~50–90 s,
 *                sometimes 3 min), so no request here lives longer than a few
 *                seconds — Oxygen cuts long requests. The session pins which
 *                job may be read, and the client names the job it waits for.
 * - `cancel`   — the client gave up waiting: stop the job, refund the click.
 *
 * Mode `both` renders day first, then edits THAT image to night (not the
 * original photo), so both pictures show the same fixtures in the same places.
 * One click = one render against the quota, whatever the mode.
 */

const OPENAI = 'https://api.openai.com/v1/responses';
const VISION_MODEL = 'gpt-5.4-mini';
const IMAGE_MODEL = 'gpt-image-2.6-sunburst';
const MAX_BYTES = 8 * 1024 * 1024;
// ponytail: per-session quota. A new session has to fill the lead form again,
// so abuse costs a lead per 3 renders. Add an IP/KV limit if that is not enough.
export const RENDERS_PER_LEAD = 3;

export type Mode = 'day' | 'night' | 'both';
type Variant = 'day' | 'night';
type Viz = {
  /** SHA-256 of the last photo that passed the check. */
  photo?: string;
  lead?: {name: string; email: string; phone: string};
  job?: string;
  /** What the running job draws; `next` = a night pass follows it. */
  variant?: Variant;
  next?: 'night';
  /** The running night job was made from a finished day render. */
  afterDay?: boolean;
  /** That day render's job, re-read at the end to email both views. */
  dayJob?: string;
  /** The fixture being rendered, for the email. */
  product?: {title: string; handle: string};
  size?: string;
  used?: number;
};

export type VisualizeResult =
  | {ok: true; space?: string; id?: string}
  | {
      ok: false;
      message: string;
      errors?: Partial<Record<'name' | 'email' | 'phone' | 'consent', string>>;
    }
  | {status: 'pending'}
  /** Day is ready, night is now rendering — keep polling job `id`. */
  | {status: 'partial'; image: string; variant: 'day'; id: string}
  | {status: 'done'; image: string; variant: Variant; left: number}
  | {status: 'failed'; message: string};

export async function action({request, context}: Route.ActionArgs) {
  const {env, session, storefront, waitUntil} = context;
  if (!env.OPENAI_API_KEY) {
    return fail(
      'The visualizer is offline right now — call us and we’ll mock it up for you.',
      503,
    );
  }
  const fd = await request.formData();
  const intent = fd.get('intent');
  const viz: Viz = session.get('viz') ?? {};

  const idle = {
    job: undefined,
    next: undefined,
    afterDay: undefined,
    dayJob: undefined,
  };
  // Nothing came out of this click → it doesn't count. A failed night pass
  // after a good day render still counts: they got the day.
  const refund = () =>
    session.set('viz', {
      ...viz,
      ...idle,
      used: (viz.used ?? 1) - (viz.afterDay ? 0 : 1),
    });

  if (intent === 'poll' || intent === 'cancel') {
    // A poll from an older render (another tab, a stale loop) must not read
    // or end the current job.
    if (!viz.job || fd.get('job') !== viz.job)
      return fail('That render expired. Start it again.', 400);
    if (intent === 'cancel') {
      await openai(env, `${OPENAI}/${viz.job}/cancel`, {});
      refund();
      return Response.json({ok: true} satisfies VisualizeResult);
    }
    const res = await openai(env, `${OPENAI}/${viz.job}`);
    // ponytail: an upstream hiccup (5xx, 429, network) is not a failed render —
    // keep waiting. The client's per-view deadline ends a job that never answers.
    if (!res || res.status === 'queued' || res.status === 'in_progress') {
      return Response.json({status: 'pending'} satisfies VisualizeResult);
    }
    const image = res.output?.find(
      (o) => o.type === 'image_generation_call',
    )?.result;
    if (!image) {
      console.error('[visualize] render failed', res.status, res.error);
      refund();
      return Response.json({
        status: 'failed',
        message: viz.afterDay
          ? 'The night version didn’t come out. Your day render is ready.'
          : 'We couldn’t render that one. Try again, or try another photo — this attempt didn’t count.',
      } satisfies VisualizeResult);
    }
    if (viz.next === 'night') {
      const night = await startJob(env, NIGHT_FROM_DAY_PROMPT, viz.size, [
        `data:image/jpeg;base64,${image}`,
      ]);
      if (night?.id) {
        session.set('viz', {
          ...viz,
          job: night.id,
          variant: 'night',
          next: undefined,
          afterDay: true,
          dayJob: viz.job,
        });
        return Response.json({
          status: 'partial',
          image,
          variant: 'day',
          id: night.id,
        } satisfies VisualizeResult);
      }
      // Night didn't start: the day render becomes the result.
    }
    session.set('viz', {...viz, ...idle});
    // ponytail: only a finished render is emailed; a night that fails after a
    // good day is not (the day is on screen to download).
    waitUntil?.(emailRenders(env, viz, image));
    return Response.json({
      status: 'done',
      image,
      variant: viz.variant ?? 'day',
      left: RENDERS_PER_LEAD - (viz.used ?? 0),
    } satisfies VisualizeResult);
  }

  const photo = fd.get('photo');
  if (
    !(photo instanceof File) ||
    !photo.type.startsWith('image/') ||
    photo.size > MAX_BYTES
  ) {
    return fail('Upload a JPG or PNG photo under 8 MB.', 400);
  }
  const buffer = await photo.arrayBuffer();
  const hash = await sha256(buffer);
  const photoUrl = `data:${photo.type};base64,${toBase64(new Uint8Array(buffer))}`;

  if (intent === 'check') {
    const res = await openai(env, OPENAI, {
      model: VISION_MODEL,
      reasoning: {effort: 'low'},
      input: [
        {
          role: 'user',
          content: [
            {type: 'input_text', text: CHECK_PROMPT},
            {type: 'input_image', image_url: photoUrl, detail: 'low'},
          ],
        },
      ],
      text: {
        format: {
          type: 'json_schema',
          name: 'space_check',
          strict: true,
          schema: CHECK_SCHEMA,
        },
      },
    });
    const verdict = parseJson<{ok: boolean; space: string; message: string}>(
      outputText(res),
    );
    if (!verdict) return fail('We couldn’t check that photo. Try again.', 502);
    if (!verdict.ok)
      return fail(
        verdict.message ||
          'That doesn’t look like a room. Upload a photo of the space you want to light.',
      );
    session.set('viz', {...viz, photo: hash});
    return Response.json({
      ok: true,
      space: verdict.space,
    } satisfies VisualizeResult);
  }

  if (intent !== 'generate') return fail('Unknown request.', 400);
  if (viz.photo !== hash) return fail('Please upload your photo again.', 400);
  if ((viz.used ?? 0) >= RENDERS_PER_LEAD) {
    return fail(
      `That’s all ${RENDERS_PER_LEAD} free renders. Get a quote and our designer will mock up the rest of your space.`,
      429,
    );
  }
  const modeField = fd.get('mode');
  const mode: Mode =
    modeField === 'day' || modeField === 'night' ? modeField : 'both';

  const handle = String(fd.get('product') ?? '');
  const {product} = await storefront.query(VISUALIZER_PRODUCT_QUERY, {
    variables: {handle},
  });
  if (!product?.featuredImage) return fail('Pick a fixture first.', 400);

  let lead = viz.lead;
  if (!lead) {
    const name = String(fd.get('name') ?? '').trim();
    const phone = String(fd.get('phone') ?? '').trim();
    const email = validateEmail(fd);
    const errors: Extract<VisualizeResult, {ok: false}>['errors'] = {};
    if (!name) errors.name = 'Please enter your name.';
    if (!email.ok) errors.email = email.error;
    if (phone.replace(/\D/g, '').length < 10)
      errors.phone = 'Please enter a valid phone number.';
    if (!fd.get('consent'))
      errors.consent = 'Please accept the Privacy Policy to continue.';
    if (Object.keys(errors).length)
      return Response.json({
        ok: false,
        message: 'Check the highlighted fields.',
        errors,
      } satisfies VisualizeResult);
    lead = {name, email: email.email, phone};
    await createZohoLead(env, {
      ...lead,
      source: 'Website — room visualizer',
      description: [
        `Room visualizer — wants to see ${product.title} in their space`,
        `Product: /products/${product.handle}`,
        `SMS consent: ${fd.get('smsConsent') === 'yes' ? 'yes' : 'no'}`,
      ].join('\n'),
    });
    // Saved now, so a failed start below never sends a duplicate lead on retry.
    session.set('viz', {...viz, lead});
  }

  // Inline the product photo: given a URL, OpenAI's fetcher gets 429 from cdn.shopify.com.
  const productImage = new URL(product.featuredImage.url);
  productImage.searchParams.set('width', '1536');
  const img = await productPhoto(productImage);
  if (!img?.ok) {
    console.error('[visualize] product image', img?.status, productImage.href);
    return fail('We couldn’t load that fixture’s photo. Try again.', 502);
  }
  const productUrl = `data:${img.headers.get('content-type') ?? 'image/jpeg'};base64,${toBase64(new Uint8Array(await img.arrayBuffer()))}`;

  const variant: Variant = mode === 'night' ? 'night' : 'day';
  const size = outputSize(Number(fd.get('w')), Number(fd.get('h')));
  const job = await startJob(env, installPrompt(product, variant), size, [
    photoUrl,
    productUrl,
  ]);
  if (!job?.id)
    return fail('We couldn’t start the render. Try again in a minute.', 502);
  session.set('viz', {
    ...viz,
    lead,
    job: job.id,
    variant,
    next: mode === 'both' ? 'night' : undefined,
    afterDay: undefined,
    dayJob: undefined,
    product: {title: product.title, handle: product.handle},
    size,
    used: (viz.used ?? 0) + 1,
  });
  return Response.json({ok: true, id: job.id} satisfies VisualizeResult);
}

/** Email the finished views to the lead, via Resend. Never throws. */
async function emailRenders(env: Env, viz: Viz, image: string) {
  if (!env.RESEND_API_KEY || !env.RESEND_FROM || !viz.lead || !viz.product)
    return;
  const views: Array<[Variant, string]> = [[viz.variant ?? 'day', image]];
  if (viz.afterDay && viz.dayJob) {
    const day = (await openai(env, `${OPENAI}/${viz.dayJob}`))?.output?.find(
      (o) => o.type === 'image_generation_call',
    )?.result;
    if (day) views.unshift(['day', day]);
  }
  const {title, handle} = viz.product;
  const first = esc(viz.lead.name.split(/\s+/)[0] ?? '');
  const html = `<p>Hi ${first},</p>
<p>Here is your AI preview of the ${esc(title)} in your space. The ${views.length > 1 ? 'day and night images are' : 'image is'} attached.</p>
<p>Want pricing or a lighting plan? Reply to this email or call ${CONTACT.phoneDisplay}.</p>
<p><a href="${SITE_URL}/products/${encodeURIComponent(handle)}">View the fixture</a></p>
<p>${COMPANY_NAME}</p>
<p style="color:#6e6e73;font-size:12px">AI-generated for reference only, not the final look of the product. The finish, size, placement and light may differ.</p>`;
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: env.RESEND_FROM,
        to: [viz.lead.email],
        reply_to: [CONTACT.emailSales],
        subject: `Your room preview: ${title}`,
        html,
        attachments: views.map(([variant, content]) => ({
          filename: `room-preview-${variant}.jpg`,
          content,
          content_type: 'image/jpeg',
        })),
      }),
    });
    if (!res.ok)
      console.error('[visualize] email', res.status, await res.text());
  } catch (err) {
    console.error('[visualize] email', err);
  }
}

function esc(text: string) {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/**
 * Shopify's CDN rate-limits uncached image transforms per IP (429
 * `local_rate_limited`, retry-after 60). There are only a handful of fixtures,
 * so keep their reference photos in the worker cache.
 */
async function productPhoto(url: URL) {
  const cache = await caches.open('visualizer');
  const hit = await cache.match(url.href);
  if (hit) return hit;
  const res = await fetch(url, {
    headers: {Accept: 'image/jpeg,image/png,image/webp'},
  }).catch(() => null);
  if (res?.ok) await cache.put(url.href, res.clone());
  return res;
}

function startJob(
  env: Env,
  prompt: string,
  size = 'auto',
  images: string[] = [],
) {
  return openai(env, OPENAI, {
    model: VISION_MODEL,
    background: true,
    tool_choice: {type: 'image_generation'},
    tools: [
      {
        type: 'image_generation',
        model: IMAGE_MODEL,
        quality: 'high',
        size,
        output_format: 'jpeg',
      },
    ],
    input: [
      {
        role: 'user',
        content: [
          {type: 'input_text', text: prompt},
          ...images.map((url) => ({type: 'input_image', image_url: url})),
        ],
      },
    ],
  });
}

const CHECK_PROMPT = `You screen uploads for a lighting company's "see it in your space" tool.
ok = true only for a real photo of an interior or exterior space where light fixtures could be installed: a room, office, store, restaurant, warehouse, hallway, kitchen, patio, yard, storefront or facade. People may appear incidentally.
ok = false for: portraits or selfies, close-ups of people or pets, a product on a plain background, screenshots, documents, drawings, renders of text, memes, blurry or pitch-black shots where the space can't be seen, and anything explicit.
space: 2–4 words naming the space ("open office", "kitchen", "retail store"), empty if not ok.
message: if not ok, one short, plain sentence to the customer: what the photo shows, then ask for a photo of the space they want to light (e.g. "This looks like a portrait — upload a photo of the room you want to light."). No thanks, no apologies. Empty if ok.`;

const CHECK_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['ok', 'space', 'message'],
  properties: {
    ok: {type: 'boolean'},
    space: {type: 'string'},
    message: {type: 'string'},
  },
};

/** Shared realism rules: the edit must pass for an untouched photo. */
const REALISM = `Photo realism: the result must be indistinguishable from a real, unedited photograph. Keep the original camera, lens distortion, perspective, depth of field, white balance, color grading, sharpness, noise and compression character; new fixtures get the same grain and sharpness as the rest of the frame. No CGI or 3D-render look, no plastic or over-smoothed surfaces, no HDR look, no glow halos, bloom, lens flares or volumetric beams, no stylization.
Keep everything else identical: room geometry, walls, windows, furniture, decor and clutter, camera position, framing and aspect ratio. Do not tidy, restyle or add anything else. No people, no text, no logos, no watermarks.`;

type ProductData = NonNullable<VisualizerProductQuery['product']>;

const SIZE_LABEL =
  /dimension|size|length|width|height|diameter|depth|suspension|mount/i;
const MEASURE = /\d+(?:\.\d+)?\s*(?:in\b|inch|ft\b|foot|feet|mm\b|cm\b|")/gi;

/**
 * Real-world size facts for the prompt, from the product's own data: spec rows
 * whose label is about size, size-like options (ALS 2/4/8 ft, sconce 3/4/6 in),
 * and — only when neither carries a number — snippets of the description
 * that do. The product photo is a close-up with no scale; without these numbers
 * the model sizes fixtures from the photo and makes them huge.
 */
export function sizeFacts(
  p: Pick<ProductData, 'description' | 'options' | 'specs'>,
) {
  const specs = (p.specs?.references?.nodes ?? []).flatMap((n) => {
    if (!('fields' in n)) return [];
    const row = Object.fromEntries(n.fields.map((f) => [f.key, f.value ?? '']));
    return SIZE_LABEL.test(row.label ?? '')
      ? [`${row.label}: ${row.value}`]
      : [];
  });
  const options = p.options
    .filter((o) => SIZE_LABEL.test(o.name))
    .map((o) => `${o.name}: ${o.optionValues.map((v) => v.name).join(', ')}`);
  const fromText = [...specs, ...options].some((s) => /\d/.test(s))
    ? []
    : [...p.description.matchAll(MEASURE)]
        .slice(0, 2)
        .map((m) =>
          p.description
            .slice(Math.max(0, (m.index ?? 0) - 70), (m.index ?? 0) + 40)
            .trim(),
        );
  return [...specs, ...options, ...fromText];
}

function installPrompt(p: ProductData, variant: Variant) {
  const facts = sizeFacts(p);
  const light =
    variant === 'night'
      ? 'Time: evening after dark — windows show night outside; the new fixtures are the main light source and any other existing lights stay off. Expose like a professional dusk interior photograph: surfaces lit by the fixtures with natural falloff into darker corners, pools of light on floors and work surfaces, soft shadows, reflections of the fixtures in windows and glossy surfaces. Rich, not murky; no blown highlights.'
      : 'Time: same daylight as the original photo. The fixtures are switched on, balanced with the daylight (not overexposed): visible light on the ceiling, walls, floor and furniture, soft falloff and beam spread, contact shadows, subtle reflections on glossy surfaces.';
  return `Pass every measurement and scale rule below to the image tool verbatim.
Edit the FIRST image — a customer's own photo of their space — so it looks like the same photo taken after a professional lighting installation.
Fixture: the SECOND image is the product reference — "${p.title}" (${p.productType || 'light fixture'}). ${p.description.slice(0, 250)}
Real size, from the spec sheet:
${facts.length ? facts.map((f) => `- ${f}`).join('\n') : '- use the typical real-world size of this fixture type'}
Scale: the product photo is a close-up and shows NO scale — never take the fixture's size from it. Size it from the numbers above against things in the room: interior doors are about 80 in tall and 32–36 in wide, desks and tables about 30 in high, a desk is 48–72 in long, a conference table for 10–12 people is 12–16 ft long, an office chair is about 24 in wide and 40 in tall, ceilings usually 9–10 ft. Before drawing, measure with the furniture: a 4 ft fixture is as long as two office chairs side by side, or one third of a 12 ft table; it is never as long as a whole table or a whole wall. Fixtures nearest the camera are where oversizing shows most: each must still measure correctly against the furniture right next to it. Thin profiles read as thin lines, not beams. Suspended fixtures hang with their bottom about 7–8 ft above the floor, about 30–36 in above a table. To light a long table, desk row or room, use several fixtures in a row with gaps between them, never one stretched fixture. If unsure, make it smaller, not bigger.
Placement: mount it the way this fixture type is really installed (suspended, surface, recessed, wall or ground, as the product dictates), where a professional lighting designer would place it in this room. Use as many units as the space needs, evenly spaced and aligned to the architecture and furniture.
Product fidelity: same shape, profile, proportions, finish and color as the reference.
Light: physically correct, 3000–4000 K white. ${light}
${REALISM}`;
}

const NIGHT_FROM_DAY_PROMPT = `This is a daytime photo of a space with newly installed light fixtures. Produce the same photo taken at night, as if the camera never moved.
Keep every object, every fixture, their count, exact positions and size, the camera angle, framing and aspect ratio identical.
Change only the light: outside the windows it is night; daylight is gone; the installed fixtures are switched on and are the main light source, any other lights stay off. Physically correct 3000–4000 K light: natural falloff into darker corners, pools of light on floors and work surfaces, soft shadows, reflections of the fixtures in windows and glossy surfaces. Expose like a professional dusk interior photograph — rich, not murky, no blown highlights.
${REALISM}`;

/** Output size with the photo's aspect, ~6.3 MP (3072×2048 for 3:2), edges divisible by 16. */
export function outputSize(w: number, h: number) {
  const r = Math.min(2, Math.max(0.5, w > 0 && h > 0 ? w / h : 1.5));
  const area = 3072 * 2048;
  const e = (n: number) => Math.floor(n / 16) * 16;
  return `${e(Math.sqrt(area * r))}x${e(Math.sqrt(area / r))}`;
}

type OpenAIResponse = {
  id?: string;
  status?: string;
  error?: unknown;
  output?: Array<{
    type: string;
    result?: string;
    content?: Array<{type: string; text?: string}>;
  }>;
};

async function openai(
  env: Env,
  url: string,
  body?: unknown,
): Promise<OpenAIResponse | null> {
  try {
    const res = await fetch(url, {
      method: body ? 'POST' : 'GET',
      headers: {
        Authorization: `Bearer ${env.OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = (await res.json()) as OpenAIResponse;
    if (!res.ok)
      console.error(
        '[visualize] openai',
        res.status,
        JSON.stringify(json.error),
      );
    return res.ok ? json : null;
  } catch (err) {
    console.error('[visualize] openai', err);
    return null;
  }
}

function outputText(res: OpenAIResponse | null) {
  return (
    res?.output
      ?.find((o) => o.type === 'message')
      ?.content?.find((c) => c.type === 'output_text')?.text ?? ''
  );
}

function parseJson<T>(text: string): T | null {
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

function fail(message: string, status = 200) {
  return Response.json({ok: false, message} satisfies VisualizeResult, {
    status,
  });
}

async function sha256(buffer: ArrayBuffer) {
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('');
}

function toBase64(bytes: Uint8Array) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(s);
}

const VISUALIZER_PRODUCT_QUERY = `#graphql
  query VisualizerProduct($handle: String!, $country: CountryCode, $language: LanguageCode)
    @inContext(country: $country, language: $language) {
    product(handle: $handle) {
      handle
      title
      productType
      description
      featuredImage {
        url
      }
      options {
        name
        optionValues {
          name
        }
      }
      specs: metafield(namespace: "custom", key: "specs") {
        references(first: 40) {
          nodes {
            ... on Metaobject {
              fields {
                key
                value
              }
            }
          }
        }
      }
    }
  }
` as const;
