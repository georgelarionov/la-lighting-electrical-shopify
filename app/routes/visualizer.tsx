import {useEffect, useRef, useState} from 'react';
import {Link, useLoaderData, useSearchParams} from 'react-router';
import {CatalogImage} from '~/components/catalog/CatalogImage';
import {
  AlertCircle,
  Check,
  Download,
  ImageUp,
  Loader2,
  ChevronDown,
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
import {Compare} from '~/components/Compare';
import {SmsConsent} from '~/components/SmsConsent';
import {seo} from '~/lib/seo';
import {isListed, productCardTitle, productCardUrl} from '~/lib/catalog';
import {ALS_HANDLE} from '~/lib/als';
import {FTC_HANDLE} from '~/lib/ftc';
import {LISTING_FRAGMENT} from '~/lib/fragments';
import {COMPANY_NAME, CONTACT} from '~/lib/site';
import {cn} from '~/lib/utils';
import demoBefore from '~/assets/ftc/sim-room.jpg?url';
import demoAfter from '~/assets/viz/demo-after.jpg?url';
import sampleOffice from '~/assets/viz/sample-office.jpg?url';
import sampleRetail from '~/assets/viz/sample-retail.jpg?url';
import sampleHome from '~/assets/viz/sample-home.jpg?url';
import {HINT} from '~/lib/home-forms';

export const meta: Route.MetaFunction = ({location}) =>
  seo({
    title: `See it in your space — room visualizer | ${COMPANY_NAME}`,
    description:
      'Upload a photo of your room, pick a fixture and see it installed and switched on, by day and by night. Free, from Los Angeles Lighting & Electrical.',
    url: location.pathname,
  });

/** The fixtures on offer, in this order (owner 2026-12-18). */
const PICKS = [ALS_HANDLE, FTC_HANDLE, 'led-linear-panel-pendant-light'];

export async function loader({context}: Route.LoaderArgs) {
  const {env} = context;
  const data = await context.storefront
    .query(VISUALIZER_PRODUCTS_QUERY, {cache: context.storefront.CacheShort()})
    .catch(() => null);
  const products = (data?.products.nodes ?? [])
    .filter(isListed)
    .filter((p) => PICKS.includes(p.handle))
    .sort((a, b) => PICKS.indexOf(a.handle) - PICKS.indexOf(b.handle))
    .map(({handle, title, featuredImage}) => ({
      handle,
      title: productCardTitle({handle, title}),
      featuredImage,
    }));
  const viz = context.session.get('viz') as
    | {lead?: Lead; used?: number}
    | undefined;
  return {
    products,
    lead: viz?.lead ?? null,
    max: RENDERS_PER_LEAD,
    left: RENDERS_PER_LEAD - (viz?.used ?? 0),
    emails: Boolean(env.RESEND_API_KEY && env.RESEND_FROM),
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
  mode: Mode;
  day?: string;
  night?: string;
};
type FieldErrors = Extract<VisualizeResult, {ok: false}>['errors'];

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
/** Measured 2026-12-18: 50–85 s per view; the slowest seen were 2–3 min. */
const TYPICAL_S = 70;
/** Past this a view is stopped, refunded and offered again. */
const VIEW_DEADLINE = 4 * 60_000;

export default function Visualizer() {
  const {
    products,
    lead: savedLead,
    max,
    left: initialLeft,
    emails,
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
  const [history, setHistory] = useState<Saved[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const run = useRef(0); // bumps on every new photo/render so stale polls stop

  const [step, setStep] = useState(0);
  const [dragging, setDragging] = useState(false);
  const {open} = useAside();
  const heading = useRef<HTMLHeadingElement>(null);
  const checking = check.s === 'checking';
  const busy = sending || job.s === 'running' || checking;
  const available = Boolean(product && left > 0);
  const canUpload = available && !busy;
  const matching = result?.handle === handle && result?.mode === mode;
  const shown = step === 3 && matching ? result[view] : null;
  const ratio = photo ? photo.w / photo.h : 1.5;
  const modeLabel = MODES.find((m) => m.id === mode)?.label;
  const steps = ['Photo', 'Fixture', 'Lighting', 'Preview'];

  useReleaseUrl(photo?.url);
  useReleaseUrl(result?.day);
  useReleaseUrl(result?.night);
  useEffect(
    () => () => {
      run.current++;
    },
    [],
  );
  useEffect(() => {
    readHistory()
      .then(setHistory)
      .catch(() => {});
  }, []);
  const remember = (item: Saved) =>
    saveHistory(item)
      .then(readHistory)
      .then(setHistory)
      .catch(() => {}); // private mode or a full disk: no history, no error
  const past = history.filter((h) => products.some((p) => p.handle === h.handle));

  /** Open a past render on the result step, as it was. */
  function reopen(item: Saved) {
    if (busy) return;
    run.current++;
    const url = (b?: Blob) => b && URL.createObjectURL(b);
    setHandle(item.handle);
    setMode(item.mode);
    setPhoto({blob: item.photo, url: url(item.photo)!, w: item.w, h: item.h});
    setCheck({s: 'ok', space: item.space});
    setResult({
      handle: item.handle,
      mode: item.mode,
      day: url(item.day),
      night: url(item.night),
    });
    setView(item.day ? 'day' : 'night');
    goTo(3);
  }

  function goTo(index: number) {
    setStep(index);
    setJob({s: 'idle'});
    requestAnimationFrame(() => {
      heading.current?.focus({preventScroll: true});
      if (window.matchMedia('(max-width: 1023px)').matches) {
        stageRef.current?.scrollIntoView({block: 'start'});
      }
    });
  }

  async function pick(file: File | string | undefined) {
    if (!file || !canUpload) return;
    const id = ++run.current;
    setStep(0);
    setJob({s: 'idle'});
    setResult(null);
    setCheck({s: 'checking'});
    let prepared: Photo;
    try {
      const source =
        typeof file === 'string'
          ? await (
              await fetch(file, {signal: AbortSignal.timeout(15000)})
            ).blob()
          : file;
      prepared = await prepare(source);
    } catch {
      if (id !== run.current) return;
      setPhoto(null);
      setCheck({
        s: 'bad',
        message:
          typeof file === 'string'
            ? 'The sample didn’t load. Try again or upload your own photo.'
            : 'We couldn’t open that file. Try a JPG or PNG photo.',
      });
      return;
    }
    if (id !== run.current) {
      URL.revokeObjectURL(prepared.url);
      return;
    }
    setPhoto(prepared);
    const res = await post({intent: 'check', ...photoFields(prepared)});
    if (id !== run.current) return;
    if (res && 'ok' in res && res.ok) {
      setCheck({s: 'ok', space: res.space ?? ''});
      goTo(1);
    } else {
      setCheck({s: 'bad', message: messageOf(res)});
    }
  }

  async function generate() {
    if (!photo || !product || check.s !== 'ok' || busy || !available) return;
    const id = ++run.current;
    setJob({s: 'idle'});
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
    if (run.current !== id) return;
    setSending(false);
    if (!res || !('ok' in res) || !res.ok) {
      const fieldErrors = res && 'errors' in res ? res.errors : undefined;
      if (fieldErrors) {
        setErrors(fieldErrors);
        requestAnimationFrame(() =>
          document
            .getElementById('viz-' + Object.keys(fieldErrors)[0])
            ?.focus(),
        );
      } else setJob({s: 'failed', message: messageOf(res)});
      return;
    }
    if (!lead) setLead(form);
    let jobId = res.id ?? '';
    const first: Variant = mode === 'night' ? 'night' : 'day';
    let current: Result = {handle: product.handle, mode};
    const saved: Saved = {
      id: Date.now(),
      handle: product.handle,
      mode,
      space: check.space,
      photo: photo.blob,
      w: photo.w,
      h: photo.h,
    };
    setResult(null);
    setView(first);
    setJob({s: 'running', since: Date.now(), variant: first});
    // Desktop keeps the stage pinned in view; on phones bring it back up.
    if (window.matchMedia('(max-width: 1023px)').matches) {
      stageRef.current?.scrollIntoView({block: 'start'});
    }
    let since = Date.now();
    let failedPolls = 0;
    while (run.current === id && Date.now() - since < VIEW_DEADLINE) {
      await new Promise((r) => setTimeout(r, 3000));
      if (run.current !== id) return;
      const p = await post({intent: 'poll', job: jobId});
      if (run.current !== id) return;
      // Polling reads the existing job. A retry must never send the lead twice.
      if (!p && ++failedPolls < 5) continue;
      if (p && 'status' in p && p.status === 'pending') {
        failedPolls = 0;
        continue;
      }
      if (p && 'status' in p && p.status === 'partial') {
        failedPolls = 0;
        jobId = p.id;
        since = Date.now();
        saved.day = toBlob(p.image);
        void remember(saved);
        current = {...current, day: URL.createObjectURL(saved.day)};
        setResult(current);
        setLeft((n) => Math.max(0, n - 1));
        setView('day');
        setJob({s: 'running', since, variant: 'night'});
        continue;
      }
      if (p && 'status' in p && p.status === 'done') {
        const blob = toBlob(p.image);
        saved[p.variant] = blob;
        void remember(saved);
        current = {...current, [p.variant]: URL.createObjectURL(blob)};
        setResult(current);
        setView(p.variant);
        setLeft(p.left);
        setJob({s: 'idle'});
      } else {
        setJob({s: 'failed', message: messageOf(p)});
      }
      return;
    }
    if (run.current !== id) return;
    // Stop the job so a late result can't land, and give the click back.
    void post({intent: 'cancel', job: jobId});
    setJob({
      s: 'failed',
      message: current.day
        ? 'The night view is taking much longer than usual, so we stopped it. Your day view is ready.'
        : 'This is taking much longer than usual, so we stopped it. It didn’t count — try again.',
    });
  }

  const title = [
    'Start with a photo',
    'Choose a fixture',
    'Day or night?',
    shown
      ? 'Your AI preview'
      : job.s === 'running'
        ? 'Creating your preview'
        : 'Get your free preview',
  ][step];

  function quote() {
    if (!product) return;
    open('quote', {
      productTitle: product.title,
      quantity: 1,
      path: productCardUrl(product.handle),
      kind: 'pricing',
      contact: lead ?? undefined,
    });
  }

  return (
    <div
      data-visualizer
      className="container-page grid grid-cols-1 items-start gap-y-4 pb-12 pt-6 sm:pt-10 lg:grid-cols-[minmax(0,1.6fr)_minmax(24rem,1fr)] lg:gap-x-12 lg:gap-y-9 lg:pb-20 xl:gap-x-20"
      onDragOver={(e) => {
        e.preventDefault();
        if (canUpload && e.dataTransfer.types.includes('Files'))
          setDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null))
          setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        void pick(e.dataTransfer.files[0]);
      }}
    >
      <header className="space-y-2 lg:col-span-2">
        <h1 className="type-display">Room visualizer</h1>
        <p className="type-body text-ink-muted">
          Preview lighting by day or at night.
        </p>
      </header>
      <div
        ref={stageRef}
        className="min-w-0 max-md:-scroll-mt-14 lg:sticky lg:top-22"
      >
        <div
          className={cn(
            'media-frame mx-auto max-w-full bg-tile',
            step > 0 &&
              !shown &&
              !busy &&
              'max-lg:[--room-height:clamp(10rem,100svh-40rem,20rem)]',
          )}
          style={{
            aspectRatio: ratio,
            width:
              'min(100%, calc(var(--room-height,max(18rem, 100svh - 17rem)) * ' +
              ratio +
              '))',
          }}
        >
          {photo ? (
            shown ? (
              <Compare
                before={photo.url}
                after={shown}
                afterLabel="AI preview"
                hint
                alt={
                  product?.title +
                  ' in your ' +
                  ((check.s === 'ok' && check.space) || 'room')
                }
              />
            ) : (
              <img
                src={photo.url}
                alt="Selected room"
                width={photo.w}
                height={photo.h}
                className="size-full object-contain motion-safe:animate-enter"
              />
            )
          ) : (
            <Compare
              before={demoBefore}
              after={demoAfter}
              afterLabel="AI preview"
              hint
              loading="eager"
              alt="Example of a linear pendant over a conference table"
            />
          )}
          {dragging && (
            <div className="pointer-events-none absolute inset-0 grid place-items-center bg-ink/75 text-white type-tagline">
              Drop your room photo here
            </div>
          )}
        </div>
        {!photo && !lead && product && (
          <p className="mt-3 type-caption text-ink-muted">
            Enter your name, email and phone at the last step for {max} free
            previews.
          </p>
        )}
        {photo && !shown && check.s === 'ok' && (
          <div className="type-caption mt-3 hidden lg:flex items-center justify-between gap-4 text-ink-muted">
            <span className="inline-flex items-center gap-2">
              <Check size={16} aria-hidden />
              Photo checked
            </span>
            {step > 0 && canUpload && (
              <button
                className="link-line"
                type="button"
                onClick={() => goTo(0)}
              >
                Change photo
              </button>
            )}
          </div>
        )}
      </div>

      <section
        aria-label="Create a room preview"
        className="min-w-0 wrap-anywhere"
      >
        <ol
          aria-label="Preview steps"
          className="grid grid-cols-4 gap-2 type-fine tabular-nums"
        >
          {steps.map((label, index) => {
            const done = index < step;
            return (
              <li
                key={label}
                aria-current={index === step ? 'step' : undefined}
                className={cn(
                  'border-b-2',
                  index <= step
                    ? 'border-ink text-ink'
                    : 'border-hairline text-ink-subtle',
                  index === step && 'font-medium',
                )}
              >
                {done && !busy && available ? (
                  <button
                    className="press inline-flex min-h-11 items-center gap-1 hover:underline underline-offset-4"
                    onClick={() => goTo(index)}
                  >
                    <Check size={14} aria-hidden />
                    {label}
                  </button>
                ) : (
                  <span className="flex min-h-11 items-center gap-1.5">
                    {index + 1} {label}
                  </span>
                )}
              </li>
            );
          })}
        </ol>

        <div
          key={step}
          className={cn('mt-4 sm:mt-7', photo && 'motion-safe:animate-enter')}
        >
          <h2
            ref={heading}
            tabIndex={-1}
            className="type-tagline mb-2 sm:mb-3 outline-none"
            aria-live="polite"
          >
            {!product
              ? 'Fixtures unavailable'
              : left <= 0 && !shown
                ? 'All previews used'
                : title}
          </h2>
          {!product ? (
            <div className="space-y-5">
              <p className="type-body text-ink-muted" role="alert">
                We couldn’t load the fixtures. Try again in a moment.
              </p>
              <a href="/visualizer" className="button-secondary">
                Reload fixtures
              </a>
            </div>
          ) : left <= 0 && !shown ? (
            <div className="space-y-5">
              <p className="type-body text-ink-muted">
                You’ve used all {max} free previews. Need help choosing
                fixtures?
              </p>
              <Link to="/collections" className="button-secondary">
                Browse lighting
              </Link>
              <a href={CONTACT.phoneHref} className="link-line ml-5">
                {CONTACT.phoneDisplay}
              </a>
            </div>
          ) : step === 0 ? (
            <>
              <p className="type-body text-ink-muted">
                Shoot from a corner in daylight. Include the ceiling and keep
                faces out of frame.
              </p>
              <p className="type-caption mt-2 text-ink-subtle">
                Your photo is sent to OpenAI to check it and draw the preview.
                See our{' '}
                <Link to="/privacy-policy" className="underline underline-offset-4">
                  Privacy Policy
                </Link>
                .
              </p>
              <input
                type="file"
                ref={fileRef}
                accept="image/*"
                hidden
                onChange={(e) => {
                  void pick(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <button
                className={cn(
                  'w-full mt-5',
                  check.s === 'ok' ? 'button-secondary' : 'button-primary',
                )}
                type="button"
                disabled={!canUpload}
                onClick={() => fileRef.current?.click()}
              >
                {checking ? (
                  <>
                    <Loader2
                      className="size-4 motion-safe:animate-spin"
                      aria-hidden
                    />
                    Checking photo…
                  </>
                ) : (
                  <>
                    <ImageUp size={18} aria-hidden />{' '}
                    {photo ? 'Replace photo' : 'Upload a photo'}
                  </>
                )}
              </button>
              <p
                role="status"
                className="type-fine text-center mt-2 text-ink-subtle"
              >
                {checking ? (
                  'Checking that the room is visible.'
                ) : (
                  <>
                    <span className="hidden lg:inline">
                      Or drop a photo here.{' '}
                    </span>
                    JPG or PNG, up to 8 MB.
                  </>
                )}
              </p>
              {check.s === 'bad' && <ErrorMessage message={check.message} />}
              {check.s === 'ok' && (
                <button
                  className="button-primary mt-4 w-full"
                  onClick={() => goTo(1)}
                >
                  Keep this photo
                </button>
              )}

              <h3 className="type-caption-strong mt-5 mb-3 sm:mt-9">
                Try a sample room
              </h3>
              <div className="grid grid-cols-3 gap-3">
                {SAMPLES.map(({src, label}) => (
                  <button
                    key={label}
                    type="button"
                    disabled={!canUpload}
                    className="group press text-left disabled:opacity-50"
                    onClick={() => void pick(src)}
                  >
                    <span className="media-frame block aspect-[3/2] bg-tile">
                      <img
                        alt=""
                        width={1536}
                        height={1024}
                        src={src}
                        className="size-full object-contain motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out motion-safe:group-hover:scale-[1.025]"
                      />
                    </span>
                    <span className="type-fine block pt-2 text-ink-muted group-hover:text-ink group-hover:underline underline-offset-4">
                      {label}
                    </span>
                  </button>
                ))}
              </div>
            </>
          ) : step === 1 ? (
            <div
              role="group"
              aria-label="Fixture"
              className="grid grid-cols-2 gap-2 sm:gap-3 sm:grid-cols-3"
            >
              {products.map((item) => (
                <button
                  key={item.handle}
                  type="button"
                  aria-pressed={item.handle === handle}
                  className="group press relative flex flex-col gap-1.5 rounded-md text-left type-caption"
                  onClick={() => setHandle(item.handle)}
                >
                  <span
                    className={cn(
                      'block media-frame w-full h-20 bg-tile [&_[data-cutout]]:p-1 sm:h-28 lg:h-24 xl:h-28 [&_img]:motion-safe:transition-transform [&_img]:motion-safe:duration-200 [&_img]:motion-safe:ease-out group-hover:[&_img]:motion-safe:scale-[1.035]',
                      item.handle === handle
                        ? 'outline-2 -outline-offset-2 outline-ink'
                        : 'group-hover:outline-1 group-hover:-outline-offset-1 group-hover:outline-ink-muted',
                    )}
                  >
                    <CatalogImage
                      handle={item.handle}
                      image={item.featuredImage}
                      alt=""
                      sizes="160px"
                      loading="eager"
                    />
                  </span>
                  <span className="wrap-anywhere text-balance font-medium">
                    {item.title}
                  </span>
                  {item.handle === handle && (
                    <Check
                      size={16}
                      className="absolute right-2 top-2 motion-safe:animate-enter"
                      aria-hidden
                    />
                  )}
                </button>
              ))}
            </div>
          ) : step === 2 ? (
            <>
              <p className="type-body mb-5 text-ink-muted">{product.title}</p>
              <div role="group" aria-label="Lighting" className="grid gap-2">
                {MODES.map(({id, label, hint, Icon}) => (
                  <button
                    type="button"
                    key={id}
                    aria-pressed={id === mode}
                    className={cn(
                      'press flex items-center gap-3 rounded-md border py-4 px-4 type-caption-strong',
                      mode === id
                        ? 'border-ink'
                        : 'border-hairline hover:border-ink-subtle',
                    )}
                    onClick={() => setMode(id)}
                  >
                    <Icon size={20} strokeWidth={1.5} aria-hidden />
                    {label}
                    <span className="ml-auto type-fine text-ink-subtle font-normal">
                      {hint}
                    </span>
                    <Check
                      size={17}
                      className={cn(
                        'shrink-0 motion-safe:transition-opacity motion-safe:duration-150 motion-safe:ease-out',
                        mode !== id && 'opacity-0',
                      )}
                      aria-hidden
                    />
                  </button>
                ))}
              </div>
              <p className="type-caption mt-4 text-ink-muted">
                Day + night counts as one preview. You’ll see the daytime view
                first.
              </p>
            </>
          ) : (
            <>
              <p className="type-caption mb-3 text-ink-muted">
                {product.title} ·{' '}
                {shown && !(result?.day && result.night)
                  ? view === 'day'
                    ? 'Day'
                    : 'Night'
                  : modeLabel}
              </p>
              {job.s === 'failed' && <ErrorMessage message={job.message} />}
              {job.s === 'running' && (
                <RenderLoader since={job.since} variant={job.variant} />
              )}
              {shown ? (
                <div className="space-y-4">
                  {result?.day && result.night && (
                    <div className="flex gap-2">
                      {(['day', 'night'] as const).map((id) => (
                        <button
                          key={id}
                          type="button"
                          aria-pressed={view === id}
                          onClick={() => setView(id)}
                          className="press type-caption-strong min-h-11 flex-1 rounded-sm border border-hairline hover:border-ink-muted aria-pressed:border-ink aria-pressed:bg-parchment aria-pressed:ring-1 aria-pressed:ring-inset aria-pressed:ring-ink"
                        >
                          {id === 'day' ? 'Day' : 'Night'}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="grid gap-2">
                    <a
                      href={shown}
                      className="button-primary"
                      download={handle + '-' + view + '.jpg'}
                    >
                      <Download size={16} aria-hidden />
                      Download image
                    </a>
                    <button
                      type="button"
                      className="button-secondary"
                      onClick={quote}
                    >
                      Get a quote
                    </button>
                  </div>
                  <Link to={productCardUrl(handle)} className="link-line">
                    View fixture
                  </Link>
                  {!busy && (
                    <p className="type-fine text-ink-subtle">
                      {left} of {max} free previews left.
                    </p>
                  )}
                  <p className="type-fine text-ink-subtle">
                    AI-generated for reference only, not the final look of the
                    product. It gives an idea of how the fixture could look in
                    your space; the finish, size, placement and light may
                    differ.
                  </p>
                </div>
              ) : (
                job.s !== 'running' && (
                  <form
                    method="post"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void generate();
                    }}
                  >
                    {lead ? (
                      <p className="type-body text-ink-muted">
                        {left} of {max} free previews left.
                      </p>
                    ) : (
                      <fieldset disabled={sending} className="grid gap-2">
                        <p className="type-caption text-ink-muted">
                          {emails
                            ? 'Leave your contact details and we’ll email you the images. Your preview will also appear here.'
                            : 'Your preview will appear here. A lighting designer may follow up with pricing.'}
                        </p>
                        {(
                          [
                            {field: 'name', label: 'Full name', type: 'text'},
                            {field: 'email', label: 'Email', type: 'email'},
                            {field: 'phone', label: 'Phone', type: 'tel'},
                          ] as const
                        ).map(({field, label, type}) => {
                          const id = 'viz-' + field;
                          const error = errors?.[field];
                          return (
                            <label
                              key={field}
                              className="grid gap-1.5 type-caption-strong"
                              htmlFor={id}
                            >
                              {label}
                              <input
                                className={cn(
                                  'field-input font-normal',
                                  error && 'border-ink',
                                )}
                                id={id}
                                value={form[field]}
                                type={type}
                                placeholder={HINT[field]}
                                required
                                autoComplete={field === 'phone' ? 'tel' : field}
                                aria-invalid={!!error}
                                aria-describedby={
                                  error ? id + '-error' : undefined
                                }
                                onChange={(e) => {
                                  setForm({...form, [field]: e.target.value});
                                  setErrors({...errors, [field]: undefined});
                                }}
                              />
                              {error && (
                                <span
                                  className="type-fine"
                                  id={id + '-error'}
                                  role="alert"
                                >
                                  {error}
                                </span>
                              )}
                            </label>
                          );
                        })}
                        <label className="type-caption flex gap-3 items-center min-h-11 text-ink-muted">
                          <input
                            type="checkbox"
                            id="viz-consent"
                            required
                            checked={consent}
                            onChange={(e) => setConsent(e.target.checked)}
                            className="size-4 shrink-0 accent-ink"
                          />
                          <span>
                            I agree to the{' '}
                            <Link
                              to="/privacy-policy"
                              className="underline underline-offset-4"
                              target="_blank"
                            >
                              Privacy Policy
                            </Link>
                            .
                          </span>
                        </label>
                        {errors?.consent && !consent && (
                          <span className="type-fine" role="alert">
                            {errors.consent}
                          </span>
                        )}
                        <details className="group">
                          <summary className="type-caption flex items-center min-h-11 cursor-pointer gap-2 text-ink-muted hover:text-ink">
                            {sms
                              ? 'Text updates enabled'
                              : 'Text updates (optional)'}{' '}
                            <ChevronDown
                              className="size-4 group-open:rotate-180 motion-safe:transition-transform motion-safe:duration-150 motion-safe:ease-out"
                              aria-hidden
                            />
                          </summary>
                          <SmsConsent
                            checked={sms}
                            onCheckedChange={setSms}
                            id="viz-sms"
                          />
                        </details>
                      </fieldset>
                    )}
                    <div className="mt-5 flex items-center gap-6">
                      <button
                        type="button"
                        className="link-line min-w-11"
                        onClick={() => goTo(2)}
                        disabled={busy}
                      >
                        Back
                      </button>
                      <button
                        type="submit"
                        disabled={busy}
                        className="button-primary grow"
                      >
                        {sending ? (
                          <>
                            <Loader2
                              className="size-4 motion-safe:animate-spin"
                              aria-hidden
                            />
                            Starting preview…
                          </>
                        ) : job.s === 'failed' ? (
                          'Try again'
                        ) : (
                          'Create preview'
                        )}
                      </button>
                    </div>
                  </form>
                )
              )}
            </>
          )}
          {(step === 1 || step === 2) && product && (
            <div className="mt-5 flex items-center gap-6">
              <button
                type="button"
                className="link-line min-w-11"
                onClick={() => goTo(step - 1)}
              >
                Back
              </button>
              <button
                type="button"
                className="button-primary grow"
                onClick={() => goTo(step + 1)}
              >
                Continue
              </button>
            </div>
          )}
        </div>
        {past.length > 0 && (
          <details className="group mt-10 border-t border-hairline">
            <summary className="type-body flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 hover:underline underline-offset-4">
              Your previews ({past.length})
              <ChevronDown
                className="size-4 group-open:rotate-180 motion-safe:transition-transform motion-safe:duration-150 motion-safe:ease-out"
                aria-hidden
              />
            </summary>
            <ul className="divide-y divide-hairline">
              {past.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => reopen(item)}
                    className="press flex w-full items-center gap-3 py-2 text-left hover:bg-parchment disabled:opacity-50"
                  >
                    <Thumb blob={item.day ?? item.night} />
                    <span className="min-w-0">
                      <span className="type-caption-strong block truncate">
                        {products.find((p) => p.handle === item.handle)?.title}
                      </span>
                      <span className="type-fine block text-ink-subtle">
                        {MODES.find((m) => m.id === item.mode)?.label} ·{' '}
                        {new Date(item.id).toLocaleString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>
    </div>
  );
}

function ErrorMessage({message}: {message: string}) {
  return (
    <p role="alert" className="type-caption my-4 flex items-start gap-2">
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
      {message}
    </p>
  );
}

function RenderLoader({since, variant}: {since: number; variant: Variant}) {
  const [now, setNow] = useState(since);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const seconds = Math.max(0, Math.floor((now - since) / 1000));
  const slow = seconds > TYPICAL_S;
  return (
    <div className="my-5 space-y-3">
      <div className="type-body-strong flex items-center gap-3">
        <Loader2 size={20} aria-hidden className="motion-safe:animate-spin" />
        <span role="status">Creating the {variant} view…</span>
        <span className="type-caption ml-auto tabular-nums text-ink-muted">
          {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
        </span>
      </div>
      {/* ponytail: time-based estimate, not real progress — OpenAI reports none. */}
      <div className="h-1 overflow-hidden rounded-sm bg-tile" aria-hidden>
        <div
          className={cn(
            'h-full bg-ink motion-safe:transition-[width] motion-safe:duration-1000 motion-safe:ease-linear',
            slow && 'motion-safe:animate-pulse',
          )}
          style={{width: `${Math.min(95, (seconds / TYPICAL_S) * 95)}%`}}
        />
      </div>
      <p className="type-caption text-ink-muted">
        {slow
          ? 'Taking longer than usual. It can take up to 3 minutes when it’s busy.'
          : 'Usually about a minute. Keep this tab open.'}
      </p>
    </div>
  );
}

function useReleaseUrl(url?: string) {
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
}

/** Downscale to ≤2048 px JPEG: fast upload, EXIF rotation applied, HEIC fails early (we say so). */
async function prepare(file: Blob): Promise<Photo> {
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
    const res = await fetch('/api/visualize', {
      method: 'POST',
      body: fd,
      signal: AbortSignal.timeout(
        fields.intent === 'generate' ? 90_000 : 35_000,
      ),
    });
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

function toBlob(b64: string) {
  const bin = atob(b64);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new Blob([bytes], {type: 'image/jpeg'});
}

/* ------------------------ history (this browser only) ------------------------ */
// ponytail: past renders live in this browser's IndexedDB, newest HISTORY_MAX
// kept. Another device or a cleared browser starts empty; a cross-device
// history needs the images stored server-side.
type Saved = {
  id: number; // Date.now() at the start, also its date
  handle: string;
  mode: Mode;
  space: string;
  photo: Blob;
  w: number;
  h: number;
  day?: Blob;
  night?: Blob;
};
const HISTORY_MAX = 12;
function historyDb() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('lale-visualizer', 1);
    req.onupgradeneeded = () =>
      req.result.createObjectStore('renders', {keyPath: 'id'});
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function readHistory() {
  const db = await historyDb();
  return new Promise<Saved[]>((resolve, reject) => {
    const req = db.transaction('renders').objectStore('renders').getAll();
    req.onsuccess = () =>
      resolve((req.result as Saved[]).sort((a, b) => b.id - a.id));
    req.onerror = () => reject(req.error);
  });
}
async function saveHistory(item: Saved) {
  const stale = (await readHistory())
    .filter((o) => o.id !== item.id)
    .slice(HISTORY_MAX - 1);
  const tx = (await historyDb()).transaction('renders', 'readwrite');
  tx.objectStore('renders').put(item);
  for (const o of stale) tx.objectStore('renders').delete(o.id);
  await new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
}

function Thumb({blob}: {blob?: Blob}) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!blob) return;
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return (
    <span className="media-frame block aspect-3/2 w-20 shrink-0 bg-tile">
      {url && <img src={url} alt="" className="size-full object-cover" />}
    </span>
  );
}

const VISUALIZER_PRODUCTS_QUERY = `#graphql
  ${LISTING_FRAGMENT}
  query VisualizerProducts($country: CountryCode, $language: LanguageCode)
    @inContext(country: $country, language: $language) {
    products(first: 100, sortKey: BEST_SELLING) {
      nodes {
        ...Listing
        title
      }
    }
  }
` as const;
