import {MAX_RUN, run, split, type ConnectorType, type ShapeSize} from '~/lib/als';

/**
 * Custom ALS layouts (owner 2026-11-26: "any shape the connectors allow").
 * A layout is a set of 2 ft grid edges; everything else is derived from it:
 *  - straight runs between ends, corners and branches, each split into the
 *    fewest 8/4/2 ft sections (`split`);
 *  - a connector wherever arms meet: 2 at 90° = L, 3 = T, 4 = X. Two arms in
 *    line are a joint (coupler in the box), not a part;
 *  - branching from the middle of a run splits the run there, because
 *    connectors attach at section ends.
 * Y is out until its angle is known; power is no limit (owner: smart system).
 */
export const STEP = 2; // ft per grid step
export const MAX_SPAN = 40; // ft, either axis
export type Grid = ReadonlySet<string>; // "x,y,h" = (x,y)→(x+1,y); "x,y,v" = (x,y)→(x,y+1)
export type Dir = 'e' | 'w' | 'n' | 's';
export type Pt = readonly [number, number];
export const DIRS: Record<Dir, Pt> = {e: [1, 0], w: [-1, 0], s: [0, 1], n: [0, -1]};
export const OPP: Record<Dir, Dir> = {e: 'w', w: 'e', n: 's', s: 'n'};
const ALL = Object.keys(DIRS) as Dir[];

/** The grid edge leaving (x, y) toward `d`. */
export const edge = (x: number, y: number, d: Dir) =>
  d === 'e' ? `${x},${y},h` : d === 'w' ? `${x - 1},${y},h` : d === 's' ? `${x},${y},v` : `${x},${y - 1},v`;
export const step = ([x, y]: Pt, d: Dir): Pt => [x + DIRS[d][0], y + DIRS[d][1]];

export function armsAt(g: Grid, x: number, y: number): Dir[] {
  return ALL.filter((d) => g.has(edge(x, y, d)));
}

/** Every grid point the layout touches. */
export function pointsOf(g: Grid): Pt[] {
  const seen = new Map<string, Pt>();
  for (const k of g) {
    const [x, y, o] = k.split(',');
    const a: Pt = [Number(x), Number(y)];
    const b: Pt = o === 'h' ? [a[0] + 1, a[1]] : [a[0], a[1] + 1];
    seen.set(`${a[0]},${a[1]}`, a);
    seen.set(`${b[0]},${b[1]}`, b);
  }
  return [...seen.values()];
}

const inLine = (a: Dir[]) => a.length === 2 && OPP[a[0]] === a[1];

/** Straight runs between ends/corners/branches: [x, y, 'e'|'s', steps], from the west/north end. */
export function runsOf(g: Grid): Array<[number, number, 'e' | 's', number]> {
  const done = new Set<string>();
  const out: Array<[number, number, 'e' | 's', number]> = [];
  for (const [x, y] of pointsOf(g)) {
    if (inLine(armsAt(g, x, y))) continue;
    for (const d of armsAt(g, x, y)) {
      if (done.has(edge(x, y, d))) continue;
      let p: Pt = [x, y];
      let n = 0;
      do {
        done.add(edge(p[0], p[1], d));
        p = step(p, d);
        n++;
      } while (inLine(armsAt(g, p[0], p[1])) && n < 1000);
      if (d === 'e' || d === 's') out.push([x, y, d, n]);
      else out.push([p[0], p[1], d === 'w' ? 'e' : 's', n]);
    }
  }
  return out;
}

export function connectorAt(g: Grid, x: number, y: number): ConnectorType | null {
  const a = armsAt(g, x, y);
  return a.length === 4 ? 'X' : a.length === 3 ? 'T' : a.length === 2 && !inLine(a) ? 'L' : null;
}

/** The layout in feet, in the shape every renderer and the parts list take. */
export function toShape(g: Grid): ShapeSize {
  const segs = runsOf(g).flatMap(([x, y, d, n]) => run(x * STEP, y * STEP, n * STEP, d === 'e'));
  const pts = pointsOf(g);
  const nodes = pts.flatMap(([x, y]) => {
    const type = connectorAt(g, x, y);
    return type ? [{x: x * STEP, y: y * STEP, type}] : [];
  });
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const w = (Math.max(...xs) - Math.min(...xs)) * STEP;
  const h = (Math.max(...ys) - Math.min(...ys)) * STEP;
  return {label: w && h ? `about ${w} × ${h} ft` : `${w || h} ft`, segs, nodes};
}

/** A preset (or any ShapeSize on the 2 ft grid) as grid edges. */
export function fromShape(s: ShapeSize): Grid {
  const g = new Set<string>();
  for (const seg of s.segs) {
    const [x1, x2] = [Math.min(seg.x1, seg.x2), Math.max(seg.x1, seg.x2)].map((v) => v / STEP);
    const [y1, y2] = [Math.min(seg.y1, seg.y2), Math.max(seg.y1, seg.y2)].map((v) => v / STEP);
    for (let x = x1; x < x2; x++) g.add(`${x},${y1},h`);
    for (let y = y1; y < y2; y++) g.add(`${x1},${y},v`);
  }
  return g;
}

/** Buildable here: something to build, runs within MAX_RUN, footprint within MAX_SPAN. */
export function fits(g: Grid) {
  if (!g.size) return false;
  const pts = pointsOf(g);
  const span = (i: 0 | 1) => (Math.max(...pts.map((p) => p[i])) - Math.min(...pts.map((p) => p[i]))) * STEP;
  return span(0) <= MAX_SPAN && span(1) <= MAX_SPAN && runsOf(g).every((r) => r[3] * STEP <= MAX_RUN);
}

/**
 * A straight run of `steps` grid steps from (x, y) toward `d`. Crossing a run
 * is fine (it becomes a T or X); running along one isn't. Null if it overlaps
 * or doesn't fit.
 */
export function extend(g: Grid, x: number, y: number, d: Dir, steps: number): Grid | null {
  const next = new Set(g);
  let p: Pt = [x, y];
  for (let i = 0; i < steps; i++) {
    const e = edge(p[0], p[1], d);
    if (next.has(e)) return null;
    next.add(e);
    p = step(p, d);
  }
  return steps > 0 && fits(next) ? next : null;
}
export const grow = (g: Grid, x: number, y: number, d: Dir) => extend(g, x, y, d, 1);

/** Take 2 ft off the open end at (x, y); null if it isn't one or it's all that's left. */
export function shorten(g: Grid, x: number, y: number): Grid | null {
  const a = armsAt(g, x, y);
  if (a.length !== 1 || g.size < 2) return null;
  const next = new Set(g);
  next.delete(edge(x, y, a[0]));
  // Removing the last leg of a T can merge two arms into an overlong run.
  return fits(next) ? next : null;
}

/** Remove the arm from the open end at (x, y) back to its branch; null on a plain path. */
export function removeArm(g: Grid, x: number, y: number): Grid | null {
  const a = armsAt(g, x, y);
  if (a.length !== 1) return null;
  const next = new Set(g);
  let p: Pt = [x, y];
  let d = a[0];
  for (let i = 0; i < 1000; i++) {
    next.delete(edge(p[0], p[1], d));
    p = step(p, d);
    const rest = armsAt(next, p[0], p[1]);
    // 0 arms left: the arm was the whole layout. 2+: we reached the branch.
    if (rest.length !== 1) return rest.length && fits(next) ? next : null;
    d = rest[0];
  }
  return null;
}

/** URL form: runs as "x.y" + e|s + steps, joined by "-", moved to start at 0,0. */
export function encode(g: Grid): string {
  const pts = pointsOf(g);
  const mx = Math.min(...pts.map((p) => p[0]));
  const my = Math.min(...pts.map((p) => p[1]));
  return runsOf(g)
    .map(([x, y, d, n]) => `${x - mx}.${y - my}${d}${n}`)
    .sort()
    .join('-');
}
export function decode(s: string | null | undefined): Grid | null {
  if (!s || s.length > 1200) return null;
  const g = new Set<string>();
  for (const t of s.split('-')) {
    const m = /^(\d{1,2})\.(\d{1,2})([es])(\d{1,2})$/.exec(t);
    if (!m) return null;
    const [x, y, n] = [Number(m[1]), Number(m[2]), Number(m[4])];
    for (let i = 0; i < n; i++) g.add(m[3] === 'e' ? `${x + i},${y},h` : `${x},${y + i},v`);
  }
  return fits(g) ? g : null;
}

/** Built at a section end (a joint), or along a section? Feet coordinates. */
export const atSectionEnd = (s: ShapeSize, x: number, y: number) =>
  s.segs.some((g) => (g.x1 === x * STEP && g.y1 === y * STEP) || (g.x2 === x * STEP && g.y2 === y * STEP));
export {split};
