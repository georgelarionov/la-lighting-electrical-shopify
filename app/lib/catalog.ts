import type {
  ListingFragment,
  ProductItemFragment,
} from 'storefrontapi.generated';
import {ALS_HANDLE} from '~/lib/als';
import {FTC_COPY, FTC_HANDLE} from '~/lib/ftc';

/** Keep all shopping surfaces in sync without changing Shopify's product data. */
export function productCardUrl(handle: string) {
  return `/products/${handle}${handle === ALS_HANDLE ? '/design' : ''}`;
}

export function productCardTitle(
  product: Pick<ProductItemFragment, 'handle' | 'title'>,
) {
  return product.handle === FTC_HANDLE ? FTC_COPY.title : product.title;
}

export const ALS_CARD_DETAIL = 'Design your layout in 3D';

/** Listing policy only. Direct product lookups and cart lines stay independent. */
export function isListed<T extends ListingFragment>(
  product: T,
): product is T & {featuredImage: NonNullable<T['featuredImage']>} {
  return Boolean(
    product.featuredImage && product.specs?.references?.nodes.length,
  );
}

const FINISH_OPTIONS = new Set(['Body Color', 'Finish', 'Color']);

/** Only send shoppers the card and facet data for complete products. */
export function catalogProducts(products: ProductItemFragment[]) {
  return products.filter(isListed).map((product) => {
    const {
      options,
      featuredImage,
      id,
      handle,
      productType,
      priceRange,
      volumeTiers,
      availableForSale,
    } = product;
    const values = (match: (name: string) => boolean) =>
      options
        .filter((option) => match(option.name))
        .flatMap((option) => option.optionValues.map((value) => value.name));
    return {
      id,
      handle,
      title: productCardTitle(product),
      featuredImage,
      priceRange,
      availableForSale,
      volumeTiers,
      cat: productType || 'Other',
      cct: values((name) => name === 'Color Temperature'),
      finish: values((name) => FINISH_OPTIONS.has(name)),
    };
  });
}

export type CatalogProduct = ReturnType<typeof catalogProducts>[number];

/** Lead with the two focus families, then fixtures before accessories. */
export function featuredRank(product: CatalogProduct) {
  if (product.handle === ALS_HANDLE) return 0;
  if (product.handle === FTC_HANDLE) return 1;
  return product.cat === 'Lighting Accessories' ? 3 : 2;
}
