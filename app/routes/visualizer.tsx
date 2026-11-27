import {useEffect, useRef, useState} from 'react';
import {Link, useLoaderData, useSearchParams} from 'react-router';
import {Image} from '@shopify/hydrogen';
import {
  AlertCircle,
  ArrowRight,
  Check,
  ChevronsLeftRight,
  Download,
  ImageUp,
  Loader2,
  Lock,
  Moon,
  Sun,
  SunMoon,
} from 'lucide-react';
import type {Route} from './+types/visualizer';
// Types, plus a constant read in the loader alone (tree-shaken from the client).
import {
  RENDERS_PER_LEAD,
  type Mode,
  type VisualizeResult,
} from './api.visualize';
import {useAside} from '~/components/Aside';
import {SmsConsent} from '~/components/SmsConsent';
import {Checkbox} from '~/components/ui/checkbox';
import {Label} from '~/components/ui/label';
import {seo} from '~/lib/seo';
import {COMPANY_NAME, CONTACT} from '~/lib/site';
import {cn} from '~/lib/utils';
import demoBefore from '~/assets/ftc/sim-room.jpg?url';
import demoAfter from '~/assets/viz/demo-after.jpg?url';
import sampleOffice from '~/assets/viz/sample-office.jpg?url';
import sampleRetail from '~/assets/viz/sample-retail.jpg?url';
import sampleHome from '~/assets/viz/sample-home.jpg?url';

export const meta: Route.MetaFunction = ({location}) =>
  seo({
    title: `See it in your space — room visualizer | ${COMPANY_NAME}`,
    description:
      'Upload a photo of your room, pick a fixture and see it installed and switched on, by day and by night. Free, from Los Angeles Lighting & Electrical.',
    url: location.pathname,
  });

export async function loader({context}: Route.LoaderArgs) {
  const data = await context.storefront
    .query(VISUALIZER_PRODUCTS_QUERY, {cache: context.storefront.CacheShort()})
    .catch(() => null);
  // Fixtures only: connectors and kits have nothing to show in a room.
  const products = (data?.products.nodes ?? []).filter(
    (p) => p.featuredImage && p.productType !== 'Lighting Accessories',
  );
  const viz = context.session.get('viz') as
    | {lead?: Lead; used?: number}
    | undefined;
  return {
    products,
    lead: viz?.lead ?? null,
    max: RENDERS_PER_LEAD,
    left: RENDERS_PER_LEAD - (viz?.used ?? 0),
  };
}

type Lead = {name: string; email: string; phone: string};
type Photo = {blob: Blob; url: string; w: number; h: number};
type Variant = 'day' | 'night';
type CheckState =
  | {s: 'idle'}
  | {s: 'checking'}
  | {s: 'ok'; space: string}
  | {s: 'bad'; message: string};
type Job =
  | {s: 'idle'}
  | {s: 'running'; since: number; variant: Variant}
  | {s: 'failed'; message: string};
type Result = {
  handle: string;
  title: string;
  mode: Mode;
  day?: string;
  night?: string;
};
type FieldErrors = Extract<VisualizeResult, {ok: false}>['errors'];

/** Typical seconds: first render from the photo, then night from the day render. */
const FIRST_SECONDS = 75;
const NIGHT_SECONDS = 65;

const SAMPLES = [
  {src: sampleOffice, label: 'Office'},
  {src: sampleRetail, label: 'Boutique'},
  {src: sampleHome, label: 'Home'},
];
const MODES: Array<{id: Mode; label: string; hint: string; Icon: typeof Sun}> =
  [
    {id: 'day', label: 'Day', hint: 'About 1 min', Icon: Sun},
    {id: 'night', label: 'Night', hint: 'About 1 min', Icon: Moon},
    {id: 'both', label: 'Day + night', hint: 'About 2 min', Icon: SunMoon},
  ];

export default function Visualizer() {
  const {
    products,
    lead: savedLead,
    max,
    left: initialLeft,
  } = useLoaderData<typeof loader>();
  const [params] = useSearchParams();
  const [handle, setHandle] = useState(
    () =>
      products.find((p) => p.handle === params.get('product'))?.handle ??
      products[0]?.handle ??
      '',
  );
  const product = products.find((p) => p.handle === handle);
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [check, setCheck] = useState<CheckState>({s: 'idle'});
  const [mode, setMode] = useState<Mode>('both');
  const [job, setJob] = useState<Job>({s: 'idle'});
  const [result, setResult] = useState<Result | null>(null);
  const [view, setView] = useState<Variant>('day');
  const [lead, setLead] = useState<Lead | null>(savedLead);
  const [form, setForm] = useState<Lead>({name: '', email: '', phone: ''});
  const [errors, setErrors] = useState<FieldErrors>({});
  const [consent, setConsent] = useState(false);
  const [sms, setSms] = useState(false);
  const [left, setLeft] = useState(initialLeft);
  const [sending, setSending] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const run = useRef(0); // bumps on every new photo/render so stale polls stop

  async function pick(file?: File) {
    if (!file) return;
    run.current++;
    setJob({s: 'idle'});
    setResult(null);
    setCheck({s: 'checking'});
    const prepared = await prepare(file).catch(() => null);
    if (!prepared) {
      setPhoto(null);
      setCheck({
        s: 'bad',
        message: 'We can’t open that file. Upload a JPG or PNG photo.',
      });
      return;
    }
    setPhoto(prepared);
    const res = await post({intent: 'check', ...photoFields(prepared)});
    if (res && 'ok' in res && res.ok)
      setCheck({s: 'ok', space: res.space ?? ''});
    else setCheck({s: 'bad', message: messageOf(res)});
  }

  async function pickSample(src: string) {
    const blob = await fetch(src)
      .then((r) => r.blob())
      .catch(() => null);
    if (blob) void pick(new File([blob], 'sample.jpg', {type: 'image/jpeg'}));
  }

  async function generate() {
    if (!photo || !product || check.s !== 'ok') return;
    setSending(true);
    setErrors({});
    const res = await post({
      intent: 'generate',
      product: product.handle,
      mode,
      ...photoFields(photo),
      ...(lead
        ? {}
        : {
            ...form,
            consent: consent ? 'yes' : '',
            smsConsent: sms ? 'yes' : '',
          }),
    });
    setSending(false);
    if (!res || !('ok' in res) || !res.ok) {
      const fieldErrors = res && 'errors' in res ? res.errors : undefined;
      if (fieldErrors) setErrors(fieldErrors);
      else setJob({s: 'failed', message: messageOf(res)});
      return;
    }
    if (!lead) setLead(form);
    const id = ++run.current;
    const first: Variant = mode === 'night' ? 'night' : 'day';
    let current: Result = {handle: product.handle, title: product.title, mode};
    setResult(null);
    setView(first);
    setJob({s: 'running', since: Date.now(), variant: first});
    // Desktop keeps the stage pinned in view; on phones bring it back up.
    if (window.matchMedia('(max-width: 1023px)').matches) {
      stageRef.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
    }
    const started = Date.now();
    while (run.current === id && Date.now() - started < 8 * 60_000) {
      await new Promise((r) => setTimeout(r, 3000));
      if (run.current !== id) return;
      const p = await post({intent: 'poll'});
      if (run.current !== id) return;
      if (p && 'status' in p && p.status === 'pending') continue;
      if (p && 'status' in p && p.status === 'partial') {
        current = {...current, day: toObjectUrl(p.image)};
        setResult(current);
        setView('day');
        setJob({s: 'running', since: Date.now(), variant: 'night'});
        continue;
      }
      if (p && 'status' in p && p.status === 'done') {
        current = {...current, [p.variant]: toObjectUrl(p.image)};
        setResult(current);
        setView(p.variant);
        setLeft(p.left);
        setJob({s: 'idle'});
      } else {
        setJob({s: 'failed', message: messageOf(p)});
      }
      return;
    }
    if (run.current === id)
      setJob({s: 'failed', message: 'That took too long. Try again.'});
  }

  const running = job.s === 'running';
  const shown = result
    ? (result[view] ?? result.day ?? result.night)
    : undefined;
  const ratio = photo ? photo.w / photo.h : 1.5;
  // No "render again": the button comes back only when the choice changed.
  const changed = !result || result.handle !== handle || result.mode !== mode;
  const showCta = left > 0 && (running || sending || changed);
  const canGenerate = Boolean(
    photo && product && check.s === 'ok' && !running && !sending,
  );
  const spaceName =
    check.s === 'ok' && check.space ? `your ${check.space}` : 'your space';

  return (
    <div className="grid w-full grid-cols-1 bg-canvas text-ink lg:grid-cols-[minmax(0,1.3fr)_minmax(440px,0.7fr)] lg:grid-rows-[auto_1fr]">
      <header className="px-5 pb-7 pt-9 sm:px-8 lg:col-start-2 lg:row-start-1 lg:px-12 lg:pb-0 lg:pt-12">
        <p className="type-eyebrow text-ink-subtle">Room visualizer</p>
        <h1 className="type-display mt-3 text-balance">
          See it in your space.
        </h1>
        <p className="type-body mt-3 text-pretty text-ink-muted">
          Upload a photo of your room, pick a fixture, and see it installed and
          switched on — by day, by night, or both.
        </p>
      </header>

      {/* Stage: the example, then their photo, then their room with the lights on.
          Sticky on desktop so the picture never leaves the screen while they fill the steps. */}
      <section
        className="bg-onyx text-white lg:col-start-1 lg:row-span-2 lg:row-start-1"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          void pick(e.dataTransfer.files[0]);
        }}
      >
        <div className="flex flex-col items-center justify-center px-4 py-5 sm:px-8 sm:py-8 lg:sticky lg:top-16 lg:h-[calc(100svh-6.5rem)] lg:px-10">
          <div ref={stageRef} className="w-full scroll-mt-20">
            <div
              className="relative mx-auto overflow-hidden rounded-[4px] bg-black/40 ring-1 ring-white/10"
              style={{
                aspectRatio: `${ratio}`,
                // Fit both ways: full column width, but never taller than the viewport allows.
                width: `min(100%, calc((100svh - 11.5rem) * ${ratio}))`,
              }}
            >
              {photo && result && shown ? (
                <>
                  <Compare
                    before={photo.url}
                    after={shown}
                    afterLabel={
                      result.mode === 'both'
                        ? `After · ${view === 'night' && result.night ? 'night' : 'day'}`
                        : 'After'
                    }
                    alt={`${result.title} visualized in ${spaceName}`}
                  />
                  <Chip className="bottom-3 left-3">AI preview</Chip>
                  {result.mode === 'both' ? (
                    <VariantToggle
                      result={result}
                      view={view}
                      onView={setView}
                      nightSince={
                        job.s === 'running' && job.variant === 'night'
                          ? job.since
                          : null
                      }
                    />
                  ) : null}
                </>
              ) : photo ? (
                <>
                  <img
                    src={photo.url}
                    alt="Your space"
                    className={cn(
                      'absolute inset-0 h-full w-full object-cover transition-[filter] duration-700',
                      (running || check.s === 'checking') &&
                        'brightness-[0.45]',
                      check.s === 'bad' && 'brightness-[0.3] grayscale',
                    )}
                  />
                  {check.s === 'checking' ? (
                    <Overlay>
                      <Loader2 className="size-5 animate-spin" />
                      <p className="type-body-strong mt-3">
                        Checking your photo…
                      </p>
                    </Overlay>
                  ) : check.s === 'bad' ? (
                    <Overlay>
                      <AlertCircle className="size-6 text-white" />
                      <p className="type-body-strong mt-3 max-w-sm text-balance">
                        {check.message}
                      </p>
                      <button
                        type="button"
                        onClick={() => fileRef.current?.click()}
                        className="press mt-5 inline-flex h-11 items-center gap-2 rounded-sm bg-white px-5 text-[14px] font-medium text-ink"
                      >
                        <ImageUp className="size-4" /> Choose another photo
                      </button>
                    </Overlay>
                  ) : job.s === 'running' ? (
                    <RenderLoader
                      key={job.since}
                      since={job.since}
                      mode={mode}
                      title={product?.title ?? 'fixture'}
                    />
                  ) : null}
                </>
              ) : (
                <>
                  <Compare
                    before={demoBefore}
                    after={demoAfter}
                    afterLabel="After"
                    alt="Example: a linear pendant visualized over a conference table"
                  />
                  <div className="glass-dark absolute inset-x-3 bottom-3 flex items-center justify-between gap-3 rounded-[4px] p-3 sm:inset-x-4 sm:bottom-4 sm:p-4">
                    <p className="type-caption hidden text-white/80 sm:block">
                      Example render. Drop your room photo here, or
                    </p>
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="press inline-flex h-11 w-full items-center justify-center gap-2 rounded-sm bg-primary px-5 text-[14px] font-medium text-primary-foreground hover:bg-primary/90 sm:w-auto"
                    >
                      <ImageUp className="size-4" /> Upload a photo
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
          <p className="type-fine mt-3 text-center text-white/45">
            AI visualization for illustration. Your designer confirms layout,
            spacing and light levels.
          </p>
        </div>
      </section>

      {/* Steps */}
      <section className="px-5 pb-12 pt-8 sm:px-8 lg:col-start-2 lg:row-start-2 lg:px-12 lg:pt-10">
        <div className="flex flex-col gap-10">
          <Step n={1} title="Upload your room" done={check.s === 'ok'}>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => {
                void pick(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={check.s === 'checking' || running}
                className="press inline-flex h-11 items-center gap-2 rounded-sm border border-hairline px-4 text-[14px] font-medium hover:border-ink/40 disabled:opacity-50"
              >
                <ImageUp className="size-4" />{' '}
                {photo ? 'Replace photo' : 'Choose a photo'}
              </button>
              <p className="type-caption text-ink-muted" aria-live="polite">
                {check.s === 'checking' ? (
                  'Checking your photo…'
                ) : check.s === 'ok' ? (
                  <span className="inline-flex items-center gap-1.5 text-ink">
                    <Check className="size-4 text-primary" /> Looks good
                    {check.space ? ` — ${check.space}` : ''}.
                  </span>
                ) : check.s === 'bad' ? (
                  <span className="text-destructive">{check.message}</span>
                ) : null}
              </p>
            </div>

            <div className="mt-5 rounded-[4px] border border-hairline p-4">
              <p className="type-caption-strong text-ink">
                What makes a good photo
              </p>
              <ul className="type-caption mt-2 grid gap-1 text-ink-muted sm:grid-cols-2">
                {[
                  'Wide shot from a corner',
                  'The whole ceiling in frame',
                  'Daylight, horizontal photo',
                  'No people up close',
                ].map((tip) => (
                  <li key={tip} className="flex items-center gap-2">
                    <Check className="size-3.5 shrink-0 text-primary" />
                    {tip}
                  </li>
                ))}
              </ul>
              <p className="type-caption mt-4 text-ink-muted">
                Like these — no photo handy? Tap one to try it:
              </p>
              <div className="mt-2 grid grid-cols-3 gap-2.5">
                {SAMPLES.map((s) => (
                  <button
                    key={s.label}
                    type="button"
                    disabled={check.s === 'checking' || running}
                    onClick={() => void pickSample(s.src)}
                    className="press group overflow-hidden rounded-[4px] border border-hairline text-left hover:border-ink/40 disabled:opacity-50"
                  >
                    <img
                      src={s.src}
                      alt={`Sample photo: ${s.label.toLowerCase()}`}
                      loading="lazy"
                      className="aspect-[3/2] w-full object-cover"
                    />
                    <span className="type-fine block px-2 py-1.5 font-medium text-ink">
                      {s.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </Step>

          <Step n={2} title="Choose a fixture" done={Boolean(product && photo)}>
            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-3">
              {products.map((p) => (
                <button
                  key={p.handle}
                  type="button"
                  onClick={() => setHandle(p.handle)}
                  aria-pressed={p.handle === handle}
                  className={cn(
                    'press flex flex-col overflow-hidden rounded-[4px] border text-left',
                    p.handle === handle
                      ? 'border-ink ring-2 ring-ink'
                      : 'border-hairline hover:border-ink/40',
                  )}
                >
                  {p.featuredImage ? (
                    <Image
                      data={p.featuredImage}
                      aspectRatio="4/3"
                      sizes="180px"
                      className="w-full bg-parchment object-cover"
                    />
                  ) : null}
                  <span className="px-2 py-2">
                    <span className="type-fine line-clamp-2 font-medium text-ink">
                      {p.title}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </Step>

          <Step n={3} title="Day or night?" done={Boolean(result)}>
            <div role="radiogroup" className="grid grid-cols-3 gap-2.5">
              {MODES.map(({id, label, hint, Icon}) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={mode === id}
                  onClick={() => setMode(id)}
                  className={cn(
                    'press flex flex-col items-start gap-1 rounded-[4px] border px-3 py-3 text-left',
                    mode === id
                      ? 'border-ink ring-2 ring-ink'
                      : 'border-hairline hover:border-ink/40',
                  )}
                >
                  <Icon className="size-4 text-ink" />
                  <span className="type-caption-strong text-ink">{label}</span>
                  <span className="type-fine text-ink-muted">{hint}</span>
                </button>
              ))}
            </div>
            <p className="type-fine mt-2.5 text-ink-subtle">
              Day + night renders the room twice — day first, then the same shot
              after dark — so it takes about 2 minutes instead of 1.
            </p>
          </Step>

          <Step
            n={4}
            title={lead ? 'Show it in your room' : 'Where should we send it?'}
            done={Boolean(result && !running)}
          >
            {lead ? (
              <p className="type-caption text-ink-muted">
                Rendering for {lead.name}.{' '}
                {left > 0 ? `${left} of ${max} free renders left.` : null}
              </p>
            ) : (
              <div className="flex flex-col gap-3">
                <p className="type-caption text-ink-muted">
                  Your render shows up here. A lighting designer may follow up
                  with pricing — no spam.
                </p>
                <Field
                  id="viz-name"
                  label="Full name"
                  autoComplete="name"
                  placeholder="Jane Smith"
                  value={form.name}
                  error={errors?.name}
                  onChange={(v) => setForm((f) => ({...f, name: v}))}
                />
                <Field
                  id="viz-phone"
                  label="Phone"
                  type="tel"
                  autoComplete="tel"
                  placeholder={CONTACT.phoneDisplay}
                  value={form.phone}
                  error={errors?.phone}
                  onChange={(v) => setForm((f) => ({...f, phone: v}))}
                />
                <Field
                  id="viz-email"
                  label="Email"
                  type="email"
                  autoComplete="email"
                  placeholder="jane@company.com"
                  value={form.email}
                  error={errors?.email}
                  onChange={(v) => setForm((f) => ({...f, email: v}))}
                />
                <div className="mt-1 flex items-start gap-3">
                  <Checkbox
                    id="viz-consent"
                    className="mt-0.5"
                    checked={consent}
                    onCheckedChange={(v) => setConsent(v === true)}
                  />
                  <Label
                    htmlFor="viz-consent"
                    className="type-caption font-normal text-ink-muted"
                  >
                    I agree to the{' '}
                    <Link
                      to="/privacy-policy"
                      className="text-primary underline-offset-4 hover:underline"
                    >
                      Privacy Policy
                    </Link>
                    .
                  </Label>
                </div>
                {errors?.consent ? (
                  <p className="type-caption text-destructive">
                    {errors.consent}
                  </p>
                ) : null}
                <SmsConsent
                  id="viz-sms"
                  checked={sms}
                  onCheckedChange={setSms}
                />
              </div>
            )}

            {job.s === 'failed' ? (
              <p
                className="type-caption mt-4 flex items-start gap-2 text-destructive"
                role="alert"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" /> {job.message}
              </p>
            ) : null}

            {result && shown ? (
              <ResultCard
                result={result}
                view={view}
                url={shown}
                spaceName={spaceName}
                nightPending={job.s === 'running' && job.variant === 'night'}
                lead={lead}
              />
            ) : null}

            {showCta ? (
              <button
                type="button"
                onClick={() => void generate()}
                disabled={!canGenerate || (!lead && !consent)}
                className="press mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-sm bg-primary px-6 text-[15px] font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-40"
              >
                {sending || running ? (
                  <>
                    <Loader2 className="size-4 animate-spin" /> Rendering…
                  </>
                ) : (
                  <>
                    Show it in my room <ArrowRight className="size-4" />
                  </>
                )}
              </button>
            ) : left <= 0 ? (
              <p className="type-caption mt-4 text-ink-muted">
                That’s all {max} free renders. Get a quote and our designer will
                mock up the rest of your space.
              </p>
            ) : null}
            {!photo ? (
              <p className="type-fine mt-2 text-ink-subtle">
                Upload a photo of your room first.
              </p>
            ) : null}
          </Step>

          <p className="type-fine flex items-center gap-1.5 border-t border-hairline pt-5 text-ink-subtle">
            <Lock className="size-3.5 shrink-0" /> Your photo is used only to
            create your render.
          </p>
        </div>
      </section>
    </div>
  );
}

function ResultCard({
  result,
  view,
  url,
  spaceName,
  nightPending,
  lead,
}: {
  result: Result;
  view: Variant;
  url: string;
  spaceName: string;
  nightPending: boolean;
  lead: Lead | null;
}) {
  const {open} = useAside();
  return (
    <div className="fade-up mt-2 rounded-[4px] border border-hairline bg-parchment p-4">
      <p className="type-body-strong text-ink">
        Here’s the {result.title} in {spaceName}.
      </p>
      <p className="type-caption mt-1 text-ink-muted">
        Drag across the picture to compare before and after.
        {result.mode === 'both'
          ? nightPending
            ? ' The night version is on its way — it appears on the picture in about a minute.'
            : ' Switch day and night in the corner of the picture.'
          : ''}
      </p>
      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <a
          href={url}
          download={`${result.handle}-${view}.jpg`}
          className="press inline-flex h-12 items-center justify-center gap-2 rounded-sm border border-ink/80 bg-canvas text-[14px] font-medium text-ink hover:bg-canvas/70"
        >
          <Download className="size-4" /> Download image
        </a>
        <button
          type="button"
          onClick={() =>
            open('quote', {
              productTitle: result.title,
              quantity: 1,
              path: `/products/${result.handle}`,
              kind: 'pricing',
              contact: lead ?? undefined,
            })
          }
          className="press inline-flex h-12 items-center justify-center gap-2 rounded-sm bg-primary text-[14px] font-medium text-primary-foreground hover:bg-primary/90"
        >
          Get a quote
        </button>
      </div>
    </div>
  );
}

function Step({
  n,
  title,
  done,
  children,
}: {
  n: number;
  title: string;
  done: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <h2 className="type-tagline flex items-center gap-3 text-ink">
        <span
          className={cn(
            'grid size-7 shrink-0 place-items-center rounded-full text-[13px] font-semibold',
            done
              ? 'bg-primary text-primary-foreground'
              : 'border border-hairline text-ink-muted',
          )}
        >
          {done ? <Check className="check-pop size-3.5" strokeWidth={3} /> : n}
        </span>
        {title}
      </h2>
      <div className="mt-4">{children}</div>
    </div>
  );
}

function Field({
  id,
  label,
  value,
  onChange,
  error,
  type = 'text',
  ...rest
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  type?: string;
  placeholder?: string;
  autoComplete?: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="type-caption-strong text-ink">
        {label}
      </Label>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={Boolean(error)}
        className={cn(
          'h-11 rounded-sm border bg-canvas px-3.5 type-body outline-none transition-colors placeholder:text-ink-subtle focus:border-ink',
          error ? 'border-destructive' : 'border-hairline',
        )}
        {...rest}
      />
      {error ? <p className="type-caption text-destructive">{error}</p> : null}
    </div>
  );
}

/** Before/after: drag (or arrow keys) to wipe between the two images. */
function Compare({
  before,
  after,
  afterLabel,
  alt,
}: {
  before: string;
  after: string;
  afterLabel: string;
  alt: string;
}) {
  const [pos, setPos] = useState(50);
  const ref = useRef<HTMLDivElement>(null);
  const move = (x: number) => {
    const r = ref.current?.getBoundingClientRect();
    if (r) setPos(Math.min(100, Math.max(0, ((x - r.left) / r.width) * 100)));
  };
  return (
    <div
      ref={ref}
      role="slider"
      tabIndex={0}
      aria-label="Compare before and after"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pos)}
      className="absolute inset-0 cursor-ew-resize select-none outline-none focus-visible:ring-2 focus-visible:ring-primary"
      style={{touchAction: 'pan-y'}}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e.clientX);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e.clientX);
      }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') setPos((p) => Math.max(0, p - 5));
        if (e.key === 'ArrowRight') setPos((p) => Math.min(100, p + 5));
      }}
    >
      <img
        key={after}
        src={after}
        alt={alt}
        draggable={false}
        className="absolute inset-0 h-full w-full object-cover"
        style={{animation: 'fadeIn 500ms var(--ease-out)'}}
      />
      <img
        src={before}
        alt=""
        draggable={false}
        className="absolute inset-0 h-full w-full object-cover"
        style={{clipPath: `inset(0 ${100 - pos}% 0 0)`}}
      />
      <div
        className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white/90"
        style={{left: `${pos}%`}}
      >
        <span className="absolute left-1/2 top-1/2 grid size-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-ink shadow-lg">
          <ChevronsLeftRight className="size-4" />
        </span>
      </div>
      <Chip className="right-3 top-3">{afterLabel}</Chip>
      {pos > 12 ? <Chip className="left-3 top-3">Before</Chip> : null}
    </div>
  );
}

/** Day / night switch on the picture; night shows its own progress until it lands. */
function VariantToggle({
  result,
  view,
  onView,
  nightSince,
}: {
  result: Result;
  view: Variant;
  onView: (v: Variant) => void;
  nightSince: number | null;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Time of day"
      className="glass-dark absolute bottom-3 right-3 flex gap-1 rounded-[4px] p-1 text-[13px] font-medium text-white"
    >
      {(['day', 'night'] as const).map((v) => {
        const ready = Boolean(result[v]);
        const on = view === v && ready;
        return (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={!ready}
            onClick={() => onView(v)}
            className={cn(
              'flex items-center gap-1.5 rounded-[3px] px-3 py-1.5 transition-colors',
              on ? 'bg-white text-ink' : 'text-white/80 hover:text-white',
              !ready && 'cursor-default text-white/70 hover:text-white/70',
            )}
          >
            {v === 'day' ? (
              <Sun className="size-3.5" />
            ) : ready || !nightSince ? (
              <Moon className="size-3.5" />
            ) : (
              <Loader2 className="size-3.5 animate-spin" />
            )}
            {v === 'day' ? 'Day' : 'Night'}
            {!ready && nightSince ? (
              <span className="tnum text-white/60">
                <Pct since={nightSince} expected={NIGHT_SECONDS} />
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

/** The big, unmissable loader for the first render: %, stage checklist, time, a light sweep. */
function RenderLoader({
  since,
  mode,
  title,
}: {
  since: number;
  mode: Mode;
  title: string;
}) {
  const sec = useElapsed(since);
  const stages = [
    {at: 0, label: 'Reading your room'},
    {at: 0.12, label: `Placing the ${title}`},
    {
      at: 0.4,
      label: mode === 'night' ? 'Switching to night' : 'Turning the lights on',
    },
    {at: 0.72, label: 'Final details'},
  ];
  const current = stages.reduce(
    (acc, s, i) => (sec >= s.at * FIRST_SECONDS ? i : acc),
    0,
  );
  return (
    <>
      <div
        className="viz-sweep pointer-events-none absolute inset-0"
        aria-hidden
      />
      <div
        className="absolute inset-0 grid place-items-center p-3 sm:p-6"
        role="status"
        aria-live="polite"
      >
        <div className="glass-dark fade-up w-full max-w-[400px] rounded-[6px] p-4 ring-1 ring-white/10 sm:p-6">
          <div className="flex items-center justify-between gap-4">
            <p className="type-eyebrow text-white/60">
              {mode === 'both'
                ? 'Rendering · day first'
                : `Rendering · ${mode}`}
            </p>
            <p className="type-caption tnum text-white/60">
              {Math.floor(sec / 60)}:
              {String(Math.floor(sec % 60)).padStart(2, '0')}
            </p>
          </div>
          <p className="tnum mt-2 text-[40px] font-semibold leading-none tracking-tight sm:text-[52px]">
            {pctOf(sec, FIRST_SECONDS)}%
          </p>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-500 ease-out"
              style={{width: `${pctOf(sec, FIRST_SECONDS)}%`}}
            />
          </div>
          <p className="type-caption mt-3 text-white sm:hidden">
            {stages[current].label}…
          </p>
          <ol className="mt-4 hidden flex-col gap-2 sm:flex">
            {stages.map((s, i) => (
              <li
                key={s.label}
                className={cn(
                  'type-caption flex items-center gap-2.5',
                  i > current ? 'text-white/40' : 'text-white',
                )}
              >
                {i < current ? (
                  <Check className="size-4 text-primary" strokeWidth={3} />
                ) : i === current ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <span className="grid size-4 place-items-center">
                    <span className="size-1.5 rounded-full bg-white/30" />
                  </span>
                )}
                {s.label}
              </li>
            ))}
          </ol>
          <p className="type-fine mt-4 text-white/55">
            {mode === 'both'
              ? 'Day takes about a minute, then night about a minute more.'
              : 'Takes about a minute.'}{' '}
            Keep this tab open.
          </p>
        </div>
      </div>
    </>
  );
}

function Pct({since, expected}: {since: number; expected: number}) {
  return <>{pctOf(useElapsed(since), expected)}%</>;
}

/** Eases toward 95% over the typical time; the real result replaces it. */
function pctOf(sec: number, expected: number) {
  return Math.round(
    Math.min(95, 100 * (1 - Math.exp(-sec / (expected / 2.2)))),
  );
}

function useElapsed(since: number) {
  const [now, setNow] = useState(since);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  return Math.max(0, (now - since) / 1000);
}

function Chip({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        'glass-dark pointer-events-none absolute rounded-[4px] px-2.5 py-1 text-[12px] font-medium text-white',
        className,
      )}
    >
      {children}
    </span>
  );
}

function Overlay({children}: {children: React.ReactNode}) {
  return (
    <div
      className="fade-up absolute inset-0 flex flex-col items-center justify-center p-6 text-center"
      role="status"
    >
      {children}
    </div>
  );
}

/** Downscale to ≤2048 px JPEG: fast upload, EXIF rotation applied, HEIC fails early (we say so). */
async function prepare(file: File): Promise<Photo> {
  const bmp = await createImageBitmap(file, {imageOrientation: 'from-image'});
  const s = Math.min(1, 2048 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * s);
  canvas.height = Math.round(bmp.height * s);
  canvas.getContext('2d')?.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  const blob = await new Promise<Blob | null>((r) =>
    canvas.toBlob(r, 'image/jpeg', 0.9),
  );
  if (!blob) throw new Error('encode failed');
  return {
    blob,
    url: URL.createObjectURL(blob),
    w: canvas.width,
    h: canvas.height,
  };
}

function photoFields(p: Photo) {
  return {photo: p.blob, w: String(p.w), h: String(p.h)};
}

async function post(
  fields: Record<string, string | Blob>,
): Promise<VisualizeResult | null> {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) {
    if (v instanceof Blob) fd.append(k, v, 'room.jpg');
    else fd.append(k, v);
  }
  try {
    const res = await fetch('/api/visualize', {method: 'POST', body: fd});
    return (await res.json()) as VisualizeResult;
  } catch {
    return null;
  }
}

function messageOf(res: VisualizeResult | null) {
  return res && 'message' in res
    ? res.message
    : 'Something went wrong. Check your connection and try again.';
}

function toObjectUrl(b64: string) {
  const bin = atob(b64);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return URL.createObjectURL(new Blob([bytes], {type: 'image/jpeg'}));
}

const VISUALIZER_PRODUCTS_QUERY = `#graphql
  query VisualizerProducts($country: CountryCode, $language: LanguageCode)
    @inContext(country: $country, language: $language) {
    products(first: 100, sortKey: BEST_SELLING) {
      nodes {
        handle
        title
        productType
        featuredImage {
          id
          url
          altText
          width
          height
        }
      }
    }
  }
` as const;
