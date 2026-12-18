import type {Route} from './+types/sitemap.$type.$page[.xml]';
import {getSitemap} from '@shopify/hydrogen';
import {isListed} from '~/lib/catalog';
import {LISTING_FRAGMENT} from '~/lib/fragments';

export async function loader({
  request,
  params,
  context: {storefront},
}: Route.LoaderArgs) {
  const response = await getSitemap({
    storefront,
    request,
    params,
    // One language, one market: no `locales`, or every URL would advertise
    // /EN-CA/… alternates that 404.
    getLink: ({type, baseUrl, handle}) => {
      // The blog uses a flat structure: /blog (listing) and /blog/<article>.
      const path =
        type === 'articles'
          ? `blog/${handle}`
          : type === 'blogs'
            ? 'blog'
            : `${type}/${handle}`;
      return `${baseUrl}/${path}`;
    },
  });

  // Leave out what redirects or is noindex: the contact page, the "Home page"
  // collection and collections with nothing listed.
  const skip = new Set(['/pages/contact', '/collections/frontpage']);
  if (params.type === 'collections') {
    const {collections} = await storefront.query(LISTED_COLLECTIONS_QUERY);
    for (const c of collections.nodes) {
      if (!c.products.nodes.some(isListed)) skip.add(`/collections/${c.handle}`);
    }
  }
  const xml = (await response.text()).replace(
    /<url>[\s\S]*?<\/url>\s*/g,
    (url) => {
      const loc = url.match(/<loc>([^<]+)<\/loc>/)?.[1];
      return loc && skip.has(new URL(loc).pathname) ? '' : url;
    },
  );

  const headers = new Headers(response.headers);
  headers.delete('Content-Length');
  headers.set('Cache-Control', `max-age=${60 * 60 * 24}`);
  return new Response(xml, {status: response.status, headers});
}

const LISTED_COLLECTIONS_QUERY = `#graphql
  ${LISTING_FRAGMENT}
  query SitemapCollections($country: CountryCode, $language: LanguageCode)
    @inContext(country: $country, language: $language) {
    collections(first: 100) {
      nodes {
        handle
        products(first: 50) { nodes { ...Listing } }
      }
    }
  }
` as const;
