import {COMPANY_NAME, CONTACT, SOCIAL} from '~/lib/site';
import {responsive} from '~/lib/utils';

/**
 * One place to build page metadata. Every route's `meta` should return
 * `seo({...})` so title, description, Open Graph, Twitter card, and the
 * canonical link stay consistent. Pass `url: location.pathname` for an accurate
 * canonical/og:url; pass `noindex` on utility pages (cart, account, search).
 */
export const SITE_URL = 'https://losangeleslightingelectrical.com';

const DEFAULT_DESCRIPTION =
  'Licensed, insured C-10 electrical and architectural lighting in Los Angeles — designed, supplied, and installed by one team for commercial, industrial, and residential spaces.';

export const OG_IMAGE = `${SITE_URL}/og-image.jpg`;

/** Stable @id + logo for the business entity, reused by page-level schema. */
export const ORG_ID = `${SITE_URL}/#business`;
export const ORG_LOGO = `${SITE_URL}/web-app-manifest-512x512.png`;

/**
 * Site-wide LocalBusiness (Electrician) for local SEO — NAP, service area,
 * hours and social profiles. Rendered once, in the root document head, so it
 * appears on every page (including the blog). Keep NAP identical to the
 * Google Business Profile for consistency.
 */
export function localBusinessLd() {
  return {
    '@context': 'https://schema.org',
    // Retail is the larger share of the business (~70%), install the rest, so
    // lead with LightingStore and keep Electrician for the C-10 service side.
    // schema.org allows an array of types on one entity — one NAP, one @id.
    '@type': ['LightingStore', 'Electrician'],
    '@id': ORG_ID,
    name: COMPANY_NAME,
    url: SITE_URL,
    image: OG_IMAGE,
    logo: ORG_LOGO,
    telephone: CONTACT.phoneHref.replace('tel:', ''),
    email: CONTACT.emailSupport,
    priceRange: '$$',
    address: {
      '@type': 'PostalAddress',
      streetAddress: CONTACT.addressLine1,
      addressLocality: 'Gardena',
      addressRegion: 'CA',
      postalCode: '90248',
      addressCountry: 'US',
    },
    // Exact pin from the Google Business Profile listing (taken from the Maps
    // embed code — the same coordinates Google uses for the place).
    geo: {
      '@type': 'GeoCoordinates',
      latitude: 33.90282,
      longitude: -118.276092,
    },
    areaServed: [
      {'@type': 'City', name: 'Los Angeles'},
      {'@type': 'AdministrativeArea', name: 'Los Angeles County'},
    ],
    openingHoursSpecification: [
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: [
          'Monday',
          'Tuesday',
          'Wednesday',
          'Thursday',
          'Friday',
        ],
        opens: '08:00',
        closes: '18:00',
      },
    ],
    sameAs: SOCIAL.map((s) => s.href),
    hasMap: CONTACT.mapHref,
  };
}

/** Absolute URL for an imported asset: a path locally, already a CDN URL on Oxygen. */
export const absUrl = (src: string) => new URL(src, SITE_URL).href;

/** schema.org breadcrumb trail; the last item is the current page. */
export function breadcrumbLd(items: Array<{name: string; path: string}>) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map(({name, path}, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name,
      item: `${SITE_URL}${path}`,
    })),
  };
}

/** Google cuts titles around here. */
const TITLE_MAX = 60;

function preloadLink({src, sizes}: {src: string; sizes: string}) {
  const image = responsive(src);
  return {
    tagName: 'link' as const,
    rel: 'preload',
    as: 'image',
    href: image.src,
    imageSrcSet: image.srcSet,
    imageSizes: sizes,
    fetchpriority: 'high',
  };
}

type SeoInput = {
  /** Full, already-formatted <title>. Falls back to a brand default. */
  title?: string;
  description?: string;
  /** Path only (e.g. location.pathname); canonical + og:url derive from SITE_URL. */
  url?: string;
  /** Absolute image URL (defaults to the site OG image). */
  image?: string;
  type?: 'website' | 'article' | 'product';
  noindex?: boolean;
  /** The page's main photo: requested ahead of the scripts. Same `sizes` as its <img>. */
  preload?: {src: string; sizes: string};
};

export function seo({
  title,
  description,
  url,
  image,
  type = 'website',
  noindex = false,
  preload,
}: SeoInput = {}) {
  let t = title ?? `${COMPANY_NAME} — Architectural Lighting & Electrical`;
  // The brand suffix is 36 characters; Google shows the site name anyway.
  const brand = ` | ${COMPANY_NAME}`;
  if (t.length > TITLE_MAX && t.endsWith(brand)) t = t.slice(0, -brand.length);
  const d = description || DEFAULT_DESCRIPTION;
  const canonical = `${SITE_URL}${url ?? ''}`;
  const img = image ?? OG_IMAGE;

  return [
    {title: t},
    {name: 'description', content: d},

    {property: 'og:title', content: t},
    {property: 'og:description', content: d},
    {property: 'og:type', content: type},
    {property: 'og:url', content: canonical},
    {property: 'og:image', content: img},
    {property: 'og:site_name', content: COMPANY_NAME},
    {property: 'og:locale', content: 'en_US'},

    {name: 'twitter:card', content: 'summary_large_image'},
    {name: 'twitter:title', content: t},
    {name: 'twitter:description', content: d},
    {name: 'twitter:image', content: img},

    {tagName: 'link', rel: 'canonical', href: canonical},
    ...(preload ? [preloadLink(preload)] : []),
    // follow: links out of utility pages (e.g. the ALS builder) still count.
    ...(noindex ? [{name: 'robots', content: 'noindex, follow'}] : []),
  ];
}
