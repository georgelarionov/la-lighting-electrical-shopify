import {useEffect, useRef, useState} from 'react';
import {Link, useNavigate} from 'react-router';
import {
  Analytics,
  Image,
  getAdjacentAndFirstAvailableVariants,
  getProductOptions,
  useOptimisticVariant,
  useSelectedOptionInUrlParam,
} from '@shopify/hydrogen';
import type {ProductFragment} from 'storefrontapi.generated';
import {AddToCartButton} from '~/components/AddToCartButton';
import {useAside} from '~/components/Aside';
import {ALS_HANDLE} from '~/lib/als';
import {b2bPrice, useB2B} from '~/lib/b2b';
import {bulkUnit, nextTier, parseTiers, tierFor, type Tier} from '~/lib/bulk';
import {
  CCT_GLOW,
  CCT_NAME,
  CCT_SWATCH,
  CERTS,
  DIMENSIONS,
  FAQS,
  FTC_COPY,
  FTC_MOCK_TIERS,
  GALLERY,
  HOTSPOTS,
  IN_THE_BOX,
  KEY_SPECS,
  MOUNTING,
  RETURNS,
  ROOMS,
  ROOMS_LEDE,
  SPECS,
  STUDIO,
  type Scene,
} from '~/lib/ftc';
import {CONTACT} from '~/lib/site';
import {cn} from '~/lib/utils';
// Generated placeholders (owner 2026-11-13: no on-image labels; real photos replace them before main).
import simRoom from '~/assets/ftc/sim-room.jpg?url';
import openOffice from '~/assets/ftc/open-office.jpg?url';
import trainingRoom from '~/assets/ftc/training-room.jpg?url';
import whiteStudio from '~/assets/ftc/white-studio.jpg?url';
import coworking from '~/assets/ftc/coworking.jpg?url';
import floorWide from '~/assets/ftc/floor-wide.jpg?url';
// Shopify studio frames 0 and 1, retouched 2026-11-19 (smeared right canopy
// fixed, upscaled to 1536 px; the fixture itself unchanged). Upload them to
// Shopify to replace frames 0/1, then drop these imports.
import studioBlackSrc from '~/assets/ftc/studio-black.jpg?url';
import studioWhiteSrc from '~/assets/ftc/studio-white.jpg?url';
// Owner 2026-11-13: Russ in the closing block (generated from his About photo).
import russ from '~/assets/russ-oshkin.jpg?url';
import etlMark from '~/assets/ftc/certs/etl.png?url';
import dlcMark from '~/assets/ftc/certs/dlc.png?url';

/*
 * ECO pendant PDP, v4 (owner review 2026-11-13). No yellow: the clearance
 * signal is blue on a blue-to-steel surface. First screen: photos of whole
 * floors on the left; title, marks, price, options, a top-to-bottom bulk
 * table and the install door on the right. Below, Apple-style: a light
 * simulator with hotspots, a project quote, whole-floor scenes, the
 * last-units offer with its own controls, bulk pricing over a floor, then
 * the reference blocks and a closing quote.
 */

const FINISH = 'Body Color';
const CCT = 'Color Temperature';
const SWATCH: Record<string, string> = {Black: '#1d1d1f', White: '#f4f4f2'};
const SCENE: Record<Scene, string> = {
  'open-office': openOffice,
  'training-room': trainingRoom,
  'white-studio': whiteStudio,
  coworking,
};
const STUDIO_SRC: Record<string, string> = {Black: studioBlackSrc, White: studioWhiteSrc};
const MARK = {etl: etlMark, dlc: dlcMark};
/** Optical sizes: the ETL mark carries "Intertek" under it, so it stands taller. */
const MARK_H = {etl: 'h-9', dlc: 'h-8'};
/** Gallery opens on a whole floor in the chosen finish (owner: sell it by the floor). */
const HERO_SCENE: Record<string, Scene> = {Black: 'open-office', White: 'white-studio'};
/** Ambient wash behind the simulator, per light color. */
const AMBIENT: Record<string, string> = {'3000K': '#ffc98a', '3500K': '#ffe0b5', '4000K': '#c9dcff'};

const usd = (cents: number) =>
  new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD'}).format(cents / 100);
const cents = (n: number) => Math.round(n * 100);
const frameOf = (url: string) => Number(/-(\d+)\.(?:jpe?g|png|webp)/i.exec(url)?.[1] ?? -1);

type Img = {url: string; altText?: string | null; width?: number | null; height?: number | null};
type Slide = {key: string; label: string; alt: string; img?: Img; src?: string};
type OptionValue = ReturnType<typeof getProductOptions>[number]['optionValues'][number];
type Step = {min: number; range: string; pct: number; unit: number};

export function FtcProduct({
  product,
  inCart,
}: {
  product: ProductFragment;
  inCart: Record<string, number>;
}) {
  const navigate = useNavigate();
  const {open} = useAside();
  const b2b = useB2B();

  /* ---------------- variant (URL is the source of truth) ---------------- */
  const variant = useOptimisticVariant(
    product.selectedOrFirstAvailableVariant,
    getAdjacentAndFirstAvailableVariants(product),
  );
  useSelectedOptionInUrlParam(variant?.selectedOptions ?? []);
  const options = getProductOptions({...product, selectedOrFirstAvailableVariant: variant});
  const opt = (name: string) => variant?.selectedOptions.find((o) => o.name === name)?.value ?? '';
  const finish = opt(FINISH);
  const cct = opt(CCT);
  const valuesOf = (name: string) => options.find((o) => o.name === name)?.optionValues ?? [];
  const pick = (v: OptionValue) =>
    !v.selected && v.exists && void navigate(`?${v.variantUriQuery}`, {replace: true, preventScrollReset: true});

  /* ------------------------------- price -------------------------------- */
  const [qtyText, setQtyText] = useState('1');
  const qty = Math.min(9999, parseInt(qtyText, 10) || 0);
  const setQty = (n: number) => setQtyText(String(Math.max(1, Math.min(9999, n))));

  const list = Number(variant?.price?.amount ?? 0);
  const liveTiers = parseTiers(product.volumeTiers?.value);
  // Branch preview shows the owner's steps (D16) until custom.volume_tiers is
  // written; on main (SHOW_MOCKS off) only the live metafield shows tiers.
  const tiers: Tier[] = liveTiers.length ? liveTiers : FTC_MOCK_TIERS;
  // Units of this exact option already in the cart count toward the tier,
  // because the discount is worked out per cart line.
  const already = (variant?.id && inCart[variant.id]) || 0;
  const lineQty = already + qty;
  const tier = tierFor(lineQty, tiers);
  const upcoming = nextTier(lineQty, tiers);
  const b2bUnit = b2bPrice(list, variant?.b2bPrices?.value, b2b);
  const tierUnit = tier ? bulkUnit(list, tier.pct) : list;
  const unit = Math.min(b2bUnit, tierUnit);
  const b2bWins = b2bUnit < tierUnit;
  const addCents = cents(unit) * qty;
  const savedCents = (cents(list) - cents(unit)) * qty;
  const available = Boolean(variant?.availableForSale && variant?.id);
  const canAdd = available && qty > 0;

  const steps: Step[] = tiers.length
    ? [{min: 1, pct: 0}, ...tiers].map((t, i, all) => {
        const next = all[i + 1]?.min;
        return {
          min: t.min,
          pct: t.pct,
          range: next ? (next - 1 === t.min ? `${t.min}` : `${t.min}–${next - 1}`) : `${t.min}+`,
          unit: t.pct ? bulkUnit(list, t.pct) : list,
        };
      })
    : [];
  // A step is "how many to add": the highlight follows qty, while the price
  // above still counts units already in the cart (can only be better).
  const activeMin = tierFor(qty, tiers)?.min ?? 1;
  const chooseStep = (min: number) => setQty(min);

  const lines = variant?.id && qty > 0
    ? [{merchandiseId: variant.id, quantity: qty, selectedVariant: variant}]
    : [];
  const buyLabel = !available
    ? 'Sold out'
    : qty < 1
      ? 'Enter a quantity'
      : `${qty === 1 ? 'Add to cart' : `Add ${qty} to cart`} · ${usd(addCents)}`;
  const unitLine = (
    <>
      <span className="font-medium text-ink">{usd(cents(unit))} each</span>
      {savedCents > 0 ? (
        <span className="font-medium text-primary"> · {b2bWins ? 'B2B price' : `${tier!.pct}% bulk savings`}, you save {usd(savedCents)}</span>
      ) : upcoming ? (
        <> · Buy {upcoming.min - already} or more to save {upcoming.pct}%</>
      ) : null}
    </>
  );

  const quote = (kind: 'install' | 'pricing') =>
    open('quote', {
      productTitle: FTC_COPY.title,
      variantTitle: `${finish} · ${cct}`,
      quantity: Math.max(1, qty),
      path: `/products/${product.handle}`,
      kind,
    });

  /* ------------------------------ gallery ------------------------------- */
  const byFrame = new Map((product.images?.nodes ?? []).map((n) => [frameOf(n.url), n]));
  const [studio, angle] = (STUDIO[finish] ?? STUDIO.Black).map((f) => byFrame.get(f));
  const hero = HERO_SCENE[finish] ?? HERO_SCENE.Black;
  const heroLabel = GALLERY.find((g) => g.frame === hero)?.label ?? 'In a room';
  const slides: Slide[] = [
    {key: hero, label: heroLabel, src: SCENE[hero], alt: `Illustration, ${heroLabel.toLowerCase()}: ${finish.toLowerCase() || 'black'} 4 ft linear pendants hung in rows`},
    {key: `studio-${finish}`, label: `${finish || 'Black'} finish`, src: STUDIO_SRC[finish], img: studio, alt: `4 ft linear LED pendant, ${finish.toLowerCase()} finish, hanging on two cables`},
    ...GALLERY.filter((g) => g.frame !== hero).flatMap(({frame, label}): Slide[] => {
      if (frame === 'dims') return [{key: 'dims', label, alt: 'Dimension drawing: 48 in long, 2.76 in wide, 2.56 in high'}];
      if (typeof frame === 'string') return [{key: frame, label, src: SCENE[frame], alt: `Illustration, ${label.toLowerCase()}: 4 ft linear pendants hung in rows`}];
      const img = byFrame.get(frame);
      return img ? [{key: `f${frame}`, label, img, alt: `ECO pendant · ${label.toLowerCase()}`}] : [];
    }),
    ...(angle ? [{key: `angle-${finish}`, label: 'Angle view', img: angle, alt: `ECO pendant, ${finish.toLowerCase()}, seen from below at an angle`}] : []),
  ].filter((s) => s.key === 'dims' || s.img || s.src);
  const [active, setActive] = useState(0);
  // A new finish starts the gallery on its own floor scene.
  useEffect(() => setActive(0), [finish]);
  const slide = slides[Math.min(active, slides.length - 1)];
  const go = (d: number) => setActive((i) => (i + d + slides.length) % slides.length);
  const arrowKeys = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') go(1);
    if (e.key === 'ArrowLeft') go(-1);
  };
  const zoomRef = useRef<HTMLDialogElement>(null);
  const thumbsRef = useRef<HTMLUListElement>(null);
  useEffect(() => {
    thumbsRef.current?.children[active]?.scrollIntoView({block: 'nearest', inline: 'nearest', behavior: 'smooth'});
  }, [active]);

  /* ------------------------------ buy bar ------------------------------- */
  const buyRef = useRef<HTMLDivElement>(null);
  const [pastBuy, setPastBuy] = useState(false);
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const el = buyRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) =>
      setPastBuy(!e.isIntersecting && e.boundingClientRect.top < 0),
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const toBuy = () => buyRef.current?.scrollIntoView({behavior: 'smooth', block: 'center'});

  const barOn = pastBuy && !typing;
  // The chat bubble (Zoho, bottom-right) would sit on the bar's Add button;
  // tailwind.css lifts it while this flag is set.
  useEffect(() => {
    document.documentElement.toggleAttribute('data-buybar', barOn);
    return () => document.documentElement.removeAttribute('data-buybar');
  }, [barOn]);

  const stepper = (id: string) => (
    <QtyStepper
      id={id}
      text={qtyText}
      qty={qty}
      onText={setQtyText}
      onQty={setQty}
      onFocus={() => setTyping(true)}
      onBlur={() => setTyping(false)}
    />
  );

  return (
    <div className="bg-white text-ink selection:bg-primary/20">
      <nav aria-label="Breadcrumb" className="container-page pt-4 text-[12px] text-ink-subtle">
        <Link to="/" className="hover:text-ink">Home</Link>
        <span className="mx-1.5">/</span>
        <Link to="/collections" className="hover:text-ink">Catalog</Link>
        <span className="mx-1.5">/</span>
        <span className="text-ink">{FTC_COPY.title}</span>
      </nav>

      {/* ============================ first screen ============================ */}
      <section
        className={cn(
          'container-page grid gap-x-12 gap-y-6 pb-20 pt-5 lg:gap-y-5 xl:gap-x-20',
          "[grid-template-areas:'title'_'media'_'buy']",
          "lg:grid-cols-[minmax(0,1.32fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:[grid-template-areas:'media_title'_'media_buy']",
        )}
      >
        <header className="min-w-0 [grid-area:title]">
          <h1 className="text-balance text-[34px] font-semibold leading-[1.03] tracking-[-0.03em] sm:text-[44px] xl:text-[48px]">
            {FTC_COPY.title}
          </h1>
          <p className="mt-2 text-[13px] font-medium text-ink-subtle">
            {FTC_COPY.eyebrow} · {product.vendor}
          </p>
          <p className="mt-5 max-w-[34rem] text-pretty text-[15.5px] leading-relaxed text-ink-muted">
            {FTC_COPY.lede} <span className="font-medium text-ink">{FTC_COPY.balance}</span>
          </p>
          <Certs className="mt-5" />
        </header>

        {/* ---- media: whole floors first, then the details ---- */}
        <div className="min-w-0 [grid-area:media] lg:sticky lg:top-6 lg:self-start">
          <div className="group relative aspect-[3/2] overflow-hidden rounded-lg bg-[#f2f3f5]">
            {slide?.key === 'dims' ? (
              <div className="grid h-full place-items-center bg-white p-6 sm:p-10">
                <DimensionDrawing />
              </div>
            ) : slide?.img || slide?.src ? (
              <button
                type="button"
                onClick={() => zoomRef.current?.showModal()}
                onKeyDown={arrowKeys}
                aria-label={`Zoom photo ${active + 1} of ${slides.length}: ${slide.label}. Arrow keys switch photos.`}
                className="block h-full w-full cursor-zoom-in outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
              >
                {slide.src ? (
                  <img key={slide.key} src={slide.src} alt={slide.alt} loading={active === 0 ? 'eager' : 'lazy'} fetchPriority={active === 0 ? 'high' : 'auto'} decoding="async" className="h-full w-full object-cover outline-1 -outline-offset-1 outline-black/10 motion-safe:animate-[fadeIn_.25s_ease-out]" />
                ) : (
                  <Image
                    key={slide.key}
                    data={slide.img!}
                    alt={slide.alt}
                    sizes="(min-width: 1440px) 760px, (min-width: 1024px) 55vw, 100vw"
                    loading={active === 0 ? 'eager' : 'lazy'}
                    className="h-full w-full object-cover outline-1 -outline-offset-1 outline-black/10 motion-safe:animate-[fadeIn_.25s_ease-out]"
                  />
                )}
              </button>
            ) : null}
            {slides.length > 1 && (
              <>
                <Arrow side="left" onClick={() => go(-1)} />
                <Arrow side="right" onClick={() => go(1)} />
              </>
            )}
            <span aria-hidden className="pointer-events-none absolute bottom-3 right-3 rounded-full bg-white/85 px-2.5 py-0.5 text-[11.5px] font-medium tabular-nums text-ink backdrop-blur sm:bottom-4 sm:right-4">
              {active + 1} / {slides.length}
            </span>
          </div>
          <ul
            ref={thumbsRef}
            className="no-scrollbar mt-3 grid auto-cols-[88px] grid-flow-col gap-2.5 overflow-x-auto pb-1 sm:auto-cols-[104px]"
            aria-label="All photos"
          >
            {slides.map((s, i) => (
              <li key={s.key} className="min-w-0">
                <button
                  type="button"
                  onClick={() => setActive(i)}
                  aria-current={i === active}
                  aria-label={s.label}
                  className="group/t block w-full text-left outline-none"
                >
                  <span className={cn('block aspect-[3/2] overflow-hidden rounded-md bg-[#f2f3f5] ring-1 ring-inset transition', i === active ? 'ring-2 ring-ink' : 'ring-hairline group-hover/t:ring-ink/40', 'group-focus-visible/t:ring-2 group-focus-visible/t:ring-primary')}>
                    {s.key === 'dims' ? (
                      <span className="grid h-full place-items-center bg-white p-1.5"><DimensionDrawing compact /></span>
                    ) : s.src ? (
                      <img src={s.src} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
                    ) : s.img ? (
                      <Image data={s.img} alt="" sizes="104px" loading="lazy" className="h-full w-full object-cover" />
                    ) : null}
                  </span>
                  <span className={cn('mt-1.5 block truncate text-[11.5px]', i === active ? 'text-ink' : 'text-ink-subtle')}>{s.label}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* ---- buy: price → options → button → delivery, one rhythm ---- */}
        <div className="min-w-0 [grid-area:buy]">
          <div className="border-t border-hairline pt-6">
            <p className="text-[13px] text-primary">
              <span className="font-semibold">{FTC_COPY.lastUnits}.</span> {FTC_COPY.lastUnitsLine}
            </p>
            <div className="mt-2 flex items-center justify-between gap-4">
              <p className="flex flex-wrap items-baseline gap-x-2">
                <span className="text-[44px] font-semibold leading-none tracking-[-0.035em] tabular-nums">{usd(cents(list))}</span>
                <span className="text-[14px] text-ink-muted">
                  {tier && !b2bWins ? 'per fixture before bulk savings' : 'per fixture'}
                </span>
              </p>
              <button
                type="button"
                onClick={() => quote('pricing')}
                className="shrink-0 text-[14px] font-medium text-primary underline-offset-4 transition-colors hover:underline"
              >
                Get a quote
              </button>
            </div>
          </div>

          {/* options */}
          <div className="mt-7 space-y-5">
            {options.map((o) =>
              o.optionValues.length < 2 ? null : (
                <Choices key={o.name} name={o.name} values={o.optionValues} current={o.name === FINISH ? finish : cct} onPick={pick} />
              ),
            )}
          </div>

          {/* quantity + add to cart, then where it ships from */}
          <div className="mt-7">
            <label htmlFor="ftc-qty" className="sr-only">Quantity</label>
            <div ref={buyRef} className="flex gap-2.5">
              {stepper('ftc-qty')}
              {/* CartForm renders a <form>, so the flex item is this wrapper. */}
              <div className="min-w-0 flex-1">
                <AddToCartButton
                  lines={lines}
                  disabled={!canAdd}
                  onClick={() => open('cart')}
                  className="h-14 w-full rounded-md px-4 text-[15px] font-medium tabular-nums transition-[background-color,scale] duration-150 active:scale-[0.96] sm:w-full"
                >
                  {!available ? 'Sold out' : qty < 1 ? 'Enter a quantity' : `Add to cart · ${usd(addCents)}`}
                </AddToCartButton>
              </div>
            </div>
            <p id="ftc-unit" className="mt-2.5 text-[12.5px] tabular-nums text-ink-subtle">{unitLine}</p>
            <ul className="mt-5 space-y-2 text-[13.5px] leading-snug text-ink-muted">
              <li className="flex items-start gap-2.5">
                <Glyph d={available ? 'M20 6 9 17l-5-5' : 'M6 6l12 12M18 6 6 18'} className="mt-px h-4 w-4 shrink-0 text-ink" />
                {available ? (
                  <span><span className="font-medium text-ink">{FTC_COPY.stock}.</span> Ships in 1–2 business days, delivered in about a week.</span>
                ) : (
                  <span className="font-medium text-ink">Sold out in this option. Choose another finish or light color.</span>
                )}
              </li>
              <li className="flex items-start gap-2.5">
                <Glyph d="M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z" className="mt-px h-4 w-4 shrink-0" />
                <span>{FTC_COPY.shipCost}.</span>
              </li>
            </ul>
          </div>
          <p aria-live="polite" className="sr-only">{canAdd ? `${qty} × ${usd(cents(unit))}, total ${usd(addCents)}` : ''}</p>

          {already > 0 && available && (
            <p className="mt-4 rounded-md bg-primary/[0.06] px-3 py-2.5 text-[12.5px] leading-snug tabular-nums text-ink">
              {already} of this option {already === 1 ? 'is' : 'are'} already in your cart. After adding: {lineQty} × {usd(cents(unit))} = {usd(cents(unit) * lineQty)}.
            </p>
          )}

          {/* bulk pricing: a top-to-bottom table, always open */}
          {steps.length > 0 && <BulkTable steps={steps} activeMin={activeMin} onPick={chooseStep} />}

          {/* install is its own door, before delivery */}
          <button
            type="button"
            onClick={() => quote('install')}
            className="group mt-8 flex w-full items-center gap-3.5 border-t border-hairline pt-5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Glyph d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z" className="h-5 w-5 shrink-0 text-ink" />
            <span className="min-w-0 flex-1">
              <span className="block text-[14.5px] font-semibold">Add licensed installation</span>
              <span className="block text-[12.5px] text-ink-subtle">C-10 electricians, LA County · Get a fixed-price quote</span>
            </span>
            <span className="flex shrink-0 items-center gap-1 text-[13.5px] font-medium text-primary">
              <span className="hidden sm:inline">Get a quote</span> <Glyph d="m9 6 6 6-6 6" className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </span>
          </button>
        </div>

      </section>

      {/* ============================ below the fold ============================ */}
      <LightSim
        finish={finish}
        cct={cct}
        finishValues={valuesOf(FINISH)}
        cctValues={valuesOf(CCT)}
        onPick={pick}
      />

      {/* ---- quote #1: the whole office in one price ---- */}
      <section aria-labelledby="ftc-project" className="bg-white">
        <div className="container-page pt-20 sm:pt-28">
          <div className="grid overflow-hidden rounded-lg bg-parchment lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
            <div className="flex flex-col justify-center p-7 sm:p-10 xl:p-14">
              <h2 id="ftc-project" className="text-balance text-[30px] font-semibold leading-[1.06] tracking-[-0.03em] sm:text-[40px]">
                Fitting out an office? Get one quote for all of it.
              </h2>
              <p className="mt-4 max-w-md text-pretty text-[16px] leading-relaxed text-ink-muted">
                Fixtures, delivery to your site and licensed installation, priced together. Mix finishes and light colors, and send a floor plan if you have one.
              </p>
              <ul className="mt-6 space-y-2.5 text-[14px]">
                {['A written quote, usually within one business day', 'Licensed C-10 electrical contractor, LA County', `${FTC_COPY.stock}, ships in 1–2 business days`].map((t) => (
                  <li key={t} className="flex items-start gap-2.5">
                    <Glyph d="M20 6 9 17l-5-5" className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    {t}
                  </li>
                ))}
              </ul>
              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
                <QuoteButton onClick={() => quote('pricing')}>Get a project quote</QuoteButton>
                <a href={CONTACT.phoneHref} className="text-[14px] font-medium text-primary underline-offset-4 hover:underline">
                  Or call {CONTACT.phoneDisplay}
                </a>
              </div>
            </div>
            <figure className="relative min-h-[260px] sm:min-h-[340px]">
              <img src={trainingRoom} alt="Illustration: a training room lit by a grid of black 4 ft linear pendants" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover outline-1 -outline-offset-1 outline-black/10" />
            </figure>
          </div>
        </div>
      </section>

      <Rooms byFrame={byFrame} />

      {/* ---- clearance: the offer, the product, one way back up to the buy box ---- */}
      <section aria-labelledby="ftc-last" className="ftc-deep overflow-hidden text-white">
        <div className="container-page grid items-center gap-14 py-20 sm:py-28 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-16">
          <div>
            <h2 id="ftc-last" className="text-balance text-[48px] font-semibold leading-[0.96] tracking-[-0.04em] sm:text-[72px] xl:text-[80px]">
              Last chance
              <br />
              <span className="tabular-nums text-white/60">at {usd(cents(list))}.</span>
            </h2>
            <p className="mt-6 max-w-[30rem] text-pretty text-[17px] leading-relaxed text-white/85">
              This is the final stock of the ECO pendant. We won’t reorder it, so when an option sells out, it’s gone for good.
            </p>
            <dl className="mt-9 grid max-w-[30rem] grid-cols-2 gap-6 border-t border-white/20 pt-7 text-[14px] text-white/75">
              <div>
                <dt>Options</dt>
                <dd className="mt-1 text-[17px] font-medium text-white">Black or white · 3 colors</dd>
              </div>
              {steps.length > 1 && (
                <div>
                  <dt>Bulk</dt>
                  <dd className="mt-1 text-[17px] font-medium tabular-nums text-white">Up to {steps.at(-1)!.pct}% off at {steps.at(-1)!.range}</dd>
                </div>
              )}
            </dl>
            <button
              type="button"
              onClick={toBuy}
              className="mt-8 inline-flex h-14 w-full items-center justify-center gap-2.5 rounded-md bg-white px-7 text-[16px] font-semibold text-ink shadow-[0_18px_40px_-16px_rgba(6,18,60,0.6)] transition-[background-color,scale] duration-150 hover:bg-white/90 active:scale-[0.96] sm:w-auto"
            >
              Choose finish and quantity <Glyph d="M12 19V5M6 11l6-6 6 6" className="h-[18px] w-[18px]" />
            </button>
          </div>

          {/* the product in both finishes, Apple-style: two studio shots, overlapped */}
          <div className="relative mx-auto w-full max-w-[600px] pb-2">
            <figure className="relative ml-auto w-[76%] overflow-hidden rounded-lg bg-white shadow-[0_30px_70px_-24px_rgba(6,18,60,0.7)]">
              <img src={STUDIO_SRC.White} alt="ECO pendant, white finish" loading="lazy" decoding="async" className="aspect-[4/3] w-full object-cover" />
            </figure>
            <figure className="relative -mt-[30%] w-[76%] overflow-hidden rounded-lg bg-white shadow-[0_40px_80px_-24px_rgba(6,18,60,0.8)] ring-1 ring-white/25">
              <img src={STUDIO_SRC.Black} alt="ECO pendant, black finish" loading="lazy" decoding="async" className="aspect-[4/3] w-full object-cover" />
            </figure>
          </div>
        </div>
      </section>

      {/* ---- bulk for a whole floor ---- */}
      {steps.length > 0 && (
        <section id="bulk" aria-labelledby="ftc-bulk" className="relative isolate scroll-mt-24 overflow-hidden bg-[#eef0f3]">
          <img src={floorWide} alt="" loading="lazy" decoding="async" className="absolute inset-0 -z-10 h-full w-full object-cover object-[center_25%]" />
          <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(255,255,255,0.96)_0%,rgba(255,255,255,0.9)_34%,rgba(255,255,255,0)_62%)]" />
          <div className="container-page py-20 sm:py-28">
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)] lg:items-end">
              <h2 id="ftc-bulk" className="text-balance text-[34px] font-semibold leading-[1.04] tracking-[-0.03em] sm:text-[48px] xl:text-[56px]">
                Lighting a whole floor? Save up to {steps.at(-1)!.pct}%.
              </h2>
              <p className="max-w-md text-pretty text-[16px] leading-relaxed text-ink-muted">
                Pick a step and add it to your cart right here. Savings apply automatically in the cart.
              </p>
            </div>
            <ol className="mt-12 grid grid-cols-3 gap-2 sm:grid-cols-5 sm:items-end sm:gap-3">
              {steps.filter((s) => s.pct).map((s, i) => {
                const on = activeMin === s.min;
                return (
                  <li key={s.min}>
                    <button
                      type="button"
                      onClick={() => chooseStep(s.min)}
                      aria-pressed={on}
                      aria-label={`${s.range} fixtures: ${s.pct}% off, ${usd(cents(s.unit))} each`}
                      className={cn(
                        'flex w-full flex-col justify-between rounded-lg p-3.5 text-left tabular-nums ring-1 transition-[background-color,box-shadow,scale] duration-200 active:scale-[0.96] sm:p-5',
                        'min-h-[132px] sm:min-h-0 sm:[height:var(--h)]',
                        on
                          ? 'bg-primary text-white ring-primary shadow-[0_18px_40px_-16px_rgba(62,106,225,0.7)]'
                          : 'bg-white/70 ring-white/80 shadow-[0_12px_32px_-18px_rgba(0,0,0,0.35)] backdrop-blur-md hover:bg-white/90',
                      )}
                      style={{'--h': `${160 + i * 34}px`} as React.CSSProperties}
                    >
                      <span className={cn('text-[13px] font-medium', on ? 'text-white/85' : 'text-ink-subtle')}>{s.range}<span className="hidden sm:inline"> fixtures</span></span>
                      <span>
                        <span className={cn('block text-[30px] font-semibold leading-none tracking-[-0.03em] sm:text-[40px]', !on && 'text-primary')}>
                          {s.pct}%<span className="ml-1 text-[15px] font-medium tracking-normal sm:text-[17px]">off</span>
                        </span>
                        <span className={cn('mt-2 block text-[13px]', on ? 'text-white/85' : 'text-ink-muted')}>{usd(cents(s.unit))} each</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>

            {/* the order, right under the steps */}
            <div className="mt-4 grid gap-5 rounded-lg bg-white/85 p-5 shadow-[0_16px_50px_-20px_rgba(0,0,0,0.35)] ring-1 ring-white/80 backdrop-blur-xl sm:p-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
              <div className="min-w-0">
                <p className="text-[19px] font-semibold tracking-[-0.01em] tabular-nums">
                  {Math.max(qty, 0)} × {usd(cents(unit))} <span className="font-normal text-ink-muted">· {finish}, {cct}</span>
                </p>
                <p className="mt-1 text-[14px] tabular-nums">
                  {savedCents > 0 ? (
                    <span className="font-medium text-primary">{b2bWins ? 'B2B price' : `${tier!.pct}% off`}, you save {usd(savedCents)}</span>
                  ) : upcoming ? (
                    <span className="text-ink-muted">Add {upcoming.min - lineQty} more to save {upcoming.pct}%</span>
                  ) : null}
                  <button type="button" onClick={toBuy} className="ml-3 text-primary underline-offset-4 hover:underline">
                    Change finish or color
                  </button>
                </p>
              </div>
              <div className="flex gap-2.5">
                <label htmlFor="ftc-qty-3" className="sr-only">Quantity</label>
                {stepper('ftc-qty-3')}
                <div className="min-w-0 flex-1 lg:w-[260px] lg:flex-none">
                  <AddToCartButton lines={lines} disabled={!canAdd} onClick={() => open('cart')} className="h-14 w-full whitespace-nowrap rounded-md px-3 text-[14px] font-medium tabular-nums transition-[background-color,scale] duration-150 active:scale-[0.96] sm:w-full sm:px-4 sm:text-[15px]">
                    {buyLabel}
                  </AddToCartButton>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ---- dimensions, mounting, box ---- */}
      <section id="dimensions" aria-labelledby="ftc-dims" className="scroll-mt-24 bg-parchment">
        <div className="container-page py-20 sm:py-28">
          <H2 id="ftc-dims">Dimensions and mounting</H2>
          <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-16">
            {/* Phones scroll the drawing sideways rather than shrink its numbers. */}
            <div className="flex items-center overflow-x-auto rounded-lg bg-white p-5 sm:p-8">
              <div className="min-w-[620px] flex-1 sm:min-w-0">
                <DimensionDrawing />
              </div>
            </div>
            <div>
              <dl className="grid grid-cols-3 gap-4 border-b border-black/10 pb-6 tabular-nums">
                {[['Length', DIMENSIONS.length], ['Width', DIMENSIONS.width], ['Height', DIMENSIONS.height]].map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-[12px] text-ink-subtle">{k}</dt>
                    <dd className="mt-1 text-[22px] font-semibold tracking-[-0.01em]">{v}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-6 text-[14px] leading-relaxed text-ink-muted">
                Two cables, adjustable {DIMENSIONS.cable}. Pendant mount only. It is not made for flush or recessed mounting.
              </p>
              <ul className="mt-6 space-y-5">
                {MOUNTING.map((m) => (
                  <li key={m.title}>
                    <p className="text-[14px] font-medium">{m.title}</p>
                    <p className="mt-1 text-[13.5px] leading-relaxed text-ink-muted">{m.body}</p>
                  </li>
                ))}
              </ul>
              <h3 className="mt-9 text-[14px] font-medium">In the box</h3>
              <ul className="mt-3 space-y-2 text-[14px] text-ink-muted">
                {IN_THE_BOX.map((b) => (
                  <li key={b} className="flex items-start gap-2.5">
                    <Glyph d="M20 6 9 17l-5-5" className="mt-0.5 h-4 w-4 shrink-0 text-ink" />
                    {b}
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-[13px] text-ink-subtle">Sold separately: T-clip or T-support for drop ceilings.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ---- specs ---- */}
      <section id="specs" aria-labelledby="ftc-specs" className="scroll-mt-24">
        <div className="container-page py-20 sm:py-28">
          <H2 id="ftc-specs">Specifications</H2>
          <KeySpecs className="mt-10" />
          <dl className="mt-10 grid gap-x-16 sm:grid-cols-2">
            {SPECS.map((s) => (
              <div key={s.label} className="flex justify-between gap-6 border-b border-hairline py-3 text-[13.5px]">
                <dt className="text-ink-subtle">{s.label}</dt>
                <dd className="text-right font-medium">{s.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ---- questions, shipping, returns (returns live only here) ---- */}
      <section id="returns" aria-labelledby="ftc-faq" className="scroll-mt-24 border-t border-hairline">
        <div className="container-page py-20 sm:py-28">
          <H2 id="ftc-faq">Questions</H2>
          <div className="mt-10 grid gap-12 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-16">
            <div className="border-t border-hairline">
              {[
                ...FAQS,
                ...(steps.length
                  ? [{
                      q: 'Do you offer bulk pricing?',
                      a: `Yes. ${steps.slice(1).map((s) => `${s.pct}% off ${s.min}+`).join(', ')} fixtures, applied automatically in the cart. Each finish and light color counts separately.`,
                    }]
                  : []),
              ].map((f) => (
                <details key={f.q} className="group border-b border-hairline">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-4 text-[15px] font-medium [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <Glyph d="M12 5v14M5 12h14" className="h-4 w-4 shrink-0 text-ink-subtle transition-transform group-open:rotate-45" />
                  </summary>
                  <p className="pb-5 pr-8 text-[14px] leading-relaxed text-ink-muted">
                    {f.a}
                    {f.q.startsWith('Can I connect') && (
                      <> <Link to={`/products/${ALS_HANDLE}`} className="text-primary underline-offset-4 hover:underline">See ALS →</Link></>
                    )}
                  </p>
                </details>
              ))}
            </div>
            <div className="space-y-6 text-[14px] leading-relaxed">
              <div className="border-t border-hairline pt-4">
                <h3 className="flex items-center gap-2 font-medium"><Glyph d="M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z" />Shipping</h3>
                <p className="mt-1.5 text-ink-muted">{FTC_COPY.stock}. {FTC_COPY.ship}. {FTC_COPY.shipCost}.</p>
              </div>
              <div className="border-t border-hairline pt-4">
                <h3 className="flex items-center gap-2 font-medium"><Glyph d="M9 14 4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3" />Returns</h3>
                <p className="mt-1.5 text-ink-muted">{RETURNS}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---- quote #2: the closing tile, with a person ---- */}
      <section aria-labelledby="ftc-final" className="bg-parchment">
        <div className="container-page grid items-center gap-10 py-20 sm:py-28 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-16">
          <div>
            <h2 id="ftc-final" className="text-balance text-[36px] font-semibold leading-[1.04] tracking-[-0.035em] sm:text-[52px]">
              Planning a bigger job?
              <br />
              <span className="text-ink-subtle">Talk to the people who install it.</span>
            </h2>
            <p className="mt-5 max-w-lg text-pretty text-[17px] leading-relaxed text-ink-muted">
              Send your floor plan or a fixture count. We price the fixtures, delivery and licensed C-10 installation together, usually within one business day.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <QuoteButton onClick={() => quote('pricing')}>Get a quote</QuoteButton>
              <a href={CONTACT.phoneHref} className="inline-flex h-12 items-center justify-center gap-2 rounded-md px-6 text-[15px] font-medium text-ink ring-1 ring-inset ring-ink/20 transition-[background-color,scale] duration-150 hover:bg-white active:scale-[0.96]">
                <Glyph d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />
                {CONTACT.phoneDisplay}
              </a>
            </div>
          </div>
          <figure>
            <img src={russ} alt="Russ Oshkin, owner of Los Angeles Lighting & Electrical, on a job site" loading="lazy" decoding="async" className="aspect-[4/3] w-full rounded-lg object-cover object-[50%_15%] outline-1 -outline-offset-1 outline-black/10" />
            <figcaption className="mt-3 text-[13px] text-ink-muted">
              <span className="font-medium text-ink">Russ Oshkin</span>, owner · C-10 licensed, in the trade since 2004
            </figcaption>
          </figure>
        </div>
      </section>

      {/* ---- buy bar: appears once the main button scrolls away ---- */}
      <div
        aria-hidden={!barOn}
        className={cn(
          'fixed inset-x-0 bottom-0 z-40 transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none sm:bottom-5 sm:px-4',
          barOn ? 'translate-y-0' : 'pointer-events-none translate-y-[calc(100%+1.5rem)]',
        )}
      >
        <div className="mx-auto flex items-center gap-4 border-t border-black/5 bg-white/80 px-4 py-3 backdrop-blur-xl backdrop-saturate-150 sm:max-w-[760px] sm:rounded-full sm:border sm:py-2.5 sm:pl-2.5 sm:pr-2.5 sm:shadow-[0_16px_50px_-12px_rgba(0,0,0,0.3)]">
          {studio && (
            <span className="hidden h-11 w-11 shrink-0 overflow-hidden rounded-full sm:block">
              <Image data={studio} alt="" sizes="60px" loading="lazy" className="h-full w-full object-cover" />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2 truncate text-[13.5px] font-medium">
              <span className="hidden shrink-0 text-[11px] font-semibold uppercase tracking-[0.08em] text-primary sm:inline">{FTC_COPY.lastUnits}</span>
              <span className="truncate">{FTC_COPY.title}</span>
            </p>
            <p className="truncate text-[12px] text-ink-subtle tabular-nums">{finish} · {cct} · {qty || 0} × {usd(cents(unit))}</p>
          </div>
          <AddToCartButton lines={lines} disabled={!canAdd} onClick={() => open('cart')} className="h-11 w-auto shrink-0 rounded-md px-5 text-[14px] font-medium tabular-nums sm:rounded-full">
            {available && qty > 0 ? <>Add {qty > 1 ? qty : ''} · {usd(addCents)}</> : buyLabel}
          </AddToCartButton>
        </div>
      </div>

      {/* ---- zoom ---- */}
      {/* Esc and the Close button close it; a backdrop click is a mouse shortcut. */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/click-events-have-key-events */}
      <dialog
        ref={zoomRef}
        aria-label="Photo"
        onClick={(e) => e.target === e.currentTarget && zoomRef.current?.close()}
        className="m-auto max-h-[92vh] w-[min(96vw,1400px)] max-w-none overflow-hidden rounded-lg bg-white p-0 backdrop:bg-black/70"
      >
        {slide?.src ? (
          <img src={slide.src} alt={slide.alt} className="h-auto max-h-[92vh] w-full object-contain" />
        ) : slide?.img ? (
          <Image data={slide.img} alt={slide.alt} sizes="96vw" className="h-auto max-h-[92vh] w-full object-contain" />
        ) : null}
        <button type="button" onClick={() => zoomRef.current?.close()} onKeyDown={arrowKeys} aria-label="Close. Arrow keys switch photos." className="absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full bg-white/90 text-ink shadow-sm">
          <Glyph d="M6 6l12 12M18 6 6 18" />
        </button>
        {slides.length > 1 && (
          <>
            <Arrow side="left" onClick={() => go(-1)} always />
            <Arrow side="right" onClick={() => go(1)} always />
          </>
        )}
      </dialog>

      <Analytics.ProductView
        data={{
          products: [
            {
              id: product.id,
              title: product.title,
              price: variant?.price?.amount || '0',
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

/* -------------------------------- sections -------------------------------- */

/** Room tint per light color: lighter than the glow so 3000K reads warm white, not orange. */
const TINT: Record<string, string> = {'3000K': '#ffd3a1', '3500K': '#ffe9cf', '4000K': '#edf2ff'};

/**
 * The wow moment, Apple-style: the room under the three light colors and the
 * dimmer, a frosted control bar and "+" hotspots that open short facts. The
 * room is a generated image; the pendants and their light are drawn on top,
 * so color and brightness follow the controls. Picking a color or finish here
 * changes the variant in the buy box.
 */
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
  const frameRef = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  const [dim, setDim] = useState(90);
  const [spot, setSpot] = useState<number | null>(null);
  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setOn(true);
          io.disconnect();
        }
      },
      {threshold: 0.45},
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  // One fact open at a time; Esc or a tap elsewhere closes it.
  useEffect(() => {
    if (spot === null) return;
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setSpot(null);
    const away = (e: PointerEvent) => !(e.target as HTMLElement).closest('[data-spot]') && setSpot(null);
    window.addEventListener('keydown', key);
    window.addEventListener('pointerdown', away);
    return () => {
      window.removeEventListener('keydown', key);
      window.removeEventListener('pointerdown', away);
    };
  }, [spot]);

  const glow = CCT_GLOW[cct] ?? CCT_GLOW['3500K'];
  const level = on ? dim / 100 : 0;
  // Lit from below in a dark room, so a white housing reads as soft grey and a
  // black one keeps a faint top edge to stand off the wall (owner, 2026-11-13).
  const body =
    finish === 'White'
      ? 'linear-gradient(180deg, #a9a8a4 0%, #8e8d89 55%, #7a7975 100%)'
      : 'linear-gradient(180deg, #3a3a3d 0%, #151516 30%, #0c0c0d 100%)';
  const fade = 'transition-[opacity,background-color,box-shadow] duration-[1400ms] ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none';
  const seg = (selected: boolean) =>
    cn(
      'flex h-9 items-center gap-2 rounded-full px-3 text-[13px] font-medium tabular-nums transition-[background-color,color,box-shadow,scale] outline-none active:scale-[0.96] focus-visible:ring-2 focus-visible:ring-primary',
      selected ? 'bg-white text-ink shadow-[0_1px_4px_rgba(0,0,0,0.16)]' : 'text-ink-muted hover:text-ink',
    );

  return (
    <section id="light" aria-labelledby="ftc-light" className="relative isolate overflow-hidden bg-parchment">
      {/* ambient wash in the chosen light color, blurred like Apple's glows */}
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-[34%] -z-10 h-[62%] w-[88%] -translate-x-1/2 rounded-full opacity-60 blur-[120px] transition-[background-color] duration-700"
        style={{backgroundColor: AMBIENT[cct] ?? AMBIENT['3500K']}}
      />
      <div className="container-page py-20 sm:py-28">
        <h2 id="ftc-light" className="mx-auto max-w-3xl text-balance text-center text-[36px] font-semibold leading-[1.04] tracking-[-0.035em] sm:text-[52px] xl:text-[60px]">
          Three light colors.
          <br />
          <span className="text-ink-subtle">Dimmable on 0–10V.</span>
        </h2>
        <p className="mx-auto mt-5 max-w-xl text-pretty text-center text-[17px] leading-relaxed text-ink-muted">
          Switch colors, dim the room and tap <span aria-hidden className="mx-0.5 inline-grid h-[1.3em] w-[1.3em] place-items-center rounded-full bg-white align-[-0.32em] shadow-[0_1px_3px_rgba(0,0,0,0.18)]"><Glyph d="M12 5v14M5 12h14" className="h-[0.75em] w-[0.75em]" /></span><span className="sr-only">the plus signs</span> for a closer look. The finish and color you set here go straight to your order.
        </p>

        <div className="relative mt-12">
          <div
            ref={frameRef}
            className="relative aspect-[4/5] overflow-hidden rounded-lg bg-black shadow-[0_40px_90px_-40px_rgba(0,0,0,0.55)] sm:aspect-[16/10] lg:aspect-[2/1]"
            style={{containerType: 'size'}}
          >
            <div className="absolute left-1/2 top-1/2 aspect-[3/2] w-[max(100cqw,150cqh)] -translate-x-1/2 -translate-y-1/2 sm:-translate-y-[53%] lg:-translate-y-[57%]">
              <img src={simRoom} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full" />
              {/* the same room, lit: brighter copy, tinted, revealed under the lights */}
              <div
                aria-hidden
                className={cn('absolute inset-0', fade)}
                style={{
                  opacity: level,
                  maskImage: 'radial-gradient(ellipse 60% 62% at 50% 60%, #000 30%, transparent 80%)',
                  WebkitMaskImage: 'radial-gradient(ellipse 60% 62% at 50% 60%, #000 30%, transparent 80%)',
                }}
              >
                <img src={simRoom} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full [filter:brightness(2.7)_contrast(1.06)]" />
                <div className={cn('absolute inset-0 mix-blend-multiply', fade)} style={{background: TINT[cct] ?? glow}} />
              </div>
              {[12, 39, 66].map((x) => (
                <div key={x} aria-hidden className="absolute top-0" style={{left: `${x}%`, width: '22%', height: '40%'}}>
                  <span className="absolute left-[10%] top-0 h-[1.2%] w-[7%] -translate-x-1/2 rounded-b-sm bg-[#1a1a1b]" />
                  <span className="absolute right-[10%] top-0 h-[1.2%] w-[7%] translate-x-1/2 rounded-b-sm bg-[#1a1a1b]" />
                  <span className="absolute bottom-0 left-[10%] top-0 w-px bg-white/25" />
                  <span className="absolute bottom-0 right-[10%] top-0 w-px bg-white/25" />
                  {/* soft scallop of light on the wall below */}
                  <span
                    className={cn('absolute left-[-25%] top-full h-[110%] w-[150%] mix-blend-screen', fade)}
                    style={{
                      opacity: level * 0.55,
                      background: `radial-gradient(ellipse 46% 52% at 50% 0%, ${glow} 0%, transparent 72%)`,
                    }}
                  />
                  {/* the housing is matte metal and never glows; only the lens on its underside does */}
                  <span className="absolute inset-x-0 bottom-0 aspect-[48/2.6] rounded-[1px]" style={{background: body}}>
                    <span
                      className={cn('absolute inset-x-[1%] bottom-0 h-[16%]', fade)}
                      style={{
                        background: `color-mix(in srgb, ${glow} 40%, #fff)`,
                        opacity: level,
                        boxShadow: `0 5px 12px -3px ${glow}`,
                      }}
                    />
                  </span>
                </div>
              ))}

              {/* hotspots */}
              {HOTSPOTS.map((h, i) => {
                const isOpen = spot === i;
                const right = h.x > 50;
                const up = h.y > 55;
                return (
                  <div key={h.title} data-spot className={cn('absolute', isOpen ? 'z-20' : 'z-10')} style={{left: `${h.x}%`, top: `${h.y}%`}}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={`ftc-spot-${i}`}
                      aria-label={`${h.title}. More about it`}
                      onClick={() => setSpot(isOpen ? null : i)}
                      className="relative grid h-8 w-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white/80 text-ink shadow-[0_4px_16px_rgba(0,0,0,0.3)] ring-1 ring-black/5 backdrop-blur-md transition-[scale] duration-200 after:absolute after:-inset-1.5 after:content-[''] hover:scale-110 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      {!isOpen && <span aria-hidden className="ring-pulse absolute inset-0 rounded-full ring-2 ring-white/70" />}
                      <Glyph d="M12 5v14M5 12h14" className={cn('h-4 w-4 transition-transform duration-300', isOpen && 'rotate-45')} />
                    </button>
                    <div
                      id={`ftc-spot-${i}`}
                      role="region"
                      aria-label={h.title}
                      hidden={!isOpen}
                      className={cn(
                        'absolute w-[260px] rounded-lg max-sm:!hidden bg-white/85 p-4 text-left shadow-[0_18px_50px_-12px_rgba(0,0,0,0.45)] ring-1 ring-black/5 backdrop-blur-xl backdrop-saturate-150 motion-safe:animate-[spotIn_.28s_cubic-bezier(0.23,1,0.32,1)]',
                        right ? 'right-6' : 'left-6',
                        up ? 'bottom-[-18px]' : 'top-[-18px]',
                      )}
                    >
                      <p className="text-[14px] font-semibold text-ink">{h.title}</p>
                      <p className="mt-1 text-[13px] leading-snug text-ink-muted">{h.body}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* phones: the open fact reads under the photo instead of over it */}
          <div data-spot aria-live="polite" className="sm:hidden">
            {spot !== null && (
              <div className="mt-3 rounded-lg bg-white/85 p-4 shadow-[0_12px_40px_-14px_rgba(0,0,0,0.35)] ring-1 ring-black/5 backdrop-blur-xl motion-safe:animate-[spotIn_.28s_cubic-bezier(0.23,1,0.32,1)]">
                <p className="text-[14px] font-semibold">{HOTSPOTS[spot].title}</p>
                <p className="mt-1 text-[13px] leading-snug text-ink-muted">{HOTSPOTS[spot].body}</p>
              </div>
            )}
          </div>

          {/* frosted control bar: over the photo on tablets and up, under it on phones */}
          <div className="mt-4 flex justify-center sm:absolute sm:inset-x-0 sm:bottom-5 sm:mt-0">
            <div className="flex w-full flex-wrap items-center justify-center gap-x-1.5 gap-y-2 rounded-[22px] bg-white/70 p-1.5 shadow-[0_12px_40px_-10px_rgba(0,0,0,0.4)] ring-1 ring-white/60 backdrop-blur-xl backdrop-saturate-150 sm:w-auto sm:flex-nowrap sm:rounded-full">
              <fieldset className="flex items-center gap-0.5">
                <legend className="sr-only">Light color</legend>
                {cctValues.map((v) => (
                  <button key={v.name} type="button" disabled={!v.exists} aria-pressed={v.selected} onClick={() => onPick(v)} className={cn(seg(v.selected), !v.exists && 'cursor-not-allowed opacity-40')}>
                    <CctChip name={v.name} className="h-3 w-[18px]" />
                    {v.name}
                  </button>
                ))}
              </fieldset>
              <span aria-hidden className="hidden h-6 w-px bg-black/10 sm:block" />
              <fieldset className="flex items-center gap-0.5">
                <legend className="sr-only">Finish</legend>
                {finishValues.map((v) => (
                  <button key={v.name} type="button" disabled={!v.exists} aria-pressed={v.selected} onClick={() => onPick(v)} className={cn(seg(v.selected), !v.exists && 'cursor-not-allowed opacity-40')}>
                    <span aria-hidden className="h-3.5 w-3.5 shrink-0 rounded-full ring-1 ring-inset ring-black/15" style={{background: SWATCH[v.name]}} />
                    {v.name}
                  </button>
                ))}
              </fieldset>
              <span aria-hidden className="hidden h-6 w-px bg-black/10 sm:block" />
              <label className="flex h-9 items-center gap-2.5 px-3 text-[13px] font-medium text-ink">
                <Glyph d="M12 3v2M12 19v2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M3 12h2M19 12h2M5.6 18.4 7 17M17 7l1.4-1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z" className="h-4 w-4 text-ink-muted" />
                <span className="sr-only">Dimmer</span>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={dim}
                  onChange={(e) => {
                    setOn(true);
                    setDim(Number(e.target.value));
                  }}
                  className="ftc-range w-28 sm:w-32"
                  style={{'--v': `${((dim - 10) / 90) * 100}%`} as React.CSSProperties}
                />
                <span className="w-9 text-right tabular-nums">{dim}%</span>
              </label>
            </div>
          </div>
        </div>
        <p className="mt-5 text-center text-[12.5px] text-ink-subtle">Needs a 0–10V dimmer. Standard wall dimmers won’t dim it.</p>
      </div>
    </section>
  );
}

/** Whole floors: a bento of rooms, scenes labeled as illustrations. */
function Rooms({byFrame}: {byFrame: Map<number, Img>}) {
  const tiles = ROOMS.flatMap((r) => {
    const src = typeof r.frame === 'string' ? SCENE[r.frame] : undefined;
    const img = typeof r.frame === 'number' ? byFrame.get(r.frame) : undefined;
    return src || img ? [{...r, src, img}] : [];
  });
  if (!tiles.length) return null;
  return (
    <section aria-labelledby="ftc-rooms" className="bg-white">
      <div className="container-page py-20 sm:py-28">
        <div className="mx-auto max-w-2xl text-center">
          <H2 id="ftc-rooms">One fixture. A whole floor of them.</H2>
          <p className="mx-auto mt-4 max-w-xl text-pretty text-[17px] leading-relaxed text-ink-muted">{ROOMS_LEDE}</p>
        </div>
        {/* captions sit under the photos, not on them */}
        <ul className="mt-12 grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-4 lg:grid-cols-3">
          {tiles.map((t, i) => (
            <li key={t.label} className={cn('flex min-w-0 flex-col', i === 0 && 'col-span-2 lg:row-span-2')}>
              <div className={cn('relative overflow-hidden rounded-lg bg-[#f2f3f5]', i === 0 ? 'aspect-[3/2] lg:aspect-auto lg:flex-1' : 'aspect-[3/2]')}>
                {t.src ? (
                  <img src={t.src} alt={`Illustration: ${t.alt}`} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover outline-1 -outline-offset-1 outline-black/10" />
                ) : (
                  <Image data={t.img!} alt={t.alt} sizes={i === 0 ? '(min-width: 1024px) 64vw, 100vw' : '(min-width: 1024px) 32vw, 50vw'} loading="lazy" className="absolute inset-0 h-full w-full object-cover outline-1 -outline-offset-1 outline-black/10" />
                )}
              </div>
              <p className="mt-2.5 truncate text-[13px] text-ink-muted">{t.label}</p>
            </li>
          ))}
        </ul>
        <div className="mt-12 flex items-center gap-4 border-t border-hairline pt-6 text-[14px]">
          <HangHeight />
          <p>
            <span className="font-semibold">Hang it 30–36 in above the desk or table.</span>{' '}
            <span className="text-ink-muted">Measure from the surface to the bottom of the light. The cables adjust on site, up to 15 ft.</span>
          </p>
        </div>
      </div>
    </section>
  );
}

/* --------------------------------- parts --------------------------------- */

function H2({id, children}: {id: string; children: React.ReactNode}) {
  return (
    <h2 id={id} className="text-balance text-[32px] font-semibold leading-[1.05] tracking-[-0.03em] sm:text-[44px] xl:text-[48px]">
      {children}
    </h2>
  );
}

function QuoteButton({onClick, children}: {onClick: () => void; children: React.ReactNode}) {
  return (
    <button type="button" onClick={onClick} className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-md bg-primary px-6 text-[15px] font-medium text-white transition-[background-color,scale] duration-150 hover:bg-primary/90 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
      {children}
    </button>
  );
}

/** Finish or light color as labeled chips; light colors carry a flat color bar. */
function Choices({
  name,
  values,
  current,
  onPick,
  compact,
  className,
}: {
  name: string;
  values: OptionValue[];
  current: string;
  onPick: (v: OptionValue) => void;
  compact?: boolean;
  className?: string;
}) {
  const isFinish = name === FINISH;
  return (
    <fieldset className={className}>
      <legend className="flex w-full justify-between text-[13px] font-medium">
        {isFinish ? 'Finish' : 'Light color'}
        <span className="font-normal text-ink-subtle">{isFinish ? current : `${current} · ${CCT_NAME[current] ?? ''}`}</span>
      </legend>
      <div className={cn('mt-2.5 grid gap-2', isFinish ? 'grid-cols-2' : 'grid-cols-3')}>
        {values.map((v) => (
          <button
            key={v.name}
            type="button"
            disabled={!v.exists}
            aria-pressed={v.selected}
            onClick={() => onPick(v)}
            className={cn(
              'rounded-md border text-left text-[13.5px] transition-[border-color,box-shadow,scale] duration-150 outline-none active:scale-[0.96] focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1',
              isFinish || compact ? 'flex h-11 items-center gap-2.5 px-3' : 'flex flex-col px-2.5 py-2',
              v.selected ? 'border-ink ring-1 ring-ink' : 'border-hairline hover:border-ink/40',
              !v.available && 'text-ink-subtle',
              !v.exists && 'cursor-not-allowed opacity-40',
            )}
          >
            {isFinish ? (
              <>
                <span aria-hidden className="h-5 w-5 shrink-0 rounded-full ring-1 ring-inset ring-black/15" style={{background: SWATCH[v.name] ?? '#ccc'}} />
                <span className="font-medium">{v.name}</span>
              </>
            ) : compact ? (
              <>
                <CctChip name={v.name} className="h-4 w-6" />
                <span className="font-medium tabular-nums">{v.name}</span>
              </>
            ) : (
              <>
                <CctChip name={v.name} className="h-3 w-full" />
                <span className="mt-1.5 block font-medium tabular-nums">{v.name}</span>
                <span className="block truncate text-[12px] text-ink-subtle">{CCT_NAME[v.name] ?? ''}</span>
              </>
            )}
            {!v.available && v.exists && <span className="sr-only"> (sold out)</span>}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function CctChip({name, className}: {name: string; className?: string}) {
  return (
    <span
      aria-hidden
      className={cn('block shrink-0 rounded-[3px] ring-1 ring-inset ring-black/15', className)}
      style={{background: CCT_SWATCH[name] ?? '#eee'}}
    />
  );
}

function QtyStepper({
  id,
  text,
  qty,
  onText,
  onQty,
  onFocus,
  onBlur,
}: {
  id: string;
  text: string;
  qty: number;
  onText: (t: string) => void;
  onQty: (n: number) => void;
  onFocus: () => void;
  onBlur: () => void;
}) {
  return (
    <div className="flex h-14 shrink-0 items-center rounded-md border border-hairline focus-within:border-ink">
      <button type="button" aria-label="Decrease quantity" onClick={() => onQty(qty - 1)} disabled={qty <= 1} className="grid h-full w-10 place-items-center text-ink-muted hover:text-ink disabled:opacity-30 sm:w-11">
        <Glyph d="M5 12h14" />
      </button>
      <input
        id={id}
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="off"
        value={text}
        onChange={(e) => onText(e.target.value.replace(/\D/g, '').slice(0, 4))}
        onFocus={(e) => {
          onFocus();
          e.target.select();
        }}
        onBlur={() => {
          onBlur();
          if (qty < 1) onQty(1);
        }}
        aria-describedby="ftc-unit"
        className="h-full w-12 border-x border-hairline bg-transparent text-center text-[15px] font-medium tabular-nums outline-none sm:w-14"
      />
      <button type="button" aria-label="Increase quantity" onClick={() => onQty(qty + 1)} className="grid h-full w-10 place-items-center text-ink-muted hover:text-ink sm:w-11">
        <Glyph d="M12 5v14M5 12h14" />
      </button>
    </div>
  );
}

/** Bulk steps top to bottom: quantity, savings, price per fixture. A row sets the quantity. */
function BulkTable({steps, activeMin, onPick}: {steps: Step[]; activeMin: number; onPick: (min: number) => void}) {
  const cols = 'grid grid-cols-[minmax(0,1fr)_4.5rem_6.5rem] items-center gap-3 px-4';
  return (
    <div className="mt-9">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[13px] font-semibold">Bulk pricing</p>
        <p className="text-[12px] text-ink-subtle">Applied automatically in the cart</p>
      </div>
      <div className="mt-2.5 overflow-hidden rounded-lg border border-hairline">
        <div aria-hidden className={cn(cols, 'py-2 text-[11.5px] text-ink-subtle')}>
          <span>Quantity</span>
          <span className="text-right">Savings</span>
          <span className="text-right">Price / fixture</span>
        </div>
        <ul aria-label="Bulk pricing, choose a quantity">
          {steps.map((s) => {
            const on = activeMin === s.min;
            return (
              <li key={s.min} className="border-t border-hairline">
                <button
                  type="button"
                  onClick={() => onPick(s.min)}
                  aria-pressed={on}
                  aria-label={`${s.range} fixtures, ${s.pct ? `${s.pct}% off` : 'no bulk savings'}, ${usd(cents(s.unit))} each`}
                  className={cn(
                    cols,
                    'w-full py-2.5 text-left text-[14px] tabular-nums transition-colors outline-none focus-visible:bg-primary/[0.07]',
                    on ? 'bg-primary/[0.07]' : 'hover:bg-parchment/80',
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <span aria-hidden className={cn('grid h-4 w-4 shrink-0 place-items-center rounded-full ring-1 ring-inset', on ? 'bg-primary ring-primary' : 'ring-ink/25')}>
                      {on && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                    </span>
                    <span className={cn(on && 'font-semibold')}>{s.range} {s.min === 1 ? 'fixtures' : ''}</span>
                  </span>
                  <span className={cn('text-right', s.pct ? 'font-medium text-primary' : 'text-ink-subtle')}>{s.pct ? `${s.pct}%` : '—'}</span>
                  <span className={cn('text-right font-semibold', on && 'text-primary')}>{usd(cents(s.unit))}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <p className="mt-2 text-[12px] leading-relaxed text-ink-subtle">Each finish and light color counts separately.</p>
    </div>
  );
}

const SPEC_ICON: Record<(typeof KEY_SPECS)[number]['icon'], string> = {
  output: 'M3 6h18v3H3zM7 13l-1.5 4.5M12 13v5M17 13l1.5 4.5',
  power: 'M13 2 4.5 13.5H11L10 22l8.5-11.5H12z',
  cri: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 3v18M12 8h4.5M12 12h6M12 16h4.5',
  dim: 'M4 7h16M4 17h16M8 4v6M15 14v6',
  volt: 'M2 12c1.7-4.5 3.3-4.5 5 0s3.3 4.5 5 0 3.3-4.5 5 0 3.3 4.5 5 0',
  length: 'M2 9h20v6H2zM6 9v3M10 9v3M14 9v3M18 9v3',
};

function KeySpecs({className}: {className?: string}) {
  return (
    <ul aria-label="Key specs" className={cn('grid grid-cols-2 gap-x-6 gap-y-8 rounded-lg bg-parchment px-6 py-8 sm:grid-cols-3 sm:px-8 lg:grid-cols-6', className)}>
      {KEY_SPECS.map((s) => (
        <li key={s.k} className="min-w-0">
          <Glyph d={SPEC_ICON[s.icon]} className="h-7 w-7 text-ink" />
          <p className="mt-3 text-[22px] font-semibold tracking-[-0.02em] tabular-nums">{s.v}</p>
          <p className="mt-0.5 text-[13px] text-ink-subtle">{s.k}</p>
        </li>
      ))}
    </ul>
  );
}

/** Certification marks (D19): official artwork, ETL and DLC only. */
function Certs({className}: {className?: string}) {
  if (!CERTS.length) return null;
  return (
    <ul aria-label="Certifications" className={cn('flex flex-wrap items-center gap-x-6 gap-y-3', className)}>
      {CERTS.map((c) => (
        <li key={c.mark} title={c.title} className="flex items-center gap-2.5">
          <img src={MARK[c.logo]} alt="" className={cn('w-auto shrink-0 object-contain', MARK_H[c.logo])} />
          <span className="text-[12.5px] font-medium leading-tight text-ink-muted">{c.label}</span>
          <span className="sr-only">{c.title}</span>
        </li>
      ))}
    </ul>
  );
}

function Glyph({d, className}: {d: string; className?: string}) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={cn('h-4 w-4', className)}>
      <path d={d} />
    </svg>
  );
}

function Arrow({side, onClick, always}: {side: 'left' | 'right'; onClick: () => void; always?: boolean}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={side === 'left' ? 'Previous photo' : 'Next photo'}
      className={cn(
        'absolute top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/85 text-ink shadow-sm backdrop-blur transition-opacity hover:bg-white focus-visible:opacity-100',
        !always && 'sm:opacity-0 sm:group-hover:opacity-100',
        side === 'left' ? 'left-3' : 'right-3',
      )}
    >
      <Glyph d={side === 'left' ? 'm15 6-6 6 6 6' : 'm9 6 6 6-6 6'} />
    </button>
  );
}

/** Table, light above it, the 30–36 in gap. */
function HangHeight() {
  return (
    <svg viewBox="0 0 48 48" className="h-11 w-11 shrink-0 text-ink" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
      <path d="M12 4v10M36 4v10" strokeOpacity=".5" />
      <rect x="8" y="14" width="32" height="4" fill="currentColor" />
      <path d="M4 38h40M10 38v6M38 38v6" />
      <path d="M44 18v20M41 18h6M41 38h6" stroke="var(--primary)" />
    </svg>
  );
}

/**
 * Elevation + cross-section, drawn from the spec sheet (48 × 2.76 × 2.56 in).
 * Elevation at 12.5 px/in; the section at twice that so its numbers read.
 */
function DimensionDrawing({compact}: {compact?: boolean}) {
  const ink = 'currentColor';
  const dim = {stroke: ink, strokeOpacity: 0.5, fill: 'none'};
  return (
    <svg
      viewBox="0 0 900 260"
      role={compact ? undefined : 'img'}
      aria-hidden={compact || undefined}
      aria-label={compact ? undefined : 'Side view: 48 in long fixture on two cables, adjustable up to 15 ft. Section: 2.76 in wide, 2.56 in high.'}
      className="h-auto w-full text-ink"
    >
      {/* ceiling */}
      <path d="M20 24h660" stroke={ink} strokeWidth="1.5" />
      {/* canopies + cables */}
      <rect x="112" y="24" width="36" height="8" rx="2" fill={ink} />
      <rect x="532" y="24" width="36" height="8" rx="2" fill={ink} />
      <path d="M130 32v118M550 32v118" stroke={ink} strokeWidth="1.2" />
      {/* fixture, lens down */}
      <rect x="40" y="150" width="600" height="32" fill={ink} />
      <rect x="40" y="178" width="600" height="4" fill="#fff" fillOpacity=".9" />
      {!compact && (
        <g fontSize="15" fill={ink} fontWeight="600">
          {/* length */}
          <path d="M40 190v40M640 190v40M40 216h600" {...dim} />
          <rect x="304" y="206" width="72" height="20" fill="#fff" />
          <text x="340" y="221" textAnchor="middle">48 in</text>
          {/* drop */}
          <path d="M680 24v126M672 150h16" {...dim} strokeDasharray="4 4" />
          <text x="694" y="82">Cable</text>
          <text x="694" y="101" fontWeight="400" fillOpacity=".6">up to 15 ft</text>
          {/* section */}
          <text x="815" y="40" textAnchor="middle" fontWeight="400" fillOpacity=".6">Section</text>
          <rect x="780" y="88" width="69" height="64" fill={ink} />
          <rect x="780" y="148" width="69" height="4" fill="#fff" fillOpacity=".9" />
          <path d="M780 160v24M849 160v24M780 176h69" {...dim} />
          <text x="815" y="204" textAnchor="middle">2.76 in</text>
          <path d="M857 88h16M857 152h16M865 88v64" {...dim} />
          <text x="815" y="232" textAnchor="middle" fontWeight="400" fillOpacity=".6">2.56 in high</text>
        </g>
      )}
    </svg>
  );
}
