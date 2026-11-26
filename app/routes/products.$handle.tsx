import React, {useState, useRef, useEffect} from 'react';
import {useLoaderData, Link, useNavigate} from 'react-router';
import type {Route} from './+types/products.$handle';
import {seo} from '~/lib/seo';
import {b2bPrice, useB2B} from '~/lib/b2b';
import {
  getSelectedProductOptions,
  getProductOptions,
  getAdjacentAndFirstAvailableVariants,
  useOptimisticVariant,
  useSelectedOptionInUrlParam,
  Analytics,
  type MappedProductOptions,
} from '@shopify/hydrogen';
import type {
  Maybe,
  ProductOptionValueSwatch,
} from '@shopify/hydrogen/storefront-api-types';
import type {ProductFragment} from 'storefrontapi.generated';
import {AddToCartButton} from '~/components/AddToCartButton';
import {useAside} from '~/components/Aside';
import {Reveal} from '~/components/Reveal';
import {QuoteButton} from '~/components/QuoteButton';
import {PlaceholderImage} from '~/components/sections/PlaceholderImage';
import {redirectIfHandleIsLocalized} from '~/lib/redirect';
import {cn} from '~/lib/utils';
import {COMPANY_NAME, CONTACT} from '~/lib/site';
import {
  ALS_COPY,
  ALS_HANDLE,
  DEFAULT_CCT,
  DEFAULT_FINISH,
  FAQS as ALS_FAQS,
  FIRST_FRAME,
  FRAME_CAPTION,
  GALLERY_ORDER,
  OUTPUT,
  RENDERING,
  SPEC_EXTRA,
  SPEC_OVERRIDES,
  VARIANT_FRAME,
  frameIndex,
  nextTier,
  tierFor,
  type Size,
} from '~/lib/als';
import {
  AlsHelp,
  AlsProof,
  AlsShipping,
  BuildAShape,
  Mock,
  PendantGlyph,
  Tag,
  sizePrices,
} from '~/components/als/AlsBlocks';
import {FtcProduct} from '~/components/ftc/FtcProduct';
import {FTC_COPY, FTC_HANDLE} from '~/lib/ftc';
// hero + serviceImg back the two globally-shared marketing blocks (final CTA
// background, lighting-design section). Per-product imagery now comes from
// Shopify media/metafields, so the other mockup imports are gone.
import hero from '~/assets/mp/linear-hero.jpg?url';
import serviceImg from '~/assets/mp/catalog-service.jpg?url';

export const meta: Route.MetaFunction = ({data, location}) => {
  // ponytail: canonical is now handled inside seo() via url — dropped the raw
  // {rel:'canonical'} descriptor (which was also malformed: rel/href without tagName).
  const ftc = data?.product.handle === FTC_HANDLE;
  return seo({
    // The merchant-authored SEO title wins; it is written for the SERP
    // (marketing/.../reports/demand.md §3) and already fits in 60 chars.
    title: ftc
      ? FTC_COPY.seoTitle
      : data?.product.seo?.title ||
        `${data?.product.title ?? 'Product'} | ${COMPANY_NAME}`,
    description: ftc
      ? FTC_COPY.seoDescription
      : (data?.product.seo?.description ?? ''),
    url: location.pathname,
    type: 'product',
  });
};

export async function loader(args: Route.LoaderArgs) {
  const {context, params, request} = args;
  const {handle} = params;
  if (!handle) throw new Error('Expected product handle to be defined');

  // ALS sells by the section: a shopper who lands without a length sees
  // "From $149" and must pick one (release R1). Finish/CCT always resolve to
  // a full combination so a partial ?Size= never falls back to the first
  // variant.
  const isAls = handle === ALS_HANDLE;
  const url = new URL(request.url);
  const lengthChosen = url.searchParams.has('Size');
  const get = (n: string, d: string) => url.searchParams.get(n) ?? d;
  const selectedOptions = isAls
    ? [
        {name: 'Size', value: get('Size', '2 ft')},
        {name: 'Body Color', value: get('Body Color', DEFAULT_FINISH)},
        {name: 'Color Temperature', value: get('Color Temperature', DEFAULT_CCT)},
      ]
    : getSelectedProductOptions(request);

  const isFtc = handle === FTC_HANDLE;
  const [{product}, parts, cart] = await Promise.all([
    context.storefront.query(PRODUCT_QUERY, {
      variables: {handle, selectedOptions},
    }),
    isAls ? context.storefront.query(ALS_PARTS_QUERY) : null,
    // ECO counts units already in the cart toward the bulk tier (one line per
    // variant). Re-read after every cart action, like the root loader.
    isFtc ? context.cart.get() : null,
  ]);

  if (!product?.id) throw new Response(null, {status: 404});
  redirectIfHandleIsLocalized(request, {handle, data: product});
  const inCart: Record<string, number> = {};
  for (const l of cart?.lines?.nodes ?? []) {
    inCart[l.merchandise.id] = (inCart[l.merchandise.id] ?? 0) + l.quantity;
  }
  return {
    product,
    ftc: isFtc ? {inCart} : null,
    content: buildContent(product),
    als: parts
      ? {
          lengthChosen,
          parts: {
            sections: parts.als?.variants.nodes ?? [],
            connectors: {
              L: parts.l?.variants.nodes ?? [],
              T: parts.t?.variants.nodes ?? [],
              X: parts.x?.variants.nodes ?? [],
              Y: parts.y?.variants.nodes ?? [],
            },
          },
        }
      : null,
  };
}

/* --------- content-manager metafields → clean render model ---------- */
// Every PDP marketing section is driven by product metafields (namespace
// `custom`) a content manager edits in Shopify admin. Empty → the section is
// hidden (see the component), so an un-authored product shows only the buy box
// + the four globally-shared blocks — never another product's copy.
function parseJsonList(v?: string | null): string[] {
  if (!v) return [];
  try {
    const p = JSON.parse(v);
    return Array.isArray(p) ? p.map(String) : [];
  } catch {
    return [];
  }
}
// Flatten a metaobject's fields into {key: {value, imageUrl, imageAlt}}.
function moFields(node: {
  fields?: ReadonlyArray<{
    key: string;
    value?: string | null;
    reference?: {image?: {url: string; altText?: string | null} | null} | null;
  }>;
}) {
  const out: Record<string, {value: string; url: string | null; alt: string | null}> =
    {};
  for (const f of node.fields ?? []) {
    const img = f.reference && 'image' in f.reference ? f.reference.image : null;
    out[f.key] = {
      value: f.value ?? '',
      url: img?.url ?? null,
      alt: img?.altText ?? null,
    };
  }
  return out;
}
function buildContent(product: ProductFragment) {
  const metaobjects = (
    mf?: {references?: {nodes: ReadonlyArray<unknown>} | null} | null,
  ) =>
    ((mf?.references?.nodes ?? []) as ReadonlyArray<unknown>)
      .filter(
        (n): n is Parameters<typeof moFields>[0] =>
          !!n && typeof n === 'object' && 'fields' in n,
      )
      .map(moFields);

  return {
    eyebrow: product.eyebrow?.value?.trim() || null,
    subtitle: product.subtitle?.value?.trim() || null,
    highlights: parseJsonList(product.highlights?.value),
    features: metaobjects(product.features).map((f) => ({
      heading: f.heading?.value ?? '',
      body: f.body?.value ?? '',
      img: f.image?.url ?? null,
      imgAlt: f.image?.alt ?? f.heading?.value ?? '',
    })),
    featureCards: metaobjects(product.featureCards).map((f) => ({
      icon: (f.icon?.value ?? '').toLowerCase().trim(),
      heading: f.heading?.value ?? '',
      body: f.body?.value ?? '',
    })),
    specs: metaobjects(product.specs).map((f) => ({
      label: f.label?.value ?? '',
      value: f.value?.value ?? '',
    })),
    faqs: metaobjects(product.faqs).map((f) => ({
      question: f.question?.value ?? '',
      answer: f.answer?.value ?? '',
    })),
    crossSell: ((product.crossSell?.references?.nodes ?? []) as ReadonlyArray<any>)
      .filter((n) => n && 'handle' in n)
      .map((p) => ({
        handle: p.handle as string,
        title: p.title as string,
        img: (p.featuredImage?.url as string) ?? null,
        imgAlt: (p.featuredImage?.altText as string) ?? (p.title as string),
        price: (p.priceRange?.minVariantPrice?.amount as string) ?? null,
      })),
    downloads: ((product.downloads?.references?.nodes ?? []) as ReadonlyArray<any>)
      .map((n) => {
        if (n && 'url' in n && n.url) return {url: n.url as string, label: (n.alt as string) || 'Download'};
        if (n && 'image' in n && n.image?.url)
          return {url: n.image.url as string, label: (n.image.altText as string) || 'Download'};
        return null;
      })
      .filter((d): d is {url: string; label: string} => !!d),
  };
}

/* ----------------------------- icons ------------------------------ */
type IP = {className?: string};
const Check = ({className}: IP) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M20 6 9 17l-5-5" /></svg>;
const Plus = ({className}: IP) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className={className}><path d="M12 5v14M5 12h14" /></svg>;
const Minus = ({className}: IP) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className={className}><path d="M5 12h14" /></svg>;
const Arrow = ({className}: IP) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
const Chevron = ({className}: IP) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="m6 9 6 6 6-6" /></svg>;
const Phone = ({className}: IP) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92Z" /></svg>;
const Shield = ({className}: IP) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" /><path d="m9 12 2 2 4-4" /></svg>;
const Bolt = ({className}: IP) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M13 2 3 14h9l-1 8 10-12h-9z" /></svg>;
const Ruler = ({className}: IP) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M21.3 8.7 8.7 21.3a1 1 0 0 1-1.4 0l-4.6-4.6a1 1 0 0 1 0-1.4L15.3 2.7a1 1 0 0 1 1.4 0l4.6 4.6a1 1 0 0 1 0 1.4Z" /><path d="m7.5 10.5 2 2M11 7l2 2M14.5 3.5l2 2M4 14l2 2" /></svg>;

/* --------------------------- data (globally shared) ------ */
// Body-color swatch fallbacks when a Shopify option has no configured swatch.
const COLOR_HEX: Record<string, string> = {black: '#1c1a17', white: '#f3f1ec'};
// Soft studio-grey backdrop shared by the gallery slideshow AND the feature
// rows — lighter toward the top centre, subtly deeper at the edges, so studio
// product renders (shot on a flat cool-grey seamless) read as one continuous
// surface instead of a hard rectangle floating on the near-white parchment section.
// Both use object-contain over this, so the whole fixture is always visible.
const STUDIO_BG = 'radial-gradient(120% 120% at 50% 32%, #eef0f3 0%, #d9dce1 100%)';
// Icon keys a content manager can type into a PDP Feature Card's `icon` field.
const ICONS: Record<string, typeof Bolt> = {
  ruler: Ruler,
  bolt: Bolt,
  shield: Shield,
  check: Check,
};
// Prices render from the selected Shopify variant (variant currency) — see money() in the component.

/* ============================ component ============================ */
export default function ProductRoute() {
  const {ftc, product} = useLoaderData<typeof loader>();
  return ftc ? <FtcProduct product={product} inCart={ftc.inCart} /> : <ProductPage />;
}

function ProductPage() {
  const {product, content, als} = useLoaderData<typeof loader>();
  const {open} = useAside();
  const navigate = useNavigate();

  // Real Shopify variant selection — the buy box, price, availability and
  // add-to-cart all follow the product's actual options and variants.
  const selectedVariant = useOptimisticVariant(
    product.selectedOrFirstAvailableVariant,
    getAdjacentAndFirstAvailableVariants(product),
  );
  // An ALS visitor who hasn't picked a length keeps a clean URL (the ad's
  // landing state), so the defaults aren't written into it.
  const lengthPending = !!als && !als.lengthChosen;
  useSelectedOptionInUrlParam(
    lengthPending ? [] : (selectedVariant?.selectedOptions ?? []),
  );
  const productOptions = getProductOptions({
    ...product,
    selectedOrFirstAvailableVariant: selectedVariant,
  });
  const optionValue = (name: string) =>
    selectedVariant?.selectedOptions?.find((o) => o.name === name)?.value ?? '';
  const alsSize = optionValue('Size') as Size;
  const alsFinish = optionValue('Body Color') || DEFAULT_FINISH;
  const alsCct = optionValue('Color Temperature') || DEFAULT_CCT;

  const [qty, setQty] = useState(1);
  const [fulfilment, setFulfilment] = useState<'buy' | 'install'>('buy');

  // Real Shopify product media only — no mock fallback (an un-authored product
  // shows a neutral placeholder, never another product's photos). ALS: the
  // creative brief's order, minus the flush-mounted renders (C13).
  const gallery = (
    als
      ? GALLERY_ORDER.flatMap((n) =>
          (product.images?.nodes ?? []).filter((g) => frameIndex(g.url) === n),
        )
      : (product.images?.nodes ?? [])
  ).map((n) => ({
    id: n.id,
    src: n.url,
    alt: n.altText || product.title,
    frame: frameIndex(n.url),
  }));
  // ALS: the assembled shape until a length is picked, then that length's
  // studio frame. ponytail: frame map in code until variant images are
  // assigned in Shopify at release.
  const alsFrame = lengthPending
    ? FIRST_FRAME
    : (VARIANT_FRAME[`${alsSize}|${alsFinish}`] ?? FIRST_FRAME);

  // Seeded from the selected variant's image so the first paint already shows
  // the right finish. Setting it from an effect instead updated state inside a
  // Suspense boundary mid-hydration, which React logs and recovers from by
  // discarding the server render.
  const [active, setActive] = useState(() => {
    if (als) return Math.max(0, gallery.findIndex((g) => g.frame === alsFrame));
    const id = selectedVariant?.image?.id;
    const i = id ? gallery.findIndex((n) => n.id === id) : -1;
    return i >= 0 ? i : 0;
  });
  useEffect(() => {
    if (!als) return;
    const i = gallery.findIndex((g) => g.frame === alsFrame);
    if (i >= 0) setActive(i);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alsFrame]);
  const [specOpen, setSpecOpen] = useState(true);
  const [faqOpen, setFaqOpen] = useState<number | null>(0);
  // Gallery fit, site-wide rule (no per-product allow-list). Product photos
  // are room/lifestyle scenes with their own baked backdrop, so they fill the
  // frame edge-to-edge (object-cover, no padding) — contain-on-a-padded-panel
  // reads as a picture-in-picture. The ONLY exceptions are renders where the
  // fixture's full extent must stay visible and cropping would clip it:
  //   • magnetic track — long horizontal rails/connectors shot on white;
  //     cover would crop the ends. Contain on a white panel blends seamlessly.
  //   • track light — a transparent floating render that must never crop.
  // New products are scenes by default → cover → no code change needed.
  const noCrop =
    product.handle.includes('magnetic-track') ||
    product.handle === 'led-track-light';
  const galleryFit = noCrop ? 'object-contain' : 'object-cover';
  const framePad = noCrop ? 'p-6 sm:p-8' : '';
  // Magnetic-track photos are on a white studio backdrop, so a white panel
  // lets them blend; the track light keeps the studio-grey panel.
  const isWhiteBg = product.handle.includes('magnetic-track');
  const galleryBg = isWhiteBg ? '#ffffff' : STUDIO_BG;
  // Configured-per-project products (e.g. the Magfinity magnetic track system)
  // are tagged `quote-only`: the buy box swaps price + add-to-cart for a
  // "Request a free quote" CTA that opens the quote drawer.
  const quoteOnly = (product.tags ?? []).includes('quote-only');

  const currency = selectedVariant?.price?.currencyCode ?? 'USD';
  const money = (n: number) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: n % 1 === 0 ? 0 : 2,
    }).format(n);
  // A signed-in B2B customer sees their price for this variant (group/customer
  // percent, or the variant's own fixed B2B price); the list price is struck
  // through beside it. Shopify applies the same rule in the cart, see
  // ~/lib/b2b.tsx.
  const b2b = useB2B();
  const listAmount = Number(selectedVariant?.price?.amount ?? 0);
  const unitAmount = b2bPrice(listAmount, selectedVariant?.b2bPrices?.value, b2b);
  const isB2BPrice = unitAmount < listAmount;
  const total = unitAmount * qty;
  const compareAt = isB2BPrice
    ? listAmount
    : Number(selectedVariant?.compareAtPrice?.amount ?? 0);
  const savePct = compareAt > unitAmount
    ? Math.round(((compareAt - unitAmount) / compareAt) * 100)
    : 0;

  const safeActive = gallery.length ? Math.min(active, gallery.length - 1) : 0;
  const heroImg = gallery[safeActive];
  const atStart = safeActive === 0;
  const atEnd = safeActive >= gallery.length - 1;
  const step = (d: 1 | -1) =>
    setActive((i) => Math.min(Math.max(i + d, 0), gallery.length - 1));

  // Keeps the gallery on the chosen finish when the visitor switches it. The
  // initial value is already seeded above, so this is a no-op on mount and
  // React bails out rather than re-rendering.
  //
  // Shopify's own mechanism for "show me this colour" is the image assigned to
  // the variant, so the gallery follows that rather than guessing colour from
  // filenames — a product whose variants have no image simply stays put.
  const variantImageId = selectedVariant?.image?.id;
  useEffect(() => {
    if (!variantImageId || als) return;
    const i = gallery.findIndex((g) => g.id === variantImageId);
    if (i >= 0) setActive(i);
    // gallery is derived from product.images and stable for the route.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [variantImageId]);

  const sentinelRef = useRef<HTMLDivElement>(null);
  const [showBar, setShowBar] = useState(false);
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => setShowBar(!e.isIntersecting && e.boundingClientRect.top < 0),
      {threshold: 0},
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const configSummary =
    selectedVariant?.selectedOptions
      ?.filter((o) => o.name !== 'Title')
      .map((o) => o.value)
      .join(' · ') ?? '';
  const canBuy = Boolean(
    selectedVariant?.availableForSale && selectedVariant?.id && !lengthPending,
  );
  // [MOCK: C09] volume tier on the selected quantity (ALS only).
  const tier = als ? tierFor(qty) : null;
  const upcoming = als ? nextTier(qty) : null;
  const tierSave = tier ? total - Math.round(total * (100 - tier.pct)) / 100 : 0;
  const alsPrices = als ? sizePrices(als.parts) : {};
  const alsFrom = Math.min(...Object.values(alsPrices));
  const quoteAbout = (quantity: number, kind: 'install' | 'pricing' = 'install') =>
    open('quote', {
      productTitle: lengthPending ? 'ALS sections' : product.title,
      variantTitle: (lengthPending ? `${alsFinish} · ${alsCct}` : configSummary) || undefined,
      quantity,
      path: `/products/${product.handle}`,
      kind,
    });
  const scrollToOptions = () =>
    document.getElementById('options')?.scrollIntoView({behavior: 'smooth', block: 'center'});
  const specs = als
    ? [
        ...content.specs.flatMap((s) => {
          if (!(s.label in SPEC_OVERRIDES)) return [s];
          const v = SPEC_OVERRIDES[s.label];
          return v === null ? [] : [{label: s.label, value: v}];
        }),
        ...SPEC_EXTRA,
      ]
    : content.specs;
  const faqs = als ? ALS_FAQS : content.faqs;
  // selectedVariant is required, not decorative: useOptimisticCart builds the
  // pending cart line from it, and without it the add is invisible until the
  // server round trip lands.
  const lines = selectedVariant?.id
    ? [{merchandiseId: selectedVariant.id, quantity: qty, selectedVariant}]
    : [];
  // Install is priced per site, so it is a quote, never a cart line. Accessories
  // opt out entirely: nobody books a C-10 crew to fit a $19 connector, and
  // offering it there makes the whole choice look automated rather than meant.
  // ALS: install lives lower on the page (owner: fewer buttons at the buy box).
  const installable = product.productType !== 'Lighting Accessories' && !als;
  const wantsInstall = installable && fulfilment === 'install';
  const requestInstall = () =>
    open('quote', {
      productTitle: product.title,
      variantTitle: configSummary || undefined,
      quantity: qty,
      path: `/products/${product.handle}`,
    });

  return (
    <div className="w-full bg-background text-foreground font-body antialiased">
      {/* breadcrumb */}
      <div className="mx-auto max-w-[1280px] px-5 pt-6 sm:px-8">
        <nav className="flex items-center gap-2 text-[12px] text-muted-foreground">
          <Link to="/" className="hover:text-foreground">Home</Link><span>/</span>
          <Link to="/collections" className="hover:text-foreground">Catalog</Link><span>/</span>
          <span className="text-foreground">{product.title}</span>
        </nav>
      </div>

      {/* hero: gallery + configurator */}
      <section className="mx-auto grid max-w-[1280px] grid-cols-1 gap-10 px-5 pb-12 pt-6 sm:px-8 lg:grid-cols-[minmax(0,1.18fr)_minmax(0,0.82fr)] lg:gap-14">
        {/* gallery */}
        <div className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <div className={`img-zoom group relative overflow-hidden rounded-md ${framePad}`} style={{aspectRatio: '3 / 2', background: galleryBg}}>
            {heroImg ? (
              // ALS frames are square with the cables at the top; crop from the
              // top so the drop (the whole point: it hangs) survives 3:2.
              <img key={safeActive} src={heroImg.src} alt={heroImg.alt} className={`h-full w-full ${galleryFit}`} style={{animation: 'fadeIn .5s var(--ease-out)', objectPosition: als ? (RENDERING.has(heroImg.frame) ? '50% 0' : '50% 30%') : undefined}} />
            ) : (
              <PlaceholderImage aspect="" className="h-full w-full" />
            )}
            {als ? (
              <>
                {heroImg && RENDERING.has(heroImg.frame) && (
                  <span className="absolute left-4 top-4"><Tag>Rendering</Tag></span>
                )}
                {heroImg && FRAME_CAPTION[heroImg.frame] && (
                  <span className="absolute bottom-4 left-4"><Tag dark>{FRAME_CAPTION[heroImg.frame]}</Tag></span>
                )}
              </>
            ) : (
              <div className="absolute left-4 top-4 flex items-center gap-1.5 rounded-sm bg-background/90 px-2.5 py-1 text-[11px] font-medium tracking-wide text-foreground backdrop-blur">
                <Shield className="h-3.5 w-3.5" /> C-10 licensed install available
              </div>
            )}
            {gallery.length > 1 && (
              <>
                {/* Each arrow renders only when it has somewhere to go, so a
                    disabled-looking control never sits over the photo. */}
                {!atStart && (
                  <GalleryArrow side="left" onClick={() => step(-1)} />
                )}
                {!atEnd && <GalleryArrow side="right" onClick={() => step(1)} />}
              </>
            )}
          </div>
          {gallery.length > 1 && (
            <div className="no-scrollbar mt-3 flex min-w-0 gap-3 overflow-x-auto">
              {gallery.map((g, i) => (
                <button key={g.src} onClick={() => setActive(i)} style={{background: galleryBg}} aria-current={safeActive === i}
                  className={`press relative h-[72px] w-[96px] shrink-0 overflow-hidden rounded-sm ring-inset transition ${safeActive === i ? 'ring-2 ring-foreground' : 'opacity-60 ring-1 ring-border hover:opacity-100'}`}>
                  <img src={g.src} alt="" className={`h-full w-full ${noCrop ? 'object-contain p-1.5' : 'object-cover'}`} style={als ? {objectPosition: RENDERING.has(g.frame) ? '50% 0' : '50% 30%'} : undefined} />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* configurator / buy box */}
        <div className="flex min-w-0 flex-col">
          {(als ? ALS_COPY.eyebrow : content.eyebrow) && (
            <p className="type-eyebrow">{als ? ALS_COPY.eyebrow : content.eyebrow}</p>
          )}
          <h1 className="mt-3 font-heading text-[34px] leading-[1.05] tracking-[-0.02em] sm:text-[40px]">
            {als ? ALS_COPY.title : product.title}
          </h1>
          {(als ? ALS_COPY.subtitle : content.subtitle) && (
            <p className="mt-4 max-w-md whitespace-pre-line text-[15px] leading-relaxed text-muted-foreground">
              {als ? ALS_COPY.subtitle : content.subtitle}
            </p>
          )}

          {als ? (
            <div className="mt-6">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-2">
                <span className="tnum font-heading text-[32px] leading-none">
                  {lengthPending ? `From ${money(alsFrom)}` : money(unitAmount)}
                </span>
                {!lengthPending && compareAt > unitAmount && (
                  <s className="text-[15px] text-muted-foreground">{money(compareAt)}</s>
                )}
                <span className="text-[13px] text-muted-foreground">
                  {lengthPending ? 'per section · 2, 4 or 8 ft' : `per ${alsSize} section`}
                </span>
                <a href="#shapes" className="ml-auto text-[13px] font-medium text-primary underline-offset-4 hover:underline">
                  Build a shape ↓
                </a>
              </div>
              {(lengthPending || canBuy) && (
                <p className="mt-3 flex items-start gap-1.5 text-[13px] font-medium text-foreground">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {ALS_COPY.ship}
                </p>
              )}
              <ul className="mt-4 flex flex-wrap gap-1.5 text-[12.5px]">
                {[
                  lengthPending ? '2,600–10,400 lm' : OUTPUT[alsSize]?.lm,
                  lengthPending ? '20–80 W' : OUTPUT[alsSize]?.w,
                  '3000–4000K',
                  '0–10V dimming',
                  'CRI 94+',
                ]
                  .filter(Boolean)
                  .map((c) => (
                    <li key={c} className="tnum rounded-sm border border-border px-2 py-1">{c}</li>
                  ))}
              </ul>
              <p className="mt-3 flex items-center gap-2 text-[13.5px] font-medium">
                <PendantGlyph className="h-4 w-4 shrink-0" /> {ALS_COPY.mounting}
              </p>
              <Mock className="mt-3">
                <p className="flex items-center gap-1.5 text-[12.5px] text-muted-foreground">
                  <Shield className="h-3.5 w-3.5 text-foreground" /> UL Listed · In use since 2019 · 4th generation
                </p>
              </Mock>
            </div>
          ) : quoteOnly ? (
            <div className="mt-6">
              <span className="font-heading text-[24px] leading-none">Priced per project</span>
              <p className="mt-1.5 text-[12.5px] text-muted-foreground">Configured to your space — get a free quote below.</p>
            </div>
          ) : (
            <div className="mt-6 flex flex-wrap items-baseline gap-x-3 gap-y-2">
              <span className="tnum font-heading text-[32px] leading-none">{money(unitAmount)}</span>
              {compareAt > unitAmount ? (
                <>
                  <s className="text-[15px] text-muted-foreground">{money(compareAt)}</s>
                  <span className="rounded-sm bg-foreground px-2 py-1 text-[11.5px] font-medium text-background">
                    {isB2BPrice
                      ? `B2B price · ${savePct}% off`
                      : `Save ${money(compareAt - unitAmount)} (${savePct}%)`}
                  </span>
                </>
              ) : null}
              <span className="text-[12.5px] text-muted-foreground">per fixture</span>
            </div>
          )}

          {/* real Shopify variant options */}
          <div id="options" className="scroll-mt-28">
            <ProductOptions
              productOptions={productOptions}
              labels={als ? ALS_COPY.optionLabels : undefined}
              notes={als ? ALS_COPY.cctNote : undefined}
              unselected={lengthPending ? 'Size' : undefined}
              suffix={
                als
                  ? (option, value) =>
                      option === 'Size' && alsPrices[value as Size]
                        ? money(alsPrices[value as Size]!)
                        : undefined
                  : undefined
              }
              hints={
                als
                  ? {'Color Temperature': 'Use one light color for every section in a shape.'}
                  : undefined
              }
              onSelect={(query, option) => {
                const q = new URLSearchParams(query);
                if (lengthPending && option !== 'Size') q.delete('Size');
                void navigate(`?${q}`, {replace: true, preventScrollReset: true});
              }}
            />
            {als && (
              <p className="mt-4 text-[12.5px] text-muted-foreground">
                <span className="font-medium text-foreground">Mounting:</span> Pendant only
              </p>
            )}
          </div>

          {/* qty + add — or a quote CTA for configured-per-project products */}
          {quoteOnly ? (
            <QuoteButton className="press mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-sm bg-primary text-[14px] font-medium text-primary-foreground hover:bg-primary/90">
              Request a free quote <Arrow className="h-4 w-4" />
            </QuoteButton>
          ) : (
            <>
              {/* The choice sits on the button it changes. As three cards at
                  the foot of the page it only ever swapped one word on a
                  control that was scrolled out of sight. */}
              {installable && (
                <fieldset className="mt-6">
                  <legend className="text-[12px] font-medium text-muted-foreground">
                    How do you want it?
                  </legend>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <FulfilmentOption
                      selected={!wantsInstall}
                      onSelect={() => setFulfilment('buy')}
                      title="Just the fixture"
                      note="You install it"
                    />
                    <FulfilmentOption
                      selected={wantsInstall}
                      onSelect={() => setFulfilment('install')}
                      title="With installation"
                      note="Our C-10 crew"
                    />
                  </div>
                </fieldset>
              )}

              <div className="mt-4 flex items-center gap-3">
                <div className="flex items-center rounded-sm border border-border">
                  <button onClick={() => setQty((q) => Math.max(1, q - 1))} className="press grid h-12 w-11 place-items-center text-foreground/70 hover:text-foreground"><Minus className="h-4 w-4" /></button>
                  <span className="tnum w-8 text-center text-[15px]">{qty}</span>
                  <button onClick={() => setQty((q) => q + 1)} className="press grid h-12 w-11 place-items-center text-foreground/70 hover:text-foreground"><Plus className="h-4 w-4" /></button>
                </div>
                <div className="flex-1">
                  {wantsInstall ? (
                    // No cart line: we cannot price an install before seeing
                    // the site, so this opens the request instead of pretending
                    // to sell something with a number attached.
                    <button
                      type="button"
                      onClick={requestInstall}
                      className="press inline-flex h-12 w-full items-center justify-center gap-2 rounded-sm bg-primary text-[14px] font-medium text-primary-foreground transition-colors hover:bg-primary/90"
                    >
                      Request install quote <Arrow className="h-4 w-4" />
                    </button>
                  ) : (
                    <AddToCartButton
                      onClick={() => open('cart')}
                      lines={lines}
                      disabled={!canBuy}
                      className="press h-12 w-full gap-2 rounded-sm text-[14px] sm:w-full"
                    >
                      {lengthPending
                        ? 'Choose a length'
                        : canBuy
                          ? <>Add to cart · {money(total)}</>
                          : 'Sold out'}
                    </AddToCartButton>
                  )}
                </div>
              </div>
              {als && !lengthPending && !canBuy && (
                <button type="button" onClick={() => quoteAbout(qty, 'pricing')} className="mt-3 text-[13px] font-medium text-primary underline-offset-4 hover:underline">
                  Ask about lead time →
                </button>
              )}
              {als && !lengthPending && canBuy && (tier || upcoming) && (
                <Mock className="mt-4">
                  <p className="tnum text-[12.5px] text-muted-foreground">
                    {tier ? (
                      <>
                        {qty} × {money(Math.round(unitAmount * (100 - tier.pct)) / 100)} per section · You save {money(tierSave)} in cart
                        {upcoming && <> · Add {upcoming.min - qty} more for {upcoming.pct}% off each</>}
                      </>
                    ) : qty === 1 ? (
                      <a href="#volume" className="text-primary underline-offset-4 hover:underline">
                        Buy {upcoming!.min}+ sections, save {upcoming!.pct}% ↓
                      </a>
                    ) : (
                      <>Add {upcoming!.min - qty} more section{upcoming!.min - qty > 1 ? 's' : ''} for {upcoming!.pct}% off each</>
                    )}
                  </p>
                </Mock>
              )}
            </>
          )}
          {!als && content.highlights.length > 0 && (
            <ul className="mt-5 grid list-none gap-2 rounded-md border border-border bg-parchment px-4 py-3.5 text-[12.5px] leading-snug text-muted-foreground">
              {content.highlights.slice(0, 4).map((h) => (
                <li key={h} className="flex items-start gap-2">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-foreground" />
                  {h}
                </li>
              ))}
            </ul>
          )}
          {!als && (
            <>
              <a href="#design" className="press mt-3 flex h-11 items-center justify-center gap-2 rounded-sm border border-onyx/25 text-[13.5px] hover:border-foreground">
                Book a free lighting plan <Arrow className="h-4 w-4" />
              </a>
              <p className="mt-3 text-center text-[11.5px] text-muted-foreground">
                {quoteOnly
                  ? 'Free design consultation · Licensed installation in LA County'
                  : wantsInstall
                    ? 'Priced per site · C-10 licensed, to Title 24 · quoted within one business day'
                    : 'Ships in 3–5 days · you install it · or from $9/mo'}
              </p>
            </>
          )}
        </div>
      </section>
      <div ref={sentinelRef} aria-hidden className="h-px w-full" />

      {als && (
        <>
          <BuildAShape
            parts={als.parts}
            finish={alsFinish}
            cct={alsCct}
            path={`/products/${product.handle}`}
          />
          <AlsProof
            profileImg={(() => {
              const g = gallery.find((x) => x.frame === 19);
              return g ? {src: g.src, alt: 'Close-up of the black ALS aluminum profile and diffuser'} : undefined;
            })()}
          />
        </>
      )}

      {/* Overflow of the buy-box list, not a repeat of it. */}
      {!als && content.highlights.length > 4 && (
        <div className="border-y border-border bg-parchment">
          <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-center gap-x-8 gap-y-2 px-5 py-4 text-[12px] tracking-wide text-muted-foreground sm:px-8">
            {content.highlights.slice(4).map((t, i) => <span key={t} className="flex items-center gap-2">{i > 0 && <span className="hidden h-1 w-1 rounded-full bg-border sm:block" />}{t}</span>)}
          </div>
        </div>
      )}

      {/* feature rows + cards (per-product). ALS: replaced by Build a shape +
          proof (creative F7 — its "Configurable geometry" row never showed one). */}
      {!als && (content.features.length > 0 || content.featureCards.length > 0) && (
        <section className="bg-parchment">
          <div className="mx-auto max-w-[1280px] px-5 py-20 sm:px-8">
            {content.features.length > 0 && (
              <div className="space-y-16 md:space-y-24">
                {content.features.map((f, i) => (
                  <Reveal key={f.heading + i}>
                    <div className={`grid grid-cols-1 items-center gap-8 md:grid-cols-2 md:gap-14 ${i % 2 ? 'md:[&>*:first-child]:order-2' : ''}`}>
                      <div className={`overflow-hidden rounded-lg ${framePad}`} style={{aspectRatio: '3 / 2', background: STUDIO_BG}}>
                        {f.img ? (
                          <img src={f.img} alt={f.imgAlt} className={`h-full w-full ${galleryFit}`} />
                        ) : (
                          <PlaceholderImage aspect="" className="h-full w-full" />
                        )}
                      </div>
                      <div>
                        <span className="tnum font-heading text-[14px] text-muted-foreground">0{i + 1}</span>
                        <h3 className="mt-2 font-heading text-[26px] leading-tight sm:text-[30px]">{f.heading}</h3>
                        <p className="mt-3 max-w-md whitespace-pre-line text-[15px] leading-relaxed text-muted-foreground">{f.body}</p>
                      </div>
                    </div>
                  </Reveal>
                ))}
              </div>
            )}
            {content.featureCards.length > 0 && (
              <div className={`grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-3 ${content.features.length > 0 ? 'mt-20' : ''}`}>
                {content.featureCards.map((f, i) => {
                  const Icon = ICONS[f.icon] ?? Bolt;
                  return (
                    <Reveal key={f.heading + i} delay={i * 60} className="bg-background">
                      <div className="h-full p-7">
                        <Icon className="h-6 w-6 text-foreground" />
                        <h4 className="mt-4 font-heading text-[18px]">{f.heading}</h4>
                        <p className="mt-2 text-[13.5px] leading-relaxed text-muted-foreground">{f.body}</p>
                      </div>
                    </Reveal>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Geometry / run-length planning moved into the free lighting-plan
          request (quote drawer) — it drives a quote, not a variant. */}

      {/* specifications */}
      {(specs.length > 0 || content.downloads.length > 0) && (
        <section className="bg-parchment">
          <div className="mx-auto max-w-[1000px] px-5 py-16 sm:px-8">
            <button onClick={() => setSpecOpen((o) => !o)} className="press flex w-full items-center justify-between border-b border-border pb-4 text-left">
              <h2 className="font-heading text-[24px]">{als ? 'Specs and documents' : 'Specifications'}</h2>
              <Chevron className={`h-5 w-5 transition-transform duration-300 ${specOpen ? 'rotate-180' : ''}`} />
            </button>
            <div className="grid transition-all duration-500" style={{gridTemplateRows: specOpen ? '1fr' : '0fr'}}>
              <div className="overflow-hidden">
                {specs.length > 0 && (
                  <dl className="grid grid-cols-1 sm:grid-cols-2">
                    {specs.map((s, i) => (
                      <div key={s.label + i} className={`flex items-start justify-between gap-6 border-b border-border py-3 ${i % 2 === 0 ? 'sm:pr-8' : 'sm:pl-8'}`}>
                        <dt className="text-[13px] text-muted-foreground">{s.label}</dt>
                        <dd className="text-right text-[13px] font-medium">{s.value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                {content.downloads.length > 0 && (
                  <div className="mt-6 flex flex-wrap gap-3">
                    {content.downloads.map((d) => <a key={d.url} href={d.url} target="_blank" rel="noopener noreferrer" className="press inline-flex items-center gap-2 rounded-sm border border-border bg-background px-3 py-2 text-[12.5px] hover:border-foreground/40"><Arrow className="h-3.5 w-3.5 -rotate-45" /> {d.label}</a>)}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {als && (
        <div id="volume" className="scroll-mt-24">
          <AlsShipping prices={alsPrices} quote={() => quoteAbout(20, 'pricing')} />
        </div>
      )}

      {/* lighting design service (dark) — ALS gets its own one-button help */}
      {als ? (
        <AlsHelp
          layout={() =>
            open('quote', {
              productTitle: 'ALS custom layout',
              variantTitle: `${alsFinish} · ${alsCct}`,
              quantity: 1,
              path: `/products/${product.handle}`,
              kind: 'pricing',
            })
          }
          install={() => quoteAbout(qty)}
        />
      ) : (
      <section id="design" className="bg-onyx text-white">
        <div className="mx-auto grid max-w-[1280px] grid-cols-1 items-center gap-10 px-5 py-20 sm:px-8 lg:grid-cols-2 lg:gap-16">
          <Reveal>
            <p className="type-eyebrow" style={{color: 'rgba(255,255,255,0.6)'}}>Lighting design service</p>
            <h2 className="mt-3 font-heading text-[32px] leading-[1.1] sm:text-[40px]">Not sure how many you need? We&apos;ll draw it.</h2>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-white/70">
              Send us your space — a floor plan or a few photos — and our team returns a free photometric layout with fixture count, spacing and a fixed quote.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              {['Office linear', 'Retail linear', 'HoReCa linear'].map((c) => <span key={c} className="rounded-sm border border-white/15 px-3 py-1.5 text-[12.5px] text-white/85">{c}</span>)}
            </div>
            <Link to="/lighting-calculator" className="press mt-7 inline-flex h-12 items-center gap-2 rounded-sm bg-primary px-6 text-[14px] font-medium text-primary-foreground hover:bg-primary/90">
              Start my free lighting plan <Arrow className="h-4 w-4" />
            </Link>
          </Reveal>
          <Reveal delay={80}>
            <div className="overflow-hidden rounded-lg" style={{aspectRatio: '4 / 3'}}>
              <img src={serviceImg} alt="Licensed electrician installing a linear fixture" className="h-full w-full object-cover" />
            </div>
          </Reveal>
        </div>
      </section>
      )}

      {/* reviews — removed until real Google Business Profile reviews exist
          (no fabricated testimonials). Re-add from GBP/Places API in step E. */}

      {/* FAQ */}
      {faqs.length > 0 && (
        <section className="bg-parchment">
          <div className="mx-auto max-w-[840px] px-5 py-16 sm:px-8">
            <Reveal><h2 className="font-heading text-[28px]">Questions, answered</h2></Reveal>
            <div className="mt-8 divide-y divide-border border-y border-border">
              {faqs.map((f, i) => {
                const isOpen = faqOpen === i;
                return (
                  <div key={f.question + i}>
                    <button onClick={() => setFaqOpen(isOpen ? null : i)} className="press flex w-full items-center justify-between gap-6 py-5 text-left">
                      <span className="text-[15px] font-medium">{f.question}</span>
                      <Chevron className={`h-5 w-5 shrink-0 text-muted-foreground transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} />
                    </button>
                    <div className="grid transition-all duration-300" style={{gridTemplateRows: isOpen ? '1fr' : '0fr'}}>
                      <div className="overflow-hidden"><p className="whitespace-pre-line pb-5 pr-10 text-[14px] leading-relaxed text-muted-foreground">{f.answer}</p></div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* cross-sell */}
      {!als && content.crossSell.length > 0 && (
        <section className="mx-auto max-w-[1280px] px-5 py-20 sm:px-8">
          <Reveal><h2 className="font-heading text-[28px]">Complete the system</h2></Reveal>
          <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-4">
            {content.crossSell.map((c, i) => (
              <Reveal key={c.handle} delay={i * 60}>
                <Link to={`/products/${c.handle}`} prefetch="intent" className="lift group block">
                  <div className="overflow-hidden rounded-lg bg-parchment" style={{aspectRatio: '1 / 1'}}>
                    {c.img ? (
                      <img src={c.img} alt={c.imgAlt} className="h-full w-full object-cover" />
                    ) : (
                      <PlaceholderImage aspect="" className="h-full w-full" />
                    )}
                  </div>
                  <h3 className="mt-3 text-[14px] font-medium">{c.title}</h3>
                  <p className="mt-0.5 inline-flex items-center gap-1 text-[13px] text-muted-foreground">View <Arrow className="h-3 w-3" /></p>
                </Link>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* final CTA — not on ALS: its photo is another maker's pendant
          (creative F10) and the help block above already asks once. */}
      {!als && (
      <section className="relative isolate overflow-hidden">
        <img src={hero} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover" />
        <div className="absolute inset-0 -z-10 bg-black/55" />
        <div className="mx-auto max-w-[900px] px-5 py-24 text-center text-white sm:px-8">
          <Reveal>
            <h2 className="mx-auto max-w-xl font-heading text-[34px] leading-[1.1] sm:text-[44px]">Light it properly — without guessing.</h2>
            <p className="mx-auto mt-4 max-w-md text-[15px] text-white/80">Free lighting plan, licensed installation, California code. Talk to a lighting specialist.</p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <QuoteButton className="press inline-flex h-12 items-center gap-2 rounded-sm bg-primary px-7 text-[14px] font-medium text-primary-foreground hover:bg-primary/90">Book a free consultation <Arrow className="h-4 w-4" /></QuoteButton>
              <a href={CONTACT.phoneHref} className="press inline-flex h-12 items-center gap-2 rounded-sm border border-white/40 px-6 text-[14px] text-white hover:bg-white/10"><Phone className="h-4 w-4" /> {CONTACT.phoneDisplay}</a>
            </div>
          </Reveal>
        </div>
      </section>
      )}

      {/* sticky buy bar */}
      <div className={`fixed inset-x-0 bottom-0 z-50 border-t border-border bg-background/95 backdrop-blur-md transition-transform duration-300 ${showBar ? 'translate-y-0' : 'translate-y-full'}`} style={{transitionTimingFunction: 'var(--ease-out)'}}>
        <div className="mx-auto flex max-w-[1280px] items-center gap-4 px-5 py-3 sm:px-8">
          {heroImg && <img src={heroImg.src} alt="" className="hidden h-11 w-14 rounded-sm object-cover sm:block" />}
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13.5px] font-medium">
              {als
                ? lengthPending
                  ? `ALS sections from ${money(alsFrom)}`
                  : `ALS ${alsSize} section · ${money(unitAmount)}`
                : product.title}
            </p>
            <p className="truncate text-[11.5px] text-muted-foreground">
              {als ? (lengthPending ? 'Pendant mount · 2, 4 or 8 ft' : `${alsFinish} · ${alsCct} · Pendant mount`) : configSummary}
            </p>
          </div>
          {lengthPending ? (
            <button type="button" onClick={scrollToOptions} className="press inline-flex h-10 shrink-0 items-center rounded-sm bg-primary px-5 text-[13.5px] font-medium text-primary-foreground hover:bg-primary/90">
              Choose a length
            </button>
          ) : quoteOnly ? (
            <QuoteButton className="press inline-flex h-10 w-auto items-center gap-2 rounded-sm bg-primary px-5 text-[13.5px] font-medium text-primary-foreground hover:bg-primary/90">
              Request a free quote
            </QuoteButton>
          ) : (
            <>
              {wantsInstall ? (
                <button
                  type="button"
                  onClick={requestInstall}
                  className="press inline-flex h-10 shrink-0 items-center gap-2 rounded-sm bg-primary px-5 text-[13.5px] font-medium text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  Request install quote
                </button>
              ) : (
                <>
                  <span className="tnum hidden font-heading text-[18px] sm:block">{money(total)}</span>
                  <AddToCartButton
                    onClick={() => open('cart')}
                    lines={lines}
                    disabled={!canBuy}
                    className="press h-10 w-auto gap-2 rounded-sm px-5 text-[13.5px]"
                  >
                    {canBuy ? 'Add to cart' : 'Sold out'}
                  </AddToCartButton>
                </>
              )}
            </>
          )}
        </div>
      </div>

      <Analytics.ProductView
        data={{
          products: [
            {
              id: product.id,
              title: product.title,
              price: selectedVariant?.price?.amount || '0',
              vendor: product.vendor,
              variantId: selectedVariant?.id || '',
              variantTitle: selectedVariant?.title || '',
              quantity: 1,
            },
          ],
        }}
      />
    </div>
  );
}

/* ----------------------------- primitives ----------------------------- */
function GalleryArrow({
  side,
  onClick,
}: {
  side: 'left' | 'right';
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={side === 'left' ? 'Previous image' : 'Next image'}
      className={`press absolute top-1/2 z-10 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-background/85 text-foreground shadow-sm backdrop-blur transition hover:bg-background ${
        side === 'left' ? 'left-3' : 'right-3'
      }`}
    >
      <Chevron
        className={`h-5 w-5 ${side === 'left' ? 'rotate-90' : '-rotate-90'}`}
      />
    </button>
  );
}

/** One half of the fulfilment choice. Radio semantics, not two loose buttons. */
function FulfilmentOption({
  selected,
  onSelect,
  title,
  note,
}: {
  selected: boolean;
  onSelect: () => void;
  title: string;
  note: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={`press rounded-sm border px-3.5 py-2.5 text-left transition-colors ${
        selected
          ? 'border-foreground bg-background'
          : 'border-border bg-parchment hover:border-foreground/40'
      }`}
    >
      <span className="block text-[13.5px] font-medium">{title}</span>
      <span className="mt-0.5 block text-[12px] text-muted-foreground">
        {note}
      </span>
    </button>
  );
}

function Field({label, value, children, tight}: {label: string; value?: string; children: React.ReactNode; tight?: boolean}) {
  return (
    <div className={tight ? '' : 'mt-5'}>
      <div className="mb-2 flex items-baseline justify-between">
        <span className="text-[12px] font-medium tracking-wide text-foreground">{label}</span>
        {value && <span className="text-[12px] text-muted-foreground">{value}</span>}
      </div>
      {children}
    </div>
  );
}
function SelChip({active, onClick, children}: {active: boolean; onClick: () => void; children: React.ReactNode}) {
  return (
    <button onClick={onClick} className={`press rounded-sm border px-2 py-2.5 text-center ${active ? 'border-foreground bg-foreground/[0.03] ring-1 ring-foreground' : 'border-border hover:border-foreground/40'}`}>
      {children}
    </button>
  );
}

/* ------------------- real Shopify variant options ------------------- */
// Renders the product's actual options/variants in the buy-box chip style.
// Selecting a value navigates to that variant (via variantUriQuery); the
// optimistic variant then updates price/availability/add-to-cart.
function ProductOptions({
  productOptions,
  onSelect,
  labels,
  notes,
  unselected,
  suffix,
  hints,
}: {
  productOptions: MappedProductOptions[];
  onSelect: (variantUriQuery: string, option: string) => void;
  /** Display names for option names ("Body Color" → "Finish"). */
  labels?: Record<string, string>;
  /** Small muted note after a value ("3000K" → "warm"). */
  notes?: Record<string, string>;
  /** Option shown with nothing chosen yet (ALS length on landing). */
  unselected?: string;
  suffix?: (option: string, value: string) => string | undefined;
  hints?: Record<string, string>;
}) {
  return (
    <>
      {productOptions.map((option) => {
        // A single value isn't a choice — don't render it as one.
        if (option.optionValues.length <= 1) return null;
        const pending = option.name === unselected;
        const current = pending
          ? undefined
          : option.optionValues.find((v) => v.selected)?.name;
        const isColor = /colou?r/i.test(option.name);
        const layout = isColor
          ? 'flex flex-wrap gap-2.5'
          : 'grid grid-cols-3 gap-2';

        return (
          <Field key={option.name} label={labels?.[option.name] ?? option.name} value={current}>
            <div className={layout}>
              {option.optionValues.map((value) => {
                const {
                  name,
                  handle,
                  variantUriQuery,
                  available,
                  exists,
                  isDifferentProduct,
                  swatch,
                } = value;
                const selected = value.selected && !pending;
                const extra = suffix?.(option.name, name);
                const note = notes?.[name];
                const chipClass = cn(
                  'press rounded-sm border px-3 py-2.5 text-center text-[13px]',
                  selected
                    ? 'border-foreground bg-foreground/[0.03] ring-1 ring-foreground'
                    : 'border-border hover:border-foreground/40',
                  !available && 'opacity-40',
                  !exists && 'cursor-not-allowed',
                );
                const inner = (
                  <>
                    <OptionValueContent
                      name={name}
                      swatch={swatch}
                      isColor={isColor}
                    />
                    {(extra || note) && (
                      <span className="tnum block text-[11.5px] text-muted-foreground">
                        {extra ?? note}
                      </span>
                    )}
                  </>
                );

                if (isDifferentProduct) {
                  // Combined-listing child that lives at another URL.
                  return (
                    <Link
                      key={option.name + name}
                      to={`/products/${handle}?${variantUriQuery}`}
                      prefetch="intent"
                      preventScrollReset
                      replace
                      className={chipClass}
                    >
                      {inner}
                    </Link>
                  );
                }
                return (
                  <button
                    key={option.name + name}
                    type="button"
                    disabled={!exists}
                    aria-pressed={selected}
                    onClick={() => {
                      if (!selected) onSelect(variantUriQuery, option.name);
                    }}
                    className={chipClass}
                  >
                    {inner}
                  </button>
                );
              })}
            </div>
            {hints?.[option.name] && (
              <p className="mt-2 text-[12px] text-muted-foreground">{hints[option.name]}</p>
            )}
          </Field>
        );
      })}
    </>
  );
}

function OptionValueContent({
  name,
  swatch,
  isColor,
}: {
  name: string;
  swatch?: Maybe<ProductOptionValueSwatch> | undefined;
  isColor: boolean;
}) {
  const image = swatch?.image?.previewImage?.url;
  const color = swatch?.color ?? (isColor ? COLOR_HEX[name.toLowerCase()] : undefined);

  if (isColor && (color || image)) {
    return (
      <span className="flex items-center justify-center gap-2">
        <span
          className="h-4 w-4 rounded-full border border-black/10"
          style={{
            background: color || 'transparent',
            backgroundImage: image ? `url(${image})` : undefined,
            backgroundSize: 'cover',
          }}
        />
        {name}
      </span>
    );
  }
  return <span>{name}</span>;
}

const PRODUCT_VARIANT_FRAGMENT = `#graphql
  fragment ProductVariant on ProductVariant {
    availableForSale
    compareAtPrice { amount currencyCode }
    # Per-group / per-customer B2B prices for this variant, see ~/lib/b2b.tsx.
    b2bPrices: metafield(namespace: "custom", key: "b2b_prices") { value }
    id
    image { __typename id url altText width height }
    price { amount currencyCode }
    product { title handle }
    selectedOptions { name value }
    sku
    title
    unitPrice { amount currencyCode }
  }
` as const;

const PRODUCT_FRAGMENT = `#graphql
  fragment Product on Product {
    id
    title
    productType
    vendor
    handle
    tags
    descriptionHtml
    description
    encodedVariantExistence
    encodedVariantAvailability
    images(first: 20) {
      nodes { id url altText width height }
    }
    options {
      name
      optionValues {
        name
        firstSelectableVariant { ...ProductVariant }
        swatch { color image { previewImage { url } } }
      }
    }
    selectedOrFirstAvailableVariant(selectedOptions: $selectedOptions, ignoreUnknownOptions: true, caseInsensitiveMatch: true) {
      ...ProductVariant
    }
    adjacentVariants(selectedOptions: $selectedOptions) {
      ...ProductVariant
    }
    seo { description title }
    # Quantity price steps, see ~/lib/bulk.ts (the discount Function reads the same).
    volumeTiers: metafield(namespace: "custom", key: "volume_tiers") { value }

    # ---- Content-manager–editable PDP content (namespace: custom) ----
    eyebrow: metafield(namespace: "custom", key: "eyebrow") { value }
    subtitle: metafield(namespace: "custom", key: "subtitle") { value }
    highlights: metafield(namespace: "custom", key: "highlights") { value }
    features: metafield(namespace: "custom", key: "features") {
      references(first: 6) { nodes { ...PdpMetaobject } }
    }
    featureCards: metafield(namespace: "custom", key: "feature_cards") {
      references(first: 6) { nodes { ...PdpMetaobject } }
    }
    specs: metafield(namespace: "custom", key: "specs") {
      references(first: 40) { nodes { ...PdpMetaobject } }
    }
    faqs: metafield(namespace: "custom", key: "faqs") {
      references(first: 20) { nodes { ...PdpMetaobject } }
    }
    crossSell: metafield(namespace: "custom", key: "cross_sell") {
      references(first: 8) {
        nodes {
          ... on Product {
            id
            title
            handle
            featuredImage { url altText }
            priceRange { minVariantPrice { amount currencyCode } }
          }
        }
      }
    }
    downloads: metafield(namespace: "custom", key: "downloads") {
      references(first: 8) {
        nodes {
          ... on GenericFile { id url alt mimeType }
          ... on MediaImage { id image { url altText } }
        }
      }
    }
  }
  fragment PdpMetaobject on Metaobject {
    id
    type
    fields {
      key
      value
      reference {
        ... on MediaImage { image { url altText } }
      }
    }
  }
  ${PRODUCT_VARIANT_FRAGMENT}
` as const;

const PRODUCT_QUERY = `#graphql
  query Product(
    $country: CountryCode
    $handle: String!
    $language: LanguageCode
    $selectedOptions: [SelectedOptionInput!]!
  ) @inContext(country: $country, language: $language) {
    product(handle: $handle) {
      ...Product
    }
  }
  ${PRODUCT_FRAGMENT}
` as const;

// Every ALS section variant + the four connectors, so "Build a shape" can
// price and add a whole layout in one go. Handles mirror CONNECTORS in
// ~/lib/als.ts.
const ALS_PARTS_QUERY = `#graphql
  fragment AlsPartVariant on ProductVariant {
    id
    availableForSale
    price { amount currencyCode }
    selectedOptions { name value }
  }
  query AlsParts($country: CountryCode, $language: LanguageCode)
  @inContext(country: $country, language: $language) {
    als: product(handle: "als-architectural-linear-system") {
      variants(first: 50) { nodes { ...AlsPartVariant } }
    }
    l: product(handle: "l-connector-als-system") {
      variants(first: 5) { nodes { ...AlsPartVariant } }
    }
    t: product(handle: "t-connector-als-system") {
      variants(first: 5) { nodes { ...AlsPartVariant } }
    }
    x: product(handle: "x-connector-als-system") {
      variants(first: 5) { nodes { ...AlsPartVariant } }
    }
    y: product(handle: "y-connector-als-system") {
      variants(first: 5) { nodes { ...AlsPartVariant } }
    }
  }
` as const;
