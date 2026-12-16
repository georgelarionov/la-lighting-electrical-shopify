import {Link} from 'react-router';
import {Pagination} from '@shopify/hydrogen';
import {
  CatalogImage,
  ConfiguratorHint,
} from '~/components/catalog/CatalogImage';
import {productCardTitle, productCardUrl} from '~/lib/catalog';
import {VariantPrice} from '~/components/catalog/VariantPrice';
import {urlWithTrackingParams, type RegularSearchReturn} from '~/lib/search';

type SearchItems = RegularSearchReturn['result']['items'];
type PartialSearchResult<ItemType extends keyof SearchItems> = Pick<
  SearchItems,
  ItemType
> &
  Pick<RegularSearchReturn, 'term'>;

type SearchResultsProps = RegularSearchReturn & {
  children: (args: SearchItems & {term: string}) => React.ReactNode;
};

const sectionHeadingClass =
  'type-body-strong border-b border-hairline pb-3 text-ink';
const linkRowClass =
  'block border-b border-hairline py-3 type-body text-ink underline-offset-4 hover:underline wrap-anywhere';

export function SearchResults({
  term,
  result,
  children,
}: Omit<SearchResultsProps, 'error' | 'type'>) {
  return children({...result.items, term});
}

SearchResults.Articles = SearchResultsArticles;
SearchResults.Pages = SearchResultsPages;
SearchResults.Products = SearchResultsProducts;
SearchResults.Empty = SearchResultsEmpty;

function SearchResultsArticles({
  term,
  articles,
}: PartialSearchResult<'articles'>) {
  if (!articles?.nodes.length) {
    return null;
  }

  return (
    <div>
      <h2 className={sectionHeadingClass}>Articles</h2>
      <div className="mt-1">
        {articles?.nodes?.map((article) => {
          const articleUrl = urlWithTrackingParams({
            baseUrl: `/blog/${article.handle}`,
            trackingParams: article.trackingParameters,
            term,
          });

          return (
            <Link
              className={linkRowClass}
              prefetch="intent"
              to={articleUrl}
              key={article.id}
            >
              {article.title}
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function SearchResultsPages({term, pages}: PartialSearchResult<'pages'>) {
  if (!pages?.nodes.length) {
    return null;
  }

  return (
    <div>
      <h2 className={sectionHeadingClass}>Pages</h2>
      <div className="mt-1">
        {pages?.nodes?.map((page) => {
          const pageUrl = urlWithTrackingParams({
            baseUrl: `/pages/${page.handle}`,
            trackingParams: page.trackingParameters,
            term,
          });

          return (
            <Link
              className={linkRowClass}
              prefetch="intent"
              to={pageUrl}
              key={page.id}
            >
              {page.title}
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function SearchResultsProducts({
  term,
  products,
}: PartialSearchResult<'products'>) {
  const {hasNextPage, hasPreviousPage} = products.pageInfo;
  if (!products.nodes.length && !hasNextPage && !hasPreviousPage) {
    return null;
  }

  return (
    <div>
      <h2 className={sectionHeadingClass}>
        Products
        {!hasNextPage && !hasPreviousPage && (
          <span className="type-caption ml-2 text-ink-subtle tabular-nums">
            {products.nodes.length}
          </span>
        )}
      </h2>
      <Pagination connection={products}>
        {({nodes, isLoading, NextLink, PreviousLink}) => {
          const ItemsMarkup = nodes.map((product) => {
            const productUrl = urlWithTrackingParams({
              baseUrl: productCardUrl(product.handle),
              trackingParams: product.trackingParameters,
              term,
            });

            const variant = product.selectedOrFirstAvailableVariant;

            return (
              <Link
                className="group flex items-center gap-3 border-b border-hairline py-4 sm:gap-5"
                prefetch="intent"
                to={productUrl}
                key={product.id}
              >
                <div className="media-frame size-16 shrink-0 bg-tile sm:size-20 motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out motion-safe:group-hover:scale-105 motion-safe:group-active:scale-98">
                  {product.featuredImage && (
                    <CatalogImage
                      handle={product.handle}
                      image={product.featuredImage}
                      alt=""
                      sizes="80px"
                    />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="type-body-strong wrap-anywhere text-ink underline-offset-4 group-hover:underline">
                    {productCardTitle(product)}
                  </p>
                  <ConfiguratorHint handle={product.handle} />
                  {variant && (
                    <VariantPrice
                      handle={product.handle}
                      variant={variant}
                      className="mt-1"
                    />
                  )}
                </div>
              </Link>
            );
          });

          return (
            <div>
              <div className="mb-4 flex justify-center empty:mb-0">
                <PreviousLink className="link-line">
                  {isLoading ? 'Loading…' : <span>Load previous</span>}
                </PreviousLink>
              </div>
              <div className="mt-1">
                {nodes.length ? (
                  ItemsMarkup
                ) : (
                  <p className="type-body text-ink-muted">
                    No matching products on this page.
                  </p>
                )}
              </div>
              <div className="mt-6 flex justify-center empty:mt-0">
                <NextLink className="link-line">
                  {isLoading ? 'Loading…' : <span>Load more</span>}
                </NextLink>
              </div>
            </div>
          );
        }}
      </Pagination>
    </div>
  );
}

function SearchResultsEmpty({term}: {term: string}) {
  return (
    <div className="type-body text-ink-muted wrap-anywhere">
      {term && (
        <p role="status">
          No matches for “{term}”. Try a fixture type or model.
        </p>
      )}
      <Link to="/collections" className="link-line">
        Browse the catalog
      </Link>
    </div>
  );
}
