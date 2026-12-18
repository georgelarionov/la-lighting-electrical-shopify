import React, {useState, useRef, useEffect} from 'react';
import {useLoaderData, Link, useNavigate} from 'react-router';
import type {Route} from './+types/products.$handle';
import {breadcrumbLd, seo, SITE_URL} from '~/lib/seo';
import {LISTING_FRAGMENT} from '~/lib/fragments';
import {isListed, productCardTitle, productCardUrl} from '~/lib/catalog';
import {B2BMoney, b2bPrice, useB2B} from '~/lib/b2b';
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
import {
  ChevronDown,
  ChevronRight,
  Download,
  ImageOff,
  Maximize2,
  X,
} from 'lucide-react';
import {cardImage} from '~/lib/catalog-media';
import {
  ConfiguratorHint,
  ProductCardMedia,
} from '~/components/catalog/CatalogImage';
import {useSectionEnter} from '~/lib/useSectionEnter';
import {useAlsCartSections} from '~/lib/useAlsCartSections';
import {parseTiers, tierFor, bulkUnit} from '~/lib/bulk';
import rectangle from '~/assets/home/als-band-sq.jpg?url';
import tee from '~/assets/home/als-t-slide.jpg?url';
import openOffice from '~/assets/ftc/open-office.jpg?url';
import {redirectIfHandleIsLocalized} from '~/lib/redirect';
import {cn} from '~/lib/utils';
import {COMPANY_NAME, CONTACT} from '~/lib/site';
import {
  ALS_COPY,
  ALS_HANDLE,
  DEFAULT_CCT,
  DEFAULT_FINISH,
  OUTPUT,
  SIZES,
  SPEC_OVERRIDES,
  VARIANT_FRAME,
  frameIndex,
  type Size,
} from '~/lib/als';
import {
  AlsConnectors,
  AlsPreview,
  Stepper,
  sectionVariant,
  type PartVariant,
} from '~/components/als/AlsBlocks';
import {FtcProduct} from '~/components/ftc/FtcProduct';
import {FTC_COPY, FTC_HANDLE} from '~/lib/ftc';
export const meta: Route.MetaFunction = ({data, location}) => {
  // ponytail: canonical is now handled inside seo() via url — dropped the raw
  // {rel:'canonical'} descriptor (which was also malformed: rel/href without tagName).
  const product = data?.product;
  const ftc = product?.handle === FTC_HANDLE;
  const variant = product?.selectedOrFirstAvailableVariant;
  const photo = product?.images.nodes[0]?.url;
  const image = photo && `${photo}${photo.includes('?') ? '&' : '?'}width=1200`;
  const description = ftc ? FTC_COPY.seoDescription : product?.seo?.description;
  const base = seo({
    // The merchant-authored SEO title wins; it is written for the SERP
    // (marketing/.../reports/demand.md §3) and already fits in 60 chars.
    title: ftc
      ? FTC_COPY.seoTitle
      : product?.seo?.title ||
        `${product?.title ?? 'Product'} | ${COMPANY_NAME}`,
    description: description || undefined,
    url: location.pathname,
    type: 'product',
    image,
    // The 4 ft pendant opens on the office scene in black, see FtcProduct.
    preload:
      ftc && variant?.selectedOptions.every((o) => o.value !== 'White')
        ? {src: openOffice, sizes: '(min-width: 1024px) 60vw, 100vw'}
        : undefined,
  });
  if (!product || !variant) return base;
  const path = `/products/${product.handle}`;
  const name = productCardTitle(product);
  return [
    ...base,
    {
      'script:ld+json': {
        '@context': 'https://schema.org',
        '@graph': [
          breadcrumbLd([
            {name: 'Catalog', path: '/collections'},
            {name, path},
          ]),
          // The offer is the variant on screen. No `brand`: Shopify's vendor
          // is our supplier. No ratings: there are no product reviews.
          {
            '@type': 'Product',
            name,
            url: `${SITE_URL}${path}`,
            ...(description ? {description} : {}),
            ...(image ? {image: [image]} : {}),
            offers: {
              '@type': 'Offer',
              url: `${SITE_URL}${path}`,
              price: variant.price.amount,
              priceCurrency: variant.price.currencyCode,
              availability: `https://schema.org/${variant.availableForSale ? 'InStock' : 'OutOfStock'}`,
              itemCondition: 'https://schema.org/NewCondition',
            },
          },
        ],
      },
    },
  ];
};

export async function loader(args: Route.LoaderArgs) {
  const {context, params, request} = args;
  const {handle} = params;
  if (!handle) throw new Error('Expected product handle to be defined');

  // ALS starts at the lowest available section price for the current
  // finish and temperature until the customer explicitly picks a length.
  const isAls = handle === ALS_HANDLE;
  const url = new URL(request.url);
  const lengthChosen = SIZES.some(
    (size) => size === url.searchParams.get('Size'),
  );
  const get = (n: string, d: string) => url.searchParams.get(n) ?? d;
  const selectedOptions = isAls
    ? [
        {name: 'Size', value: get('Size', '2 ft')},
        {name: 'Body Color', value: get('Body Color', DEFAULT_FINISH)},
        {
          name: 'Color Temperature',
          value: get('Color Temperature', DEFAULT_CCT),
        },
      ]
    : getSelectedProductOptions(request);

  const isFtc = handle === FTC_HANDLE;
  const [{product}, parts, cart] = await Promise.all([
    context.storefront.query(PRODUCT_QUERY, {
      variables: {handle, selectedOptions},
    }),
    isAls ? context.storefront.query(ALS_PARTS_QUERY) : null,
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
    reference?: {
      image?: {
        url: string;
        altText?: string | null;
        width?: number | null;
        height?: number | null;
      } | null;
    } | null;
  }>;
}) {
  const out: Record<
    string,
    {value: string; url: string | null; alt: string | null; ratio: number | null}
  > = {};
  for (const f of node.fields ?? []) {
    const img =
      f.reference && 'image' in f.reference ? f.reference.image : null;
    out[f.key] = {
      value: f.value ?? '',
      url: img?.url ?? null,
      alt: img?.altText ?? null,
      ratio: img?.width && img?.height ? img.width / img.height : null,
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
      ratio: f.image?.ratio ?? null,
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
    crossSell: (product.crossSell?.references?.nodes ?? []).filter(isListed),
    downloads: (product.downloads?.references?.nodes ?? []).flatMap((n) => {
      if ('url' in n && n.url)
        return [{url: n.url, label: n.alt || 'Download'}];
      if ('image' in n && n.image?.url)
        return [{url: n.image.url, label: n.image.altText || 'Download'}];
      return [];
    }),
  };
}

const COLOR_HEX: Record<string, string> = {
  black: 'var(--ink)',
  white: 'var(--canvas)',
};

export default function ProductRoute() {
  const {ftc, product} = useLoaderData<typeof loader>();
  return ftc ? (
    <FtcProduct product={product} inCart={ftc.inCart} />
  ) : (
    <ProductPage key={product.id} />
  );
}

function ProductPage() {
  const {product, content, als} = useLoaderData<typeof loader>();
  const featureRatio = content.features.find((f) => f.ratio)?.ratio ?? 4 / 3;
  const {open} = useAside();
  const navigate = useNavigate();
  const b2b = useB2B();
  const [qty, setQty] = useState(1);
  const [install, setInstall] = useState(false);
  const [shape, setShape] = useState('rectangle');
  const selectedVariant = useOptimisticVariant(
    product.selectedOrFirstAvailableVariant,
    getAdjacentAndFirstAvailableVariants(product),
  );
  const lengthPending = !!als && !als.lengthChosen;
  useSelectedOptionInUrlParam(
    lengthPending ? [] : (selectedVariant?.selectedOptions ?? []),
  );
  const productOptions = getProductOptions({
    ...product,
    selectedOrFirstAvailableVariant: selectedVariant,
  });
  const optionValue = (name: string) =>
    selectedVariant?.selectedOptions.find((o) => o.name === name)?.value ?? '';
  const size = optionValue('Size') as Size;
  const finish = optionValue('Body Color') || DEFAULT_FINISH;
  const cct = optionValue('Color Temperature') || DEFAULT_CCT;
  const title = als ? 'ALS Linear Pendant' : product.title;
  const path = `/products/${product.handle}`;
  const design = `${path}/design?${new URLSearchParams({shape, finish, cct})}`;
  const quoteOnly = product.tags.includes('quote-only');
  const installable =
    product.productType !== 'Lighting Accessories' && !als && !quoteOnly;
  const canBuy = selectedVariant?.availableForSale && !lengthPending;
  const lines = selectedVariant?.id
    ? [{merchandiseId: selectedVariant.id, quantity: qty, selectedVariant}]
    : [];
  const configSummary = selectedVariant?.selectedOptions
    .filter((o) => o.name !== 'Title' && !(lengthPending && o.name === 'Size'))
    .map((o) => o.value)
    .join(' · ');
  const quote = (kind: 'pricing' | 'install') =>
    open('quote', {
      productTitle: title,
      variantTitle: configSummary,
      quantity: qty,
      path,
      kind,
    });

  // Sections pool by quantity, regardless of length or finish. The discount
  // function awards the better of volume and trade pricing on each line.
  const tiers = parseTiers(als ? product.volumeTiers?.value : null);
  const inCart = useAlsCartSections();
  const tier = tierFor(qty + inCart, tiers);
  const pricing = (variant?: PartVariant | null) => {
    const list = Number(variant?.price.amount ?? 0);
    const trade = b2bPrice(list, variant?.b2bPrices?.value, b2b);
    const volume = tier ? bulkUnit(list, tier.pct) : list;
    return {
      list,
      unit: Math.min(trade, volume),
      isTrade: trade < list && trade <= volume,
    };
  };
  const options = als
    ? SIZES.map((length) => ({
        length,
        variant: sectionVariant(als.parts, length, finish, cct),
      }))
    : [];
  const from = options
    .filter(({variant}) => variant?.availableForSale)
    .sort((a, b) => pricing(a.variant).unit - pricing(b.variant).unit)[0];
  const {list, unit, isTrade} = pricing(
    lengthPending && from ? from.variant : selectedVariant,
  );
  const compareAt =
    list > unit
      ? list
      : lengthPending
        ? 0
        : Number(selectedVariant?.compareAtPrice?.amount ?? 0);
  const money = (n: number) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: selectedVariant?.price.currencyCode ?? 'USD',
      minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    }).format(n);
  const total = money(unit * qty);
  const specs = als
    ? [
        ...content.specs.flatMap((s) => {
          if (s.label === 'Power' || s.label === 'Lumen output') return [];
          if (!(s.label in SPEC_OVERRIDES)) return [s];
          const v = SPEC_OVERRIDES[s.label];
          return v === null ? [] : [{label: s.label, value: v}];
        }),
        ...SIZES.map((s) => ({
          label: `${s} section`,
          value: `${OUTPUT[s].lm} · ${OUTPUT[s].w}`,
        })),
        {label: 'Use', value: 'Indoor only'},
      ]
    : content.specs;
  const faqs = als
    ? [
        {
          question: 'Can I mount ALS directly to the ceiling?',
          answer:
            'ALS hangs from suspension cables. It doesn’t support surface or recessed mounting.',
        },
        {
          question: 'Which connectors do I need?',
          answer:
            'Straight runs use the couplers included with the sections. The 3D builder adds the L, T and X connectors for your layout. Y connectors are available separately.',
        },
        {
          question: 'Which dimmer works with ALS?',
          answer: 'Use a 0–10V dimmer or control system.',
        },
      ]
    : content.faqs;

  const page = useSectionEnter();
  const [showSpecs, setShowSpecs] = useState(false);
  const sentinel = useRef<HTMLElement>(null);
  const [sticky, setSticky] = useState(false);
  useEffect(() => {
    const target = sentinel.current;
    if (!target) return;
    // Observe the whole buy section. A fast scroll to the top can skip
    // the button completely on phones when it sits below the first fold.
    const footer = document.querySelector('footer#contact');
    const observer = new IntersectionObserver(() => {
      const pastOptions = target.getBoundingClientRect().bottom <= 0;
      const inFooter =
        footer && footer.getBoundingClientRect().top < window.innerHeight;
      setSticky(pastOptions && !inFooter);
    });
    observer.observe(target);
    if (footer) observer.observe(footer);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!sticky) return;
    document.documentElement.setAttribute('data-buybar', '');
    return () => document.documentElement.removeAttribute('data-buybar');
  }, [sticky]);

  const designLink = (
    <Link to={design} prefetch="intent" className="button-primary w-full">
      Design in 3D
    </Link>
  );
  const buy =
    quoteOnly || install ? (
      <button
        type="button"
        className="button-primary min-h-12 w-full"
        onClick={() => quote(install ? 'install' : 'pricing')}
      >
        {install ? 'Request install quote' : 'Request a free quote'}
      </button>
    ) : (
      <AddToCartButton
        onClick={() => open('cart')}
        lines={lines}
        disabled={!canBuy}
        className={cn(
          'min-h-12 h-auto px-3 py-2 type-caption-strong tabular-nums sm:w-full',
          als && 'border border-ink/60 bg-canvas text-ink hover:bg-parchment',
        )}
      >
        {lengthPending ? (
          'Choose a length'
        ) : canBuy ? (
          <span key={total} className="inline-block motion-safe:animate-enter">
            Add to cart · {total}
          </span>
        ) : (
          'Sold out'
        )}
      </AddToCartButton>
    );

  return (
    <div ref={page} data-product-page className="bg-canvas text-ink">
      <nav
        aria-label="Breadcrumb"
        className="container-page type-caption flex min-h-13 items-center gap-2 text-ink-subtle lg:min-h-16"
      >
        <Link
          to="/"
          className="press inline-flex min-h-11 min-w-11 shrink-0 items-center hover:text-ink"
        >
          Home
        </Link>
        <ChevronRight size={14} aria-hidden />
        <Link
          to="/collections"
          className="press inline-flex min-h-11 min-w-11 shrink-0 items-center hover:text-ink"
        >
          Catalog
        </Link>
        <ChevronRight size={14} aria-hidden />
        <span aria-current="page" className="truncate text-ink-muted">
          {title}
        </span>
      </nav>
      <section
        ref={sentinel}
        className="container-page grid gap-5 pb-section md:grid-cols-[minmax(0,1fr)_minmax(22rem,0.82fr)] md:gap-[4vw] lg:grid-cols-[minmax(0,1.42fr)_minmax(24rem,1fr)] lg:gap-[5vw]"
      >
        <Gallery
          product={product}
          shape={shape}
          finish={finish}
          onShape={setShape}
          variantId={selectedVariant?.image?.id}
          alsFrame={
            als
              ? lengthPending
                ? -1
                : VARIANT_FRAME[`${size}|${finish}`]
              : undefined
          }
        />
        <div className="min-w-0 self-start wrap-anywhere">
          <h1 className="type-display">{title}</h1>
          {(als || content.subtitle) && (
            <p className="type-body mt-3 max-w-[55ch] text-ink-muted">
              {als
                ? 'Link 2, 4 and 8 ft LED sections. Preview your layout in 3D with a parts list and total price.'
                : content.subtitle}
            </p>
          )}
          {!quoteOnly && selectedVariant && (
            <div
              aria-live="polite"
              aria-atomic="true"
              className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1 tabular-nums"
            >
              <span
                key={unit}
                className="type-tagline motion-safe:animate-enter"
              >
                {lengthPending && 'From '}
                {money(unit)}
              </span>
              {compareAt > unit && (
                <s className="type-body text-ink-subtle">{money(compareAt)}</s>
              )}
              <span className="type-caption text-ink-muted">
                {als ? 'per section' : 'each'}
                {isTrade
                  ? ' · Trade price'
                  : tier
                    ? ` · Estimated ${tier.pct}% off`
                    : ''}
              </span>
            </div>
          )}
          {als && (
            <div className="mt-5">
              {designLink}
              <h2 className="type-body-strong mt-6 border-t border-border pt-5">
                Buy individual sections
              </h2>
            </div>
          )}
          <div id="options" className="scroll-mt-28">
            <ProductOptions
              productOptions={productOptions}
              labels={als ? ALS_COPY.optionLabels : undefined}
              unselected={lengthPending ? 'Size' : undefined}
              suffix={(option, value) => {
                if (option !== 'Size' || !als) return;
                const entry = options.find((o) => o.length === value);
                return entry?.variant
                  ? money(pricing(entry.variant).unit)
                  : undefined;
              }}
              onSelect={(query, option) => {
                const q = new URLSearchParams(query);
                if (lengthPending && option !== 'Size') q.delete('Size');
                void navigate(`?${q}`, {
                  replace: true,
                  preventScrollReset: true,
                });
              }}
            />
            {installable && (
              <fieldset className="mt-5">
                <legend className="type-caption-strong mb-2">
                  Installation
                </legend>
                <div className="grid grid-cols-2 gap-2">
                  {['Fixture only', 'With installation'].map((label, i) => (
                    <button
                      key={label}
                      type="button"
                      className={choice}
                      aria-pressed={install === Boolean(i)}
                      onClick={() => setInstall(Boolean(i))}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {install && (
                  <p className="mt-2 type-caption text-ink-muted">
                    We quote installation separately for your site.
                  </p>
                )}
              </fieldset>
            )}
            <div className="mt-6 flex flex-wrap items-start gap-3 max-[355px]:[&>div:first-child]:justify-between max-[355px]:[&>div:first-child]:w-full">
              {!quoteOnly && (
                <Stepper
                  value={String(qty)}
                  labels={['Decrease quantity', 'Increase quantity']}
                  less={qty > 1 ? () => setQty((q) => q - 1) : undefined}
                  more={() => setQty((q) => q + 1)}
                />
              )}
              <div className="flex-[1_1_10rem]">{buy}</div>
            </div>
            {!quoteOnly && !lengthPending && !canBuy && (
              <button
                type="button"
                className="link-line"
                onClick={() => quote('pricing')}
              >
                Ask about availability
              </button>
            )}
            {als && (canBuy || (lengthPending && from)) && (
              <p className="mt-3 type-caption text-ink-muted">
                {tier && !isTrade && 'Check your volume discount in the cart. '}
                Shipping is calculated at checkout.
              </p>
            )}
            {!!tiers.length && (
              <details id="volume" className="group mt-2">
                <summary className="type-caption flex min-h-11 cursor-pointer items-center justify-between gap-3 text-ink-muted hover:text-ink">
                  ALS volume pricing from {tiers[0].min} sections
                  <ChevronDown
                    className="motion-safe:transition-transform motion-safe:duration-200 group-open:rotate-180"
                    size={16}
                    aria-hidden
                  />
                </summary>
                <div className="type-caption motion-safe:animate-enter">
                  <p className="mb-2 text-ink-muted">
                    Mix section lengths and finishes. Estimated rates include
                    ALS connectors. Check the final discount in the cart.{' '}
                    {b2b &&
                      'The estimate uses the lower of your trade and volume prices.'}
                    {inCart > 0 &&
                      ` This includes ${inCart} ${inCart === 1 ? 'section' : 'sections'} already in your cart.`}
                  </p>
                  {tiers.map((t) => (
                    <div
                      key={t.min}
                      className={cn(
                        'flex justify-between border-t border-border py-2 tabular-nums',
                        tier === t ? 'font-medium' : 'text-ink-muted',
                      )}
                    >
                      <span>{t.min}+ sections</span>
                      <span>{t.pct}% off</span>
                    </div>
                  ))}
                </div>
              </details>
            )}
            {!als && content.highlights.length > 0 && (
              <ul className="type-caption mt-5 list-disc space-y-2 pl-4 text-ink-muted marker:text-ink-subtle">
                {content.highlights.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
            )}
            <div className="mt-3 flex flex-wrap gap-x-6">
              <Link className="link-line" to="/?service=Lighting+plan#quote">
                Get a free lighting plan
              </Link>
              {als && (
                <button
                  type="button"
                  className="link-line"
                  onClick={() => quote('install')}
                >
                  Request installation
                </button>
              )}
            </div>
          </div>
        </div>
      </section>
      {als && (
        <div className="bg-parchment">
          <AlsConnectors finish={finish} />
        </div>
      )}
      {!als && !!content.features.length && (
        <section className="bg-parchment">
          <div className="container-page section-y grid gap-x-8 gap-y-9 md:grid-cols-3">
            {content.features.map((f) => (
              <div key={f.heading}>
                {f.img && (
                  // Frames follow the photos' own shape (first one sets it) so
                  // square shots don't sit between grey bars.
                  <div
                    className="media-frame mb-5 bg-tile"
                    style={{aspectRatio: featureRatio}}
                  >
                    <img
                      loading="lazy"
                      className="size-full object-cover"
                      src={f.img}
                      alt={f.imgAlt}
                    />
                  </div>
                )}
                <h2 className="type-tagline">{f.heading}</h2>
                <p className="type-body mt-2 max-w-[58ch] text-ink-muted">
                  {f.body}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
      {!als && !!content.featureCards.length && (
        <ul className="container-page grid gap-6 pt-section md:grid-cols-3 md:gap-8">
          {content.featureCards.map((f) => (
            <li key={f.heading}>
              <h2 className="type-body-strong">{f.heading}</h2>
              <p className="type-body mt-1 text-ink-muted">{f.body}</p>
            </li>
          ))}
        </ul>
      )}
      {!!(specs.length || content.downloads.length) && (
        <section className="container-page section-y grid gap-5 md:grid-cols-[1fr_2fr] lg:gap-14">
          <div>
            <h2 className="type-display-sm">Specifications</h2>
            {content.downloads.map((d) => (
              <a key={d.url} href={d.url} className="link-line mr-4">
                <Download size={16} aria-hidden />
                {d.label}
              </a>
            ))}
          </div>
          <div>
            <dl id="product-specs" className="type-body tabular-nums">
              {specs.map(({label, value}, index) => (
                <div
                  key={label}
                  className={cn(
                    'grid grid-cols-[2fr_3fr] gap-5 border-b border-border py-3 first:pt-1',
                    index >= 4 && !showSpecs && 'max-md:hidden',
                  )}
                >
                  <dt className="text-ink-muted">{label}</dt>
                  <dd className="wrap-anywhere">{value}</dd>
                </div>
              ))}
            </dl>
            {specs.length > 4 && (
              <button
                type="button"
                className="link-line mt-2 md:hidden"
                aria-expanded={showSpecs}
                aria-controls="product-specs"
                onClick={() => setShowSpecs((v) => !v)}
              >
                {showSpecs
                  ? 'Show fewer specifications'
                  : 'Show all specifications'}
                <ChevronDown
                  size={16}
                  aria-hidden
                  className={cn(
                    'motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out',
                    showSpecs && 'rotate-180',
                  )}
                />
              </button>
            )}
          </div>
        </section>
      )}
      {!!faqs.length && (
        <section className="container-page grid gap-5 pb-section md:grid-cols-[1fr_2fr] lg:gap-14">
          <div>
            <h2 className="type-display-sm">Questions</h2>
            <a className="link-line mt-2" href={CONTACT.phoneHref}>
              Call {CONTACT.phoneDisplay}
            </a>
          </div>
          <div>
            {faqs.map(({question, answer}) => (
              <details key={question} className="group border-b border-border">
                <summary className="type-body-strong flex min-h-14 cursor-pointer items-center justify-between gap-5 py-3 hover:text-ink-muted">
                  {question}
                  <ChevronDown
                    size={18}
                    className="shrink-0 motion-safe:transition-transform motion-safe:duration-200 group-open:rotate-180"
                    aria-hidden
                  />
                </summary>
                <p className="type-body max-w-[70ch] pb-5 text-ink-muted motion-safe:animate-enter">
                  {answer}
                </p>
              </details>
            ))}
          </div>
        </section>
      )}
      {!!content.crossSell.length && (
        <section className="container-page pb-section">
          <h2 className="type-display-sm mb-6">Related products</h2>
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4 md:gap-6">
            {content.crossSell.map((p) => (
              <Link
                key={p.id}
                className="group min-w-0 rounded-lg"
                to={productCardUrl(p.handle)}
                prefetch="intent"
              >
                <ProductCardMedia
                  handle={p.handle}
                  image={p.featuredImage}
                  sizes="(min-width: 768px) 23vw, 46vw"
                />
                <h3 className="type-body mt-3 wrap-anywhere underline-offset-4 group-hover:underline">
                  {productCardTitle(p)}
                </h3>
                <ConfiguratorHint handle={p.handle} />
                {!p.tags.includes('quote-only') && (
                  <p className="type-caption mt-1 tabular-nums text-ink-muted">
                    {Number(p.priceRange.maxVariantPrice.amount) >
                      Number(p.priceRange.minVariantPrice.amount) && 'From '}
                    <B2BMoney data={p.priceRange.minVariantPrice} />
                  </p>
                )}
              </Link>
            ))}
          </div>
        </section>
      )}
      <div
        ref={(el) => {
          if (el) el.inert = !sticky;
        }}
        aria-hidden={!sticky}
        className={cn(
          'fixed inset-x-0 bottom-0 z-30 border-t border-border bg-canvas pb-[env(safe-area-inset-bottom)] motion-safe:transition-[transform,opacity] motion-safe:duration-200 motion-safe:ease-out',
          !sticky &&
            'pointer-events-none opacity-0 [transform:translateY(12px)]',
        )}
      >
        <div className="container-page flex items-center justify-between gap-4 py-3">
          <div className="min-w-0">
            <p className="type-caption-strong truncate md:text-body">{title}</p>
            <p className="type-fine truncate text-ink-muted">
              {configSummary}
              {qty > 1 && ` × ${qty}`}
            </p>
          </div>
          <div className="max-w-2/3 shrink-0">
            {lengthPending ? designLink : buy}
          </div>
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

function Gallery({
  product,
  shape,
  finish,
  onShape,
  variantId,
  alsFrame,
}: {
  product: ProductFragment;
  shape: string;
  finish: string;
  onShape: (shape: string) => void;
  variantId?: string | null;
  alsFrame?: number;
}) {
  const als = product.handle === ALS_HANDLE;
  const cutout = cardImage(product.handle);
  // Only the suspended studio views match the product's mounting method.
  const photos = als
    ? SIZES.flatMap((size) =>
        product.images.nodes
          .filter(
            (img) => frameIndex(img.url) === VARIANT_FRAME[`${size}|${finish}`],
          )
          .map((img) => ({...img, length: size})),
      )
    : product.images.nodes.map((img) => ({...img, length: undefined}));
  const frames = [
    ...(als
      ? [
          {
            src: rectangle,
            alt: '3D layout preview',
            id: 'preview',
            length: undefined,
          },
        ]
      : []),
    ...(cutout
      ? [{src: cutout, alt: product.title, id: 'cutout', length: undefined}]
      : []),
    ...photos.map((p) => ({
      src: p.url,
      alt: p.length
        ? `ALS ${p.length} pendant in ${finish.toLowerCase()}`
        : p.altText || product.title,
      id: p.id,
      length: p.length,
    })),
  ];
  const [failed, setFailed] = useState<string[]>([]);
  const gallery = frames.filter((f) => !failed.includes(f.src));
  const initial =
    als && alsFrame !== -1
      ? gallery.find((f) => frameIndex(f.src) === alsFrame)?.src
      : undefined;
  const [active, setActive] = useState(initial);
  const previous = useRef(variantId);
  useEffect(() => {
    if (als) setActive(initial);
    else if (previous.current !== variantId && variantId) {
      setActive(product.images.nodes.find((p) => p.id === variantId)?.url);
    }
    previous.current = variantId;
  }, [als, initial, product.images.nodes, variantId]);
  const index = Math.max(
    0,
    gallery.findIndex((f) => f.src === active),
  );
  const frame = gallery[index];
  const preview = frame?.id === 'preview';
  const step = (delta: number) => {
    if (gallery.length > 1)
      setActive(gallery[(index + delta + gallery.length) % gallery.length].src);
  };
  const start = useRef<React.Touch | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const list = rail.current;
    const item = list?.children[index];
    if (!list || !item) return;
    const parent = list.getBoundingClientRect();
    const bounds = item.getBoundingClientRect();
    if (bounds.left < parent.left || bounds.right > parent.right)
      list.scrollLeft +=
        bounds.left - parent.left - (parent.width - bounds.width) / 2;
  }, [index]);
  return (
    <div
      className="min-w-0 md:sticky md:top-24 md:self-start"
      role="region"
      aria-label="Product images"
    >
      <div
        className="media-frame aspect-[5/4] max-h-[62svh] w-full touch-pan-y bg-tile md:aspect-[5/6] lg:aspect-[5/4]"
        onTouchStart={(e) => {
          start.current = e.touches.length === 1 ? e.touches[0] : null;
        }}
        onTouchCancel={() => {
          start.current = null;
        }}
        onTouchEnd={(e) => {
          const a = start.current,
            b = e.changedTouches[0];
          start.current = null;
          if (
            a &&
            b &&
            !e.touches.length &&
            a.identifier === b.identifier &&
            Math.abs(a.clientX - b.clientX) > 45 &&
            Math.abs(a.clientX - b.clientX) > Math.abs(a.clientY - b.clientY)
          )
            step(a.clientX > b.clientX ? 1 : -1);
        }}
      >
        {!frame ? (
          <div className="grid size-full place-content-center justify-items-center gap-2 type-caption text-ink-subtle">
            <ImageOff aria-hidden />
            Image unavailable
          </div>
        ) : preview ? (
          <AlsPreview shape={shape} onChange={onShape} />
        ) : (
          <button
            type="button"
            aria-label={`Enlarge image of ${frame.alt}`}
            onClick={() => dialog.current?.showModal()}
            className="group relative block size-full focus-visible:-outline-offset-4"
          >
            <img
              key={frame.src}
              src={frame.src}
              alt={frame.alt}
              fetchPriority="high"
              className={cn(
                'size-full object-contain p-[4%] motion-safe:animate-enter',
                frame.length && 'mix-blend-luminosity',
              )}
              onError={() => setFailed((prev) => [...prev, frame.src])}
            />
            {frame.length && (
              <span className="absolute bottom-3 left-3 rounded-sm bg-canvas/95 px-3 py-2 type-caption-strong tabular-nums">
                {frame.length} · {finish}
              </span>
            )}
            <span className="absolute right-3 bottom-3 grid size-11 place-items-center rounded-sm bg-canvas/80 group-hover:bg-canvas">
              <Maximize2 size={18} aria-hidden />
            </span>
          </button>
        )}
      </div>
      {gallery.length > 1 && (
        <div
          ref={rail}
          className="mt-2 flex gap-2 overflow-x-auto p-1 [scrollbar-width:thin]"
        >
          {gallery.map((f, i) => (
            <button
              key={f.src}
              type="button"
              aria-label={`${f.alt}, image ${i + 1} of ${gallery.length}`}
              aria-pressed={index === i}
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                  e.preventDefault();
                  const next =
                    (i + (e.key === 'ArrowRight' ? 1 : -1) + gallery.length) %
                    gallery.length;
                  setActive(gallery[next].src);
                  rail.current?.querySelectorAll('button')[next]?.focus();
                }
              }}
              onClick={() => setActive(f.src)}
              className={cn(
                'press group relative size-12 shrink-0 overflow-hidden rounded-sm bg-tile hover:ring-1 hover:ring-ink-muted aria-pressed:ring-1 aria-pressed:ring-ink aria-pressed:ring-offset-2 lg:size-16',
                f.id === 'preview' && 'als-stage',
              )}
            >
              <img
                src={f.id === 'preview' && shape === 't' ? tee : f.src}
                srcSet={
                  f.src.startsWith('https://cdn.shopify.com/')
                    ? [96, 160]
                        .map(
                          (width) =>
                            `${f.src}${f.src.includes('?') ? '&' : '?'}width=${width} ${width}w`,
                        )
                        .join(', ')
                    : undefined
                }
                sizes="(min-width: 1024px) 64px, 48px"
                alt=""
                loading="lazy"
                className={cn(
                  'size-full object-contain motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out motion-safe:group-hover:scale-105',
                  f.length && 'pb-4 mix-blend-luminosity',
                )}
              />
              {f.length && (
                <span
                  aria-hidden
                  className="absolute inset-x-0 bottom-0 type-fine tabular-nums"
                >
                  {f.length}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
      <dialog
        ref={dialog}
        aria-label="Enlarged product photo"
        className="m-auto h-[92dvh] w-[94vw] max-w-none rounded-lg bg-tile backdrop:bg-black/60 open:motion-safe:animate-enter"
        onKeyDown={(e) => e.stopPropagation()}
      >
        <button
          className="press absolute top-3 right-3 z-10 grid size-11 place-items-center rounded-sm bg-canvas"
          aria-label="Close enlarged photo"
          type="button"
          onClick={() => dialog.current?.close()}
        >
          <X size={20} aria-hidden />
        </button>
        {frame && !preview && (
          <img
            src={frame.src}
            loading="lazy"
            alt={frame.alt}
            className={cn(
              'size-full object-contain p-5',
              frame.length && 'mix-blend-luminosity',
            )}
          />
        )}
      </dialog>
    </div>
  );
}

const choice =
  'press type-caption flex min-h-11 min-w-0 flex-col items-center justify-center rounded-sm border border-border px-1 py-2 text-center wrap-anywhere enabled:hover:border-ink-muted aria-pressed:border-ink aria-pressed:bg-parchment aria-pressed:ring-1 aria-pressed:ring-inset aria-pressed:ring-ink disabled:cursor-not-allowed disabled:opacity-40';

function ProductOptions({
  productOptions,
  onSelect,
  labels,
  unselected,
  suffix,
}: {
  productOptions: MappedProductOptions[];
  onSelect: (query: string, option: string) => void;
  labels?: Record<string, string>;
  unselected?: string;
  suffix: (option: string, value: string) => string | undefined;
}) {
  return productOptions
    .filter((o) => o.optionValues.length > 1)
    .map((option) => (
      <fieldset key={option.name} className="mt-4 min-w-0">
        <legend className="type-caption-strong mb-2">
          {labels?.[option.name] ?? option.name}
        </legend>
        <div
          className={cn(
            'grid gap-2 tabular-nums',
            option.optionValues.length === 2
              ? 'grid-cols-2'
              : option.optionValues.length === 3
                ? 'grid-cols-3'
                : option.optionValues.length === 4
                  ? 'grid-cols-4'
                  : 'grid-cols-3 min-[370px]:grid-cols-5 md:grid-cols-3 lg:grid-cols-5',
          )}
        >
          {option.optionValues.map((value) => {
            const {
              name,
              swatch,
              exists,
              available,
              isDifferentProduct,
              variantUriQuery,
              handle,
            } = value;
            const active = value.selected && unselected !== option.name;
            const extra = suffix(option.name, name);
            const label = (
              <>
                <OptionValueContent
                  name={name}
                  swatch={swatch}
                  isColor={/colou?r|finish/i.test(option.name)}
                />
                {extra && (
                  <span className="type-fine text-ink-muted">{extra}</span>
                )}
                {!available && <span className="type-fine">Sold out</span>}
              </>
            );
            return isDifferentProduct ? (
              <Link
                key={name}
                className={choice}
                prefetch="intent"
                replace
                preventScrollReset
                to={`/products/${handle}?${variantUriQuery}`}
              >
                {label}
              </Link>
            ) : (
              <button
                key={name}
                type="button"
                className={choice}
                disabled={!exists || !available}
                aria-pressed={active}
                onClick={() => {
                  if (!active) onSelect(variantUriQuery, option.name);
                }}
              >
                {label}
              </button>
            );
          })}
        </div>
      </fieldset>
    ));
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
  const color =
    swatch?.color ?? (isColor ? COLOR_HEX[name.toLowerCase()] : undefined);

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
            ...Listing
            tags
            priceRange {
              minVariantPrice { amount currencyCode }
              maxVariantPrice { amount currencyCode }
            }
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
        ... on MediaImage { image { url altText width height } }
      }
    }
  }
  ${PRODUCT_VARIANT_FRAGMENT}
  ${LISTING_FRAGMENT}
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
    b2bPrices: metafield(namespace: "custom", key: "b2b_prices") { value }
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
