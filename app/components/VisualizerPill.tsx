import {useEffect, useState} from 'react';
import {Link, useLocation} from 'react-router';
import {Image as ImageIcon, X} from 'lucide-react';

const DISMISSED = 'lale:viz-pill-dismissed';

/**
 * Floating "See it in your space" pill, stacked just above the Zoho chat bubble
 * (bottom-right) on every page except /visualizer itself. It steps aside while a
 * product buy bar is up — `html[data-buybar]` lifts the chat bubble into this
 * spot (rule in tailwind.css). Closing it is remembered per browser.
 */
export function VisualizerPill() {
  const {pathname} = useLocation();
  const product = pathname.match(/^\/products\/([^/]+)$/)?.[1];
  const [show, setShow] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  const eligible =
    !dismissed &&
    pathname !== '/' &&
    !pathname.startsWith('/visualizer') &&
    !pathname.endsWith('/design');
  useEffect(() => {
    let canShow = eligible;
    try {
      if (localStorage.getItem(DISMISSED)) canShow = false;
    } catch {
      // Storage may be disabled.
    }
    const root = document.documentElement;
    const footer = document.querySelector('footer#contact');
    const options = document.querySelector(
      '[data-product-page] #options, [data-eco]',
    );
    const protectControls =
      document.querySelector('[data-catalog], [data-visualizer]') ||
      pathname === '/' ||
      pathname === '/cart' ||
      pathname.startsWith('/products/');
    const controls =
      'button, input, select, textarea, summary, label, [role="slider"], a';
    function coversControl(x: number, y: number) {
      return document.elementsFromPoint(x, y).some((element) => {
        const control = element.closest(controls);
        return control && !control.closest('#zsiq_float, .viz-pill');
      });
    }
    let frame = 0;
    function measure() {
      frame = 0;
      const {innerWidth: width, innerHeight: height} = window;
      const chat = document
        .getElementById('zsiq_float')
        ?.getBoundingClientRect();
      if (chat?.width && protectControls) {
        const x = chat.left + chat.width / 2;
        const y = chat.top + chat.height / 2;
        root.toggleAttribute(
          'data-chat-overlap',
          coversControl(x, y) ||
            coversControl(chat.left + 2, y) ||
            coversControl(chat.right - 2, y) ||
            coversControl(x, chat.top + 2) ||
            coversControl(x, chat.bottom - 2),
        );
      }
      setShow(
        Boolean(
          canShow &&
          window.scrollY > 300 &&
          (!options || options.getBoundingClientRect().bottom < height - 160) &&
          (!footer || footer.getBoundingClientRect().top > height) &&
          !coversControl(width - 44, height - 106) &&
          !coversControl(width - 150, height - 106),
        ),
      );
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(measure);
    }
    // SalesIQ injects the launcher asynchronously, sometimes after load.
    // Stop watching the tree as soon as it exists, then track its size.
    const sizes = new ResizeObserver(schedule);
    const launcherEvents = new AbortController();
    const arrival = new MutationObserver(watchLauncher);
    function watchLauncher() {
      const launcher = document.getElementById('zsiq_float');
      if (!launcher) return;
      arrival.disconnect();
      sizes.observe(launcher);
      const {signal} = launcherEvents;
      // The widget can scale in without changing its layout box.
      launcher.addEventListener('animationend', schedule, {signal});
      launcher.addEventListener('transitionend', schedule, {signal});
      schedule();
    }
    if (protectControls) {
      arrival.observe(document.body, {childList: true, subtree: true});
      sizes.observe(document.body);
      watchLauncher();
    }
    schedule();
    window.addEventListener('scroll', schedule, {passive: true});
    window.addEventListener('resize', schedule);
    window.addEventListener('load', schedule);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('load', schedule);
      arrival.disconnect();
      launcherEvents.abort();
      sizes.disconnect();
      cancelAnimationFrame(frame);
      root.removeAttribute('data-chat-overlap');
    };
  }, [eligible, pathname]);

  if (!eligible || !show) return null;

  const dismiss = () => {
    setShow(false);
    setDismissed(true);
    try {
      localStorage.setItem(DISMISSED, '1');
    } catch {
      // ignore
    }
  };

  return (
    <div className="viz-pill motion-safe:animate-enter fixed bottom-21 right-3 z-40 flex items-center rounded-md border border-hairline bg-canvas text-ink sm:right-4">
      <Link
        to={product ? '/visualizer?product=' + product : '/visualizer'}
        prefetch="intent"
        className="inline-flex min-h-11 items-center gap-2 px-3 type-caption font-medium underline-offset-4 hover:underline"
      >
        <ImageIcon className="size-4" strokeWidth={1.6} />
        See it in your room
      </Link>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Hide the visualizer prompt"
        className="press grid size-11 place-items-center rounded-sm text-ink-muted hover:bg-tile hover:text-ink"
      >
        <X className="size-4" strokeWidth={1.6} />
      </button>
    </div>
  );
}
