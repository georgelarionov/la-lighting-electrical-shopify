import {useEffect, useState} from 'react';
import {Link, useLocation} from 'react-router';
import {ArrowRight, X} from 'lucide-react';
import thumb from '~/assets/viz/demo-after.jpg?url';

const DISMISSED = 'lale:viz-pill-dismissed';

/**
 * Floating "See it in your space" pill, stacked just above the Zoho chat bubble
 * (bottom-right) on every page except /visualizer itself. It steps aside while a
 * product buy bar is up — `html[data-buybar]` lifts the chat bubble into this
 * spot (rule in tailwind.css). Closing it is remembered per browser.
 */
export function VisualizerPill() {
  const {pathname} = useLocation();
  const [show, setShow] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem(DISMISSED)) return;
    } catch {
      // Storage blocked (private mode): just show it.
    }
    // Appears once the visitor starts scrolling, so it never sits on top of
    // a page's first screen (its own hero CTA, the chat greeting).
    const onScroll = () => {
      if (window.scrollY < 300) return;
      setShow(true);
      window.removeEventListener('scroll', onScroll);
    };
    window.addEventListener('scroll', onScroll, {passive: true});
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (!show || pathname.startsWith('/visualizer')) return null;

  const dismiss = () => {
    setShow(false);
    try {
      localStorage.setItem(DISMISSED, '1');
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="viz-pill group fixed bottom-[84px] right-3 z-40 sm:right-4"
      style={{animation: 'fadeUp 500ms var(--ease-out) both'}}
    >
      <Link
        to="/visualizer"
        prefetch="intent"
        className="press flex items-center gap-3 rounded-full bg-white py-1.5 pl-1.5 pr-4 shadow-[0_14px_36px_-12px_rgba(10,20,50,0.45)] ring-1 ring-black/5 transition-shadow hover:shadow-[0_18px_44px_-12px_rgba(10,20,50,0.55)]"
      >
        <img
          src={thumb}
          alt=""
          width={40}
          height={40}
          className="size-10 shrink-0 rounded-full object-cover"
        />
        <span className="min-w-0">
          <span className="block text-[13px] font-semibold leading-tight text-ink">
            See it in your space
          </span>
          <span className="mt-0.5 hidden text-[11.5px] leading-tight text-ink-muted sm:block">
            Try our fixtures on a photo of your room
          </span>
        </span>
        <ArrowRight className="size-4 shrink-0 text-primary transition-transform duration-200 group-hover:translate-x-0.5" />
      </Link>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Hide the visualizer prompt"
        className="absolute -left-1.5 -top-1.5 grid size-6 place-items-center rounded-full bg-white text-ink-muted shadow ring-1 ring-black/10 transition-colors hover:text-ink"
      >
        <X className="size-3" strokeWidth={2.2} />
      </button>
    </div>
  );
}
