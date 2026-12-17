import type {Storefront} from '@shopify/hydrogen';
import type {CatalogIndexQuery} from 'storefrontapi.generated';
import {catalogProducts} from '~/lib/catalog';
import {LISTING_FRAGMENT} from '~/lib/fragments';

const PRODUCT_ITEM_FRAGMENT = `#graphql
  ${LISTING_FRAGMENT}
  fragment ProductItem on Product {
    ...Listing
    id
    title
    productType
    availableForSale
    volumeTiers: metafield(namespace: "custom", key: "volume_tiers") { value }
    options {
      name
      optionValues { name }
    }
    priceRange {
      minVariantPrice { amount currencyCode }
      maxVariantPrice { amount currencyCode }
    }
  }
` as const;

const CATALOG_QUERY = `#graphql
  ${PRODUCT_ITEM_FRAGMENT}
  query CatalogIndex($after: String, $country: CountryCode, $language: LanguageCode)
    @inContext(country: $country, language: $language) {
    products(first: 100, after: $after) {
      nodes { ...ProductItem }
      pageInfo { hasNextPage endCursor }
    }
  }
` as const;

const COLLECTION_QUERY = `#graphql
  ${PRODUCT_ITEM_FRAGMENT}
  query Collection(
    $handle: String!
    $after: String
    $country: CountryCode
    $language: LanguageCode
  ) @inContext(country: $country, language: $language) {
    collection(handle: $handle) {
      id
      handle
      title
      description
      descriptionHtml
      seo { title description }
      image { url }
      products(first: 100, after: $after) {
        nodes { ...ProductItem }
        pageInfo { hasNextPage endCursor }
      }
    }
  }
` as const;

// Facets and prices must describe the entire set, including collections
// whose first page contains only unlisted products.
type Page = CatalogIndexQuery['products'];

async function allProducts(
  first: Page,
  fetchNext: (after: string) => Promise<Page>,
) {
  const products = catalogProducts(first.nodes);
  let {pageInfo} = first;
  while (pageInfo.hasNextPage && pageInfo.endCursor) {
    const page = await fetchNext(pageInfo.endCursor);
    products.push(...catalogProducts(page.nodes));
    pageInfo = page.pageInfo;
  }
  return products;
}

export async function loadCatalog(storefront: Storefront) {
  const fetchPage = async (after?: string) =>
    (await storefront.query(CATALOG_QUERY, {variables: {after}})).products;
  return allProducts(await fetchPage(), fetchPage);
}

export async function loadCollection(storefront: Storefront, handle: string) {
  const fetchPage = async (after?: string) => {
    const {collection} = await storefront.query(COLLECTION_QUERY, {
      variables: {handle, after},
    });
    if (!collection) {
      throw new Response('Collection not found', {status: 404});
    }
    return collection;
  };
  const collection = await fetchPage();
  const products = await allProducts(
    collection.products,
    async (after) => (await fetchPage(after)).products,
  );
  return {...collection, products};
}
