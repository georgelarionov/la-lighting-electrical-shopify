import {useEffect, useMemo, useRef, useState} from 'react';
import {Link} from 'react-router';
import {Image} from '@shopify/hydrogen';
import {AddToCartButton} from '~/components/AddToCartButton';
import {useAside} from '~/components/Aside';
import {Lightbulb, LightbulbOff, PencilRuler} from 'lucide-react';
import {b2bPrice, useB2B} from '~/lib/b2b';
import {useAlsCartSections} from '~/lib/useAlsCartSections';
import {cn} from '~/lib/utils';
import {
  ALS_COPY,
  ALS_HANDLE,
  BUILDERS,
  MAX_RUN,
  OUTPUT,
  SHAPES,
  VARIANT_FRAME,
  clampSide,
  partsOf,
  sizeLabel,
  split,
  totalFt,
  type Part,
  type ShapeSize,
} from '~/lib/als';
import {bulkUnit, nextTier, tierFor, type Tier} from '~/lib/bulk';
import {
  ConnectorGlyph,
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

export type Photo = {
  url: string;
  altText?: string | null;
  width?: number | null;
  height?: number | null;
};
/** `custom` = the encoded grid (app/lib/als-grid.ts) when shape is "custom". */
export type DesignInit = {
  shape: string;
  dims: number[];
  custom: string | null;
  finish: string;
  cct: string;
  qty: number;
};
const CUSTOM = {id: 'custom', name: 'Custom'};

type View = '3d' | 'plan' | 'profile';
/** Phone: one step per screen (owner call 2026-11-19). Desktop shows them all. */
const STEPS = [
  'Layout',
  'Size',
  'Finish',
  'Color temperature',
  'Quantity',
  'Review',
];
const num = (s: string) => Number(s.replace(/[^\d.]/g, ''));
const partKey = (p: Part) =>
  p.kind === 'section' ? `section-${p.size}` : `connector-${p.type}`;
const partName = (p: Part) =>
  p.kind === 'section' ? `ALS section, ${p.size}` : `${p.type} connector`;
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
/** How one side is built: "8 + 2 ft", or per arm for the T's bar. */
function sideNote(ft: number, arms?: boolean) {
  const pcs = split(arms ? ft / 2 : ft);
  const run =
    pcs.length > 1
      ? `${pcs.join(' + ')} ft, joined in line`
      : `One ${pcs[0]} ft section`;
  return arms ? `Two arms · ${pcs.join(' + ')} ft each` : run;
}

export function AlsDesign({
  parts,
  photos,
  initial,
  tiers,
}: {
  parts: AlsParts;
  photos: Record<number, Photo>;
  initial: DesignInit;
  tiers: Tier[];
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
  const [step, setStep] = useState(initial.shape === CUSTOM.id ? 1 : 0);
  const [hover, setHover] = useState<string | null>(null);

  const custom = shapeId === CUSTOM.id;
  const preset = SHAPES.find((s) => s.id === shapeId) ?? SHAPES[0];
  const shape = custom ? CUSTOM : preset;
  // Sides carry over between shapes (10 × 6 rectangle → 10 × 6 L), clamped to each shape's steps.
  const sidesOf = (id: string) =>
    BUILDERS[id].sides.map((s, i) =>
      clampSide(dims[i] ?? BUILDERS[id].def[i], s),
    );
  const sides = sidesOf(preset.id);

  // Custom: any shape on the 2 ft grid, with undo.
  const [grid, setGrid] = useState<Grid>(
    () => decode(initial.custom) ?? fromShape(BUILDERS.line.make(8, 0)),
  );
  const [savedCustom, setSavedCustom] = useState(!!initial.custom);
  const [hist, setHist] = useState<Grid[]>([]);
  const edit = (g: Grid) => {
    setSavedCustom(true);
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
  const [length, width = 0] = sides;
  const presetShape = useMemo(
    () => BUILDERS[preset.id].make(length, width),
    [preset.id, length, width],
  );
  const size = custom ? customShape : presetShape;
  const setSide = (i: number, ft: number) =>
    setDims((d) => {
      const n = [...d];
      n[i] = clampSide(ft, BUILDERS[preset.id].sides[i]);
      return n;
    });

  // Live option values, so a new finish or CCT in Shopify shows up here.
  const values = (name: string) => [
    ...new Set(
      parts.sections.flatMap((v) =>
        v.selectedOptions.filter((o) => o.name === name).map((o) => o.value),
      ),
    ),
  ];
  const finishes = values('Body Color');
  const ccts = values('Color Temperature').sort();

  // Only sections advance the cart's ALS tier. The best per-variant rate
  // applies to both sections and connectors, matching checkout rounding.
  const b2b = useB2B();
  const inCart = useAlsCartSections();
  const list = partsOf(size);
  const count = (kind: Part['kind']) =>
    list.reduce((t, p) => t + (p.kind === kind ? p.qty : 0), 0);
  const sectionsPer = count('section');
  const sections = sectionsPer * qty;
  const connectors = count('connector') * qty;
  const tier = tierFor(inCart + sections, tiers);
  const next = nextTier(inCart + sections, tiers);
  const rows = list.map((p) => {
    const v =
      p.kind === 'section'
        ? sectionVariant(parts, p.size, finish, cct)
        : connectorVariant(parts, p.type, finish);
    const retail = Number(v?.price.amount ?? 0);
    const trade = b2bPrice(retail, v?.b2bPrices?.value, b2b);
    const unit = Math.min(trade, tier ? bulkUnit(retail, tier.pct) : retail);
    return {p, v, retail, unit, n: p.qty * qty};
  });
  const missing = rows.find(({v}) => !v?.availableForSale);
  const totalFor = (key: 'retail' | 'unit') =>
    rows.reduce((sum, row) => sum + Math.round(row[key] * 100) * row.n, 0) /
    100;
  const total = totalFor('retail');
  const pay = totalFor('unit');
  const lines = missing
    ? []
    : rows.map((r) => ({merchandiseId: r.v!.id, quantity: r.n}));

  const stats = useMemo(() => {
    const secs = partsOf(size).filter(
      (p): p is Extract<Part, {kind: 'section'}> => p.kind === 'section',
    );
    return {
      lm: secs.reduce((t, p) => t + num(OUTPUT[p.size].lm) * p.qty, 0),
      w: secs.reduce((t, p) => t + num(OUTPUT[p.size].w) * p.qty, 0),
      // Sections plus 0.5 ft per connector.
      ft: totalFt(size),
    };
  }, [size]);
  // Parts are ordered longest first. The old macro frames crop the housing.
  const section = list.find((part) => part.kind === 'section');
  const profile = section && photos[VARIANT_FRAME[`${section.size}|${finish}`]];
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
  useEffect(() => {
    document.documentElement.toggleAttribute('data-buybar', true);
    // Wheel over the stage scrolls the choices (Tesla), until they end.
    const el = stage.current;
    const onWheel = (e: WheelEvent) => {
      const p = panel.current;
      if (!p || e.ctrlKey || window.innerWidth < 1024) return;
      const down =
        e.deltaY > 0 && p.scrollTop + p.clientHeight < p.scrollHeight - 1;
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
    const where: Record<string, string> = custom
      ? {c: encode(grid)}
      : {size: sides.join('x'), a: String(a), ...(b ? {b: String(b)} : {})};
    u.search = new URLSearchParams({
      shape: shape.id,
      ...where,
      finish,
      cct,
      qty: String(qty),
    }).toString();
    window.history.replaceState(window.history.state, '', u);
  }, [shape.id, custom, grid, sides.join(), finish, cct, qty]); // eslint-disable-line react-hooks/exhaustive-deps

  // Phone wizard: a new step starts at the top of the configurator.
  const go = (n: number) => {
    setStep(n);
    setHover(null);
    requestAnimationFrame(() => {
      const rail = panel.current;
      const heading = rail?.querySelector<HTMLElement>(`[data-step="${n}"] h2`);
      if (!rail || !heading) return;
      const top =
        window.innerWidth < 1024
          ? 0
          : rail.scrollTop +
            heading.getBoundingClientRect().top -
            rail.getBoundingClientRect().top -
            16;
      rail.scrollTo(0, top);
      heading.focus({preventScroll: true});
    });
    if (root.current && root.current.getBoundingClientRect().top < 0)
      root.current.scrollIntoView({block: 'start'});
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
        missing
          ? 'Confirm availability and price'
          : `Estimate: ${usd(pay)}${pay < total ? ` (list ${usd(total)})` : ''}`,
      ].join('\n'),
    });

  const summary = `${qty > 1 ? `${qty} × ` : ''}${shape.name}, ${sizeLabel(size)}`;
  const breakdown = [
    plural(sections, 'section'),
    connectors && plural(connectors, 'connector'),
  ]
    .filter(Boolean)
    .join(' · ');
  const group = (i: number, children: React.ReactNode) => (
    <section key={i} data-step={i} className={cn('als-step', only(i))}>
      <h2
        tabIndex={-1}
        className="type-lead mb-3 flex items-baseline gap-3 font-medium outline-none"
      >
        <span className="type-caption text-ink-subtle tabular-nums">
          <span className="lg:hidden">
            {i + 1} / {STEPS.length}
          </span>
          <span className="max-lg:hidden">0{i + 1}</span>
        </span>
        {i === 1 && custom ? 'Draw your layout' : STEPS[i]}
      </h2>
      {children}
    </section>
  );
  const startCustom = () => {
    if (savedCustom) setShapeId(CUSTOM.id);
    else if (!custom) buildFrom(size);
    go(1);
    setView('3d');
  };

  return (
    <section
      ref={root}
      data-als-design
      data-grid={custom && step === 1}
      data-review={step === 5}
      className="als-design"
    >
      <div
        ref={stage}
        className={cn(
          'relative isolate overflow-hidden rounded-lg bg-tile',
          dark && 'text-white',
        )}
      >
        <div
          aria-hidden={shown !== '3d'}
          className={cn('absolute inset-0', shown !== '3d' && 'invisible')}
        >
          <div
            aria-hidden
            className={cn(
              'als-lightbox absolute inset-0 motion-safe:transition-opacity motion-safe:duration-200',
              !dark && 'opacity-0',
            )}
          />
          <AlsStage
            className="absolute inset-0 cursor-grab rounded-sm active:cursor-grabbing"
            shape={size}
            shapeKey={custom ? encode(grid) : shape.id + size.label}
            finish={finish}
            cct={cct}
            lit={lit}
            mix={mix}
            highlight={hover}
          />
        </div>
        {shown === 'plan' && (
          <figure
            key={custom ? encode(grid) : summary}
            className="absolute inset-x-8 top-14 bottom-20 flex items-center justify-center motion-safe:animate-enter lg:inset-x-16 lg:top-24 lg:bottom-32"
          >
            <ShapeDiagram
              shape={size}
              name={shape.name}
              finish={finish}
              className="h-full max-h-full w-full max-w-2xl"
            />
          </figure>
        )}
        {shown === 'profile' && profile && (
          <figure
            key={profile.url}
            className="absolute inset-x-3 top-14 bottom-20 motion-safe:animate-enter lg:top-20 lg:bottom-28"
          >
            <Image
              data={profile}
              sizes="(min-width: 1024px) 65vw, 100vw"
              className="h-full w-full object-contain mix-blend-luminosity"
              alt={`ALS ${section?.size} section, ${finish.toLowerCase()} finish`}
            />
          </figure>
        )}
        <div className="absolute inset-x-3 top-1 flex items-center justify-between lg:inset-x-7 lg:top-4">
          <div
            role="group"
            aria-label="Layout view"
            className="flex gap-2 lg:gap-4"
          >
            {views.map(([v, label]) => (
              <button
                key={v}
                type="button"
                aria-pressed={v === shown}
                onClick={() => setView(v)}
                className="press type-caption-strong min-h-11 min-w-11 opacity-70 hover:opacity-100 aria-pressed:underline aria-pressed:decoration-2 aria-pressed:underline-offset-8 aria-pressed:opacity-100"
              >
                {label}
              </button>
            ))}
          </div>
          {shown === '3d' && (
            <button
              type="button"
              aria-label="Light"
              aria-pressed={lit}
              onClick={() => setLit((v) => !v)}
              className="press type-caption-strong flex min-h-11 items-center gap-2 px-1 hover:opacity-80"
            >
              {lit ? <Lightbulb size={18} /> : <LightbulbOff size={18} />}
              Lights {lit ? 'on' : 'off'}
            </button>
          )}
        </div>
        {dark && (
          <label className="type-fine absolute top-1/2 right-0 flex -translate-y-1/2 flex-col items-center gap-2 tabular-nums lg:right-4">
            <span>Up</span>
            <input
              type="range"
              aria-label="Light distribution"
              min={0}
              max={100}
              step={5}
              value={mix * 100}
              aria-valuetext={`${mix * 100}% up`}
              onChange={(e) => setMix(e.target.valueAsNumber / 100)}
              className="als-vrange h-20 w-11 lg:h-32"
            />
            <span>Down</span>
          </label>
        )}
        <dl
          className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center gap-6 tabular-nums lg:bottom-7 lg:gap-16"
          aria-label="Per layout"
        >
          {[
            [`${stats.ft} ft`, 'Total length'],
            [`${stats.lm.toLocaleString('en-US')} lm`, 'Light output'],
            [`${stats.w} W`, 'Power'],
          ].map(([value, label]) => (
            <div key={label} className="flex flex-col-reverse items-center">
              <dt className="type-fine opacity-75">{label}</dt>
              <dd className="type-body-strong lg:text-lead">{value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div
        ref={panel}
        role="region"
        aria-label="Layout options"
        className="als-options"
      >
        <div
          className={cn(
            'mb-3 flex flex-wrap items-center justify-between gap-x-3',
            step > 0 && 'max-lg:contents',
          )}
        >
          <h1
            className={cn(
              'als-name type-display-sm',
              step > 0 && 'max-lg:sr-only',
            )}
          >
            ALS 3D builder
          </h1>
          <Link
            to={`/products/${ALS_HANDLE}`}
            prefetch="intent"
            className={cn('link-line', step > 0 && 'max-lg:hidden')}
          >
            Product details
          </Link>
        </div>
        {group(
          0,
          <>
            <div
              className="grid grid-cols-4 gap-2"
              role="group"
              aria-label="Shape"
            >
              {SHAPES.map((s) => (
                <button
                  type="button"
                  key={s.id}
                  aria-pressed={s.id === shape.id}
                  aria-label={s.name}
                  className="als-option press type-fine flex-col gap-2 py-3"
                  onClick={() => setShapeId(s.id)}
                >
                  <svg
                    viewBox="0 0 48 32"
                    className="h-8 w-12"
                    stroke="currentColor"
                    fill="none"
                    strokeWidth="2"
                    aria-hidden
                  >
                    <path
                      d={
                        (
                          {
                            rectangle: 'M6 6h36v20H6z',
                            l: 'M8 4v22h32',
                            t: 'M6 6h36M24 6v22',
                            line: 'M5 16h38',
                          } as Record<string, string>
                        )[s.id]
                      }
                    />
                  </svg>
                  {s.name}
                </button>
              ))}
            </div>
            <button
              type="button"
              aria-pressed={custom}
              onClick={startCustom}
              className="press type-caption-strong mt-2 flex min-h-11 items-center gap-2 hover:underline aria-pressed:underline underline-offset-4"
            >
              <PencilRuler size={16} />
              {custom
                ? 'Edit custom layout'
                : savedCustom
                  ? 'Resume custom layout'
                  : 'Draw a custom layout'}
            </button>
          </>,
        )}
        {group(
          1,
          custom ? (
            <AlsBuilder
              grid={grid}
              finish={finish}
              onChange={edit}
              onUndo={undo}
              onReset={() => edit(fromShape(BUILDERS.line.make(8, 0)))}
            />
          ) : (
            <div className="space-y-4">
              {BUILDERS[preset.id].sides.map((sd, i) => (
                <div
                  key={sd.label}
                  className="flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="type-body-strong">{sd.label}</p>
                    <p className="type-fine text-ink-subtle">
                      {preset.id === 'rectangle'
                        ? `${split(sides[i]).join(' + ')} ft per side`
                        : sideNote(sides[i], sd.arms)}
                    </p>
                  </div>
                  <Stepper
                    value={`${sides[i]} ft`}
                    labels={[
                      `Decrease ${sd.label.toLowerCase()}`,
                      `Increase ${sd.label.toLowerCase()}`,
                    ]}
                    less={
                      sides[i] > sd.min
                        ? () => setSide(i, sides[i] - sd.step)
                        : undefined
                    }
                    more={
                      sides[i] < MAX_RUN
                        ? () => setSide(i, sides[i] + sd.step)
                        : undefined
                    }
                  />
                </div>
              ))}
              <p className="type-caption text-ink-subtle">
                We calculate the fewest sections and add the required
                connectors. Each connector adds 0.5 ft to the run.
              </p>
            </div>
          ),
        )}
        {group(
          2,
          <div className="flex gap-3">
            {finishes.map((f) => (
              <button
                type="button"
                key={f}
                aria-pressed={finish === f}
                onClick={() => setFinish(f)}
                className="als-option press type-caption flex-1 gap-3 py-3"
              >
                <span
                  aria-hidden
                  className={cn(
                    'size-6 rounded-full border border-hairline',
                    f === 'Black' ? 'bg-ink' : 'bg-canvas',
                  )}
                />
                {f}
              </button>
            ))}
          </div>,
        )}
        {group(
          3,
          <div className="flex gap-2">
            {ccts.map((c) => (
              <button
                type="button"
                key={c}
                aria-pressed={cct === c}
                onClick={() => setCct(c)}
                className="als-option press type-caption-strong flex-1 flex-col py-3 tabular-nums"
              >
                {c}
                <span className="type-fine text-ink-subtle capitalize">
                  {ALS_COPY.cctNote[c]}
                </span>
              </button>
            ))}
          </div>,
        )}
        {group(
          4,
          <>
            <div className="flex items-center justify-between">
              <div>
                <p className="type-body-strong">Complete layouts</p>
                <p className="type-fine text-ink-subtle">{breakdown}</p>
              </div>
              <Stepper
                value={String(qty)}
                labels={['Remove a layout', 'Add a layout']}
                less={qty > 1 ? () => setQty(qty - 1) : undefined}
                more={qty < 99 ? () => setQty(qty + 1) : undefined}
              />
            </div>
            {!!tiers.length && (
              <details className="type-caption mt-3">
                <summary className="min-h-11 cursor-pointer py-3 font-medium">
                  ALS volume pricing
                </summary>
                <p className="mb-2 text-ink-muted">
                  Your {sections + inCart} ALS sections
                  {inCart ? ` (including ${inCart} in your cart)` : ''} set the
                  discount for both sections and connectors.{' '}
                  {b2b && 'We apply the lower price per part.'}
                </p>
                {tiers.map((t) => (
                  <p
                    key={t.min}
                    className={cn(
                      'flex justify-between py-1 tabular-nums text-ink-subtle',
                      t === tier && 'font-medium text-ink',
                    )}
                  >
                    <span>
                      {t.min}+ sections {t === tier && '· Current tier'}
                    </span>
                    <span>{t.pct}% off</span>
                  </p>
                ))}
                {next && next.min - inCart <= sectionsPer * 99 && (
                  <button
                    type="button"
                    onClick={() =>
                      setQty(Math.ceil((next.min - inCart) / sectionsPer))
                    }
                    className="link-line"
                  >
                    Set{' '}
                    {plural(
                      Math.ceil((next.min - inCart) / sectionsPer),
                      'layout',
                    )}{' '}
                    for the {next.pct}% tier
                  </button>
                )}
              </details>
            )}
          </>,
        )}
        {group(
          5,
          <>
            {tier && (
              <p className="type-caption mb-3 text-ink-muted">
                Check the volume discount in your cart before checkout.
              </p>
            )}
            <p className="type-caption text-ink-muted">
              {summary} · {finish} · {cct}
            </p>
            <ul className="mt-3 divide-y divide-hairline">
              {rows.map(({p, v, unit, n}) => {
                const k = partKey(p);
                return (
                  <li key={k}>
                    <button
                      type="button"
                      onMouseEnter={() => setHover(k)}
                      onMouseLeave={() => setHover(null)}
                      onFocus={() => setHover(k)}
                      onBlur={() => setHover(null)}
                      onClick={() => {
                        setView('3d');
                        setHover(k);
                      }}
                      aria-label={`Highlight ${partName(p)}, quantity ${n}, ${usd(unit)} each`}
                      className="press type-caption flex min-h-12 w-full items-center gap-2 py-2 text-left tabular-nums hover:bg-parchment"
                    >
                      {p.kind === 'section' ? (
                        <PendantGlyph className="size-5" />
                      ) : (
                        <ConnectorGlyph type={p.type} className="size-5" />
                      )}
                      <span>
                        {n} × {partName(p)}
                      </span>
                      <span className="ml-auto">
                        {v?.availableForSale
                          ? usd((Math.round(unit * 100) * n) / 100)
                          : 'Unavailable'}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <button
              type="button"
              className="link-line mt-2"
              onClick={() => quote('install')}
            >
              Request an installation quote
            </button>
          </>,
        )}
      </div>

      <div className="als-buy">
        <div className="min-w-0 max-lg:hidden">
          <p className="type-body-strong truncate">
            {summary} · {finish} · {cct}
          </p>
          <p className="type-caption text-ink-muted">{breakdown}</p>
        </div>
        <div
          aria-live="polite"
          aria-atomic="true"
          className="min-w-0 tabular-nums lg:ml-auto lg:text-right"
        >
          <p
            key={pay}
            className="type-tagline font-medium motion-safe:animate-enter"
          >
            {missing ? 'Unavailable' : usd(pay)}
            {!missing && pay < total && (
              <span className="type-fine ml-1 text-ink-muted">est.</span>
            )}
          </p>
          {missing ? (
            <p role="alert" className="type-fine">
              {partName(missing.p)} is unavailable
            </p>
          ) : pay < total ? (
            <p className="type-fine text-ink-muted">
              <s>{usd(total)}</s>
              <span>{b2b ? ' · Best rate' : ` · ${tier?.pct}% ALS tier`}</span>
            </p>
          ) : (
            <p className="type-fine text-ink-muted lg:hidden">{breakdown}</p>
          )}
        </div>
        <button
          type="button"
          onClick={() => quote('pricing')}
          className={cn(
            'button-secondary h-12 whitespace-nowrap',
            step !== 5 && 'max-lg:hidden',
          )}
        >
          Get a quote
        </button>
        <div className={cn('lg:max-w-56', step !== 5 && 'max-lg:hidden')}>
          <AddToCartButton
            lines={lines}
            disabled={!!missing}
            onClick={() => open('cart')}
            className="w-full whitespace-nowrap px-3 type-caption-strong lg:min-w-40"
          >
            Add to cart
          </AddToCartButton>
        </div>
        <nav
          aria-label="Design steps"
          className="ml-auto flex shrink-0 items-center gap-1 lg:hidden"
        >
          {step > 0 && (
            <button
              type="button"
              aria-label={`Back to ${STEPS[step - 1]}`}
              onClick={() => go(step - 1)}
              className="press type-caption-strong grid min-h-11 min-w-11 place-items-center hover:underline"
            >
              Back
            </button>
          )}
          {step < 5 && (
            <button
              type="button"
              className="button-primary h-12 max-sm:px-3"
              onClick={() => go(step + 1)}
            >
              {step === 4 ? 'Review' : 'Next'}
            </button>
          )}
        </nav>
      </div>
    </section>
  );
}
