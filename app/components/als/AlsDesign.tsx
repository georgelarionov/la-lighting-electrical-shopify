import {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {Image} from '@shopify/hydrogen';
import {AddToCartButton} from '~/components/AddToCartButton';
import {useAside} from '~/components/Aside';
import {CONTACT} from '~/lib/site';
import {cn} from '~/lib/utils';
import {
  ALS_COPY,
  BUILDERS,
  MAX_RUN,
  OUTPUT,
  SHAPES,
  clampSide,
  jointsOf,
  partsOf,
  split,
  type Part,
  type ShapeSize,
} from '~/lib/als';
import {bulkUnit, nextTier, tierFor, type Tier} from '~/lib/bulk';
import {
  ConnectorGlyph,
  Mock,
  PendantGlyph,
  ShapeDiagram,
  connectorVariant,
  sectionVariant,
  Stepper,
  usd,
  type AlsParts,
} from '~/components/als/AlsBlocks';
import {AlsStage} from '~/components/als/AlsStage';
import {AlsBuilder} from '~/components/als/AlsBuilder';
import {decode, encode, fromShape, toShape, type Grid} from '~/lib/als-grid';

/*
 * ALS configurator, desktop first (owner 2026-11-19: "Apple iPad buy page ×
 * Tesla Model 3 design"). Stage on the left, choices on the right, the running
 * total and Add to cart pinned under both. Every price is the live Shopify
 * variant; the parts come from the layout geometry in app/lib/als.ts.
 *
 * ponytail: B2B customers see list prices here (the cart still applies their
 * price). Add b2bPrices to the parts query if they start using this page.
 */
export type Photo = {url: string; altText?: string | null; width?: number | null; height?: number | null};
/** `custom` = the encoded grid (app/lib/als-grid.ts) when shape is "custom". */
export type DesignInit = {shape: string; dims: number[]; custom: string | null; finish: string; cct: string; qty: number};
const CUSTOM = {id: 'custom', name: 'Custom'};

type View = '3d' | 'plan' | 'profile';
/** Phone: one step per screen (owner call 2026-11-19). Desktop shows them all. */
const STEPS = ['Layout', 'Size', 'Finish', 'Color temperature', 'Quantity', 'Review'];
const PROFILE_FRAME: Record<string, number> = {Black: 19, White: 18};
const CCT_SWATCH: Record<string, string> = {'3000K': '#ffd08f', '3500K': '#fde9c8', '4000K': '#e4edfb'};
const FINISH_SWATCH: Record<string, string> = {
  Black: 'linear-gradient(145deg, #4b4c51 0%, #151517 70%)',
  White: 'linear-gradient(145deg, #ffffff 0%, #dcdcde 80%)',
};

const num = (s: string) => Number(s.replace(/[^\d.]/g, ''));
const partKey = (p: Part) => (p.kind === 'section' ? `section-${p.size}` : `connector-${p.type}`);
const partName = (p: Part) => (p.kind === 'section' ? `ALS section, ${p.size}` : `${p.type} connector`);
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
const sizeLabel = (s: ShapeSize) => s.label.replace('about ', '≈ ');
function partsLine(s: ShapeSize) {
  const list = partsOf(s);
  const secs = list.filter((p) => p.kind === 'section');
  const cons = list.filter((p) => p.kind === 'connector');
  const n = secs.reduce((t, p) => t + p.qty, 0);
  const a = `${secs.map((p) => `${p.qty} × ${p.size}`).join(' + ')} section${n > 1 ? 's' : ''}`;
  const b = cons.map((p) => `${p.qty} ${p.type}`).join(', ');
  const j = jointsOf(s);
  return [a, b && `${b} connector${cons.reduce((t, p) => t + p.qty, 0) > 1 ? 's' : ''}`, j && plural(j, 'joint')]
    .filter(Boolean)
    .join(' · ');
}
/** How one side is built: "8 + 2 ft", or per arm for the T's bar. */
function sideNote(ft: number, arms?: boolean) {
  const pcs = split(arms ? ft / 2 : ft);
  const run = pcs.length > 1 ? `${pcs.join(' + ')} ft, joined in line` : `One ${pcs[0]} ft section`;
  return arms ? `Two arms · ${pcs.join(' + ')} ft each` : run;
}

/** Ships in 1–2 business days → the later date, LA time. */
// ponytail: weekends only, no holiday calendar — add one if the owner wants exact dates.
function shipBy() {
  const d = new Date(new Date().toLocaleString('en-US', {timeZone: 'America/Los_Angeles'}));
  for (let n = 0; n < 2; ) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() % 6) n++;
  }
  return d.toLocaleDateString('en-US', {weekday: 'short', month: 'short', day: 'numeric'});
}

/** Count toward a new value (totals and stats), ease-out, ~0.45 s. */
function useTween(v: number, ms = 450) {
  const [n, setN] = useState(v);
  const cur = useRef(v);
  useEffect(() => {
    const a = cur.current;
    if (a === v) return;
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      cur.current = a + (v - a) * (1 - (1 - k) ** 3);
      setN(cur.current);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [v, ms]);
  return n;
}

export function AlsDesign({
  parts,
  photos,
  initial,
  path,
  tiers,
  live,
}: {
  parts: AlsParts;
  photos: Record<number, Photo>;
  initial: DesignInit;
  path: string;
  /** Volume steps on sections; `live` = read from custom.volume_tiers, so the cart applies them. */
  tiers: Tier[];
  live: boolean;
}) {
  const {open} = useAside();
  const [shapeId, setShapeId] = useState(initial.shape);
  const [dims, setDims] = useState(initial.dims);
  const [finish, setFinish] = useState(initial.finish);
  const [cct, setCct] = useState(initial.cct);
  const [qty, setQty] = useState(initial.qty);
  const [view, setView] = useState<View>('3d');
  const [lit, setLit] = useState(true);
  const [mix, setMix] = useState(0.5);
  const [step, setStep] = useState(0);
  const [hover, setHover] = useState<string | null>(null);
  const [ship, setShip] = useState<string | null>(null);

  const custom = shapeId === CUSTOM.id;
  const preset = SHAPES.find((s) => s.id === shapeId) ?? SHAPES[0];
  const shape = custom ? CUSTOM : preset;
  // Sides carry over between shapes (10 × 6 rectangle → 10 × 6 L), clamped to each shape's steps.
  const sidesOf = (id: string) => BUILDERS[id].sides.map((s, i) => clampSide(dims[i] ?? BUILDERS[id].def[i], s));
  const buildOf = (id: string) => {
    const [a, b = 0] = sidesOf(id);
    return BUILDERS[id].make(a, b);
  };
  const sides = sidesOf(preset.id);

  // Custom: any shape on the 2 ft grid, with undo.
  const [grid, setGrid] = useState<Grid>(() => decode(initial.custom) ?? fromShape(buildOf(preset.id)));
  const [hist, setHist] = useState<Grid[]>([]);
  const edit = (g: Grid) => {
    setHist((h) => [...h.slice(-49), grid]);
    setGrid(g);
  };
  const undo = hist.length
    ? () => {
        setGrid(hist[hist.length - 1]);
        setHist((h) => h.slice(0, -1));
      }
    : undefined;
  const buildFrom = (s: ShapeSize) => {
    setHist([]);
    setGrid(fromShape(s));
    setShapeId(CUSTOM.id);
  };
  const customShape = useMemo(() => toShape(grid), [grid]);
  const presetShape = useMemo(() => buildOf(preset.id), [preset.id, sides.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const size = custom ? customShape : presetShape;
  const setSide = (i: number, ft: number) =>
    setDims((d) => {
      const n = [...d];
      n[i] = clampSide(ft, BUILDERS[preset.id].sides[i]);
      return n;
    });

  // Live option values, so a new finish or CCT in Shopify shows up here.
  const values = (name: string) => [
    ...new Set(parts.sections.flatMap((v) => v.selectedOptions.filter((o) => o.name === name).map((o) => o.value))),
  ];
  const finishes = values('Body Color');
  const ccts = values('Color Temperature').sort();

  const priceOf = (s: ShapeSize) =>
    partsOf(s).map((p) => {
      const v = p.kind === 'section' ? sectionVariant(parts, p.size, finish, cct) : connectorVariant(parts, p.type, finish);
      return {p, v, unit: Number(v?.price.amount ?? 0)};
    });
  const rows = priceOf(size);
  const each = rows.reduce((t, r) => t + r.unit * r.p.qty, 0);
  const total = each * qty;
  const missing = rows.find((r) => !r.v?.availableForSale);
  const partsPer = rows.reduce((t, r) => t + r.p.qty, 0);
  const sectionsPer = rows.reduce((t, r) => t + (r.p.kind === 'section' ? r.p.qty : 0), 0);
  const sections = sectionsPer * qty;
  const tier = tierFor(sections, tiers);
  const next = nextTier(sections, tiers);
  // Same per-unit rounding as the cart Function; connectors get the section rate.
  const save = tier ? rows.reduce((t, r) => t + (r.unit - bulkUnit(r.unit, tier.pct)) * r.p.qty * qty, 0) : 0;
  const pay = live ? total - save : total;
  const lines = missing ? [] : rows.map((r) => ({merchandiseId: r.v!.id, quantity: r.p.qty * qty}));

  const stats = useMemo(() => {
    const secs = partsOf(size).filter((p): p is Extract<Part, {kind: 'section'}> => p.kind === 'section');
    return {
      lm: secs.reduce((t, p) => t + num(OUTPUT[p.size].lm) * p.qty, 0),
      w: secs.reduce((t, p) => t + num(OUTPUT[p.size].w) * p.qty, 0),
      ft: secs.reduce((t, p) => t + num(p.size) * p.qty, 0),
    };
  }, [size]);
  const tPay = useTween(pay);
  const payShown = Math.abs(tPay - pay) < 0.005 ? pay : Math.round(tPay);
  const tLm = useTween(stats.lm);
  const tW = useTween(stats.w);
  const tFt = useTween(stats.ft);

  const profile = photos[PROFILE_FRAME[finish]];
  const views: Array<[View, string]> = [
    ['3d', '3D'],
    ['plan', 'Plan'],
    ...(profile ? ([['profile', 'Profile']] as Array<[View, string]>) : []),
  ];
  const shown: View = views.some(([v]) => v === view) ? view : '3d';
  const dark = shown === '3d' && lit;

  /* ---------------- layout: fill the viewport under the header ---------------- */
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState(105);
  useLayoutEffect(() => {
    if (root.current) setTop(root.current.getBoundingClientRect().top + window.scrollY);
  }, []);
  useEffect(() => {
    setShip(shipBy());
    document.documentElement.toggleAttribute('data-buybar', true);
    // Wheel over the stage scrolls the choices (Tesla), until they end.
    const el = stage.current;
    const onWheel = (e: WheelEvent) => {
      const p = panel.current;
      if (!p) return;
      const down = e.deltaY > 0 && p.scrollTop + p.clientHeight < p.scrollHeight - 1;
      const up = e.deltaY < 0 && p.scrollTop > 0 && window.scrollY < 2;
      if (down || up) {
        p.scrollTop += e.deltaY;
        e.preventDefault();
      }
    };
    el?.addEventListener('wheel', onWheel, {passive: false});
    return () => {
      el?.removeEventListener('wheel', onWheel);
      document.documentElement.removeAttribute('data-buybar');
    };
  }, []);

  // Keep the build in the URL, so it can be sent to a partner or reopened.
  useEffect(() => {
    const u = new URL(window.location.href);
    const [a, b] = sides;
    const where: Record<string, string> = custom ? {c: encode(grid)} : {a: String(a), ...(b ? {b: String(b)} : {})};
    u.search = new URLSearchParams({shape: shape.id, ...where, finish, cct, qty: String(qty)}).toString();
    window.history.replaceState(window.history.state, '', u);
  }, [shape.id, custom, grid, sides.join(), finish, cct, qty]); // eslint-disable-line react-hooks/exhaustive-deps

  // Phone wizard: a new step starts at the top of the configurator.
  const go = (n: number) => {
    setStep(n);
    if (root.current && root.current.getBoundingClientRect().top < 0) root.current.scrollIntoView({block: 'start'});
  };
  const only = (i: number) => (i === step ? '' : 'max-lg:hidden');

  // Most visitors will design, then ask for a quote (owner 2026-11-26), so a
  // quote carries the whole build: parts, estimate and a link that reopens it.
  const quote = (kind: 'pricing' | 'install') =>
    open('quote', {
      productTitle: `ALS ${shape.name}, ${sizeLabel(size)}`,
      variantTitle: `${finish} · ${cct}`,
      quantity: qty,
      // Absolute, with the query string: the build itself.
      path: window.location.href,
      kind,
      details: [
        rows.map((r) => `${r.p.qty * qty} × ${partName(r.p)}`).join('\n'),
        `Estimate: ${usd(pay)}${live && tier ? ` (list ${usd(total)}, ${tier.pct}% volume pricing)` : ' at list price'}`,
      ].join('\n'),
    });

  const summary = `${qty > 1 ? `${qty} × ` : ''}${shape.name}, ${sizeLabel(size)}`;
  const cta = missing ? `${partName(missing.p)} is out of stock` : 'Add to cart';
  const Ladder = live ? Plain : Mock;

  return (
    <section
      ref={root}
      // Phone: the stage sticks on top, the choices scroll under it, the bar
      // sticks to the bottom (Tesla app). Desktop: one screen, panel scrolls.
      className="grid grid-cols-1 lg:h-[var(--cfg-h)] lg:grid-cols-[minmax(0,1fr)_448px] lg:grid-rows-[minmax(0,1fr)_auto]"
      style={{'--cfg-h': `max(680px, calc(100dvh - ${top}px))`} as React.CSSProperties}
    >
      {/* ------------------------------- stage ------------------------------- */}
      <div
        ref={stage}
        className="sticky top-0 z-20 h-[46svh] min-h-[300px] overflow-hidden transition-[background-color] duration-500 lg:relative lg:z-auto lg:h-auto lg:min-h-[420px]"
        style={{backgroundColor: dark ? '#101114' : shown === '3d' ? '#e4e6e9' : '#f5f5f7'}}
      >
        {/* 3D stays mounted under the other views: the turn you set is kept and
            the light-up intro plays once. */}
        <div aria-hidden={shown !== '3d'} className={cn('absolute inset-0 transition-opacity duration-300', shown !== '3d' && 'invisible opacity-0')}>
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 transition-opacity duration-500"
            style={{
              opacity: dark ? 1 : 0,
              background: 'radial-gradient(90% 80% at 50% 38%, #24272d 0%, #131518 55%, #0b0c0e 100%)',
            }}
          />
          <AlsStage
            className="absolute inset-0 cursor-grab outline-none active:cursor-grabbing focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
            shape={size}
            // Custom edits update in place; a preset change replays the swap.
            shapeKey={custom ? 'custom' : `${shape.id}-${size.label}`}
            finish={finish}
            cct={cct}
            lit={lit}
            mix={mix}
            highlight={hover}
          />
        </div>
        {shown === 'plan' && (
          <div className="absolute inset-0 grid place-items-center px-6 pb-20 pt-16 lg:px-16 lg:pb-36 lg:pt-24" style={{animation: 'fadeIn .35s var(--ease-out)'}}>
            <ShapeDiagram shape={size} name={shape.name} finish={finish} className="!h-auto max-h-full !w-[min(88%,620px)] lg:!w-[min(70%,620px)]" />
            <p className="absolute bottom-[132px] hidden text-[12px] text-ink-subtle lg:block">
              Plan view. Section lengths are nominal; overall size also depends on the connectors.
            </p>
          </div>
        )}
        {shown === 'profile' && (
          <figure key={finish} className="absolute inset-0" style={{animation: 'fadeIn .45s var(--ease-out)'}}>
            <Image
              data={profile!}
              sizes="(min-width: 1024px) calc(100vw - 448px), 100vw"
              className="h-full w-full object-cover"
              alt={`ALS profile close-up, ${finish.toLowerCase()} finish`}
            />
            <figcaption className="absolute bottom-3 left-3 flex items-center gap-2 rounded-full bg-black/55 px-3 py-1.5 text-[12px] text-white backdrop-blur lg:bottom-6 lg:left-6 lg:text-[12.5px]">
              Profile · {finish} finish
            </figcaption>
          </figure>
        )}

        {/* view switcher */}
        <div
          role="tablist"
          aria-label="View"
          className={cn(
            'absolute left-3 top-3 flex gap-0.5 rounded-full p-1 backdrop-blur-md lg:left-6 lg:top-6 lg:gap-1',
            dark ? 'bg-white/10' : 'bg-white/70 shadow-[0_1px_2px_rgb(0_0_0/0.06)]',
          )}
        >
          {views.map(([v, label]) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={shown === v}
              onClick={() => setView(v)}
              className={cn(
                'press h-8 rounded-full px-3 text-[12.5px] font-medium lg:px-3.5 lg:text-[13px]',
                shown === v
                  ? dark
                    ? 'bg-white text-ink'
                    : 'bg-ink text-white'
                  : dark
                    ? 'text-white/75 hover:text-white'
                    : 'text-ink-muted hover:text-ink',
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {shown === '3d' && <Rocker on={lit} onToggle={() => setLit((l) => !l)} />}

        {/* up / down balance, on the stage's right edge (owner 2026-11-19) */}
        {dark && (
          <div className="absolute right-3 top-1/2 flex -translate-y-1/2 flex-col items-center gap-1.5 rounded-full bg-white/10 px-1.5 py-2.5 text-white backdrop-blur-md lg:right-6 lg:gap-2 lg:py-3.5">
            <span className="text-[11px] font-medium tracking-wide text-white/80">Up</span>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={Math.round(mix * 100)}
              onChange={(e) => setMix(Number(e.target.value) / 100)}
              aria-label="Light direction"
              aria-valuetext={mix === 0.5 ? 'Up and down, even' : mix > 0.5 ? (mix === 1 ? 'Up only' : 'Mostly up') : mix === 0 ? 'Down only' : 'Mostly down'}
              className="als-vrange h-[88px] lg:h-[132px]"
            />
            <span className="text-[11px] font-medium tracking-wide text-white/80">Down</span>
          </div>
        )}

        {/* stats, per layout */}
        {(shown === '3d' || shown === 'plan') && (
          <dl className={cn('pointer-events-none absolute inset-x-0 bottom-4 flex justify-center gap-8 text-center lg:bottom-10 lg:gap-16', dark ? 'text-white' : 'text-ink')}>
            {[
              [`${Math.round(tLm).toLocaleString('en-US')} lm`, 'Light output'],
              [`${Math.round(tW)} W`, 'Power'],
              [`${Math.round(tFt)} ft`, 'Of light', ', end to end'],
            ].map(([v, k, more]) => (
              <div key={k} className="flex flex-col-reverse">
                <dt className={cn('mt-1 text-[11.5px] lg:text-[12.5px]', dark ? 'text-white/60' : 'text-ink-subtle')}>
                  {k}
                  {more && <span className="hidden lg:inline">{more}</span>}
                </dt>
                <dd className="tnum text-[19px] font-semibold leading-none tracking-[-0.01em] lg:text-[26px]">{v}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      {/* ------------------------------- choices ------------------------------- */}
      <div ref={panel} className="min-h-0 bg-canvas [scrollbar-width:thin] lg:overflow-y-auto lg:border-l lg:border-hairline">
        <header className={cn('px-5 pb-1 pt-7 lg:px-10 lg:pb-2 lg:pt-11', only(0))}>
          <h1 className="text-[27px] font-semibold lg:text-[32px] leading-[1.1] tracking-[-0.02em] [text-wrap:balance]">{ALS_COPY.title}</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-ink-muted [text-wrap:pretty]">{ALS_COPY.subtitle}</p>
          <p className="mt-4 flex items-center gap-2 text-[13.5px] text-ink">
            <Truck className="h-4 w-4 shrink-0 text-ink-subtle" />
            In stock in California · {ship ? `Ships by ${ship}` : 'Ships in 1–2 business days'}
          </p>
          {tiers.length > 0 && (
            <p className="mt-2 flex items-center gap-2 text-[13.5px] text-ink">
              <PercentIcon className="h-4 w-4 shrink-0 text-ink-subtle" />
              Volume pricing: up to {Math.max(...tiers.map((t) => t.pct))}% off from {tiers[0].min} sections
            </p>
          )}
        </header>

        <Step title="Layout" hint="Pick a shape." className={only(0)}>
          <div className="grid grid-cols-2 gap-3">
            {SHAPES.map((s) => {
              const price = priceOf(buildOf(s.id)).reduce((t, r) => t + r.unit * r.p.qty, 0);
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={s.id === shape.id}
                  onClick={() => setShapeId(s.id)}
                  className={cn(opt(s.id === shape.id), 'flex h-[112px] flex-col justify-between p-4 text-left lg:h-[124px]')}
                >
                  <span className="flex h-12 items-center">
                    <ShapeDiagram shape={s.sizes[0]} name={s.name} finish="Black" className="pointer-events-none !h-full !w-auto [&_text]:hidden" />
                  </span>
                  <span>
                    <span className="block text-[15px] font-semibold">{s.name}</span>
                    <span className="tnum block text-[13px] text-ink-subtle">{sizeLabel(buildOf(s.id))} · {usd(price)}</span>
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              aria-pressed={custom}
              onClick={() => (custom ? undefined : hist.length ? setShapeId(CUSTOM.id) : buildFrom(size))}
              className={cn(opt(custom), 'col-span-2 flex items-center justify-between gap-4 p-4 text-left')}
            >
              <span>
                <span className="block text-[15px] font-semibold">Custom</span>
                <span className="tnum block text-[13px] text-ink-subtle">
                  {custom || hist.length ? `${sizeLabel(customShape)} · ${usd(priceOf(customShape).reduce((t, r) => t + r.unit * r.p.qty, 0))}` : 'Any shape: branch, extend, combine'}
                </span>
              </span>
              <span className="flex h-12 w-24 shrink-0 items-center justify-end">
                <ShapeDiagram shape={customShape} name="Custom" finish="Black" className="pointer-events-none !h-full !w-auto max-w-full [&_text]:hidden" />
              </span>
            </button>
          </div>
          <button type="button" onClick={() => quote('pricing')} className="mt-4 text-[13.5px] font-medium text-primary underline-offset-4 hover:underline">
            Curves or angles? Send us your plan
          </button>
        </Step>

        <Step title={custom ? 'Build' : 'Size'} hint={custom ? 'Any shape on a 2 ft grid.' : 'Any side, in 2 ft steps.'} className={only(1)}>
          {custom ? (
            <AlsBuilder grid={grid} finish={finish} onChange={edit} onUndo={undo} onReset={() => edit(fromShape(BUILDERS.line.make(8, 0)))} />
          ) : (
          <div className="divide-y divide-hairline rounded-xl border border-[#d2d2d7]">
            {BUILDERS[preset.id].sides.map((sd, i) => (
              <div key={sd.label} className="flex items-center justify-between gap-4 px-4 py-3.5">
                <span className="min-w-0">
                  <span className="block text-[15px] font-semibold">{sd.label}</span>
                  <span className="tnum block text-[13px] text-ink-subtle">{sideNote(sides[i], sd.arms)}</span>
                </span>
                <Stepper
                  value={`${sides[i]} ft`}
                  labels={[`Shorter ${sd.label.toLowerCase()}`, `Longer ${sd.label.toLowerCase()}`]}
                  less={sides[i] > sd.min ? () => setSide(i, sides[i] - sd.step) : undefined}
                  more={sides[i] + sd.step <= MAX_RUN ? () => setSide(i, sides[i] + sd.step) : undefined}
                />
              </div>
            ))}
          </div>
          )}
          <p className="tnum mt-3 flex items-baseline justify-between gap-4 text-[13.5px]">
            <span className="text-ink-subtle">{partsLine(size)}</span>
            <span className="shrink-0 font-medium">{usd(each)}</span>
          </p>
          <p className="mt-3 text-[12.5px] leading-relaxed text-ink-subtle">
            {custom ? 'Runs up to ' + MAX_RUN + ' ft each; straight joints use the coupler in the box. ' : 'We split every side into the fewest sections; straight joints use the coupler in the box. '}
            {!custom && (
              <button type="button" onClick={() => buildFrom(size)} className="font-medium text-primary underline-offset-4 hover:underline">
                Add a branch or change the shape →
              </button>
            )}
            {custom && (
              <button type="button" onClick={() => quote('pricing')} className="font-medium text-primary underline-offset-4 hover:underline">
                Bigger project? Send us your plan
              </button>
            )}
          </p>
        </Step>

        <Step title="Finish" hint="Connectors match." className={only(2)}>
          <div className="flex gap-4">
            {finishes.map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={f === finish}
                aria-label={f}
                onClick={() => setFinish(f)}
                className={cn(
                  'press grid h-[52px] w-[52px] place-items-center rounded-full ring-offset-2 transition-shadow',
                  f === finish ? 'ring-2 ring-primary' : 'ring-1 ring-black/10 hover:ring-black/30',
                )}
              >
                <span className="h-11 w-11 rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.08)]" style={{background: FINISH_SWATCH[f] ?? '#ccc'}} />
              </button>
            ))}
          </div>
          <p className="mt-3 text-[14px]">
            {finish} <span className="text-ink-subtle">· aluminum body, connectors in {finish.toLowerCase()}</span>
          </p>
        </Step>

        <Step title="Color temperature" hint="One per room." className={only(3)}>
          <div className="grid grid-cols-3 gap-3">
            {ccts.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={c === cct}
                onClick={() => setCct(c)}
                className={cn(opt(c === cct), 'flex flex-col items-center gap-2 px-2 py-4')}
              >
                <span className="h-7 w-7 rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.1)]" style={{background: CCT_SWATCH[c] ?? '#fff'}} />
                <span className="tnum text-[15px] font-semibold">{c}</span>
                <span className="text-[12.5px] capitalize text-ink-subtle">{ALS_COPY.cctNote[c] ?? ''} white</span>
              </button>
            ))}
          </div>
        </Step>

        <Step title="Quantity" hint="One layout per room." className={only(4)}>
          <div className="flex items-center gap-4">
            <Stepper
              value={String(qty)}
              labels={['One fewer layout', 'One more layout']}
              less={qty > 1 ? () => setQty((q) => Math.max(1, q - 1)) : undefined}
              more={qty < 99 ? () => setQty((q) => Math.min(99, q + 1)) : undefined}
            />
            <p className="tnum text-[13.5px] text-ink-subtle">
              {plural(qty, shape.name.toLowerCase().replace('-shape', '-shape layout'))} · {plural(sections, 'section')}
            </p>
          </div>

          {tiers.length > 0 && (
            <Ladder className="mt-6">
              <VolumePricing
                tiers={tiers}
                sections={sections}
                save={save}
                more={
                  next && {
                    layouts: Math.ceil(next.min / sectionsPer) - qty,
                    pct: next.pct,
                    go: () => setQty(Math.ceil(next.min / sectionsPer)),
                  }
                }
              />
            </Ladder>
          )}
        </Step>

        {/* summary */}
        <section className={cn('px-5 pb-10 pt-6 lg:px-10 lg:pb-12', only(5))}>
          <h2 className="text-[19px] font-semibold tracking-[-0.01em] lg:text-[21px]">
            Your ALS. <span className="text-ink-subtle">Every part, priced.</span>
          </h2>
          <ul className="mt-5 divide-y divide-hairline border-y border-hairline">
            {rows.map(({p, unit, v}) => (
              <li key={partKey(p)}>
                {/* Mouse: hover finds the part in 3D. Touch / keyboard: tap toggles. */}
                <button
                  type="button"
                  aria-pressed={hover === partKey(p)}
                  onPointerEnter={(e) => e.pointerType === 'mouse' && (setHover(partKey(p)), setView('3d'))}
                  onPointerLeave={(e) => e.pointerType === 'mouse' && setHover(null)}
                  onClick={(e) => {
                    if ((e.nativeEvent as PointerEvent).pointerType === 'mouse') return;
                    setView('3d');
                    setHover((h) => (h === partKey(p) ? null : partKey(p)));
                  }}
                  onBlur={() => setHover(null)}
                  className={cn(
                    'flex w-full items-center gap-3 py-3.5 text-left text-[14px] transition-colors hover:bg-parchment/60',
                    hover === partKey(p) && 'bg-parchment/60',
                  )}
                >
                {p.kind === 'connector' ? (
                  <ConnectorGlyph type={p.type} finish={finish} className="h-7 w-7 shrink-0" />
                ) : (
                  <PendantGlyph className="h-7 w-7 shrink-0" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="tnum">{p.qty * qty} ×</span> {partName(p)}
                  <span className="tnum block text-[12.5px] text-ink-subtle">
                    {p.kind === 'section' ? `${finish} · ${cct}` : finish} · {usd(unit)} each
                    {!v?.availableForSale && ' · Out of stock'}
                  </span>
                </span>
                <span className="tnum font-medium">{usd(unit * p.qty * qty)}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[12px] text-ink-subtle">
            <span className="hidden lg:inline">Hover</span>
            <span className="lg:hidden">Tap</span> a part to find it in the 3D view.
          </p>

          {live && tier && (
            <dl className="tnum mt-5 space-y-1.5 text-[14px]">
              <div className="flex justify-between">
                <dt className="text-ink-subtle">List price</dt>
                <dd>{usd(total)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-subtle">Volume pricing, {tier.pct}% off</dt>
                <dd>−{usd(save)}</dd>
              </div>
            </dl>
          )}
          <div className="mt-5 flex items-baseline justify-between">
            <span className="text-[15px] font-semibold">Total</span>
            <span className="tnum text-[26px] font-semibold tracking-[-0.01em]">{usd(payShown)}</span>
          </div>
          <p className="mt-1 text-[12.5px] text-ink-subtle">
            {plural(partsPer * qty, 'part')}
            {live && tier ? `, ${tier.pct}% volume pricing applied in the cart.` : ' at list price.'} Shipping is calculated at checkout.
          </p>
          {!live && tier && (
            <Mock className="mt-4">
              <p className="tnum text-[13px]">
                {sections} sections qualify for {tier.pct}% off. With volume pricing:{' '}
                <span className="font-semibold">{usd(total - save)}</span>
              </p>
            </Mock>
          )}

          <AddToCartButton lines={lines} disabled={!!missing} onClick={() => open('cart')} className="press mt-6 h-12 w-full rounded-md text-[15px] sm:w-full">
            {missing ? cta : `Add ${plural(partsPer * qty, 'part')} to cart`}
          </AddToCartButton>
          <button type="button" onClick={() => quote('pricing')} className={cn(QUOTE_BTN, 'mt-3 h-12 w-full')}>
            Get a quote for this layout
          </button>
          <p className="mt-3 text-[12.5px] leading-relaxed text-ink-subtle">
            Sold as separate parts, each on its own cart line. {ALS_COPY.mounting}
          </p>

          <div className="mt-8 space-y-3 rounded-lg bg-parchment p-5 text-[13.5px]">
            <p className="font-semibold">Need help?</p>
            <button type="button" onClick={() => quote('pricing')} className="block text-left text-primary underline-offset-4 hover:underline">
              Send a floor plan, get the parts list back
            </button>
            <button type="button" onClick={() => quote('install')} className="block text-left text-primary underline-offset-4 hover:underline">
              Installation in Los Angeles: get a quote
            </button>
            <p className="text-ink-subtle">
              Or call{' '}
              <a href={CONTACT.phoneHref} className="text-ink underline-offset-4 hover:underline">
                {CONTACT.phoneDisplay}
              </a>
            </p>
          </div>
        </section>

        {/* Right padding keeps Next clear of the Zoho chat bubble (bottom-right). */}
        <nav aria-label="Steps" className="flex items-center gap-3 pb-8 pl-5 pr-[76px] pt-1 lg:hidden">
          <button
            type="button"
            onClick={() => go(step - 1)}
            disabled={step === 0}
            className="press h-11 rounded-md border border-[#d2d2d7] px-5 text-[15px] font-medium disabled:invisible"
          >
            Back
          </button>
          <span className="tnum flex-1 text-center text-[13px] text-ink-subtle" aria-live="polite">
            {step + 1} of {STEPS.length}
          </span>
          {step < STEPS.length - 1 ? (
            <button type="button" onClick={() => go(step + 1)} className="press h-11 rounded-md bg-ink px-5 text-[15px] font-medium text-white">
              {step === STEPS.length - 2 ? 'Review' : 'Next'}
            </button>
          ) : (
            <span className="h-11 w-[84px]" aria-hidden />
          )}
        </nav>
      </div>

      {/* ------------------------------- buy bar ------------------------------- */}
      <div className="sticky bottom-0 z-30 flex min-h-[68px] items-center gap-3 border-t border-hairline bg-canvas/95 px-4 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:static lg:z-auto lg:col-span-2 lg:min-h-[76px] lg:gap-8 lg:px-8 lg:pb-0">
        <div className="min-w-0">
          <p className="truncate text-[15px] font-semibold">
            <span className="tnum text-[18px] lg:hidden">{usd(payShown)}</span>
            <span className="hidden lg:inline">{summary}</span>
          </p>
          <p className="tnum truncate text-[12.5px] text-ink-subtle lg:text-[13px]">
            <span className="lg:hidden">
              {summary} · {finish}
              {live && tier && ` · ${tier.pct}% off`}
            </span>
            <span className="hidden lg:inline">
              {finish} · {cct} {ALS_COPY.cctNote[cct] ?? ''} white · {plural(partsPer * qty, 'part')}
              {live && tier && ` · ${tier.pct}% volume pricing`}
            </span>
          </p>
        </div>
        <p className="ml-auto hidden items-center gap-2 text-[13px] text-ink-muted xl:flex">
          <Truck className="h-4 w-4 text-ink-subtle" />
          {ship ? `In stock in California. Ships by ${ship}.` : 'In stock in California. Ships in 1–2 business days.'}
        </p>
        <div className="ml-auto flex items-center gap-2 lg:gap-4 xl:ml-0">
          {live && tier && <s className="tnum hidden text-[15px] text-ink-subtle lg:inline">{usd(total)}</s>}
          <span className="tnum hidden text-[24px] font-semibold tracking-[-0.01em] lg:inline">{usd(payShown)}</span>
          <button type="button" onClick={() => quote('pricing')} className={cn(QUOTE_BTN, 'h-11 whitespace-nowrap px-3.5 text-[14px] lg:px-6 lg:text-[15px]')}>
            Get a quote
          </button>
          <AddToCartButton lines={lines} disabled={!!missing} onClick={() => open('cart')} className="press h-11 w-auto shrink-0 whitespace-nowrap rounded-md px-3.5 text-[14px] lg:min-w-[168px] lg:px-7 lg:text-[15px]">
            {cta}
          </AddToCartButton>
        </div>
      </div>
    </section>
  );
}

/* ---------------------------------- atoms ---------------------------------- */
const QUOTE_BTN =
  'press shrink-0 rounded-md border border-ink bg-canvas font-medium text-ink transition-colors hover:bg-ink hover:text-white';
const opt = (on: boolean) =>
  cn(
    'press rounded-xl border bg-canvas transition-[border-color,box-shadow] duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
    on ? 'border-transparent shadow-[inset_0_0_0_2px_var(--primary)]' : 'border-[#d2d2d7] hover:border-[#86868b]',
  );

function Step({title, hint, className, children}: {title: string; hint: string; className?: string; children: React.ReactNode}) {
  return (
    <section className={cn('px-5 py-7 lg:px-10 lg:py-8', className)}>
      <h2 className="text-[19px] font-semibold tracking-[-0.01em] lg:text-[21px]">
        {title}. <span className="text-ink-subtle">{hint}</span>
      </h2>
      <div className="mt-5">{children}</div>
    </section>
  );
}

const Plain = ({children, className}: {children: React.ReactNode; className?: string}) => <div className={className}>{children}</div>;


/**
 * Lights on/off as a US Decora rocker (owner 2026-11-19: "американский
 * стандарт"), on a white card so it reads as a control on either stage:
 * the paddle is pressed in at the top when on; a locator dot glows when off.
 */
function Rocker({on, onToggle}: {on: boolean; onToggle: () => void}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label="Lights"
      onClick={onToggle}
      className="press absolute right-3 top-3 flex items-center gap-2.5 rounded-xl bg-white py-1.5 pl-1.5 pr-3.5 text-ink shadow-[0_6px_20px_rgb(0_0_0/0.28),0_0_0_1px_rgb(0_0_0/0.06)] transition-shadow hover:shadow-[0_8px_24px_rgb(0_0_0/0.34),0_0_0_1px_rgb(0_0_0/0.1)] lg:right-6 lg:top-6 lg:gap-3 lg:pr-4"
    >
      {/* wall plate: two screws, the paddle between them */}
      <span className="relative block h-[46px] w-[30px] rounded-[4px] bg-[#f4f3ef] shadow-[inset_0_0_0_1px_rgb(0_0_0/0.16)] lg:h-[52px] lg:w-[34px]">
        <span className="absolute left-1/2 top-[3px] h-[3px] w-[3px] -translate-x-1/2 rounded-full bg-[#b9b6ad]" />
        <span className="absolute bottom-[3px] left-1/2 h-[3px] w-[3px] -translate-x-1/2 rounded-full bg-[#b9b6ad]" />
        <span
          className="absolute inset-x-[5px] inset-y-[8px] rounded-[2px] shadow-[inset_0_0_0_1px_rgb(0_0_0/0.14)] transition-[transform,background] duration-150"
          style={{
            transform: `perspective(50px) rotateX(${on ? 14 : -14}deg)`,
            // The pressed half sits in shadow, the raised half catches the light.
            background: on
              ? 'linear-gradient(to bottom, #b8b4aa 0%, #d8d5cd 47%, #ffffff 53%, #ecebe6 100%)'
              : 'linear-gradient(to bottom, #ecebe6 0%, #ffffff 47%, #d8d5cd 53%, #b8b4aa 100%)',
          }}
        >
          {!on && <span className="absolute bottom-[3px] left-1/2 h-[3px] w-[6px] -translate-x-1/2 rounded-full bg-[#ff9f2e] shadow-[0_0_4px_#ff9f2e]" />}
        </span>
      </span>
      <span className="text-left leading-tight">
        <span className="block text-[10.5px] font-medium uppercase tracking-[0.08em] text-ink-subtle">Lights</span>
        <span className="flex items-center gap-1.5 text-[15px] font-semibold">
          <span className={cn('h-2 w-2 rounded-full transition-colors', on ? 'bg-primary' : 'bg-black/20')} />
          {on ? 'On' : 'Off'}
        </span>
      </span>
    </button>
  );
}

/** Steps along the section count: where this order sits, what's next. */
function VolumePricing({
  tiers,
  sections,
  save,
  more,
}: {
  tiers: Tier[];
  sections: number;
  save: number;
  more: {layouts: number; pct: number; go: () => void} | null;
}) {
  const cols = [{min: 1, pct: 0}, ...tiers];
  let i = 0;
  while (i + 1 < cols.length && sections >= cols[i + 1].min) i++;
  const to = cols[i + 1]?.min;
  // Equal columns per step; the fill runs through the current one.
  const fill = to ? (i + (sections - cols[i].min) / (to - cols[i].min)) / cols.length : 1;
  const cur = cols[i];
  return (
    <div className="rounded-xl bg-parchment p-4 lg:p-5">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[15px] font-semibold">Volume pricing</p>
        <p className="tnum text-[13.5px] font-semibold text-primary">
          {cur.pct ? `You save ${usd(save)}` : `Up to ${Math.max(...tiers.map((t) => t.pct))}% off`}
        </p>
      </div>
      <p className="tnum mt-1 text-[13px] text-ink-muted">
        {plural(sections, 'section')} in this order ·{' '}
        {cur.pct ? `${cur.pct}% off every section and connector` : `list price; ${tiers[0].pct}% off from ${tiers[0].min}`}
      </p>

      <div className="relative mt-5 h-1.5 rounded-full bg-black/10" aria-hidden>
        <div className="absolute inset-y-0 left-0 rounded-full bg-primary transition-[width] duration-500" style={{width: `${fill * 100}%`, transitionTimingFunction: 'var(--ease-out)'}} />
        {cols.slice(1).map((c, k) => (
          <span
            key={c.min}
            className={cn('absolute top-1/2 h-3 w-[2px] -translate-y-1/2 rounded-full', k < i ? 'bg-primary' : 'bg-black/20')}
            style={{left: `${((k + 1) / cols.length) * 100}%`}}
          />
        ))}
      </div>
      <ol className="mt-2.5 grid" style={{gridTemplateColumns: `repeat(${cols.length}, minmax(0, 1fr))`}}>
        {cols.map((c, k) => (
          <li key={c.min} aria-current={k === i ? 'step' : undefined} className={cn('tnum', k === i ? 'text-primary' : 'text-ink-subtle')}>
            <span className={cn('block text-[13px]', k === i ? 'font-semibold' : 'font-medium text-ink')}>{c.pct ? `${c.pct}%` : 'List'}</span>
            <span className="block text-[11.5px]">{c.min}+</span>
          </li>
        ))}
      </ol>

      {more && (
        <button
          type="button"
          onClick={more.go}
          className="press mt-4 inline-flex h-9 items-center rounded-full bg-white px-4 text-[13.5px] font-medium text-primary shadow-[0_0_0_1px_rgb(0_0_0/0.08)] hover:shadow-[0_0_0_1px_var(--primary)]"
        >
          Add {plural(more.layouts, 'layout')} for {more.pct}% off
        </button>
      )}
      <p className="mt-3 text-[12px] leading-relaxed text-ink-subtle">
        Counts every ALS section in your cart, any length or color. Connectors get the same rate. Applied automatically in the cart.
      </p>
    </div>
  );
}

type IP = {className?: string};
const PercentIcon = ({className}: IP) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" className={className} aria-hidden><circle cx="12" cy="12" r="9" /><path d="M9 15l6-6" /><circle cx="9.3" cy="9.3" r="0.9" fill="currentColor" /><circle cx="14.7" cy="14.7" r="0.9" fill="currentColor" /></svg>;
const Truck = ({className}: IP) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden><path d="M3 6h11v10H3zM14 9h4l3 3.5V16h-7" /><circle cx="7" cy="17.5" r="1.6" /><circle cx="17" cy="17.5" r="1.6" /></svg>;
