import {useEffect, useRef, useState} from 'react';
import type {ShapeSize} from '~/lib/als';

/*
 * The configured ALS layout, drawn in 3D as seen from below: sections, the
 * connectors that join them, the cables and the ceiling grid. Plain SVG with a
 * tiny perspective projection (painter's sort per part), so it renders on the
 * server and needs no 3D library.
 *
 * ponytail: the profile cross-section (W_PROF × H_PROF) and the cable drop are
 * drawing values, not the spec sheet (pending, C10). The plan geometry and the
 * section lengths are the real ones from app/lib/als.ts.
 */
const W_PROF = 0.24; // ft
const H_PROF = 0.26;
const NODE = 0.36; // connector block
const DROP = 3; // ft of cable drawn up to the ceiling
const VIEW = {t: -32, p: 36}; // yaw / pitch in degrees

type P3 = [number, number, number];
type Face = {n: P3; pts: P3[]; bottom?: boolean};
type Solid = {
  key: string;
  part: string;
  faces: Face[];
  center: P3;
  diffuser?: P3[];
  cables?: P3[];
  /** Uplight: a soft pool on the ceiling, wider than the section. */
  wash?: P3[];
};

function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): Face[] {
  // The top face is never seen from below, so it is not drawn.
  return [
    {n: [0, 0, -1], bottom: true, pts: [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]]},
    {n: [0, -1, 0], pts: [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]},
    {n: [0, 1, 0], pts: [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]]},
    {n: [-1, 0, 0], pts: [[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]]},
    {n: [1, 0, 0], pts: [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]]},
  ];
}

const CEIL = H_PROF + DROP;
const band = (horiz: boolean, a: number, b: number, c: number, w: number): P3[] =>
  horiz
    ? [[a, c - w, CEIL], [b, c - w, CEIL], [b, c + w, CEIL], [a, c + w, CEIL]]
    : [[c - w, a, CEIL], [c + w, a, CEIL], [c + w, b, CEIL], [c - w, b, CEIL]];

function solidsOf(shape: ShapeSize): Solid[] {
  const isNode = (x: number, y: number) => shape.nodes.some((n) => n.x === x && n.y === y);
  const out: Solid[] = [];
  shape.segs.forEach((g, i) => {
    const horiz = g.y1 === g.y2;
    const a = horiz ? Math.min(g.x1, g.x2) : Math.min(g.y1, g.y2);
    const b = horiz ? Math.max(g.x1, g.x2) : Math.max(g.y1, g.y2);
    const c = horiz ? g.y1 : g.x1;
    const A = a + (isNode(horiz ? a : c, horiz ? c : a) ? NODE / 2 : 0);
    const B = b - (isNode(horiz ? b : c, horiz ? c : b) ? NODE / 2 : 0);
    const hw = W_PROF / 2;
    const iw = hw * 0.66;
    const e = 0.03;
    const at = (f: number, z: number, d = 0): P3 =>
      horiz ? [A + (B - A) * f, c + d, z] : [c + d, A + (B - A) * f, z];
    out.push({
      key: `s${i}`,
      part: `section-${b - a} ft`,
      faces: horiz ? box(A, B, c - hw, c + hw, 0, H_PROF) : box(c - hw, c + hw, A, B, 0, H_PROF),
      center: at(0.5, H_PROF / 2),
      diffuser: horiz
        ? [[A + e, c - iw, -0.001], [B - e, c - iw, -0.001], [B - e, c + iw, -0.001], [A + e, c + iw, -0.001]]
        : [[c - iw, A + e, -0.001], [c + iw, A + e, -0.001], [c + iw, B - e, -0.001], [c - iw, B - e, -0.001]],
      cables: [at(0.1, H_PROF), at(0.9, H_PROF)],
      // Indirect light spreads: ~2.5 ft past each side, fading out (radial fill).
      wash: band(horiz, A - 1.5, B + 1.5, c, 2.6),
    });
  });
  for (const n of shape.nodes) {
    const h = NODE / 2;
    out.push({
      key: `n${n.x},${n.y}`,
      part: `connector-${n.type}`,
      faces: box(n.x - h, n.x + h, n.y - h, n.y + h, -0.012, H_PROF + 0.012),
      center: [n.x, n.y, H_PROF / 2],
    });
  }
  return out;
}

/* Finish × lights → face colors. Lit = dark room, the light is the only source. */
const PAINT = {
  Black: {
    lit: {key: '#34363b', fill: '#1b1c1f', end: '#26282c', bottom: '#111214', off: '#8d8f93'},
    unlit: {key: '#45474c', fill: '#1f2023', end: '#2f3135', bottom: '#18191b', off: '#e6e6e3'},
  },
  White: {
    lit: {key: '#d4d6d9', fill: '#8f9297', end: '#b2b5b9', bottom: '#7d8085', off: '#9a9ca0'},
    unlit: {key: '#fbfbfb', fill: '#c9cbce', end: '#dedfe1', bottom: '#d3d5d8', off: '#f4f4f2'},
  },
} as const;
export const CORE: Record<string, string> = {'3000K': '#fff1dc', '3500K': '#fff8ee', '4000K': '#f5f8ff'};
export const BLOOM: Record<string, string> = {'3000K': '#ffb15a', '3500K': '#ffd6a0', '4000K': '#cfe0ff'};

export function AlsStage({
  shape,
  shapeKey,
  finish,
  cct,
  lit,
  mix = 0,
  highlight,
  className,
}: {
  shape: ShapeSize;
  /** Changes when the layout changes; replays the swap transition. */
  shapeKey: string;
  finish: string;
  cct: string;
  lit: boolean;
  /** Light balance: 0 = all down, 0.5 = both full, 1 = all up. */
  mix?: number;
  /** Part key ("section-8 ft", "connector-L") to single out, or null. */
  highlight: string | null;
  className?: string;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({w: 1000, h: 700});
  const [view, setView] = useState(VIEW);
  const target = useRef(VIEW);
  const frame = useRef(0);
  const drag = useRef<{x: number; y: number} | null>(null);
  const [touched, setTouched] = useState(false);
  const [intro, setIntro] = useState(true);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      const {width, height} = e.contentRect;
      if (width && height) setSize({w: width, h: height});
    });
    ro.observe(el);
    const t = setTimeout(() => setIntro(false), 2600);
    return () => {
      ro.disconnect();
      clearTimeout(t);
      cancelAnimationFrame(frame.current);
    };
  }, []);

  // Ease the view toward the target: drag sets the target, this follows it.
  const kick = () => {
    cancelAnimationFrame(frame.current);
    const step = () => {
      setView((v) => {
        const t = v.t + (target.current.t - v.t) * 0.16;
        const p = v.p + (target.current.p - v.p) * 0.16;
        const done = Math.abs(target.current.t - t) < 0.05 && Math.abs(target.current.p - p) < 0.05;
        if (!done) frame.current = requestAnimationFrame(step);
        return done ? target.current : {t, p};
      });
    };
    frame.current = requestAnimationFrame(step);
  };
  const turn = (dt: number, dp = 0) => {
    target.current = {
      t: target.current.t + dt,
      p: Math.min(62, Math.max(16, target.current.p + dp)),
    };
    setTouched(true);
    kick();
  };

  /* ------------------------------ projection ------------------------------ */
  const {w: W, h: H} = size;
  const solids = solidsOf(shape);
  const xs = shape.segs.flatMap((g) => [g.x1, g.x2]);
  const ys = shape.segs.flatMap((g) => [g.y1, g.y2]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const R = Math.max(1, ...shape.segs.flatMap((g) => [Math.hypot(g.x1 - cx, g.y1 - cy), Math.hypot(g.x2 - cx, g.y2 - cy)]));
  const p0 = (VIEW.p * Math.PI) / 180;
  // Fit at the default pitch so the scale never pumps while you drag.
  const scale = Math.min(
    // Phones leave room for the up/down slider on the right edge.
    ((W < 640 ? 0.34 : 0.42) * W) / R,
    (0.34 * H) / (R * Math.sin(p0) + DROP * Math.cos(p0) * 0.6),
    H * 0.17,
  );
  const cam = R * 2.4 + 9;
  const th = (view.t * Math.PI) / 180;
  const ph = (view.p * Math.PI) / 180;
  const [ct, st, cp, sp] = [Math.cos(th), Math.sin(th), Math.cos(ph), Math.sin(ph)];
  const ox = W / 2;
  const oy = H * 0.5 + DROP * Math.cos(p0) * scale * 0.42;
  const pr = ([x, y, z]: P3) => {
    const dx = x - cx;
    const dy = y - cy;
    const xr = dx * ct - dy * st;
    const yr = dx * st + dy * ct;
    const up = -yr * sp + z * cp;
    const d = yr * cp + z * sp;
    const s = cam / (cam + d);
    return {x: ox + xr * s * scale, y: oy - up * s * scale, d, s};
  };
  const poly = (pts: P3[]) =>
    pts
      .map((p) => {
        const q = pr(p);
        return `${q.x.toFixed(1)},${q.y.toFixed(1)}`;
      })
      .join(' ');
  const facing = ([nx, ny, nz]: P3) => -(nx * st + ny * ct) * cp - nz * sp;
  // Key light from the viewer's upper left: sides turned to it read lighter.
  const keyLit = ([nx, ny]: P3) => nx * ct - ny * st < 0;

  const paint = PAINT[finish === 'White' ? 'White' : 'Black'][lit ? 'lit' : 'unlit'];
  const sorted = [...solids].sort((a, b) => pr(b.center).d - pr(a.center).d);
  const core = CORE[cct] ?? CORE['3500K'];
  const bloom = BLOOM[cct] ?? BLOOM['3500K'];
  // Each side runs at full until the balance passes the middle, then dims out.
  const down = lit ? Math.min(1, 2 * (1 - mix)) : 0;
  const upl = lit ? Math.min(1, 2 * mix) : 0;

  // Ceiling grid (2 ft tiles) around the layout, faded out at the edges.
  const E = Math.ceil(R + 7);
  const grid: Array<[P3, P3]> = [];
  for (let k = -E; k <= E; k += 2) {
    grid.push([[cx + k, cy - E, H_PROF + DROP], [cx + k, cy + E, H_PROF + DROP]]);
    grid.push([[cx - E, cy + k, H_PROF + DROP], [cx + E, cy + k, H_PROF + DROP]]);
  }
  const ceilC = pr([cx, cy, H_PROF + DROP]);

  // Section lengths, set just outside the layout. Sections drawn shorter
  // than a label (big layouts, phones) go unlabeled rather than pile up.
  const labels = shape.segs.flatMap((g, i) => {
    const a = pr([g.x1, g.y1, 0]);
    const b = pr([g.x2, g.y2, 0]);
    if (Math.hypot(a.x - b.x, a.y - b.y) < 52) return [];
    const horiz = g.y1 === g.y2;
    const len = Math.abs(g.x2 - g.x1) + Math.abs(g.y2 - g.y1);
    const mx = (g.x1 + g.x2) / 2;
    const my = (g.y1 + g.y2) / 2;
    const off = 0.75;
    const p = horiz
      ? pr([mx, my + (Math.sign(my - cy) || 1) * off, 0])
      : pr([mx + (Math.sign(mx - cx) || 1) * off, my, 0]);
    return [{key: i, x: p.x, y: p.y, text: `${len} ft`}];
  });

  const fg = lit ? 'rgba(255,255,255,' : 'rgba(29,29,31,';
  const dim = (s: Solid) => (highlight && s.part !== highlight ? 0.22 : 1);

  return (
    <div
      ref={wrap}
      className={className}
      tabIndex={0}
      // A turn control: ←/→ rotate, ↑/↓ tilt, like a slider over the angle.
      role="slider"
      aria-label="Turn the 3D view of your layout"
      aria-valuemin={0}
      aria-valuemax={359}
      aria-valuenow={Math.round(((view.t % 360) + 360) % 360)}
      aria-valuetext={`Turned ${Math.round(((view.t % 360) + 360) % 360)} degrees`}
      onPointerDown={(e) => {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        drag.current = {x: e.clientX, y: e.clientY};
      }}
      onPointerMove={(e) => {
        if (!drag.current) return;
        turn((e.clientX - drag.current.x) * 0.32, -(e.clientY - drag.current.y) * 0.18);
        drag.current = {x: e.clientX, y: e.clientY};
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
      onDoubleClick={() => {
        target.current = VIEW;
        kick();
      }}
      onKeyDown={(e) => {
        const k = {ArrowLeft: [-15, 0], ArrowRight: [15, 0], ArrowUp: [0, 6], ArrowDown: [0, -6]}[e.key];
        if (!k) return;
        e.preventDefault();
        turn(k[0], k[1]);
      }}
      // Horizontal drags turn it; vertical swipes still scroll the page on phones.
      style={{touchAction: 'pan-y'}}
    >
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className={`als-stage block h-full w-full select-none ${intro ? 'als-intro' : ''}`} aria-hidden>
        <defs>
          <radialGradient id="als-fade" cx={ceilC.x} cy={ceilC.y} r={Math.max(W, H) * 0.55} gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#fff" />
            <stop offset="1" stopColor="#000" />
          </radialGradient>
          <mask id="als-fade-mask">
            <rect width={W} height={H} fill="url(#als-fade)" />
          </mask>
          <radialGradient id="als-wash" cx={ceilC.x} cy={pr([cx, cy, 0]).y} r={R * scale * 1.5} gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor={bloom} stopOpacity="0.16" />
            <stop offset="1" stopColor={bloom} stopOpacity="0" />
          </radialGradient>
          <radialGradient id="als-up">
            <stop offset="0" stopColor={bloom} stopOpacity="0.85" />
            <stop offset="0.55" stopColor={bloom} stopOpacity="0.3" />
            <stop offset="1" stopColor={bloom} stopOpacity="0" />
          </radialGradient>
          <filter id="als-b3" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="18" />
          </filter>
          <filter id="als-b1" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="5" />
          </filter>
          <filter id="als-b2" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="22" />
          </filter>
        </defs>

        {/* ceiling */}
        <g mask="url(#als-fade-mask)" stroke={`${fg}${lit ? 0.07 : 0.09})`} strokeWidth="1">
          {grid.map(([a, b], i) => {
            const p = pr(a);
            const q = pr(b);
            return <line key={i} x1={p.x.toFixed(1)} y1={p.y.toFixed(1)} x2={q.x.toFixed(1)} y2={q.y.toFixed(1)} />;
          })}
        </g>
        {lit && <rect className="als-glow" width={W} height={H} fill="url(#als-wash)" style={{opacity: Math.max(down, upl), transition: 'opacity 300ms ease'}} />}

        {/* uplight: the ceiling over each section */}
        {lit && (
          <g key={`u${shapeKey}`} className="als-glow als-swap" style={{mixBlendMode: 'screen', opacity: upl, transition: 'opacity 300ms ease'}}>
            <g filter="url(#als-b3)" opacity="0.6">
              {solids.map((s) => s.wash && <polygon key={s.key} points={poly(s.wash)} fill="url(#als-up)" style={{opacity: dim(s)}} />)}
            </g>
          </g>
        )}

        <g key={shapeKey} className="als-swap">
          {/* cables + canopies */}
          {solids.flatMap((s) =>
            (s.cables ?? []).map((c, i) => {
              const a = pr(c);
              const b = pr([c[0], c[1], H_PROF + DROP]);
              const r = 0.13 * scale * b.s;
              return (
                <g key={`${s.key}c${i}`} style={{opacity: dim(s), transition: 'opacity 200ms ease'}}>
                  <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={`${fg}${lit ? 0.38 : 0.45})`} strokeWidth="1" />
                  <ellipse cx={b.x} cy={b.y} rx={r} ry={r * Math.abs(sp)} fill={paint.fill} stroke={`${fg}0.25)`} strokeWidth="0.75" />
                </g>
              );
            }),
          )}

          {/* bodies, far to near */}
          {sorted.map((s) => {
            const hl = highlight === s.part;
            return (
              <g key={s.key} style={{opacity: dim(s), transition: 'opacity 200ms ease'}}>
                {s.faces
                  .filter((f) => facing(f.n) > 0)
                  .map((f, i) => (
                    <polygon
                      key={i}
                      points={poly(f.pts)}
                      style={{
                        fill: hl && !s.diffuser ? '#3e6ae1' : f.bottom ? paint.bottom : keyLit(f.n) ? paint.key : Math.abs(f.n[0]) ? paint.end : paint.fill,
                        transition: 'fill 320ms ease',
                      }}
                    />
                  ))}
                {s.diffuser && <polygon points={poly(s.diffuser)} fill={paint.off} />}
                {s.diffuser && lit && (
                  <polygon className="als-core" points={poly(s.diffuser)} style={{fill: core, opacity: down, transition: 'fill 420ms ease, opacity 300ms ease'}} />
                )}
                {hl && <polygon points={poly(s.faces[0].pts)} fill="none" stroke="#6b8cff" strokeWidth="2" />}
              </g>
            );
          })}
        </g>

        {/* bloom: blurred copies of the lit diffusers */}
        {lit && (
          <g key={`b${shapeKey}`} className="als-glow als-swap" style={{mixBlendMode: 'screen', opacity: down, transition: 'opacity 300ms ease'}}>
            <g filter="url(#als-b2)" opacity="0.55">
              {solids.map((s) => s.diffuser && <polygon key={s.key} points={poly(s.diffuser)} style={{fill: bloom, transition: 'fill 420ms ease', opacity: dim(s)}} />)}
            </g>
            <g filter="url(#als-b1)" opacity="0.85">
              {solids.map((s) => s.diffuser && <polygon key={s.key} points={poly(s.diffuser)} style={{fill: core, transition: 'fill 420ms ease', opacity: dim(s)}} />)}
            </g>
          </g>
        )}

        {/* lengths */}
        <g className="tnum" fontSize="13" textAnchor="middle" fill={`${fg}${lit ? 0.62 : 0.7})`} style={{fontFeatureSettings: '"tnum"'}}>
          {labels.map((l) => (
            <text key={l.key} x={l.x} y={l.y + 4}>
              {l.text}
            </text>
          ))}
        </g>
      </svg>
      <p
        className={`pointer-events-none absolute bottom-[64px] left-1/2 lg:bottom-[132px] -translate-x-1/2 text-[12px] tracking-wide transition-opacity duration-500 ${lit ? 'text-white/55' : 'text-ink-subtle'} ${touched ? 'opacity-0' : 'opacity-100'}`}
      >
        Drag to turn
      </p>
    </div>
  );
}
