import {useEffect, useState, type KeyboardEvent} from 'react';
import {Link, useLocation} from 'react-router';
import {X} from 'lucide-react';
import before from '~/assets/ftc/sim-room.jpg?url';
import after from '~/assets/viz/demo-after.jpg?url';

const DISMISSED = 'lale:viz-pill-dismissed';
const GAP = 12;
type Placement = {bottom: number; right: number; width: number};

/**
 * Place the preview beside SalesIQ, which scales its launcher on phones.
 * It yields to purchase controls, the footer and the sticky buy bar.
 */
export function VisualizerPill() {
  const {pathname} = useLocation();
  const product = pathname.match(/^\/products\/([^/]+)$/)?.[1];
  const [placement, setPlacement] = useState<Placement | null>(null);
  const [dismissed, setDismissed] = useState(false);

  const eligible =
    !dismissed &&
    pathname !== '/' &&
    pathname !== '/cart' &&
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
    const protectedContent =
      'button, input, select, textarea, summary, label, [role="slider"], [role="button"], a[href], p, h1, h2, h3, h4, figcaption, dt, dd';
    function coversContent(x: number, y: number) {
      return document.elementsFromPoint(x, y).some((element) => {
        const control = element.closest(protectedContent);
        return control && !control.closest('#zsiq_float, .viz-pill');
      });
    }
    let frame = 0;
    let revealTimer = 0;
    let ready = false;
    function hide() {
      clearTimeout(revealTimer);
      revealTimer = 0;
      ready = false;
      setPlacement(null);
    }
    function measure() {
      frame = 0;
      const {clientWidth: width, clientHeight: height} = root;
      const chat = document
        .getElementById('zsiq_float')
        ?.getBoundingClientRect();
      let overlap = false;
      if (chat?.width) {
        const x = chat.left + chat.width / 2;
        const y = chat.top + chat.height / 2;
        overlap =
          coversContent(x, y) ||
          coversContent(chat.left + 2, y) ||
          coversContent(chat.right - 2, y) ||
          coversContent(x, chat.top + 2) ||
          coversContent(x, chat.bottom - 2);
      }
      root.toggleAttribute('data-chat-overlap', overlap);
      if (
        !canShow ||
        overlap ||
        window.scrollY <= 300 ||
        root.hasAttribute('data-buybar') ||
        document.querySelector('dialog[open], [aria-modal="true"]') ||
        (options && options.getBoundingClientRect().bottom >= height - 160) ||
        (footer && footer.getBoundingClientRect().top <= height)
      ) {
        hide();
        return;
      }

      // Use the same measurements for hit testing and placement, including
      // when the third-party launcher is blocked by the browser.
      const right = chat?.width ? width - chat.left + GAP : GAP;
      const bottom = chat?.width ? height - chat.bottom : GAP;
      const cardWidth = Math.min(264, width - right - GAP);
      const left = width - right - cardWidth;
      const base = height - bottom;
      if (
        cardWidth < 224 ||
        [left + 4, left + cardWidth / 2, width - right - 4].some(
          (x) =>
            coversContent(x, base - 28) ||
            coversContent(x, base - 4) ||
            coversContent(x, base - 52),
        )
      ) {
        hide();
        return;
      }
      // Don't replay the entrance while scrolling through short gaps in a grid.
      if (!ready) {
        revealTimer ||= window.setTimeout(() => {
          ready = true;
          schedule();
        }, 120);
        return;
      }
      setPlacement((current) =>
        current?.right === right &&
        current.bottom === bottom &&
        current.width === cardWidth
          ? current
          : {right, bottom, width: cardWidth},
      );
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(measure);
    }
    // SalesIQ injects the launcher asynchronously, sometimes after load.
    // Stop watching the tree as soon as it exists, then track its size.
    const sizes = new ResizeObserver(schedule);
    // The sticky bar can relocate chat after the last scroll event, without
    // changing the launcher's dimensions.
    const buyBar = new MutationObserver(schedule);
    buyBar.observe(root, {attributeFilter: ['data-buybar']});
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
    arrival.observe(document.body, {childList: true, subtree: true});
    sizes.observe(document.body);
    watchLauncher();
    schedule();
    window.addEventListener('scroll', schedule, {passive: true});
    window.addEventListener('resize', schedule);
    window.addEventListener('load', schedule);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('load', schedule);
      buyBar.disconnect();
      arrival.disconnect();
      launcherEvents.abort();
      sizes.disconnect();
      cancelAnimationFrame(frame);
      clearTimeout(revealTimer);
      root.removeAttribute('data-chat-overlap');
    };
  }, [eligible, pathname]);

  if (!eligible || !placement) return null;

  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISSED, '1');
    } catch {
      // ignore
    }
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      dismiss();
      document.getElementById('zs_fl_chat')?.focus({preventScroll: true});
    }
  };

  return (
    <div
      style={placement}
      className="viz-pill fixed z-40 flex items-center rounded-lg bg-canvas text-ink shadow-lg ring-1 ring-black/5 motion-safe:animate-enter"
    >
      <Link
        to={product ? '/visualizer?product=' + product : '/visualizer'}
        onKeyDown={onKeyDown}
        prefetch="intent"
        className="group press flex min-w-0 flex-1 items-center gap-3 rounded-lg p-1 max-[359px]:gap-2"
      >
        <span className="relative h-12 w-17 shrink-0 overflow-hidden rounded-sm bg-tile outline -outline-offset-1 outline-black/10 after:absolute after:inset-y-0 after:left-1/2 after:w-px after:bg-white max-[359px]:w-12">
          <img src={before} alt="" className="size-full object-cover" />
          <img
            src={after}
            alt=""
            className="absolute inset-0 size-full object-cover [clip-path:inset(0_0_0_50%)]"
          />
        </span>
        <span>
          <span className="block type-caption-strong underline-offset-2 group-hover:underline">
            See it in your room
          </span>
          <span className="block type-fine text-ink-subtle">
            New · AI preview
          </span>
        </span>
      </Link>
      <button
        type="button"
        onClick={dismiss}
        onKeyDown={onKeyDown}
        aria-label="Hide the visualizer prompt"
        className="press grid size-11 shrink-0 place-items-center rounded-sm text-ink-muted hover:text-ink"
      >
        <X className="size-4" strokeWidth={1.6} />
      </button>
    </div>
  );
}
