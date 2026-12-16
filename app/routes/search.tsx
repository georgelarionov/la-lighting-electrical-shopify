import {useLoaderData, useNavigation} from 'react-router';
import type {Route} from './+types/search';
import {getPaginationVariables, Analytics} from '@shopify/hydrogen';
import {SearchForm} from '~/components/SearchForm';
import {SearchResults} from '~/components/SearchResults';
import {
  type RegularSearchReturn,
  type PredictiveSearchReturn,
  getEmptyPredictiveSearchResult,
} from '~/lib/search';
import type {
  RegularSearchQuery,
  PredictiveSearchQuery,
} from 'storefrontapi.generated';
import {COMPANY_NAME} from '~/lib/site';
import {LISTING_FRAGMENT} from '~/lib/fragments';
import {isListed} from '~/lib/catalog';
import {listedCategories} from '~/lib/nav';
import {seo} from '~/lib/seo';

export const meta: Route.MetaFunction = ({location}) => {
  return seo({
    title: `Search | ${COMPANY_NAME}`,
    url: location.pathname,
    noindex: true,
  });
};

// Shopify indexes the ECO series name and returns magnetic accessories for the
// bare model codes. Expand only exact matches and retain the customer's query.
function searchTerm(term: string) {
  switch (term.toUpperCase()) {
    case 'FTC':
      return 'ECO';
    case 'ALS':
      return 'ALS Architectural Linear System';
    default:
      return term;
  }
}

export async function loader({
  request,
  context,
}: Route.LoaderArgs): Promise<PredictiveSearchReturn | RegularSearchReturn> {
  const url = new URL(request.url);
  const isPredictive = url.searchParams.has('predictive');
  try {
    return isPredictive
      ? await predictiveSearch({request, context})
      : await regularSearch({request, context});
  } catch (cause) {
    if (request.signal.aborted || cause instanceof Response) throw cause;
    console.error('Storefront search failed', cause);
    const term = url.searchParams.get('q')?.trim() ?? '';
    const error = 'Search is unavailable. Try again or browse the catalog.';
    if (isPredictive) {
      return {
        type: 'predictive',
        term,
        error,
        result: getEmptyPredictiveSearchResult(),
      };
    }
    return {
      type: 'regular',
      term,
      error,
      result: {
        total: 0,
        items: {
          articles: {nodes: []},
          pages: {nodes: []},
          products: {
            nodes: [],
            pageInfo: {hasNextPage: false, hasPreviousPage: false},
          },
        },
      },
    };
  }
}

/**
 * Renders the /search route
 */
export default function SearchPage() {
  const {type, term, result, error} = useLoaderData<typeof loader>();
  const navigation = useNavigation();
  const pending =
    navigation.state === 'loading' &&
    navigation.location.pathname === '/search';
  if (type === 'predictive') return null;
  const {hasNextPage, hasPreviousPage} = result.items.products.pageInfo;
  // A page can contain only hidden products. Keep its pagination links live.
  const empty = !result.total && !hasNextPage && !hasPreviousPage;

  return (
    <div className="bg-canvas">
      <div className="container-narrow pt-9 pb-8 md:pt-14">
        <h1 className="type-display text-ink">Search</h1>
        <SearchForm role="search">
          {({inputRef}) => (
            <div className="mt-6 flex items-center gap-2 sm:gap-3">
              <input
                defaultValue={term}
                aria-label="Search the store"
                name="q"
                placeholder="Search products, articles, and pages…"
                ref={inputRef}
                type="search"
                className="field-input min-w-0 flex-1"
              />
              <button
                type="submit"
                className="button-primary shrink-0 px-4"
                disabled={pending}
                aria-busy={pending}
              >
                {pending ? 'Searching…' : 'Search'}
              </button>
            </div>
          )}
        </SearchForm>
        {error && (
          <p role="alert" className="type-body mt-4 text-ink">
            {error}
          </p>
        )}
      </div>
      <div className="container-narrow pb-16 md:pb-24">
        {!term || empty ? (
          <SearchResults.Empty term={error ? '' : term} />
        ) : (
          <SearchResults result={result} term={term}>
            {({articles, pages, products, term}) => (
              <div className="flex flex-col gap-12">
                <SearchResults.Products products={products} term={term} />
                <SearchResults.Pages pages={pages} term={term} />
                <SearchResults.Articles articles={articles} term={term} />
              </div>
            )}
          </SearchResults>
        )}
      </div>
      <Analytics.SearchView data={{searchTerm: term, searchResults: result}} />
    </div>
  );
}

/**
 * Regular search query and fragments
 * (adjust as needed)
 */
const SEARCH_PRODUCT_FRAGMENT = `#graphql
  fragment SearchProduct on Product {
    ...Listing
    __typename
    id
    publishedAt
    title
    trackingParameters
    vendor
    selectedOrFirstAvailableVariant(
      selectedOptions: []
      ignoreUnknownOptions: true
      caseInsensitiveMatch: true
    ) {
      id
      b2bPrices: metafield(namespace: "custom", key: "b2b_prices") { value }
      price {
        amount
        currencyCode
      }
      compareAtPrice {
        amount
        currencyCode
      }
      selectedOptions {
        name
        value
      }
      product {
        handle
        title
      }
    }
  }
` as const;

const SEARCH_PAGE_FRAGMENT = `#graphql
  fragment SearchPage on Page {
     __typename
     handle
    id
    title
    trackingParameters
  }
` as const;

const SEARCH_ARTICLE_FRAGMENT = `#graphql
  fragment SearchArticle on Article {
    __typename
    handle
    id
    title
    trackingParameters
  }
` as const;

const PAGE_INFO_FRAGMENT = `#graphql
  fragment PageInfoFragment on PageInfo {
    hasNextPage
    hasPreviousPage
    startCursor
    endCursor
  }
` as const;

// NOTE: https://shopify.dev/docs/api/storefront/latest/queries/search
export const SEARCH_QUERY = `#graphql
  query RegularSearch(
    $country: CountryCode
    $endCursor: String
    $first: Int
    $language: LanguageCode
    $last: Int
    $term: String!
    $startCursor: String
  ) @inContext(country: $country, language: $language) {
    articles: search(
      query: $term,
      types: [ARTICLE],
      first: $first,
    ) {
      nodes {
        ...on Article {
          ...SearchArticle
        }
      }
    }
    pages: search(
      query: $term,
      types: [PAGE],
      first: $first,
    ) {
      nodes {
        ...on Page {
          ...SearchPage
        }
      }
    }
    products: search(
      after: $endCursor,
      before: $startCursor,
      first: $first,
      last: $last,
      query: $term,
      sortKey: RELEVANCE,
      types: [PRODUCT],
      unavailableProducts: HIDE,
    ) {
      nodes {
        ...on Product {
          ...SearchProduct
        }
      }
      pageInfo {
        ...PageInfoFragment
      }
    }
  }
  ${SEARCH_PRODUCT_FRAGMENT}
  ${LISTING_FRAGMENT}
  ${SEARCH_PAGE_FRAGMENT}
  ${SEARCH_ARTICLE_FRAGMENT}
  ${PAGE_INFO_FRAGMENT}
` as const;

/**
 * Regular search fetcher
 */
async function regularSearch({
  request,
  context,
}: Pick<
  Route.LoaderArgs,
  'request' | 'context'
>): Promise<RegularSearchReturn> {
  const {storefront} = context;
  const url = new URL(request.url);
  const variables = getPaginationVariables(request, {pageBy: 24});
  const term = url.searchParams.get('q')?.trim() ?? '';

  // Search articles, pages, and products for the `q` term
  const {
    errors,
    ...items
  }: {errors?: Array<{message: string}>} & RegularSearchQuery =
    await storefront.query(SEARCH_QUERY, {
      variables: {...variables, term: searchTerm(term)},
    });

  if (!items) {
    throw new Error('No search data returned from Shopify API');
  }

  items.products = {
    ...items.products,
    nodes: items.products.nodes.filter(isListed),
  };

  const total = Object.values(items).reduce(
    (acc: number, {nodes}: {nodes: Array<unknown>}) => acc + nodes.length,
    0,
  );

  const error = errors?.length
    ? 'Some results could not be loaded. Please try again.'
    : undefined;

  return {type: 'regular', term, error, result: {total, items}};
}

/**
 * Predictive search query and fragments
 * (adjust as needed)
 */
const PREDICTIVE_SEARCH_ARTICLE_FRAGMENT = `#graphql
  fragment PredictiveArticle on Article {
    __typename
    id
    title
    handle
    blog {
      handle
    }
    trackingParameters
  }
` as const;

const PREDICTIVE_SEARCH_COLLECTION_FRAGMENT = `#graphql
  fragment PredictiveCollection on Collection {
    __typename
    id
    title
    handle
    products(first: 250) {
      nodes { ...Listing }
    }
    trackingParameters
  }
` as const;

const PREDICTIVE_SEARCH_PAGE_FRAGMENT = `#graphql
  fragment PredictivePage on Page {
    __typename
    id
    title
    handle
    trackingParameters
  }
` as const;

const PREDICTIVE_SEARCH_PRODUCT_FRAGMENT = `#graphql
  fragment PredictiveProduct on Product {
    ...Listing
    __typename
    id
    title
    trackingParameters
    selectedOrFirstAvailableVariant(
      selectedOptions: []
      ignoreUnknownOptions: true
      caseInsensitiveMatch: true
    ) {
      id
      b2bPrices: metafield(namespace: "custom", key: "b2b_prices") { value }
      selectedOptions { name value }
      price {
        amount
        currencyCode
      }
    }
  }
` as const;

const PREDICTIVE_SEARCH_QUERY_FRAGMENT = `#graphql
  fragment PredictiveQuery on SearchQuerySuggestion {
    __typename
    text
    styledText
    trackingParameters
  }
` as const;

// NOTE: https://shopify.dev/docs/api/storefront/latest/queries/predictiveSearch
const PREDICTIVE_SEARCH_QUERY = `#graphql
  query PredictiveSearch(
    $country: CountryCode
    $language: LanguageCode
    $limit: Int!
    $limitScope: PredictiveSearchLimitScope!
    $term: String!
    $types: [PredictiveSearchType!]
  ) @inContext(country: $country, language: $language) {
    predictiveSearch(
      limit: $limit,
      limitScope: $limitScope,
      query: $term,
      types: $types,
    ) {
      articles {
        ...PredictiveArticle
      }
      collections {
        ...PredictiveCollection
      }
      pages {
        ...PredictivePage
      }
      products {
        ...PredictiveProduct
      }
      queries {
        ...PredictiveQuery
      }
    }
  }
  ${PREDICTIVE_SEARCH_ARTICLE_FRAGMENT}
  ${LISTING_FRAGMENT}
  ${PREDICTIVE_SEARCH_COLLECTION_FRAGMENT}
  ${PREDICTIVE_SEARCH_PAGE_FRAGMENT}
  ${PREDICTIVE_SEARCH_PRODUCT_FRAGMENT}
  ${PREDICTIVE_SEARCH_QUERY_FRAGMENT}
` as const;

/**
 * Predictive search fetcher
 */
async function predictiveSearch({
  request,
  context,
}: Pick<
  Route.ActionArgs,
  'request' | 'context'
>): Promise<PredictiveSearchReturn> {
  const {storefront} = context;
  const url = new URL(request.url);
  const term = String(url.searchParams.get('q') || '').trim();
  const limit = Number(url.searchParams.get('limit') || 10);
  const type = 'predictive';

  if (!term) return {type, term, result: getEmptyPredictiveSearchResult()};

  // Predictively search articles, collections, pages, products, and queries (suggestions)
  const {
    predictiveSearch: matches,
    errors,
  }: PredictiveSearchQuery & {errors?: Array<{message: string}>} =
    await storefront.query(PREDICTIVE_SEARCH_QUERY, {
      variables: {
        // customize search options as needed
        limit,
        limitScope: 'EACH',
        term: searchTerm(term),
      },
    });

  if (errors) {
    throw new Error(
      `Shopify API errors: ${errors.map(({message}: {message: string}) => message).join(', ')}`,
    );
  }

  if (!matches) {
    throw new Error('No predictive search data returned from Shopify API');
  }

  const items = {
    ...matches,
    products: matches.products.filter(isListed),
    collections: listedCategories(matches.collections),
  };

  const total = Object.values(items).reduce(
    (acc: number, item: Array<unknown>) => acc + item.length,
    0,
  );

  return {type, term, result: {items, total}};
}
