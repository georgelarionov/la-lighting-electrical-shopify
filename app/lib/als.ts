/**
 * ALS (internal name ILS) — the linkable linear pendant system. Everything the
 * ALS selling page needs that Shopify does not hold yet lives here, sourced in
 * marketing/runs/2026-11-10-alsftc/iterations/01-ALS-sections/{release,copy,creative}.md.
 *
 * ponytail: product-specific config in code. At release the copy overrides
 * (title/eyebrow/subtitle/specs/faqs) move into Shopify metafields and are
 * deleted here; shapes, tiers and gallery order stay until a second linkable
 * system exists.
 */

export const ALS_HANDLE = 'als-architectural-linear-system';

/**
 * Preview-only content (cert, "in use since", projects, volume tiers) whose
 * proof files have not arrived. Must be `false` on main unless the matching
 * claim in marketing/.../claims.csv is closed — that is a release gate.
 */
export const SHOW_MOCKS = false;

export const SIZES = ['2 ft', '4 ft', '8 ft'] as const;
export type Size = (typeof SIZES)[number];
export const FEET: Record<Size, number> = {'2 ft': 2, '4 ft': 4, '8 ft': 8};

/** Owner-confirmed output per section length (D8; spec sheet pending → C10). */
export const OUTPUT: Record<Size, {lm: string; w: string}> = {
  '2 ft': {lm: '2,600 lm', w: '20 W'},
  '4 ft': {lm: '5,200 lm', w: '40 W'},
  '8 ft': {lm: '10,400 lm', w: '80 W'},
};

/** Defaults when a shopper lands without picking a length (release R1). */
export const DEFAULT_FINISH = 'Black';
export const DEFAULT_CCT = '3500K';

export const ALS_COPY = {
  // ponytail: preview overrides — written to Shopify (title, custom.eyebrow,
  // custom.subtitle) at release, then removed from code.
  title: 'ALS Linkable Linear Pendant Light',
  eyebrow: 'Architectural Linear System',
  subtitle:
    'LED sections in 2, 4 and 8 ft. Link them with L, T, X and Y connectors. Pendant mount only.',
  ship: 'In stock in California · Ships in 1–2 business days · Delivered in about a week',
  mounting: 'Pendant mount only. Not for surface or recessed mounting.',
  optionLabels: {
    Size: 'Length',
    'Body Color': 'Finish',
    'Color Temperature': 'Light color',
  } as Record<string, string>,
  cctNote: {'3000K': 'warm', '3500K': 'neutral', '4000K': 'cool'} as Record<
    string,
    string
  >,
};

/* --------------------------- gallery (creative §4.1) --------------------------- */
// Indexes are the `-N` suffix of the Shopify file names. 1 and 12–17 show the
// fixture flush to the ceiling, which ALS cannot do (C13) → hidden.
// ponytail: order/hide by file name until the media is fixed in Shopify at release.
export const GALLERY_ORDER = [3, 4, 2, 8, 5, 0, 6, 11, 10, 9, 7, 19, 18];
export const RENDERING = new Set([0, 2, 3, 4, 5]);
export const FIRST_FRAME = 3;
export const FRAME_CAPTION: Record<number, string> = {
  3: 'Rectangle made from sections and L connectors',
};
/** Studio frame per Size × Finish (verified 1 : 2.1 : 4.0 in creative F4). */
export const VARIANT_FRAME: Record<string, number> = {
  '2 ft|Black': 6,
  '2 ft|White': 10,
  '4 ft|Black': 8,
  '4 ft|White': 9,
  '8 ft|Black': 11,
  '8 ft|White': 7,
};
export function frameIndex(url: string): number {
  const m = /-(\d+)\.(?:jpe?g|png|webp)/i.exec(url);
  return m ? Number(m[1]) : -1;
}

/* ------------------------------- connectors ------------------------------- */
export const CONNECTORS = {
  L: {handle: 'l-connector-als-system', blurb: 'Joins 2 sections at a corner · adds 0.5 ft'},
  T: {handle: 't-connector-als-system', blurb: 'Joins 3 sections in a T · adds 0.5 ft'},
  X: {handle: 'x-connector-als-system', blurb: 'Joins 4 sections in a cross · adds 0.5 ft'},
  Y: {handle: 'y-connector-als-system', blurb: 'Joins 3 sections in a Y · adds 0.5 ft'},
} as const;
export type ConnectorType = keyof typeof CONNECTORS;
/** Each connector adds 0.5 ft to the run it sits on (owner 2026-12-18). */
export const CONNECTOR_FT = 0.5;

/* --------------------------------- shapes --------------------------------- */
// Plan-view geometry in feet. Parts are derived from the geometry, so the
// diagram, the parts list and the total can never disagree (creative §2.2).
type Seg = {x1: number; y1: number; x2: number; y2: number};
type Node = {x: number; y: number; type: ConnectorType};
export type ShapeSize = {
  label: string;
  segs: Seg[];
  nodes: Node[];
};
export type Shape = {id: string; name: string; sizes: ShapeSize[]};

/**
 * A straight run in the fewest sections, longest first: 10 → 8 + 2,
 * 20 → 8 + 8 + 4 (owner 2026-11-19: fewest joints, fewest units). Greedy is
 * optimal for 8/4/2. Sections in a run join with the coupler in the box, so a
 * joint is not a part. Odd feet can't be built and are rounded down.
 */
export function split(ft: number): number[] {
  const out: number[] = [];
  for (const s of [...SIZES].reverse().map((z) => FEET[z])) {
    while (ft >= s) {
      out.push(s);
      ft -= s;
    }
  }
  return out;
}

/** Sections for one straight run from (x, y), east if `across`, else south. */
export const run = (x: number, y: number, len: number, across: boolean): Seg[] => {
  let at = 0;
  return split(len).map((s) => {
    const g = across ? {x1: x + at, y1: y, x2: x + at + s, y2: y} : {x1: x, y1: y + at, x2: x, y2: y + at + s};
    at += s;
    return g;
  });
};
const h = (x: number, y: number, len: number) => run(x, y, len, true);
const v = (x: number, y: number, len: number) => run(x, y, len, false);

const line = (a: number): ShapeSize => ({label: `${a} ft`, segs: h(0, 0, a), nodes: []});
const ell = (a: number, b: number): ShapeSize => ({
  label: `about ${a} × ${b} ft`,
  segs: [...h(0, 0, a), ...v(0, 0, b)],
  nodes: [{x: 0, y: 0, type: 'L'}],
});
const rect = (a: number, b: number): ShapeSize => ({
  label: `about ${a} × ${b} ft`,
  segs: [...h(0, 0, a), ...h(0, b, a), ...v(0, 0, b), ...v(a, 0, b)],
  nodes: [
    {x: 0, y: 0, type: 'L'},
    {x: a, y: 0, type: 'L'},
    {x: 0, y: b, type: 'L'},
    {x: a, y: b, type: 'L'},
  ],
});
/** `w` = the whole bar (two arms of w / 2), `d` = the stem. */
const tee = (w: number, d: number): ShapeSize => ({
  label: `about ${w} × ${d} ft`,
  segs: [...h(0, 0, w / 2), ...h(w / 2, 0, w / 2), ...v(w / 2, 0, d)],
  nodes: [{x: w / 2, y: 0, type: 'T'}],
});

// Y is left out until the spec sheet names its angle (creative Q6).
export const SHAPES: Shape[] = [
  {id: 'rectangle', name: 'Rectangle', sizes: [rect(8, 4), rect(4, 4), rect(8, 8), rect(4, 2)]},
  {id: 'l', name: 'L-shape', sizes: [ell(8, 4), ell(4, 4), ell(8, 8)]},
  {id: 't', name: 'T-shape', sizes: [tee(8, 4), tee(16, 8)]},
  {id: 'line', name: 'Line', sizes: [line(8), line(4), line(2)]},
];

/* ------------------------- configurator: any length ------------------------- */
/** Longest side the configurator sells straight to the cart; longer → quote. */
export const MAX_RUN = 24;
export type Side = {label: string; min: number; step: number; arms?: boolean};
/**
 * The /design configurator builds every shape from its side lengths, 2 ft
 * steps (owner 2026-11-19). The T's bar is two arms, so it steps by 4.
 * The SHAPES presets above stay for the PDP's "Build a shape".
 */
export const BUILDERS: Record<string, {sides: Side[]; def: number[]; make: (a: number, b: number) => ShapeSize}> = {
  rectangle: {sides: [{label: 'Length', min: 2, step: 2}, {label: 'Width', min: 2, step: 2}], def: [8, 4], make: rect},
  l: {sides: [{label: 'Length', min: 2, step: 2}, {label: 'Width', min: 2, step: 2}], def: [8, 4], make: ell},
  t: {sides: [{label: 'Width', min: 4, step: 4, arms: true}, {label: 'Depth', min: 2, step: 2}], def: [8, 4], make: tee},
  line: {sides: [{label: 'Length', min: 2, step: 2}], def: [8], make: (a) => line(a)},
};
export function clampSide(ft: number, s: Side) {
  const n = Math.round(ft / s.step) * s.step;
  return Math.min(MAX_RUN - (MAX_RUN % s.step), Math.max(s.min, Number.isFinite(n) ? n : s.min));
}

/**
 * The layout as built: the 2 ft plan opened up so each connector gets its
 * 0.5 ft, centered on its own grid line; everything past that line moves out
 * by 0.5 ft. `ft` keeps each section's nominal length for labels.
 *
 * ponytail: per grid line, not per run. In a custom layout, a straight joint
 * that shares a line with a connector elsewhere draws 0.5 ft long. Exact
 * needs a per-run layout solve.
 */
export function spread(s: ShapeSize) {
  const cols = [...new Set(s.nodes.map((n) => n.x))];
  const rows = [...new Set(s.nodes.map((n) => n.y))];
  const at = (v: number, lines: number[]) =>
    v + CONNECTOR_FT * lines.filter((l) => l < v).length + (lines.includes(v) ? CONNECTOR_FT / 2 : 0);
  return {
    segs: s.segs.map((g) => ({
      x1: at(g.x1, cols),
      y1: at(g.y1, rows),
      x2: at(g.x2, cols),
      y2: at(g.y2, rows),
      ft: Math.abs(g.x2 - g.x1) + Math.abs(g.y2 - g.y1),
    })),
    nodes: s.nodes.map((n) => ({...n, x: at(n.x, cols), y: at(n.y, rows)})),
  };
}

/** Does a section leave point `n` in direction (dx, dy)? */
export const hasArm = (segs: Seg[], n: {x: number; y: number}, dx: number, dy: number) =>
  segs.some(
    (g) =>
      (g.x1 === n.x && g.y1 === n.y && Math.sign(g.x2 - g.x1) === dx && Math.sign(g.y2 - g.y1) === dy) ||
      (g.x2 === n.x && g.y2 === n.y && Math.sign(g.x1 - g.x2) === dx && Math.sign(g.y1 - g.y2) === dy),
  );

/** Size with the connectors in, to the nearest 0.5 ft: "8 ft", "≈ 8.5 × 4.5 ft". */
export function sizeLabel(s: ShapeSize) {
  const {segs} = spread(s);
  if (!segs.length) return s.label;
  const span = (k: 'x' | 'y') => {
    const v = segs.flatMap((g) => [g[`${k}1`], g[`${k}2`]]);
    return Math.round((Math.max(...v) - Math.min(...v)) * 2) / 2;
  };
  const [w, h] = [span('x'), span('y')];
  return w && h ? `≈ ${w} × ${h} ft` : `${w || h} ft`;
}

/** Light-line length: sections plus 0.5 ft per connector. */
export const totalFt = (s: ShapeSize) =>
  s.segs.reduce((t, g) => t + Math.abs(g.x2 - g.x1) + Math.abs(g.y2 - g.y1), 0) + CONNECTOR_FT * s.nodes.length;

/** Straight joints (section to section, coupler in the box): shared ends that aren't connectors. */
export function jointsOf(s: ShapeSize) {
  const ends = new Map<string, number>();
  for (const g of s.segs) {
    for (const k of [`${g.x1},${g.y1}`, `${g.x2},${g.y2}`]) ends.set(k, (ends.get(k) ?? 0) + 1);
  }
  return [...ends].filter(([k, n]) => n > 1 && !s.nodes.some((d) => `${d.x},${d.y}` === k)).length;
}

export type Part =
  | {kind: 'section'; size: Size; qty: number}
  | {kind: 'connector'; type: ConnectorType; qty: number};

export function partsOf(s: ShapeSize): Part[] {
  const out: Part[] = [];
  for (const size of [...SIZES].reverse()) {
    const qty = s.segs.filter(
      (g) => Math.abs(g.x2 - g.x1) + Math.abs(g.y2 - g.y1) === FEET[size],
    ).length;
    if (qty) out.push({kind: 'section', size, qty});
  }
  for (const type of Object.keys(CONNECTORS) as ConnectorType[]) {
    const qty = s.nodes.filter((n) => n.type === type).length;
    if (qty) out.push({kind: 'connector', type, qty});
  }
  return out;
}

/* ---------------------------- volume tiers (C09) ---------------------------- */
// Owner 2026-11-19: same steps as FTC (app/lib/ftc.ts FTC_MOCK_TIERS). Live
// source is the ALS product's custom.volume_tiers; the discount Function pools
// every product with custom.volume_pool = "als" (sections count, connectors
// ride along). This copy is the preview fallback for pages that don't read
// the metafield.
export const TIERS = SHOW_MOCKS
  ? [
      {min: 6, pct: 2},
      {min: 10, pct: 3},
      {min: 16, pct: 4},
      {min: 20, pct: 5},
      {min: 30, pct: 6},
    ]
  : [];
export function tierFor(qty: number) {
  return [...TIERS].reverse().find((t) => qty >= t.min) ?? null;
}
export function nextTier(qty: number) {
  return TIERS.find((t) => qty < t.min) ?? null;
}

/* ------------------------------- proof (mocks) ------------------------------- */
// [MOCK: C05, C06, C12] — shown only with SHOW_MOCKS.
export const PROOF = {
  listing: 'UL Listed', // UL or ETL exactly as the certificate says
  listingDetail: 'File no. E000000 · Covers: ALS 2, 4 and 8 ft sections',
  since: '2019',
  generation: '4th generation',
};

/* ------------------------- spec + FAQ overrides ------------------------- */
// ponytail: preview overrides of custom.specs / custom.faqs — pushed to the
// metaobjects at release, then deleted.
export const SPEC_OVERRIDES: Record<string, string | null> = {
  'Fixture type': 'LED linear pendant',
  Mounting: 'Pendant only. Not for surface or recessed mounting.',
  'Light direction': null, // until up/down is confirmed (Q7)
  Compliance: null, // "Title 24 certified" is not how it's documented (C05)
  'Outdoor rated': null,
};
export const SPEC_EXTRA = [
  {label: 'Lengths', value: '2 ft, 4 ft, 8 ft (nominal)'},
  {label: 'Connectors', value: 'L, T, X, Y · $99 each · Black or White · each adds 0.5 ft'},
  {label: 'Use', value: 'Indoor use only'},
];

export const FAQS = [
  {
    question: 'Can I mount it flush or recessed?',
    answer: "No. ALS is pendant mount only. It isn't made for surface or recessed mounting.",
  },
  {
    question: 'How do sections connect?',
    answer:
      'Corners and branches take L, T, X and Y connectors, $99 each, sold separately. Each connector adds 0.5 ft to the run. Pick a layout in Build a shape to see which ones you need. Sections join end to end with the coupler in the box, so a longer straight run needs no extra parts.',
  },
  {
    question: 'How fast will it ship?',
    answer:
      "It's in stock in California. Orders ship in 1–2 business days and arrive in about a week.",
  },
  {
    question: 'Will it work with my dimmer?',
    answer: 'ALS dims on 0–10V. Use a 0–10V dimmer or control system.',
  },
  {
    question: 'What comes in the box?',
    answer:
      "Call (818) 474-6009 before you order and we'll tell you exactly what ships with each section.",
  },
  SHOW_MOCKS
    ? {
        question: 'Do you have volume pricing?',
        answer:
          'Yes. 6+ sections: 2% off. 10+: 3%. 16+: 4%. 20+: 5%. 30+: 6%. Mix any lengths and colors; connectors get the same rate. Applied automatically in the cart.',
      }
    : {
        question: 'Do you have volume pricing?',
        answer: "Send us your parts and quantities and we'll quote the whole order.",
      },
];
