import {useId, useRef, useState} from 'react';
import {GripVertical} from 'lucide-react';
import {cn, responsive} from '~/lib/utils';

/** Before/after: drag (or arrow keys) to wipe between the two images. */
export function Compare({
  before,
  after,
  afterLabel,
  alt,
  loading,
  hint = false,
}: {
  before: string;
  after: string;
  afterLabel: string;
  alt: string;
  loading?: 'lazy' | 'eager';
  hint?: boolean;
}) {
  const instructions = useId();
  const [pos, setPos] = useState(50);
  const [used, setUsed] = useState(false);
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
      aria-valuetext={`${Math.round(pos)}% before, ${Math.round(100 - pos)}% ${afterLabel}`}
      aria-describedby={instructions}
      className="group absolute inset-0 overflow-hidden select-none focus-visible:-outline-offset-4 focus-visible:outline-white"
      style={{touchAction: 'pan-y'}}
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return;
        setUsed(true);
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e.clientX);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e.clientX);
      }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowDown')
          setPos((p) => Math.max(0, p - 5));
        else if (e.key === 'ArrowRight' || e.key === 'ArrowUp')
          setPos((p) => Math.min(100, p + 5));
        else if (e.key === 'Home') setPos(0);
        else if (e.key === 'End') setPos(100);
        else return;
        setUsed(true);
        e.preventDefault();
      }}
    >
      <span id={instructions} className="sr-only">
        Drag horizontally or use the arrow keys. Home shows the preview and End
        shows the original.
      </span>
      <img
        key={after}
        {...responsive(after)}
        sizes="(min-width: 1024px) 60vw, 100vw"
        loading={loading}
        alt={alt}
        draggable={false}
        className={cn(
          'absolute inset-0 size-full object-cover',
          !hint && 'motion-safe:animate-[fadeIn_200ms_var(--ease-out)]',
        )}
      />
      {/* Equal and opposite translations move the seam while keeping both
          pictures registered, including at fractional pointer positions. */}
      <div
        className="absolute inset-0 overflow-hidden"
        style={{transform: `translateX(${pos - 100}%)`}}
      >
        <img
          {...responsive(before)}
          sizes="(min-width: 1024px) 60vw, 100vw"
          loading={loading}
          alt=""
          draggable={false}
          className="size-full object-cover"
          style={{transform: `translateX(${100 - pos}%)`}}
        />
      </div>
      <div
        className="pointer-events-none absolute inset-0"
        style={{transform: `translateX(${pos}%)`}}
      >
        <div className="h-full w-0.5 -translate-x-1/2 bg-white/90" />
      </div>
      {/* Keep the grip fully visible at both keyboard and drag limits. */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{transform: `translateX(clamp(1.5rem, ${pos}%, 100% - 1.5rem))`}}
      >
        <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2">
          <span
            className={cn(
              'grid size-11 place-items-center rounded-full bg-white text-ink shadow-lg',
              'motion-safe:transition-transform motion-safe:duration-150 motion-safe:ease-out motion-safe:group-hover:scale-105 motion-safe:group-active:scale-95',
            )}
          >
            <GripVertical className="size-4" aria-hidden />
          </span>
          {hint && (
            <span
              aria-hidden
              className={cn(
                'type-fine absolute top-full text-white left-1/2 mt-2 -translate-x-1/2 rounded-sm bg-ink/85 px-3 py-1.5 whitespace-nowrap motion-safe:transition-opacity motion-safe:duration-150',
                used && 'opacity-0',
              )}
            >
              Drag to compare
            </span>
          )}
        </div>
      </div>
      {pos < 88 ? <Chip className="right-3 top-3">{afterLabel}</Chip> : null}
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
        'glass-dark pointer-events-none absolute rounded-sm px-2.5 py-1 type-fine font-medium text-white',
        className,
      )}
    >
      {children}
    </span>
  );
}
