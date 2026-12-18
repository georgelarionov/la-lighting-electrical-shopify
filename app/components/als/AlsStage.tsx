import {useEffect, useRef, useState} from 'react';
import {CONNECTOR_FT, hasArm, spread, type ShapeSize} from '~/lib/als';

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
const HALF = CONNECTOR_FT / 2; // a connector reaches this far along each arm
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
  /** A connector (its diffuser is a plus/L/T outline). */
  node?: boolean;
  /** Hairlines where this part butts against the next one. */
  seams?: Array<[P3, P3]>;
  cables?: P3[];
  /** Uplight: a soft pool on the ceiling, wider than the section. */
  wash?: P3[];
};

/** A flat outline (clockwise, y south) extruded from z0 to z1. */
function prism(
  outline: Array<[number, number]>,
  z0: number,
  z1: number,
): Face[] {
  const sides = outline.flatMap(([x0, y0], i): Face[] => {
    const [x1, y1] = outline[(i + 1) % outline.length];
    if (x0 === x1 && y0 === y1) return [];
    return [
      {
        n: [Math.sign(y1 - y0), -Math.sign(x1 - x0), 0],
        pts: [
          [x0, y0, z0],
          [x1, y1, z0],
          [x1, y1, z1],
          [x0, y0, z1],
        ],
      },
    ];
  });
  // The top face is never seen from below, so it is not drawn.
  return [
    {n: [0, 0, -1], bottom: true, pts: outline.map(([x, y]): P3 => [x, y, z0])},
    ...sides,
  ];
}

const box = (
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
) =>
  prism(
    [
      [x0, y0],
      [x1, y0],
      [x1, y1],
      [x0, y1],
    ],
    z0,
    z1,
  );

/** Plus/L/T outline around (0, 0): arms reach `ext` where they meet a section, else stop at `w`. */
const cross = (w: number, [E, S, Wd, N]: number[]): Array<[number, number]> => [
  [w, -w],
  [E, -w],
  [E, w],
  [w, w],
  [w, S],
  [-w, S],
  [-w, w],
  [-Wd, w],
  [-Wd, -w],
  [-w, -w],
  [-w, -N],
  [w, -N],
];

const CEIL = H_PROF + DROP;
const band = (
  horiz: boolean,
  a: number,
  b: number,
  c: number,
  w: number,
): P3[] =>
  horiz
    ? [
        [a, c - w, CEIL],
        [b, c - w, CEIL],
        [b, c + w, CEIL],
        [a, c + w, CEIL],
      ]
    : [
        [c - w, a, CEIL],
        [c + w, a, CEIL],
        [c + w, b, CEIL],
        [c - w, b, CEIL],
      ];

function solidsOf({segs, nodes}: ReturnType<typeof spread>): Solid[] {
  const isNode = (x: number, y: number) =>
    nodes.some((n) => n.x === x && n.y === y);
  // Another section starts here: a straight joint.
  const joined = (x: number, y: number, self: number) =>
    segs.some(
      (g, j) =>
        j !== self &&
        ((g.x1 === x && g.y1 === y) || (g.x2 === x && g.y2 === y)),
    );
  const hw = W_PROF / 2;
  const iw = hw * 0.66;
  const e = 0.03; // diffuser inset at a free end cap
  const ej = 0.008; // ...and at a joint: the hairline between two parts
  const out: Solid[] = [];
  segs.forEach((g, i) => {
    const horiz = g.y1 === g.y2;
    const a = horiz ? Math.min(g.x1, g.x2) : Math.min(g.y1, g.y2);
    const b = horiz ? Math.max(g.x1, g.x2) : Math.max(g.y1, g.y2);
    const c = horiz ? g.y1 : g.x1;
    const pt = (t: number) => (horiz ? ([t, c] as const) : ([c, t] as const));
    const A = a + (isNode(...pt(a)) ? HALF : 0);
    const B = b - (isNode(...pt(b)) ? HALF : 0);
    const ea = A !== a || joined(...pt(a), i) ? ej : e;
    const eb = B !== b || joined(...pt(b), i) ? ej : e;
    const at = (f: number, z: number, d = 0): P3 =>
      horiz ? [A + (B - A) * f, c + d, z] : [c + d, A + (B - A) * f, z];
    const seam = (t: number): [P3, P3] =>
      horiz
        ? [
            [t, c - hw, -0.002],
            [t, c + hw, -0.002],
          ]
        : [
            [c - hw, t, -0.002],
            [c + hw, t, -0.002],
          ];
    out.push({
      key: `s${i}`,
      part: `section-${g.ft} ft`,
      faces: horiz
        ? box(A, B, c - hw, c + hw, 0, H_PROF)
        : box(c - hw, c + hw, A, B, 0, H_PROF),
      center: at(0.5, H_PROF / 2),
      diffuser: horiz
        ? [
            [A + ea, c - iw, -0.001],
            [B - eb, c - iw, -0.001],
            [B - eb, c + iw, -0.001],
            [A + ea, c + iw, -0.001],
          ]
        : [
            [c - iw, A + ea, -0.001],
            [c + iw, A + ea, -0.001],
            [c + iw, B - eb, -0.001],
            [c - iw, B - eb, -0.001],
          ],
      seams: [
        ...(A !== a || joined(...pt(a), i) ? [seam(A)] : []),
        ...(B !== b || joined(...pt(b), i) ? [seam(B)] : []),
      ],
      cables: [at(0.1, H_PROF), at(0.9, H_PROF)],
      // Indirect light spreads: ~2.5 ft past each side, fading out (radial fill).
      wash: band(horiz, A - 1.5, B + 1.5, c, 2.6),
    });
  });
  for (const n of nodes) {
    // The connector is the profile itself: same width and height, its arms
    // running HALF out to meet the sections, so only a hairline shows. Its
    // diffuser runs through the center, so the light turns the corner.
    const arm = (dx: number, dy: number) => hasArm(segs, n, dx, dy);
    const dirs = [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ] as const;
    const reach = (w: number, end: number) =>
      dirs.map(([dx, dy]) => (arm(dx, dy) ? end : w));
    const lift = ([x, y]: [number, number], z: number): P3 => [
      n.x + x,
      n.y + y,
      z,
    ];
    out.push({
      key: `n${n.x},${n.y}`,
      part: `connector-${n.type}`,
      node: true,
      faces: prism(
        cross(hw, reach(hw, HALF)).map(([x, y]) => [n.x + x, n.y + y]),
        0,
        H_PROF,
      ),
      center: [n.x, n.y, H_PROF / 2],
      diffuser: cross(iw, reach(iw, HALF - ej)).map((p) => lift(p, -0.001)),
      seams: dirs
        .filter(([dx, dy]) => arm(dx, dy))
        .map(([dx, dy]): [P3, P3] => [
          [n.x + dx * HALF - dy * hw, n.y + dy * HALF - dx * hw, -0.002],
          [n.x + dx * HALF + dy * hw, n.y + dy * HALF + dx * hw, -0.002],
        ]),
    });
  }
  return out;
}

/* Finish × lights → face colors. Lit = dark room, the light is the only source. */
const PAINT = {
  Black: {
    lit: {
      key: '#34363b',
      fill: '#1b1c1f',
      end: '#26282c',
      bottom: '#111214',
      off: '#8d8f93',
      seam: '#000',
    },
    unlit: {
      key: '#45474c',
      fill: '#1f2023',
      end: '#2f3135',
      bottom: '#18191b',
      off: '#e6e6e3',
      seam: '#000',
    },
  },
  White: {
    lit: {
      key: '#d4d6d9',
      fill: '#8f9297',
      end: '#b2b5b9',
      bottom: '#7d8085',
      off: '#9a9ca0',
      seam: '#55585d',
    },
    unlit: {
      key: '#fbfbfb',
      fill: '#c9cbce',
      end: '#dedfe1',
      bottom: '#d3d5d8',
      off: '#f4f4f2',
      seam: '#9a9da2',
    },
  },
} as const;
// Diffuser face and its glow per color temperature: 3000K reads warm,
// 3500K neutral, 4000K a clean cool white (never blue).
const CORE: Record<string, string> = {
  '3000K': '#ffe6c2',
  '3500K': '#fff4e6',
  '4000K': '#fbfcff',
};
const BLOOM: Record<string, string> = {
  '3000K': '#ffbd70',
  '3500K': '#ffe0b8',
  '4000K': '#eef3ff',
};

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
  const drag = useRef<{id: number; x: number; y: number} | null>(null);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      const {width, height} = e.contentRect;
      if (width && height) setSize({w: width, h: height});
    });
    ro.observe(el);
    const cancel = () => {
      drag.current = null;
    };
    window.addEventListener('blur', cancel);
    return () => {
      ro.disconnect();
      window.removeEventListener('blur', cancel);
      cancelAnimationFrame(frame.current);
    };
  }, []);

  // Keep the view attached to the pointer. Even on high-frequency input,
  // draw at most once per frame, with no inertia after release.
  const turn = (dt: number, dp = 0, immediate = false) => {
    target.current = {
      t: target.current.t + dt,
      p: Math.min(62, Math.max(16, target.current.p + dp)),
    };
    setTouched(true);
    if (immediate) {
      setView(target.current);
    } else if (!frame.current) {
      frame.current = requestAnimationFrame(() => {
        frame.current = 0;
        setView(target.current);
      });
    }
  };
  const yaw = ((Math.round(view.t) % 360) + 360) % 360;

  /* ------------------------------ projection ------------------------------ */
  const {w: W, h: H} = size;
  const geo = spread(shape);
  const solids = solidsOf(geo);
  const xs = geo.segs.flatMap((g) => [g.x1, g.x2]);
  const ys = geo.segs.flatMap((g) => [g.y1, g.y2]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const R = Math.max(
    1,
    ...geo.segs.flatMap((g) => [
      Math.hypot(g.x1 - cx, g.y1 - cy),
      Math.hypot(g.x2 - cx, g.y2 - cy),
    ]),
  );
  const cam = R * 2.4 + 9;
  const th = (view.t * Math.PI) / 180;
  const ph = (view.p * Math.PI) / 180;
  const [ct, st, cp, sp] = [
    Math.cos(th),
    Math.sin(th),
    Math.cos(ph),
    Math.sin(ph),
  ];
  const project = ([x, y, z]: P3) => {
    const dx = x - cx;
    const dy = y - cy;
    const xr = dx * ct - dy * st;
    const yr = dx * st + dy * ct;
    const up = -yr * sp + z * cp;
    const d = yr * cp + z * sp;
    const s = cam / (cam + d);
    return {x: xr * s, y: -up * s, d, s};
  };
  // Fit both the housing and suspension in every orientation. Use a stable
  // scale while turning, reducing it only when a corner reaches the margin.
  const points = solids.flatMap((s) => [
    ...s.faces[0].pts.map(project),
    ...(s.cables ?? []).map(([x, y]) => project([x, y, H_PROF + DROP])),
  ]);
  const left = Math.min(...points.map((p) => p.x));
  const right = Math.max(...points.map((p) => p.x));
  const top = Math.min(...points.map((p) => p.y));
  const bottom = Math.max(...points.map((p) => p.y));
  const inset = W < 500 ? 52 : 86;
  const safeHeight = Math.max(90, H - (H < 460 ? 132 : 210));
  const scale = Math.min(
    (W - inset * 2) / (right - left),
    safeHeight / (bottom - top),
    (W * 0.44) / R,
    safeHeight * 0.185,
  );
  const ox = (W - (left + right) * scale) / 2;
  const oy = (H - (top + bottom) * scale) / 2 - (H < 460 ? 8 : 16);
  const pr = (p: P3) => {
    const {x, y, d, s} = project(p);
    return {x: ox + x * scale, y: oy + y * scale, d, s};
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

  const paint =
    PAINT[finish === 'White' ? 'White' : 'Black'][lit ? 'lit' : 'unlit'];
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
    grid.push([
      [cx + k, cy - E, H_PROF + DROP],
      [cx + k, cy + E, H_PROF + DROP],
    ]);
    grid.push([
      [cx - E, cy + k, H_PROF + DROP],
      [cx + E, cy + k, H_PROF + DROP],
    ]);
  }
  const ceilC = pr([cx, cy, H_PROF + DROP]);

  // Section lengths, set just outside the layout. Sections drawn shorter
  // than a label (big layouts, phones) go unlabeled rather than pile up.
  const labels = geo.segs
    .flatMap((g, i) => {
      const a = pr([g.x1, g.y1, 0]);
      const b = pr([g.x2, g.y2, 0]);
      if (Math.hypot(a.x - b.x, a.y - b.y) < 52) return [];
      const horiz = g.y1 === g.y2;
      const mx = (g.x1 + g.x2) / 2;
      const my = (g.y1 + g.y2) / 2;
      const off = Math.max(0.75, 23 / scale);
      const p = horiz
        ? pr([mx, my + (Math.sign(my - cy) || 1) * off, 0])
        : pr([mx + (Math.sign(mx - cx) || 1) * off, my, 0]);
      if (p.x < 28 || p.x > W - (lit ? 66 : 28) || p.y < 54 || p.y > H - 66)
        return [];
      return [{key: `s${i}`, x: p.x, y: p.y, text: `${g.ft} ft`, small: false}];
    })
    // Each connector's own 0.5 ft, set off its open side (outside an L's
    // corner, opposite a T's stem). Sections win when labels collide.
    .concat(
      geo.nodes.flatMap((n) => {
        let [dx, dy] = [0, 0];
        for (const [ax, ay] of [
          [1, 0],
          [0, 1],
          [-1, 0],
          [0, -1],
        ] as const) {
          if (!hasArm(geo.segs, n, ax, ay)) [dx, dy] = [dx + ax, dy + ay];
        }
        if (!dx && !dy) [dx, dy] = [Math.sign(n.x - cx) || 1, -1];
        const k = Math.max(0.6, 20 / scale) / Math.hypot(dx, dy);
        const p = pr([n.x + dx * k, n.y + dy * k, 0]);
        if (p.x < 28 || p.x > W - 28 || p.y < 54 || p.y > H - 66) return [];
        return [
          {
            key: `n${n.x},${n.y}`,
            x: p.x,
            y: p.y,
            text: `${CONNECTOR_FT} ft`,
            small: true,
          },
        ];
      }),
    )
    .filter(
      (l, i, all) =>
        !all
          .slice(0, i)
          .some((t) => Math.abs(t.x - l.x) < 42 && Math.abs(t.y - l.y) < 18),
    );

  const line = lit ? '#fff' : '#1d1d1f';
  const fg = lit ? 'rgba(255,255,255,' : 'rgba(29,29,31,';
  const dim = (s: Solid) => (highlight && s.part !== highlight ? 0.22 : 1);

  // The glow sits on its own layers, blurred by CSS: Safari runs an SVG
  // <filter> on the CPU, which took the drag down to 5 fps.
  const layer = {
    viewBox: `0 0 ${W} ${H}`,
    width: W,
    height: H,
    className: 'als-model absolute inset-0 h-full w-full select-none',
    'aria-hidden': true,
  };
  const blurred = (px: number, opacity: number, children: React.ReactNode) => (
    <svg
      {...layer}
      className={`${layer.className} overflow-visible will-change-transform`}
      style={{filter: `blur(${px}px)`, opacity}}
    >
      {children}
    </svg>
  );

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
      aria-valuenow={yaw}
      aria-valuetext={`Turned ${yaw} degrees`}
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = {id: e.pointerId, x: e.clientX, y: e.clientY};
      }}
      onPointerMove={(e) => {
        if (drag.current?.id !== e.pointerId) return;
        turn(
          (e.clientX - drag.current.x) * 0.32,
          -(e.clientY - drag.current.y) * 0.18,
        );
        drag.current = {id: e.pointerId, x: e.clientX, y: e.clientY};
      }}
      onLostPointerCapture={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
      onDoubleClick={() => {
        target.current = VIEW;
        setView(VIEW);
      }}
      onKeyDown={(e) => {
        const k = {
          ArrowLeft: [-15, 0],
          ArrowRight: [15, 0],
          ArrowUp: [0, 6],
          ArrowDown: [0, -6],
        }[e.key];
        if (!k) return;
        e.preventDefault();
        turn(k[0], k[1], true);
      }}
      // Horizontal drags turn it; vertical swipes still scroll the page on phones.
      style={{touchAction: 'pan-y'}}
    >
      <svg {...layer}>
        <defs>
          <radialGradient
            id="als-fade"
            cx={ceilC.x}
            cy={ceilC.y}
            r={Math.max(W, H) * 0.55}
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0" stopColor={line} stopOpacity={lit ? 0.07 : 0.09} />
            <stop offset="1" stopColor={line} stopOpacity="0" />
          </radialGradient>
          <radialGradient
            id="als-wash"
            cx={ceilC.x}
            cy={pr([cx, cy, 0]).y}
            r={R * scale * 1.9}
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0" stopColor={bloom} stopOpacity="0.13" />
            <stop offset="1" stopColor={bloom} stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* ceiling */}
        <g stroke="url(#als-fade)" strokeWidth="1">
          {grid.map(([a, b]) => {
            const p = pr(a);
            const q = pr(b);
            return (
              <line
                key={a.join() + ':' + b.join()}
                x1={p.x.toFixed(1)}
                y1={p.y.toFixed(1)}
                x2={q.x.toFixed(1)}
                y2={q.y.toFixed(1)}
              />
            );
          })}
        </g>
        {lit && (
          <rect
            className="als-glow"
            width={W}
            height={H}
            fill="url(#als-wash)"
            style={{opacity: Math.max(down, upl)}}
          />
        )}
      </svg>

      {/* uplight: the ceiling over each section */}
      {lit && (
        <div
          key={`u${shapeKey}`}
          className="als-glow als-swap absolute inset-0"
          style={{mixBlendMode: 'screen', opacity: upl}}
        >
          {blurred(
            28,
            0.7,
            <>
              <defs>
                <radialGradient id="als-up">
                  <stop offset="0" stopColor={bloom} stopOpacity="0.8" />
                  <stop offset="0.6" stopColor={bloom} stopOpacity="0.32" />
                  <stop offset="1" stopColor={bloom} stopOpacity="0" />
                </radialGradient>
              </defs>
              {solids.map(
                (s) =>
                  s.wash && (
                    <polygon
                      key={s.key}
                      points={poly(s.wash)}
                      fill="url(#als-up)"
                      style={{opacity: dim(s)}}
                    />
                  ),
              )}
            </>,
          )}
        </div>
      )}

      <svg {...layer}>
        <g key={shapeKey} className="als-swap">
          {/* cables + canopies */}
          {solids.flatMap((s) =>
            (s.cables ?? []).map((c) => {
              const a = pr(c);
              const b = pr([c[0], c[1], H_PROF + DROP]);
              const r = 0.13 * scale * b.s;
              return (
                <g key={`${s.key}c${c.join()}`} style={{opacity: dim(s)}}>
                  <line
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke={`${fg}${lit ? 0.38 : 0.45})`}
                    strokeWidth="1"
                  />
                  <ellipse
                    cx={b.x}
                    cy={b.y}
                    rx={r}
                    ry={r * Math.abs(sp)}
                    fill={paint.fill}
                    stroke={`${fg}0.25)`}
                    strokeWidth="0.75"
                  />
                </g>
              );
            }),
          )}

          {/* Sides first, far to near, then every bottom on top: the bottoms
              share z = 0, the plane nearest a viewer below, so no side can
              hide them (a far connector stays whole next to a near section). */}
          {[false, true].map((bottoms) =>
            sorted.map((s) => {
              const hl = highlight === s.part;
              const blue = hl && (s.node || !s.diffuser);
              return (
                <g key={s.key + bottoms} style={{opacity: dim(s)}}>
                  {s.faces
                    .filter((f) => !!f.bottom === bottoms && facing(f.n) > 0)
                    .map((f) => (
                      <polygon
                        // Connector sides share normals, so the points key them.
                        key={f.pts[0].join()}
                        points={poly(f.pts)}
                        style={{
                          fill: blue
                            ? '#3e6ae1'
                            : f.bottom
                              ? paint.bottom
                              : keyLit(f.n)
                                ? paint.key
                                : Math.abs(f.n[0])
                                  ? paint.end
                                  : paint.fill,
                        }}
                      />
                    ))}
                  {bottoms && s.diffuser && !(hl && s.node) && (
                    <>
                      <polygon points={poly(s.diffuser)} fill={paint.off} />
                      {lit && (
                        <polygon
                          className="als-core"
                          points={poly(s.diffuser)}
                          style={{fill: core, opacity: down}}
                        />
                      )}
                    </>
                  )}
                  {bottoms &&
                    s.seams?.map(([a, b]) => {
                      const p = pr(a);
                      const q = pr(b);
                      return (
                        <line
                          key={a.join()}
                          x1={p.x.toFixed(1)}
                          y1={p.y.toFixed(1)}
                          x2={q.x.toFixed(1)}
                          y2={q.y.toFixed(1)}
                          stroke={paint.seam}
                          strokeWidth="1"
                        />
                      );
                    })}
                  {bottoms && hl && !s.node && (
                    <polygon
                      points={poly(s.faces[0].pts)}
                      fill="none"
                      stroke="#6b8cff"
                      strokeWidth="2"
                    />
                  )}
                </g>
              );
            }),
          )}
        </g>
      </svg>

      {/* bloom: blurred copies of the lit diffusers */}
      {lit && (
        <div
          key={`b${shapeKey}`}
          className="als-glow als-swap absolute inset-0"
          style={{mixBlendMode: 'screen', opacity: down}}
        >
          {blurred(
            34,
            0.42,
            solids.map(
              (s) =>
                s.diffuser && (
                  <polygon
                    key={s.key}
                    points={poly(s.diffuser)}
                    style={{fill: bloom, opacity: dim(s)}}
                  />
                ),
            ),
          )}
          {blurred(
            9,
            0.6,
            solids.map(
              (s) =>
                s.diffuser && (
                  <polygon
                    key={s.key}
                    points={poly(s.diffuser)}
                    style={{fill: core, opacity: dim(s)}}
                  />
                ),
            ),
          )}
        </div>
      )}

      <svg {...layer}>
        {/* lengths */}
        <g
          className="tnum"
          fontSize="13"
          textAnchor="middle"
          fill={`${fg}0.8)`}
          // A halo keeps lengths readable over the uplight's ceiling wash.
          stroke={lit ? 'rgba(12,12,14,0.6)' : 'rgba(255,255,255,0.85)'}
          strokeWidth={3}
          strokeLinejoin="round"
          paintOrder="stroke"
          style={{fontFeatureSettings: '"tnum"'}}
        >
          {labels.map((l) => (
            <text
              key={l.key}
              x={l.x}
              y={l.y + 4}
              fontSize={l.small ? 12 : undefined}
              opacity={l.small ? 0.75 : undefined}
            >
              {l.text}
            </text>
          ))}
        </g>
      </svg>
      <p
        className={`pointer-events-none absolute type-fine bottom-7 left-6 hidden lg:block motion-safe:transition-opacity motion-safe:duration-200 ${lit ? 'text-white/75' : 'text-ink-subtle'} ${touched ? 'opacity-0' : 'opacity-100'}`}
      >
        Drag to turn
      </p>
    </div>
  );
}
