import {Link} from 'react-router';
import {Minus, Plus, RectangleHorizontal} from 'lucide-react';
import {cn, responsive} from '~/lib/utils';
import {
  CONNECTOR_FT,
  CONNECTORS,
  hasArm,
  partsOf,
  sizeLabel,
  spread,
  type ConnectorType,
  type ShapeSize,
} from '~/lib/als';
import rectangle from '~/assets/home/als-band-sq.jpg?url';
import tee from '~/assets/home/als-t-slide.jpg?url';

/* ------------------------------- data types ------------------------------- */
export type PartVariant = {
  id: string;
  b2bPrices?: {value: string} | null;
  availableForSale: boolean;
  price: {amount: string; currencyCode: string};
  selectedOptions: ReadonlyArray<{name: string; value: string}>;
};
export type AlsParts = {
  sections: ReadonlyArray<PartVariant>;
  connectors: Partial<Record<ConnectorType, ReadonlyArray<PartVariant>>>;
};

const opt = (v: PartVariant, name: string) =>
  v.selectedOptions.find((o) => o.name === name)?.value;

export function sectionVariant(
  parts: AlsParts,
  size: string,
  finish: string,
  cct: string,
) {
  return parts.sections.find(
    (v) =>
      opt(v, 'Size') === size &&
      opt(v, 'Body Color') === finish &&
      opt(v, 'Color Temperature') === cct,
  );
}
export function connectorVariant(
  parts: AlsParts,
  type: ConnectorType,
  finish: string,
) {
  return parts.connectors[type]?.find((v) =>
    v.selectedOptions.some((o) => o.value === finish),
  );
}
export const usd = (n: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: n % 1 === 0 ? 0 : 2,
  }).format(n);

/** − value + ; a missing handler disables that side. */
export function Stepper({
  value,
  labels,
  less,
  more,
}: {
  value: string;
  labels: [string, string];
  less?: () => void;
  more?: () => void;
}) {
  return (
    <div className="flex h-12 shrink-0 items-center rounded-sm border border-border">
      <button
        type="button"
        aria-label={labels[0]}
        disabled={!less}
        onClick={less}
        className="press grid h-11 w-11 place-items-center rounded-sm text-ink enabled:hover:bg-tile disabled:cursor-not-allowed disabled:opacity-35"
      >
        <Minus className="h-4 w-4" />
      </button>
      <span
        className="type-body-strong min-w-9 px-1 text-center tabular-nums"
        aria-live="polite"
      >
        {value}
      </span>
      <button
        type="button"
        aria-label={labels[1]}
        disabled={!more}
        onClick={more}
        className="press grid h-11 w-11 place-items-center rounded-sm text-ink enabled:hover:bg-tile disabled:cursor-not-allowed disabled:opacity-35"
      >
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}

/** Ceiling, two drops, the bar — "it hangs", in 16 px. */
export function PendantGlyph({className}: {className?: string}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      className={className}
      aria-hidden
    >
      <path d="M2 4h20" />
      <path d="M7 4v10M17 4v10" strokeWidth="1.1" />
      <rect
        x="4"
        y="14"
        width="16"
        height="3.5"
        rx="0.6"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  );
}

const ARMS: Record<ConnectorType, Array<[number, number]>> = {
  L: [
    [1, 0],
    [0, 1],
  ],
  T: [
    [-1, 0],
    [1, 0],
    [0, 1],
  ],
  X: [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ],
  Y: [
    [-0.71, -0.71],
    [0.71, -0.71],
    [0, 1],
  ],
};
export function ConnectorGlyph({
  type,
  finish = 'Black',
  className,
}: {
  type: ConnectorType;
  finish?: string;
  className?: string;
}) {
  const white = finish === 'White';
  return (
    <svg
      viewBox="-24 -24 48 48"
      className={className}
      role="img"
      aria-label={`${type} connector diagram`}
    >
      {ARMS[type].map(([dx, dy]) => (
        <line
          key={`${dx}${dy}`}
          x1={0}
          y1={0}
          x2={dx * 18}
          y2={dy * 18}
          stroke={white ? 'var(--canvas)' : 'var(--ink)'}
          strokeWidth={7}
          strokeLinecap="square"
          style={
            white ? {filter: 'drop-shadow(0 0 0.6px var(--ink))'} : undefined
          }
        />
      ))}
      {/* The connector is the profile itself: only a hairline where it meets each section. */}
      {ARMS[type].map(([dx, dy]) => (
        <line
          key={`s${dx}${dy}`}
          x1={dx * 6 - dy * 3.5}
          y1={dy * 6 + dx * 3.5}
          x2={dx * 6 + dy * 3.5}
          y2={dy * 6 - dx * 3.5}
          stroke={white ? 'var(--ink)' : 'var(--canvas)'}
          strokeWidth={1}
        />
      ))}
    </svg>
  );
}

/* ------------------------------ shape diagram ------------------------------ */
const S = 22; // px per foot — one scale for every shape (creative §2.2)
const PAD = 50; // room for the connectors' 0.5 ft labels
const T_BAR = 8;
const ARM = (CONNECTOR_FT / 2) * S; // a connector's reach along each arm, px

export function ShapeDiagram({
  shape,
  name,
  finish,
  className,
}: {
  shape: ShapeSize;
  name: string;
  finish: string;
  className?: string;
}) {
  // Drawn as built: each connector adds its 0.5 ft and butts the sections
  // with a hairline, at the profile's own width.
  const {segs, nodes} = spread(shape);
  const xs = segs.flatMap((g) => [g.x1, g.x2]);
  const ys = segs.flatMap((g) => [g.y1, g.y2]);
  const [minX, maxX, minY, maxY] = [
    Math.min(...xs),
    Math.max(...xs),
    Math.min(...ys),
    Math.max(...ys),
  ];
  const W = (maxX - minX) * S + PAD * 2;
  const H = (maxY - minY) * S + PAD * 2;
  const px = (x: number) => (x - minX) * S + PAD;
  const py = (y: number) => (y - minY) * S + PAD;
  const isNode = (x: number, y: number) =>
    nodes.some((n) => n.x === x && n.y === y);
  const white = finish === 'White';
  const trim = ARM + 0.5;
  // A straight joint (two sections end to end) reads as a hairline gap.
  const ends = (x: number, y: number) =>
    segs.filter((g) => (g.x1 === x && g.y1 === y) || (g.x2 === x && g.y2 === y))
      .length;
  const trimAt = (x: number, y: number) =>
    isNode(x, y) ? trim : ends(x, y) > 1 ? 1 : 0;
  const parts = partsOf(shape);
  const desc = `${name} layout: ${parts
    .map((p) =>
      p.kind === 'section'
        ? `${p.qty} × ${p.size} section`
        : `${p.qty} × ${p.type} connector`,
    )
    .join(', ')}, ${sizeLabel(shape)}.`;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      width={W}
      height={H}
      role="img"
      className={cn('h-auto max-w-full', className)}
    >
      <title>{desc}</title>
      {segs.map((g) => {
        const horiz = g.y1 === g.y2;
        const a = horiz ? Math.min(g.x1, g.x2) : Math.min(g.y1, g.y2);
        const b = horiz ? Math.max(g.x1, g.x2) : Math.max(g.y1, g.y2);
        const startTrim = trimAt(horiz ? a : g.x1, horiz ? g.y1 : a);
        const endTrim = trimAt(horiz ? b : g.x1, horiz ? g.y1 : b);
        const len = (b - a) * S - startTrim - endTrim;
        const x = horiz ? px(a) + startTrim : px(g.x1) - T_BAR / 2;
        const y = horiz ? py(g.y1) - T_BAR / 2 : py(a) + startTrim;
        // Length label sits outside the shape (above/below, left/right).
        const below = horiz && g.y1 === maxY && maxY > minY;
        const left = !horiz && g.x1 === minX && maxX > minX;
        const lx = horiz
          ? px((a + b) / 2)
          : left
            ? px(g.x1) - 10
            : px(g.x1) + 10;
        const ly = horiz
          ? below
            ? py(g.y1) + 20
            : py(g.y1) - 12
          : py((a + b) / 2) + 4;
        return (
          <g key={`${g.x1},${g.y1}-${g.x2},${g.y2}`}>
            <rect
              x={x}
              y={y}
              width={horiz ? len : T_BAR}
              height={horiz ? T_BAR : len}
              fill={white ? 'var(--canvas)' : 'var(--ink)'}
              stroke={white ? 'var(--ink)' : 'none'}
              strokeWidth={1}
            />
            <text
              x={lx}
              y={ly}
              textAnchor={horiz ? 'middle' : left ? 'end' : 'start'}
              fontSize={12}
              fill="var(--ink-muted-80)"
              style={{fontVariantNumeric: 'tabular-nums'}}
            >
              {g.ft} ft
            </text>
          </g>
        );
      })}
      {nodes.map((n) => {
        const w = T_BAR / 2;
        const has = (dx: number, dy: number) => hasArm(segs, n, dx, dy);
        const r = (dx: number, dy: number) => (has(dx, dy) ? ARM - 0.5 : w);
        const [E, So, Wd, N] = [r(1, 0), r(0, 1), r(-1, 0), r(0, -1)];
        const pts = [
          [w, -w],
          [E, -w],
          [E, w],
          [w, w],
          [w, So],
          [-w, So],
          [-w, w],
          [-Wd, w],
          [-Wd, -w],
          [-w, -w],
          [-w, -N],
          [w, -N],
        ]
          .map(([x, y]) => `${px(n.x) + x},${py(n.y) + y}`)
          .join(' ');
        // Its 0.5 ft, off the open side: outside an L, opposite a T's stem.
        let [dx, dy] = [0, 0];
        for (const [ax, ay] of [
          [1, 0],
          [0, 1],
          [-1, 0],
          [0, -1],
        ] as const) {
          if (!has(ax, ay)) [dx, dy] = [dx + ax, dy + ay];
        }
        if (!dx && !dy) [dx, dy] = [1, -1];
        const k = 16 / Math.hypot(dx, dy);
        return (
          <g key={`${n.x},${n.y}`}>
            <polygon
              points={pts}
              fill={white ? 'var(--canvas)' : 'var(--ink)'}
              stroke={white ? 'var(--ink)' : 'none'}
              strokeWidth={1}
            />
            <text
              x={px(n.x) + dx * k}
              y={py(n.y) + dy * k + 3.5}
              textAnchor={dx > 0 ? 'start' : dx < 0 ? 'end' : 'middle'}
              fontSize={10}
              fill="var(--ink-muted-48)"
              style={{fontVariantNumeric: 'tabular-nums'}}
            >
              {CONNECTOR_FT} ft
            </text>
          </g>
        );
      })}
    </svg>
  );
}

const layouts = [
  {
    id: 'rectangle',
    label: 'Rectangle',
    src: rectangle,
    alt: 'Four suspended ALS sections joined at the corners',
  },
  {
    id: 't',
    label: 'T-shape',
    src: tee,
    alt: 'Three suspended ALS sections joined by a T connector',
  },
] as const;

export function AlsPreview({
  shape,
  onChange,
}: {
  shape: string;
  onChange: (shape: string) => void;
}) {
  return (
    <div className="absolute inset-0 als-stage grid justify-items-center">
      {layouts.map((layout) => (
        <img
          key={layout.id}
          {...responsive(layout.src)}
          sizes="(min-width: 1024px) 60vw, 100vw"
          alt={layout.alt}
          fetchPriority={layout.id === 'rectangle' ? 'high' : 'auto'}
          aria-hidden={layout.id !== shape}
          className="absolute inset-x-0 top-0 h-[calc(100%-3.5rem)] w-full object-contain aria-hidden:opacity-0 motion-safe:transition-opacity motion-safe:duration-200 motion-safe:ease-out"
        />
      ))}
      <div
        role="group"
        aria-label="Preview layout"
        className="absolute bottom-3 flex rounded-sm border border-white/60 bg-tile-deep text-white sm:bottom-5"
      >
        <span
          aria-hidden
          className={cn(
            'absolute inset-y-0 left-0 w-1/2 rounded-sm bg-white motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out',
            shape === 't' && 'translate-x-full',
          )}
        />
        {layouts.map((layout) => (
          <button
            type="button"
            key={layout.id}
            aria-pressed={shape === layout.id}
            onClick={() => onChange(layout.id)}
            className="press type-caption-strong relative flex min-h-11 w-30 items-center justify-center gap-2 hover:underline focus-visible:outline-white aria-pressed:text-ink"
          >
            {layout.id === 'rectangle' ? (
              <RectangleHorizontal size={16} aria-hidden />
            ) : (
              <svg
                width="16"
                height="16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                aria-hidden
              >
                <path d="M1 3h14M8 3v11" />
              </svg>
            )}
            {layout.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function AlsConnectors({finish}: {finish: string}) {
  return (
    <section className="container-page section-y grid gap-6 lg:grid-cols-[1fr_2fr] lg:gap-14">
      <div>
        <h2 className="type-display-sm">Corners and branches</h2>
        <p className="type-body mt-3 max-w-[50ch] text-ink-muted">
          Straight runs use the included coupler. For a turn or a branch, choose
          a connector to match your finish.
        </p>
      </div>
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {(Object.keys(CONNECTORS) as ConnectorType[]).map((type) => (
          <li key={type}>
            <Link
              to={`/products/${CONNECTORS[type].handle}?${new URLSearchParams({'Body Color': finish})}`}
              prefetch="intent"
              className="group block rounded-lg"
            >
              <div className="media-frame grid aspect-[4/3] place-items-center bg-tile">
                <ConnectorGlyph
                  type={type}
                  finish={finish}
                  className="w-2/5 motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out motion-safe:group-hover:scale-105 motion-safe:group-active:scale-95"
                />
              </div>
              <h3 className="type-body-strong mt-3 underline-offset-4 group-hover:underline">
                {type} connector
              </h3>
              <p className="type-caption text-ink-muted">
                {CONNECTORS[type].blurb}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
