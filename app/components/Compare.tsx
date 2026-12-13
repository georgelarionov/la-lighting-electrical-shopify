import {useRef, useState} from 'react';
import {ChevronsLeftRight} from 'lucide-react';
import {cn} from '~/lib/utils';

/** Before/after: drag (or arrow keys) to wipe between the two images. */
export function Compare({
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

/** Dark glass label pinned on a picture. */
export function Chip({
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
