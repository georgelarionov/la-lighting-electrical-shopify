import {useEffect, useRef, useState} from 'react';
import {Link, useNavigate} from 'react-router';
import {
  Analytics,
  getAdjacentAndFirstAvailableVariants,
  getProductOptions,
  useOptimisticVariant,
  useSelectedOptionInUrlParam,
} from '@shopify/hydrogen';
import type {ProductFragment} from 'storefrontapi.generated';
import {AddToCartButton} from '~/components/AddToCartButton';
import {useAside} from '~/components/Aside';
import {ALS_HANDLE} from '~/lib/als';
import {productCardUrl} from '~/lib/catalog';
import {B2BMoney, b2bPrice, useB2B} from '~/lib/b2b';

import {
  Check,
  ChevronLeft,
  ChevronRight,
  Expand,
  Minus,
  Plus,
  X,
} from 'lucide-react';
import {
  CCT_NAME,
  CERTS,
  DIMENSIONS,
  FAQS,
  FTC_COPY,
  HOTSPOTS,
  IN_THE_BOX,
  MOUNTING,
  RETURNS,
  SPECS,
} from '~/lib/ftc';
import {CONTACT} from '~/lib/site';
import {cn, responsive} from '~/lib/utils';
import {useSectionEnter} from '~/lib/useSectionEnter';
import simRoom from '~/assets/ftc/sim-room.jpg?url';
import openOffice from '~/assets/ftc/open-office.jpg?url';
import whiteStudio from '~/assets/ftc/white-studio.jpg?url';
// Shopify studio frames 0 and 1, retouched 2026-11-19 (smeared right canopy
// fixed, upscaled to 1536 px; the fixture itself unchanged). Upload them to
// Shopify to replace frames 0/1, then drop these imports.
import studioBlackSrc from '~/assets/ftc/studio-black.jpg?url';
import studioWhiteSrc from '~/assets/ftc/studio-white.jpg?url';
import russ from '~/assets/russ-oshkin.jpg?url';
import etlMark from '~/assets/ftc/certs/etl.png?url';
import dlcMark from '~/assets/ftc/certs/dlc.png?url';

const FINISH = 'Body Color';
const CCT = 'Color Temperature';
const STUDIO_SRC: Record<string, string> = {
  Black: studioBlackSrc,
  White: studioWhiteSrc,
};
const MARK = {etl: etlMark, dlc: dlcMark};
const usd = (cents: number) =>
  new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD'}).format(
    cents / 100,
  );
const cents = (n: number) => Math.round(n * 100);
type Slide = {key: string; label: string; alt: string; src?: string};
type OptionValue = ReturnType<
  typeof getProductOptions
>[number]['optionValues'][number];
export function FtcProduct({
  product,
  inCart,
}: {
  product: ProductFragment;
  inCart: Record<string, number>;
}) {
  const page = useSectionEnter();
  const navigate = useNavigate();
  const {open} = useAside();
  const b2b = useB2B();

  /* ---------------- variant (URL is the source of truth) ---------------- */
  const variant = useOptimisticVariant(
    product.selectedOrFirstAvailableVariant,
    getAdjacentAndFirstAvailableVariants(product),
  );
  useSelectedOptionInUrlParam(variant?.selectedOptions ?? []);
  const options = getProductOptions({
    ...product,
    selectedOrFirstAvailableVariant: variant,
  });
  const opt = (name: string) =>
    variant?.selectedOptions.find((o) => o.name === name)?.value ?? '';
  const finish = opt(FINISH);
  const cct = opt(CCT);
  const valuesOf = (name: string) =>
    options.find((o) => o.name === name)?.optionValues ?? [];
  const pick = (v: OptionValue) =>
    !v.selected &&
    v.exists &&
    void navigate(`?${v.variantUriQuery}`, {
      replace: true,
      preventScrollReset: true,
    });

  /* ------------------------------- price -------------------------------- */
  const [qtyText, setQtyText] = useState('1');
  const qty = Math.min(9999, parseInt(qtyText, 10) || 0);
  const setQty = (n: number) =>
    setQtyText(String(Math.max(1, Math.min(9999, n))));

  const list = Number(variant?.price?.amount ?? 0);

  const unit = cents(b2bPrice(list, variant?.b2bPrices?.value, b2b));
  const total = usd(unit * qty);
  const already = (variant?.id && inCart[variant.id]) || 0;
  const available = Boolean(variant?.availableForSale && variant?.id);
  const canAdd = available && qty > 0;
  const lines =
    variant?.id && qty > 0
      ? [{merchandiseId: variant.id, quantity: qty, selectedVariant: variant}]
      : [];
  const buyLabel = !available
    ? 'Sold out'
    : qty < 1
      ? 'Enter quantity'
      : 'Add to cart';
  const quote = (kind: 'install' | 'pricing') =>
    open('quote', {
      productTitle: FTC_COPY.title,
      variantTitle: `${finish} · ${cct}`,
      quantity: Math.max(1, qty),
      path: `/products/${product.handle}`,
      kind,
    });

  /* ------------------------------ buy bar ------------------------------- */
  const buyRef = useRef<HTMLDivElement>(null);
  const [pastBuy, setPastBuy] = useState(false);
  useEffect(() => {
    const el = buyRef.current;
    if (!el) return;
    const footer = document.querySelector('footer#contact');
    const io = new IntersectionObserver(
      () => {
        const header = window.matchMedia('(min-width: 768px)').matches ? 64 : 0;
        const beforeFooter =
          !footer || footer.getBoundingClientRect().top > window.innerHeight;
        setPastBuy(el.getBoundingClientRect().bottom <= header && beforeFooter);
      },
      {
        rootMargin: window.matchMedia('(min-width: 768px)').matches
          ? '-64px 0px 0px'
          : '0px',
      },
    );
    // A quick jump may skip the button entirely on short screens.
    // Observe the full first section too, including the return to the top.
    const section = el.closest('section');
    if (section) io.observe(section);
    io.observe(el);
    if (footer) io.observe(footer);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    document.documentElement.toggleAttribute('data-buybar', pastBuy);
    return () => document.documentElement.removeAttribute('data-buybar');
  }, [pastBuy]);

  return (
    <div ref={page} data-eco className="bg-canvas text-ink">
      <nav
        aria-label="Breadcrumb"
        className="container-page flex min-h-13 items-center gap-2 type-caption text-ink-subtle lg:min-h-16"
      >
        <Link
          to="/"
          className="press inline-flex min-h-11 min-w-11 items-center hover:text-ink"
        >
          Home
        </Link>
        <ChevronRight size={14} aria-hidden />
        <Link
          to="/collections"
          className="press inline-flex min-h-11 min-w-11 items-center hover:text-ink"
        >
          Catalog
        </Link>
        <ChevronRight size={14} aria-hidden />
        <span aria-current="page" className="truncate text-ink-muted">
          {FTC_COPY.title}
        </span>
      </nav>

      <section className="container-page grid items-start gap-3 pb-section lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-12 lg:gap-y-4 xl:gap-x-20">
        <div className="min-w-0">
          <h1 className="type-display">{FTC_COPY.title}</h1>
          <p className="mt-2 type-body text-ink-muted max-[360px]:text-caption">
            3,000 lumens · 30 W ·{' '}
            <span className="whitespace-nowrap">0–10V dimming</span>
          </p>
        </div>
        <Gallery finish={finish} />
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <div className="flex flex-wrap items-baseline gap-2 type-tagline tabular-nums">
              {variant && (
                <B2BMoney
                  data={variant.price}
                  prices={variant.b2bPrices?.value}
                />
              )}
              <span className="type-caption text-ink-subtle">
                {unit < cents(list) ? 'trade price each' : 'per fixture'}
              </span>
            </div>
            {available && (
              <span className="type-caption-strong">{FTC_COPY.lastUnits}</span>
            )}
          </div>
          <div className="mt-4 space-y-3 lg:mt-5 lg:space-y-4">
            {options.map(
              (o) =>
                o.optionValues.length > 1 && (
                  <Choices
                    key={o.name}
                    name={o.name}
                    values={o.optionValues}
                    onPick={pick}
                  />
                ),
            )}
          </div>

          <div
            ref={buyRef}
            className="mt-4 flex flex-wrap items-start gap-2 lg:mt-6"
          >
            <div className="flex h-12 items-center rounded-sm border border-input focus-within:border-ink">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => setQty(qty - 1)}
                disabled={qty <= 1}
                className="press grid size-11 place-items-center hover:bg-parchment disabled:opacity-30"
              >
                <Minus className="size-4" />
              </button>
              <input
                aria-label="Quantity"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="off"
                value={qtyText}
                onChange={(e) =>
                  setQtyText(e.target.value.replace(/\D/g, '').slice(0, 4))
                }
                onFocus={(e) => e.target.select()}
                onBlur={() => setQty(qty)}
                className="size-11 bg-transparent text-center text-base tabular-nums"
              />
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => setQty(qty + 1)}
                disabled={qty >= 9999}
                className="press grid size-11 place-items-center hover:bg-parchment disabled:opacity-30"
              >
                <Plus className="size-4" />
              </button>
            </div>
            <div className="min-w-0 flex-1 basis-32">
              <AddToCartButton
                lines={lines}
                disabled={!canAdd}
                onClick={() => open('cart')}
                className="h-auto min-h-12 gap-2 px-1 py-1 type-caption-strong tabular-nums sm:w-full"
              >
                {buyLabel}
                {canAdd && (
                  <span
                    key={total}
                    className="ml-2 inline-block motion-safe:animate-enter max-[360px]:ml-0 max-[360px]:block"
                  >
                    {total}
                  </span>
                )}
              </AddToCartButton>
            </div>
          </div>
          <p role="status" className="sr-only">
            {canAdd ? `${qty} × ${usd(unit)}, total ${total}` : ''}
          </p>
          <p className="mt-3 type-caption text-ink-muted">
            {available
              ? 'Ships from California in 1–2 business days.'
              : 'Sold out. Try another finish or light color.'}
            {already > 0 && (
              <span className="block tabular-nums">
                {already} in your cart with this finish and light color.
              </span>
            )}
          </p>

          {/* Presets change the order quantity, never the price per pendant. */}
          {available && (
            <fieldset className="mt-6 tabular-nums">
              <legend className="flex w-full justify-between pb-2 type-caption-strong">
                Choose a quantity{' '}
                <span className="text-ink-subtle">Subtotal</span>
              </legend>
              {[6, 10, 20].map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={qty === n}
                  onClick={() => setQty(n)}
                  className="group flex min-h-11 w-full items-center gap-3 border-t border-hairline type-caption hover:bg-parchment aria-pressed:font-medium"
                >
                  <span
                    aria-hidden
                    className="grid size-4 place-items-center rounded-full border border-input group-hover:border-ink group-aria-pressed:border-ink"
                  >
                    {qty === n && (
                      <span className="size-2 rounded-full bg-ink motion-safe:animate-enter" />
                    )}
                  </span>
                  {n} fixtures <span className="ml-auto">{usd(unit * n)}</span>
                </button>
              ))}
            </fieldset>
          )}
          <div className="mt-2 flex flex-wrap justify-between gap-x-3">
            <button
              type="button"
              className="link-line"
              onClick={() => quote('pricing')}
            >
              Get a quote
            </button>
            <button
              type="button"
              className="link-line"
              onClick={() => quote('install')}
            >
              Ask about installation
            </button>
          </div>
          <Certs className="flex lg:hidden" />
        </div>
      </section>
      <LightSim
        finish={finish}
        cct={cct}
        finishValues={valuesOf(FINISH)}
        cctValues={valuesOf(CCT)}
        onPick={pick}
      />

      <section
        id="dimensions"
        className="container-page section-y scroll-mt-24"
      >
        <h2 className="type-display-sm">Dimensions and mounting</h2>
        <div className="mt-8 grid items-center gap-8 lg:grid-cols-[1.4fr_1fr] lg:gap-12 xl:gap-20">
          <DimensionDrawing />
          <div className="space-y-5 type-body text-ink-muted">
            {MOUNTING.map((m) => (
              <div key={m.title}>
                <h3 className="type-body-strong text-ink">{m.title}</h3>
                <p className="mt-1">{m.body}</p>
              </div>
            ))}
            <div>
              <h3 className="type-body-strong text-ink">In the box</h3>
              <ul className="mt-2 space-y-1">
                {IN_THE_BOX.map((b) => (
                  <li key={b} className="flex items-start gap-2">
                    <Check aria-hidden className="mt-1 size-4 shrink-0" />
                    <span className="text-pretty">
                      {b.replace('15 ft', '15\u00a0ft')}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>
      <section id="specs" className="container-page scroll-mt-24 pb-section">
        <h2 className="type-display-sm">Specifications</h2>
        <dl className="mt-6 grid gap-x-12 tabular-nums lg:grid-cols-2 xl:gap-x-20">
          {SPECS.map((s) => (
            <div
              key={s.label}
              className="flex justify-between gap-3 border-b border-hairline py-3 type-caption"
            >
              <dt className="text-ink-subtle">{s.label}</dt>
              <dd className="max-w-[62%] text-pretty text-right">{s.value}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section id="returns" className="container-page scroll-mt-24 pb-section">
        <h2 className="type-display-sm">Questions</h2>
        <div className="mt-7 grid gap-8 lg:grid-cols-[1.4fr_1fr] lg:gap-12 xl:gap-20">
          <div className="border-t border-hairline">
            {FAQS.map((f) => (
              <details key={f.q} className="group border-b border-hairline">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-4 type-body hover:text-ink-muted [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <Plus
                    aria-hidden
                    className="size-4 shrink-0 group-open:rotate-45 motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out"
                  />
                </summary>
                <p className="max-w-prose pb-5 pr-8 type-body text-ink-muted motion-safe:animate-enter">
                  {f.q.startsWith('Why is')
                    ? 'This is our final stock of the ECO pendant. We won’t restock it.'
                    : f.a}
                  {f.q.startsWith('Can I connect') && (
                    <>
                      {' '}
                      <Link
                        to={productCardUrl(ALS_HANDLE)}
                        className="link-line"
                      >
                        Design an ALS layout in 3D
                      </Link>
                    </>
                  )}
                </p>
              </details>
            ))}
          </div>
          <div className="space-y-6 type-body text-ink-muted">
            <div>
              <h3 className="type-body-strong text-ink">Shipping</h3>
              <p className="mt-1">
                Shipping is calculated at checkout. {available && FTC_COPY.ship}
              </p>
            </div>
            <div>
              <h3 className="type-body-strong text-ink">Returns</h3>
              <p className="mt-1">{RETURNS}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-parchment">
        <div className="container-page section-y grid items-center gap-8 md:grid-cols-2 md:gap-12 xl:gap-20">
          <div>
            <h2 className="type-display-sm">
              Planning an office installation?
            </h2>
            <p className="mt-4 max-w-lg type-lead text-ink-muted">
              Share your floor plan or fixture count for a quote that includes
              delivery and installation by our licensed electricians.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2">
              <button
                type="button"
                className="button-secondary"
                onClick={() => quote('install')}
              >
                Get an installation quote
              </button>
              <a href={CONTACT.phoneHref} className="link-line">
                {CONTACT.phoneDisplay}
              </a>
            </div>
          </div>
          <figure>
            <div className="media-frame">
              <img
                src={russ}
                alt="Russ Oshkin on a job site"
                loading="lazy"
                decoding="async"
                className="aspect-[4/3] w-full object-cover object-[50%_15%]"
              />
            </div>
            <figcaption className="mt-3 type-caption text-ink-muted">
              Russ Oshkin · C-10 licensed electrical contractor
            </figcaption>
          </figure>
        </div>
      </section>

      <div
        ref={(el) => {
          el?.toggleAttribute('inert', !pastBuy);
        }}
        aria-hidden={!pastBuy}
        className={cn(
          'fixed inset-x-0 bottom-0 z-40 border-t border-hairline bg-canvas pb-[env(safe-area-inset-bottom)] motion-safe:transition-[translate,opacity] motion-safe:duration-200 motion-safe:ease-out',
          !pastBuy &&
            'pointer-events-none translate-y-3 opacity-0 motion-safe:duration-150',
        )}
      >
        <div className="container-page flex items-center justify-between gap-3 py-3 [&>form]:max-w-[61%]">
          <button
            type="button"
            onClick={() => buyRef.current?.scrollIntoView({block: 'center'})}
            aria-label={`Edit ${finish}, ${cct}, quantity ${qty}`}
            className="group press min-h-11 min-w-0 text-left type-caption text-ink-muted"
          >
            <span className="block text-ink underline-offset-4 group-hover:underline">
              {finish} · {cct}
            </span>
            <span className="tabular-nums">
              {qty} × {usd(unit)}
            </span>
          </button>
          <AddToCartButton
            lines={lines}
            disabled={!canAdd}
            onClick={() => open('cart')}
            className="h-auto min-h-12 px-3 py-1 type-caption-strong tabular-nums"
          >
            {buyLabel}
            {canAdd && (
              <span
                key={total}
                className="ml-2 inline-block motion-safe:animate-enter"
              >
                {total}
              </span>
            )}
          </AddToCartButton>
        </div>
      </div>
      <Analytics.ProductView
        data={{
          products: [
            {
              id: product.id,
              title: product.title,
              price: String(unit / 100),
              vendor: product.vendor,
              variantId: variant?.id || '',
              variantTitle: variant?.title || '',
              quantity: Math.max(1, qty),
            },
          ],
        }}
      />
    </div>
  );
}

function Certs({className}: {className: string}) {
  return (
    <ul
      aria-label="Certifications"
      className={cn('mt-5 items-center gap-6', className)}
    >
      {CERTS.map((c) => (
        <li
          key={c.mark}
          title={c.title}
          className="flex items-center gap-2 type-caption text-ink-muted"
        >
          <img src={MARK[c.logo]} alt="" className="size-8 object-contain" />
          {c.label}
        </li>
      ))}
    </ul>
  );
}

function Gallery({finish}: {finish: string}) {
  // The alternate angle cuts off one suspension cable at the source.
  const slides: Slide[] = [
    {
      key: 'scene',
      label: 'Office illustration',
      src: finish === 'White' ? whiteStudio : openOffice,
      alt: `Illustration of ${finish.toLowerCase()} ECO pendants over office desks`,
    },
    {
      key: 'studio',
      label: `${finish} finish`,
      src: STUDIO_SRC[finish] ?? studioBlackSrc,
      alt: `4 ft ECO pendant with a ${finish.toLowerCase()} housing hanging on two cables`,
    },
    {key: 'dims', label: 'Dimensions', alt: 'Dimension drawing'},
  ];
  const [selected, setSelected] = useState('scene');
  const active = Math.max(
    0,
    slides.findIndex((s) => s.key === selected),
  );
  const slide = slides[active];
  const go = (step: number) =>
    setSelected(slides[(active + step + slides.length) % slides.length].key);
  const [zoomed, setZoomed] = useState(false);
  const zoomRef = useRef<HTMLDialogElement>(null);
  const touch = useRef<{x: number; y: number} | null>(null);
  const controls = {
    onKeyDown(e: React.KeyboardEvent) {
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    },
    onTouchStart(e: React.TouchEvent) {
      const t = e.touches[0];
      touch.current =
        e.touches.length === 1 ? {x: t.clientX, y: t.clientY} : null;
    },
    onTouchCancel() {
      touch.current = null;
    },
    onTouchEnd(e: React.TouchEvent) {
      if (!touch.current) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - touch.current.x;
      if (
        Math.abs(dx) > 45 &&
        Math.abs(dx) > Math.abs(t.clientY - touch.current.y)
      )
        go(dx > 0 ? -1 : 1);
      touch.current = null;
    },
  };
  const caption = (
    <div className="flex items-center justify-between gap-2 type-caption text-ink-muted">
      <span aria-live="polite">{slide.label}</span>
      <div className="flex items-center gap-2">
        <button
          className="press grid size-11 place-items-center rounded-sm hover:bg-parchment"
          type="button"
          onClick={() => go(-1)}
          aria-label="Previous photo"
        >
          <ChevronLeft className="size-5" strokeWidth={1.6} />
        </button>
        <span className="tabular-nums">
          {active + 1} / {slides.length}
        </span>
        <button
          className="press grid size-11 place-items-center rounded-sm hover:bg-parchment"
          type="button"
          onClick={() => go(1)}
          aria-label="Next photo"
        >
          <ChevronRight className="size-5" strokeWidth={1.6} />
        </button>
      </div>
    </div>
  );
  return (
    <div className="min-w-0 lg:sticky lg:top-20 lg:col-start-1 lg:row-start-1 lg:row-span-2">
      {/* Correct the color cast of the office and studio lighting without
          losing the original colors of the room or editing source assets. */}
      <svg width="0" height="0" className="absolute" aria-hidden>
        <defs>
          <filter id="eco-office" colorInterpolationFilters="sRGB">
            <feColorMatrix values=".955 0 0 0 0  0 1 0 0 0  0 0 1.065 0 0  0 0 0 1 0" />
          </filter>
          <filter id="eco-studio" colorInterpolationFilters="sRGB">
            <feColorMatrix values="1 0 0 0 0  0 1.013 0 0 0  0 0 .99 0 0  0 0 0 1 0" />
          </filter>
        </defs>
      </svg>
      <button
        type="button"
        {...controls}
        className="group media-frame block aspect-[3/2] w-full bg-tile focus-visible:-outline-offset-4"
        onClick={() => {
          setZoomed(true);
          zoomRef.current?.showModal();
        }}
        aria-label={`Enlarge ${slide.label.toLowerCase()}`}
      >
        <GalleryImage key={slide.key + finish} slide={slide} />
        <span
          aria-hidden
          className="absolute right-3 top-3 grid size-9 place-items-center rounded-sm bg-canvas/90 group-hover:bg-canvas"
        >
          <Expand className="size-4" strokeWidth={1.6} />
        </span>
      </button>
      {caption}
      <ul
        className="grid max-w-lg grid-cols-4 gap-2 sm:gap-3"
        aria-label="All photos"
      >
        {slides.map((s, i) => (
          <li key={s.key}>
            <button
              type="button"
              onClick={() => setSelected(s.key)}
              aria-current={i === active}
              aria-label={s.label}
              className="press media-frame block aspect-[3/2] min-h-11 w-full bg-tile after:border-ink/10 hover:after:border-ink/50 aria-current:after:border-2 aria-current:after:border-ink"
            >
              <GalleryImage key={finish} slide={s} thumbnail />
            </button>
          </li>
        ))}
      </ul>
      <Certs className="hidden lg:flex" />
      {/* Escape dismisses the native dialog. Clicking the backdrop is a shortcut. */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/click-events-have-key-events */}
      <dialog
        ref={zoomRef}
        onClose={() => setZoomed(false)}
        aria-label="ECO pendant gallery"
        {...controls}
        onClick={(e) =>
          e.target === e.currentTarget && zoomRef.current?.close()
        }
        className="m-auto open:motion-safe:animate-enter w-[min(96vw,1400px)] max-w-none overflow-hidden rounded-lg bg-canvas text-ink backdrop:bg-ink/70"
      >
        <div className="h-[min(72svh,80vw)] bg-tile">
          {zoomed && (
            <GalleryImage key={slide.key + finish} slide={slide} zoom />
          )}
        </div>
        <div className="px-4 py-1">{caption}</div>
        <button
          type="button"
          onClick={() => zoomRef.current?.close()}
          aria-label="Close photo"
          className="press absolute right-3 top-3 grid size-11 place-items-center rounded-sm bg-canvas"
        >
          <X className="size-5" />
        </button>
      </dialog>
    </div>
  );
}

function GalleryImage({
  slide,
  thumbnail,
  zoom,
}: {
  slide: Slide;
  thumbnail?: boolean;
  zoom?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  if (slide.key === 'dims')
    return (
      <span className="grid h-full place-items-center bg-canvas p-2 sm:p-4">
        <DimensionDrawing compact={thumbnail} />
      </span>
    );
  const scene = slide.key === 'scene';
  const props = {
    style: {filter: scene ? 'url(#eco-office)' : 'url(#eco-studio)'},
    className: cn(
      'h-full w-full object-contain',
      !thumbnail && !(scene && !zoom) && 'motion-safe:animate-enter',
    ),
    onError: () => setFailed(true),
  };
  if (failed)
    return (
      <span className="grid h-full place-items-center type-fine text-ink-muted">
        {thumbnail ? slide.label : 'Image unavailable. Try another view.'}
      </span>
    );
  return (
    <img
      {...props}
      alt={thumbnail ? '' : slide.alt}
      {...(slide.src ? responsive(slide.src) : {})}
      sizes={thumbnail ? '80px' : zoom ? '100vw' : '(min-width: 1024px) 60vw, 100vw'}
      decoding="async"
      loading={thumbnail ? 'lazy' : 'eager'}
      fetchPriority={scene && !thumbnail && !zoom ? 'high' : 'auto'}
    />
  );
}

function Choices({
  name,
  values,
  onPick,
}: {
  name: string;
  values: OptionValue[];
  onPick: (v: OptionValue) => void;
}) {
  const isFinish = name === FINISH;
  return (
    <fieldset>
      <legend className="type-caption-strong">
        {isFinish ? 'Finish' : 'Light color'}
      </legend>
      <div
        className={cn(
          'mt-2 grid gap-2',
          isFinish ? 'grid-cols-2' : 'grid-cols-3',
        )}
      >
        {values.map((v) => (
          <button
            type="button"
            key={v.name}
            onClick={() => onPick(v)}
            disabled={!v.exists}
            aria-pressed={v.selected}
            className={cn(
              'press flex min-h-11 items-center justify-center rounded-sm border py-2 type-caption tabular-nums disabled:cursor-not-allowed disabled:opacity-40',
              isFinish ? 'gap-2' : 'flex-col',
              v.selected
                ? 'border-ink ring-1 ring-inset ring-ink'
                : 'border-input hover:border-ink-muted',
              !v.available && 'text-ink-subtle line-through',
            )}
          >
            {isFinish && (
              <span
                aria-hidden
                className={cn(
                  'size-4 rounded-full border border-ink/20',
                  v.name === 'Black' ? 'bg-ink' : 'bg-canvas',
                )}
              />
            )}
            {v.name}
            {!isFinish && (
              <span className="type-fine text-ink-subtle">
                {CCT_NAME[v.name]}
              </span>
            )}
            {!v.available && <span className="sr-only">Sold out</span>}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

// Approximate light colors only inside the illustrated room. The metal
// housing is opaque and independent of the dimmer and color setting.
const BEAM: Record<string, string> = {
  '3000K': '#fff',
  '3500K': '#f1f6ff',
  '4000K': '#daeaff',
};
function LightSim({
  finish,
  cct,
  finishValues,
  cctValues,
  onPick,
}: {
  finish: string;
  cct: string;
  finishValues: OptionValue[];
  cctValues: OptionValue[];
  onPick: (v: OptionValue) => void;
}) {
  const [dim, setDim] = useState(90);
  const [spot, setSpot] = useState<number | null>(null);
  // One fact open at a time; Esc or a tap elsewhere closes it.
  useEffect(() => {
    if (spot === null) return;
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setSpot(null);
    const away = (e: PointerEvent) =>
      !(e.target as HTMLElement).closest('[data-spot]') && setSpot(null);
    window.addEventListener('keydown', key);
    window.addEventListener('pointerdown', away);
    return () => {
      window.removeEventListener('keydown', key);
      window.removeEventListener('pointerdown', away);
    };
  }, [spot]);

  const glow = BEAM[cct] ?? BEAM['3500K'];
  const level = dim / 100;
  const body =
    finish === 'White'
      ? 'linear-gradient(#aaa, #888)'
      : 'linear-gradient(#333, #111 30%)';

  return (
    <section id="light" className="scroll-mt-24 bg-parchment">
      <div className="container-page section-y grid items-center gap-5 lg:grid-cols-[1.4fr_1fr] lg:gap-x-12 lg:gap-y-6 xl:gap-x-20">
        <div className="lg:col-start-2 lg:self-end">
          <h2 className="type-display-sm">Compare light colors</h2>
          <p className="mt-3 type-body text-ink-muted">
            Finish and light color apply to your order. Adjust brightness to
            preview a 0–10V dimmer.
          </p>
        </div>
        <figure className="lg:col-start-1 lg:row-start-1 lg:row-span-2">
          <div className="media-frame aspect-[3/2] bg-ink">
            <img
              src={simRoom}
              alt=""
              loading="lazy"
              decoding="async"
              className="absolute inset-0 h-full w-full"
            />
            {/* the same room, lit: brighter copy, tinted, revealed under the lights */}
            <div
              aria-hidden
              className="absolute inset-0"
              style={{
                opacity: level,
                maskImage:
                  'radial-gradient(ellipse 60% 62% at 50% 60%, #000 30%, transparent 80%)',
                WebkitMaskImage:
                  'radial-gradient(ellipse 60% 62% at 50% 60%, #000 30%, transparent 80%)',
              }}
            >
              <img
                src={simRoom}
                alt=""
                loading="lazy"
                decoding="async"
                className="absolute inset-0 h-full w-full [filter:brightness(2.7)_contrast(1.06)]"
              />
              <div
                className="absolute inset-0 mix-blend-multiply"
                style={{background: glow}}
              />
            </div>
            {[12, 39, 66].map((x) => (
              <div
                key={x}
                aria-hidden
                className="absolute top-0"
                style={{left: `${x}%`, width: '22%', height: '40%'}}
              >
                <span className="absolute left-[10%] top-0 h-[1.2%] w-[7%] -translate-x-1/2 rounded-b-sm bg-ink" />
                <span className="absolute right-[10%] top-0 h-[1.2%] w-[7%] translate-x-1/2 rounded-b-sm bg-ink" />
                <span className="absolute bottom-0 left-[10%] top-0 w-px bg-white/25" />
                <span className="absolute bottom-0 right-[10%] top-0 w-px bg-white/25" />
                {/* soft scallop of light on the wall below */}
                <span
                  className="absolute left-[-25%] top-full h-[110%] w-[150%] mix-blend-screen"
                  style={{
                    opacity: level * 0.55,
                    background: `radial-gradient(ellipse 46% 52% at 50% 0%, ${glow} 0%, transparent 72%)`,
                  }}
                />
                {/* the housing is matte metal and never glows; only the lens on its underside does */}
                <span
                  className="absolute inset-x-0 bottom-0 aspect-[48/2.6] rounded-[1px]"
                  style={{background: body}}
                >
                  <span
                    className="absolute inset-x-[1%] bottom-0 h-[16%]"
                    style={{
                      background: `color-mix(in srgb, ${glow} 40%, #fff)`,
                      opacity: level,
                    }}
                  />
                </span>
              </div>
            ))}

            {HOTSPOTS.map((h, i) => (
              <button
                key={h.title}
                type="button"
                data-spot
                style={{
                  left: `${h.x}%`,
                  // Separate the cable and housing touch areas on small phones.
                  top: `${i === 1 ? 15 : h.y}%`,
                }}
                className="group absolute grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center"
                aria-expanded={spot === i}
                aria-controls="ftc-fact"
                aria-label={h.title}
                onClick={() => setSpot(spot === i ? null : i)}
              >
                <span className="grid size-6 place-items-center rounded-full bg-canvas text-ink ring-1 ring-ink/10 group-hover:bg-tile group-aria-expanded:rotate-45 motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out md:size-7">
                  <Plus className="size-4" />
                </span>
              </button>
            ))}
          </div>
          <figcaption
            data-spot
            id="ftc-fact"
            aria-live="polite"
            className="mt-3 min-h-11 type-caption text-ink-muted"
          >
            {spot === null ? (
              'Illustration. Select a plus sign for fixture details.'
            ) : (
              <span key={spot} className="block motion-safe:animate-enter">
                <strong className="font-medium text-ink">
                  {HOTSPOTS[spot].title}.{' '}
                </strong>
                {HOTSPOTS[spot].body}
              </span>
            )}
          </figcaption>
        </figure>
        <div className="space-y-5 lg:self-start">
          <Choices name={FINISH} values={finishValues} onPick={onPick} />
          <Choices name={CCT} values={cctValues} onPick={onPick} />
          <label className="block type-caption-strong">
            Brightness <span className="float-right tabular-nums">{dim}%</span>
            <input
              type="range"
              min={10}
              max={100}
              value={dim}
              aria-valuetext={`${dim}%`}
              onChange={(e) => setDim(Number(e.target.value))}
              className="ftc-range block h-11 w-full"
              style={
                {'--v': `${((dim - 10) / 90) * 100}%`} as React.CSSProperties
              }
            />
          </label>
        </div>
      </div>
    </section>
  );
}

/** Elevation and enlarged section. Keep measurements in HTML so they
 * remain readable on a phone and when the drawing is zoomed. */
function DimensionDrawing({compact}: {compact?: boolean}) {
  return (
    <span className="block w-full text-ink">
      <svg
        viewBox="0 0 900 230"
        aria-hidden
        className="w-full"
        fill="currentColor"
      >
        <path
          d="M20 24h660 M130 32v118 M550 32v118"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        />
        <rect x="112" y="24" width="36" height="8" rx="2" />
        <rect x="532" y="24" width="36" height="8" rx="2" />
        <rect x="40" y="150" width="600" height="32" />
        <rect x="40" y="178" width="600" height="4" fill="var(--canvas)" />
        <rect x="770" y="118" width="69" height="64" />
        <rect x="770" y="178" width="69" height="4" fill="var(--canvas)" />
        {!compact && (
          <path
            d="M40 192v30M640 192v30M40 208h600 M680 24v126M672 150h16 M770 192v30M839 192v30M770 208h69 M849 118h22M849 182h22M860 118v64"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeOpacity=".55"
          />
        )}
      </svg>
      {!compact && (
        <span className="mt-3 grid grid-cols-3 gap-2 text-left type-caption tabular-nums">
          {[
            ['Length', DIMENSIONS.length],
            ['Width', DIMENSIONS.width],
            ['Height', DIMENSIONS.height],
          ].map(([key, value]) => (
            <span key={key}>
              <span className="block text-ink-subtle">{key}</span>
              <span className="type-body-strong">{value}</span>
            </span>
          ))}
          <span className="col-span-full text-ink-muted">
            Adjustable cables · {DIMENSIONS.cable}
          </span>
        </span>
      )}
    </span>
  );
}
