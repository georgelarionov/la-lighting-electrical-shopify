import {useEffect, useRef, useState} from 'react';
import {cn} from '~/lib/utils';

/**
 * Scroll-reveal wrapper used across the redesigned pages. Fades + lifts its
 * children in once they enter the viewport (IntersectionObserver, once). The
 * motion itself lives in `.reveal` / `.reveal.waiting` in tailwind.css and is
 * disabled under `prefers-reduced-motion`.
 */
export function Reveal({
  children,
  className,
  delay = 0,
  as: Tag = 'div',
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  as?: 'div' | 'section' | 'li' | 'article';
}) {
  const ref = useRef<HTMLElement>(null);
  const [waiting, setWaiting] = useState(false);

  useEffect(() => {
    const el = ref.current;
    // Server content stays visible, including when scripting is unavailable.
    if (
      !el ||
      el.getBoundingClientRect().top < window.innerHeight ||
      !('IntersectionObserver' in window) ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;
    setWaiting(true);
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setWaiting(false);
          io.disconnect();
        }
      },
      {rootMargin: '48px 0px'},
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <Tag
      ref={ref as never}
      className={cn('reveal', waiting && 'waiting', className)}
      style={{transitionDelay: delay ? `${delay}ms` : undefined}}
    >
      {children}
    </Tag>
  );
}
