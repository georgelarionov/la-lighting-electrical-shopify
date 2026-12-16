import {useEffect, useRef, useState} from 'react';
import {Stepper} from '~/components/als/AlsBlocks';
import {
  DIRS,
  MAX_SPAN,
  OPP,
  STEP,
  armsAt,
  atSectionEnd,
  connectorAt,
  edge,
  extend,
  grow,
  pointsOf,
  removeArm,
  runsOf,
  shorten,
  split,
  step,
  toShape,
  type Dir,
  type Grid,
  type Pt,
} from '~/lib/als-grid';
import {MAX_RUN} from '~/lib/als';
import {cn} from '~/lib/utils';

/*
 * Custom layout builder: the plan on a 2 ft grid. Pick a point, set how many
 * feet, then a direction (arrow on the plan or the pad below) — the run goes
 * in at once. Branch off any point. Connectors, the split into sections and
 * the parts list all follow from the grid (app/lib/als-grid.ts).
 */
const NAME: Record<Dir, string> = {e: 'right', w: 'left', n: 'up', s: 'down'};
const KEYS: Record<string, Dir> = {
  ArrowRight: 'e',
  ArrowLeft: 'w',
  ArrowUp: 'n',
  ArrowDown: 's',
};
const ROT: Record<Dir, number> = {e: 0, s: 90, w: 180, n: 270};
const PAD_ORDER: Dir[] = ['w', 'n', 's', 'e'];
const P = 62; // px around the layout: room for the arrows (reach + radius)
const REACH = 39; // px from the picked point to an arrow's center
const same = (a: Pt | null, b: Pt) => !!a && a[0] === b[0] && a[1] === b[1];

export function AlsBuilder({
  grid,
  finish,
  onChange,
  onUndo,
  onReset,
}: {
  grid: Grid;
  finish: string;
  onChange: (g: Grid) => void;
  onUndo?: () => void;
  onReset: () => void;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(368);
  const [picked, setPicked] = useState<Pt | null>(
    () => pointsOf(grid)[0] ?? null,
  );
  const [len, setLen] = useState(8); // ft per add
  const [draft, setDraft] = useState('8');
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(
      ([e]) => e.contentRect.width && setW(e.contentRect.width),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const pts = pointsOf(grid);
  const ends = pts.filter(([x, y]) => armsAt(grid, x, y).length === 1);
  // Keep the pick only while it is still on the layout (undo can remove it).
  const sel = pts.find((p) => same(picked, p)) ?? null;
  const arms = sel ? armsAt(grid, sel[0], sel[1]) : [];
  const isEnd = arms.length === 1;
  const steps = len / STEP;
  const options = (Object.keys(DIRS) as Dir[]).map((d) => ({
    d,
    taken: arms.includes(d),
    next:
      sel && !arms.includes(d) ? extend(grid, sel[0], sel[1], d, steps) : null,
  }));

  const add = (d: Dir, n = steps) => {
    const next = sel && extend(grid, sel[0], sel[1], d, n);
    if (!next || !sel) return;
    onChange(next);
    setPicked([sel[0] + DIRS[d][0] * n, sel[1] + DIRS[d][1] * n]);
  };
  const less = sel && isEnd ? shorten(grid, sel[0], sel[1]) : null;
  const drop = sel && isEnd ? removeArm(grid, sel[0], sel[1]) : null;
  const out = isEnd ? OPP[arms[0]] : null;
  const longer = sel && out ? grow(grid, sel[0], sel[1], out) : null;
  const commitLen = (v: string) => {
    const n = Math.min(
      MAX_RUN,
      Math.max(STEP, Math.round(Number(v) / STEP) * STEP || STEP),
    );
    setLen(n);
    setDraft(String(n));
  };

  // The run this open end belongs to, for the length readout.
  const runFt = (() => {
    if (!sel || !isEnd) return 0;
    for (const [x, y, d, n] of runsOf(grid)) {
      const end: Pt = [x + DIRS[d][0] * n, y + DIRS[d][1] * n];
      if (same(sel, [x, y]) || same(sel, end)) return n * STEP;
    }
    return 0;
  })();

  const shape = toShape(grid);
  const conn = sel ? connectorAt(grid, sel[0], sel[1]) : null;
  const [title, sub] = !sel
    ? ['Choose a starting point', 'An end, a corner, or anywhere along a run.']
    : isEnd
      ? [
          'Open end',
          split(runFt).length === 1
            ? 'One section'
            : `${split(runFt).join(' + ')} ft sections`,
        ]
      : conn === 'X'
        ? ['X connector', 'All four arms are used.']
        : conn === 'T'
          ? ['T connector', 'Add the fourth arm for an X.']
          : conn === 'L'
            ? ['Corner · L connector', 'Add an arm here for a T.']
            : atSectionEnd(shape, sel[0], sel[1])
              ? ['Joint', 'Coupler in the box. Branch here for a T.']
              : ['Branch point', 'Branch here and the run splits for a T.'];

  /* ------------------------------- fit to view ------------------------------- */
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const [x0, x1, y0, y1] = [
    Math.min(...xs),
    Math.max(...xs),
    Math.min(...ys),
    Math.max(...ys),
  ];
  const Hmax = w < 420 ? 220 : 280;
  const k = Math.max(
    4,
    Math.min(
      44,
      (w - 2 * P) / Math.max(1, x1 - x0),
      (Hmax - 2 * P) / Math.max(1, y1 - y0),
    ),
  );
  const H = Math.max(148, Math.min(Hmax, (y1 - y0) * k + 2 * P));
  const ox = w / 2 - ((x0 + x1) / 2) * k;
  const oy = H / 2 - ((y0 + y1) / 2) * k;
  const X = (x: number) => ox + x * k;
  const Y = (y: number) => oy + y * k;
  const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
  const dots: Pt[] = [];
  for (let gx = Math.floor(-ox / k); gx <= Math.ceil((w - ox) / k); gx++) {
    for (let gy = Math.floor(-oy / k); gy <= Math.ceil((H - oy) / k); gy++)
      dots.push([gx, gy]);
  }
  const white = finish === 'White';
  const ink = white ? '#fff' : 'var(--ink)';
  const bar = Math.max(4, Math.min(7, k * 0.2));
  const hit = Math.max(5, Math.min(22, k * 0.5));
  const runs = runsOf(grid);
  // Joints: section ends in the middle of a run (two arms in line).
  const joints = shape.segs
    .flatMap((g) => [
      [g.x1 / STEP, g.y1 / STEP] as Pt,
      [g.x2 / STEP, g.y2 / STEP] as Pt,
    ])
    .filter(([x, y], i, all) => {
      const a = armsAt(grid, x, y);
      return (
        a.length === 2 &&
        OPP[a[0]] === a[1] &&
        all.findIndex((q) => same(q, [x, y])) === i
      );
    });

  const onKey = (e: React.KeyboardEvent) => {
    const d = KEYS[e.key];
    if (!sel && (d || e.key === 'Enter')) {
      e.preventDefault();
      setPicked(ends[0] ?? pts[0]);
      return;
    }
    if (!sel) return;
    if (d && e.shiftKey) {
      e.preventDefault();
      if (grid.has(edge(sel[0], sel[1], d))) setPicked(step(sel, d));
    } else if (d) {
      e.preventDefault();
      add(d);
    } else if ((e.key === 'Backspace' || e.key === 'Delete') && less) {
      e.preventDefault();
      onChange(less);
      setPicked(step(sel, arms[0]));
    }
  };

  return (
    <div>
      <div ref={wrap} className="overflow-hidden rounded-md bg-tile">
        <svg
          width={w}
          height={H}
          viewBox={`0 0 ${w} ${H}`}
          tabIndex={0}
          role="application"
          aria-label={`Layout builder, ${shape.label}. ${sel ? `Selected: ${title}.` : ''} Arrow keys add ${len} ft, Shift plus arrows move along the layout, Backspace shortens an open end.`}
          onKeyDown={onKey}
          className="block touch-manipulation select-none outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
        >
          {dots.map(([x, y]) => (
            <circle
              key={`${x},${y}`}
              cx={X(x)}
              cy={Y(y)}
              r={1.2}
              fill="rgb(0 0 0 / 0.14)"
            />
          ))}

          {/* what each arrow would add */}
          {sel &&
            options.map(
              ({d, next}) =>
                next && (
                  <line
                    key={d}
                    x1={X(sel[0])}
                    y1={Y(sel[1])}
                    x2={X(sel[0] + DIRS[d][0] * steps)}
                    y2={Y(sel[1] + DIRS[d][1] * steps)}
                    stroke="var(--primary)"
                    strokeOpacity={0.4}
                    strokeWidth={2}
                    strokeDasharray="4 4"
                  />
                ),
            )}

          {/* runs as one bar each, a hairline tick at every joint */}
          {runs.map(([x, y, d, n]) => (
            <rect
              key={`${x},${y},${d}`}
              x={X(x) - (d === 'e' ? 0 : bar / 2)}
              y={Y(y) - (d === 's' ? 0 : bar / 2)}
              width={d === 'e' ? n * k : bar}
              height={d === 's' ? n * k : bar}
              fill={ink}
              stroke={white ? 'var(--ink)' : 'none'}
              strokeWidth={1}
            />
          ))}
          {joints.map(([x, y]) => {
            const horiz = armsAt(grid, x, y).includes('e');
            return horiz ? (
              <line
                key={`${x},${y}`}
                x1={X(x)}
                x2={X(x)}
                y1={Y(y) - bar / 2}
                y2={Y(y) + bar / 2}
                stroke={white ? 'var(--ink)' : '#fff'}
                strokeOpacity={0.85}
                strokeWidth={1.25}
              />
            ) : (
              <line
                key={`${x},${y}`}
                y1={Y(y)}
                y2={Y(y)}
                x1={X(x) - bar / 2}
                x2={X(x) + bar / 2}
                stroke={white ? 'var(--ink)' : '#fff'}
                strokeOpacity={0.85}
                strokeWidth={1.25}
              />
            );
          })}

          {/* run lengths, on the outside of each run */}
          {runs.map(([x, y, d, n]) => {
            const out = d === 'e' ? (y <= cy ? -1 : 1) : x <= cx ? -1 : 1;
            // Slide the label along the run when it sits on the picked point.
            const near =
              sel &&
              Math.hypot(
                X(x + (d === 'e' ? n / 2 : 0)) - X(sel[0]),
                Y(y + (d === 's' ? n / 2 : 0)) - Y(sel[1]),
              ) < 36;
            const mx =
              X(x + (d === 'e' ? n / 2 : 0)) + (near && d === 'e' ? 44 : 0);
            const my =
              Y(y + (d === 's' ? n / 2 : 0)) + (near && d === 's' ? 44 : 0);
            return (
              <text
                key={`${x},${y},${d}`}
                x={d === 'e' ? mx : mx + out * (bar / 2 + 6)}
                y={
                  d === 'e'
                    ? my + out * (bar / 2 + 6) + (out > 0 ? 9 : 0)
                    : my + 4
                }
                textAnchor={d === 'e' ? 'middle' : out < 0 ? 'end' : 'start'}
                fontSize={11}
                fill="var(--steel)"
                stroke="var(--stage)"
                strokeWidth={3}
                paintOrder="stroke"
                className="tnum"
              >
                {n * STEP} ft
              </text>
            );
          })}

          {/* connectors and open ends */}
          {shape.nodes.map((n) => (
            <rect
              key={`${n.x},${n.y}`}
              x={X(n.x / STEP) - bar}
              y={Y(n.y / STEP) - bar}
              width={bar * 2}
              height={bar * 2}
              fill="var(--steel)"
            />
          ))}
          {ends.map(([x, y]) => (
            <circle
              key={`${x},${y}`}
              cx={X(x)}
              cy={Y(y)}
              r={bar * 0.75}
              fill="#fff"
              stroke="var(--ink)"
              strokeWidth={1.5}
            />
          ))}

          {/* every point on the layout can be picked */}
          {pts.map((p) => (
            <circle
              key={`${p[0]},${p[1]}`}
              cx={X(p[0])}
              cy={Y(p[1])}
              r={hit}
              fill={same(sel, p) ? 'rgb(0 0 0 / 0.13)' : 'transparent'}
              stroke={same(sel, p) ? 'var(--primary)' : 'none'}
              strokeWidth={2.5}
              className="cursor-pointer hover:fill-[rgb(0_0_0/0.06)]"
              onClick={() => setPicked(p)}
            />
          ))}

          {/* arrows from the picked point: each adds `len` ft */}
          {sel &&
            options.map(
              ({d, taken, next}) =>
                !taken && (
                  <g
                    key={d}
                    role="button"
                    aria-label={
                      next
                        ? `Add ${len} ft ${NAME[d]}`
                        : `Can't add ${len} ft ${NAME[d]}`
                    }
                    aria-disabled={!next}
                    transform={`translate(${X(sel[0]) + DIRS[d][0] * REACH} ${Y(sel[1]) + DIRS[d][1] * REACH})`}
                    onClick={() => add(d)}
                    className={cn(
                      next ? 'cursor-pointer' : 'cursor-not-allowed opacity-35',
                    )}
                    style={{filter: 'drop-shadow(0 1px 2px rgb(0 0 0 / 0.25))'}}
                  >
                    <circle r={22} fill="transparent" />
                    <circle r={14} fill="#fff" />
                    <path
                      d="M-3 -5 L3 0 L-3 5"
                      transform={`rotate(${ROT[d]})`}
                      fill="none"
                      stroke="var(--primary)"
                      strokeWidth={2.2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </g>
                ),
            )}
        </svg>
      </div>

      {/* add a run: feet + direction */}
      <div className={cn('mt-3', !sel && 'opacity-50')}>
        <p className="type-fine font-medium text-ink-subtle">
          {sel
            ? 'Set the length and choose a direction'
            : 'Pick a point, then add a run'}
        </p>
        <div className="mt-2 flex items-center gap-2">
          <label className="flex h-11 items-center rounded-md border border-input pr-2 focus-within:ring-2 focus-within:ring-ring">
            <span className="sr-only">Run length in feet</span>
            <input
              type="number"
              inputMode="numeric"
              min={STEP}
              max={MAX_RUN}
              step={STEP}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={(e) => commitLen(e.target.value)}
              onKeyDown={(e) =>
                e.key === 'Enter' && commitLen(e.currentTarget.value)
              }
              className="tnum h-full w-12 bg-transparent pl-3 type-body-strong outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
            />
            <span className="type-caption text-ink-subtle">ft</span>
          </label>
          <div
            className="ml-auto flex gap-0.5 sm:gap-1.5"
            role="group"
            aria-label="Direction"
          >
            {PAD_ORDER.map((d) => {
              const o = options.find((x) => x.d === d)!;
              return (
                <button
                  key={d}
                  type="button"
                  aria-label={`Add ${len} ft ${NAME[d]}`}
                  disabled={!o.next}
                  onClick={() => add(d)}
                  className="press grid h-11 w-11 place-items-center rounded-md border border-hairline text-primary hover:border-primary disabled:border-tile disabled:text-ink-subtle/40"
                >
                  <svg viewBox="-8 -8 16 16" className="h-4 w-4" aria-hidden>
                    <path
                      d="M-3 -5 L3 0 L-3 5"
                      transform={`rotate(${ROT[d]})`}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              );
            })}
          </div>
        </div>
        {sel && options.some((o) => !o.taken && !o.next) && (
          <p className="mt-2 type-fine text-ink-subtle">
            Keep runs within {MAX_RUN} ft and the layout within {MAX_SPAN} ft.
            Runs can cross but can’t overlap.
          </p>
        )}
      </div>

      <div className="mt-3 flex min-h-11 items-center justify-between gap-3">
        <p className="min-w-0 type-caption">
          <span className="block font-medium">{title}</span>
          <span className="tnum block type-fine text-ink-subtle">{sub}</span>
        </p>
        {isEnd && sel && (
          <Stepper
            value={`${runFt} ft`}
            labels={['Shorten this run by 2 ft', 'Lengthen this run by 2 ft']}
            less={
              less
                ? () => (onChange(less), setPicked(step(sel, arms[0])))
                : undefined
            }
            more={longer && out ? () => add(out, 1) : undefined}
          />
        )}
      </div>
      {isEnd && !less && grid.size > 1 && (
        <p role="status" className="type-fine text-ink-muted">
          Shorten an adjacent run first. Removing this branch would exceed{' '}
          {MAX_RUN} ft.
        </p>
      )}
      <div className="mt-1 flex flex-wrap gap-1">
        {drop && (
          <Chip onClick={() => (onChange(drop), setPicked(null))}>
            Remove arm
          </Chip>
        )}
        <Chip onClick={onUndo}>Undo</Chip>
        <Chip onClick={() => (onReset(), setPicked(null))}>Start over</Chip>
      </div>
      <p className="mt-1 type-fine leading-relaxed text-ink-subtle">
        Tap a point to branch. We add connectors.
        <span className="hidden lg:inline">
          {' '}
          Use arrow keys to add a run, Shift + arrows to move and Backspace to
          shorten.
        </span>
      </p>
    </div>
  );
}

function Chip({
  onClick,
  children,
}: {
  onClick?: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className="press type-caption-strong h-11 rounded-sm px-2 hover:bg-tile disabled:text-ink-subtle/50"
    >
      {children}
    </button>
  );
}
