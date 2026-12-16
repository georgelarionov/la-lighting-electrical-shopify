import type {NavQuery} from 'storefrontapi.generated';
import {isListed} from '~/lib/catalog';
import {NAV_CATEGORIES} from '~/lib/site';

/** Share eligibility and thumbnail choice between navigation and predictive search.
 * Send one item per collection to the browser, even for large collections. */
export function listedCategories<
  T extends NavQuery['collections']['nodes'][number],
>(collections: T[]) {
  return collections.flatMap((category) => {
    const first = category.products.nodes.find(isListed);
    if (category.handle === 'frontpage' || !first) return [];
    return [{...category, products: {nodes: [first]}}];
  });
}

export function listedNav({collections}: NavQuery): NavQuery {
  return {collections: {nodes: listedCategories(collections.nodes)}};
}

type CollectionImage = NonNullable<
  NavQuery['collections']['nodes'][number]['products']['nodes'][number]['featuredImage']
>;

export type NavCategory = {
  handle: string;
  title: string;
  url: string;
  /** Plain-English blurb from `NAV_CATEGORIES`; empty for unlisted collections. */
  blurb: string;
  featured: boolean;
  image: CollectionImage;
  productHandle: string;
};

/** Keep the original curated order and blurbs, using the first listed product as the thumbnail. */
export function buildNav(nav: NavQuery | null | undefined): NavCategory[] {
  const nodes = nav?.collections.nodes ?? [];
  const meta = new Map(NAV_CATEGORIES.map((c) => [c.handle, c]));
  const rank = new Map(NAV_CATEGORIES.map((c, i) => [c.handle, i]));

  return nodes
    .flatMap((c) => {
      const [first] = c.products.nodes;
      if (!first?.featuredImage) return [];
      return [
        {
          handle: c.handle,
          title: c.title,
          url: `/collections/${c.handle}`,
          blurb: meta.get(c.handle)?.blurb ?? '',
          featured: meta.get(c.handle)?.featured ?? false,
          image: first.featuredImage,
          productHandle: first.handle,
        },
      ];
    })
    .sort(
      (a, b) =>
        (rank.get(a.handle) ?? Number.MAX_SAFE_INTEGER) -
        (rank.get(b.handle) ?? Number.MAX_SAFE_INTEGER),
    );
}
