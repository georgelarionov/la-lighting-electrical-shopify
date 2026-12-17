import {useEffect, useRef} from 'react';
import {Link, useRouteLoaderData} from 'react-router';
import type {RootLoader} from '~/root';
import {buildNav} from '~/lib/nav';
import type {CatalogProduct} from '~/lib/catalog';
import {ALS_HANDLE} from '~/lib/als';
import {CatalogFilters} from './CatalogFilters';

export function Catalog({
  products,
  collection,
}: {
  products: CatalogProduct[];
  collection?: {handle: string; title: string; descriptionHtml?: string};
}) {
  const categories = buildNav(useRouteLoaderData<RootLoader>('root')?.nav);
  const links = [
    {handle: '', title: 'All lighting', url: '/collections'},
    ...categories,
  ];

  const rail = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = rail.current;
    const active = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (nav && active) {
      nav.scrollLeft =
        active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2;
    }
  }, [collection?.handle]);

  return (
    <div data-catalog className="bg-parchment">
      <div className="container-page pb-section pt-6 md:pt-10">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-1">
          <h1 className="type-display text-ink wrap-anywhere">
            {collection?.title ?? 'Lighting catalog'}
          </h1>
          <div className="flex flex-wrap items-center gap-x-6">
            <Link to={`/products/${ALS_HANDLE}/design`} className="link-line">
              Design ALS in 3D
            </Link>
            <Link to="/visualizer" className="link-line">
              Room visualizer
            </Link>
          </div>
        </div>
        {/* Merchant-authored category copy: the page's indexable intro. */}
        {collection?.descriptionHtml ? (
          <div
            className="rich-text type-body mt-3 max-w-2xl text-ink-muted"
            dangerouslySetInnerHTML={{__html: collection.descriptionHtml}}
          />
        ) : null}
        <nav
          ref={rail}
          aria-label="Lighting categories"
          className="no-scrollbar relative mt-3 flex snap-x gap-3 overflow-x-auto border-b border-hairline max-sm:justify-between sm:gap-6 md:mt-6 lg:gap-10"
        >
          {links.map((link) => (
            <Link
              key={link.handle}
              to={link.url}
              aria-current={
                link.handle === (collection?.handle ?? '') ? 'page' : undefined
              }
              prefetch="intent"
              className="press type-caption inline-flex min-h-12 min-w-11 shrink-0 snap-center items-center justify-center border-b-2 border-transparent text-ink-subtle hover:text-ink focus-visible:-outline-offset-2 aria-[current=page]:border-ink aria-[current=page]:text-ink sm:text-body lg:text-lead"
            >
              <span className="sm:hidden">
                {link.title.replace(/ lighting$/i, '')}
              </span>
              <span className="hidden sm:inline">{link.title}</span>
            </Link>
          ))}
        </nav>
        {products.length ? (
          <CatalogFilters products={products} />
        ) : (
          <div className="py-section text-center">
            <h2 className="type-display-sm text-ink">
              {collection
                ? 'No products in this collection yet'
                : 'No products available'}
            </h2>
            {collection ? (
              <Link to="/collections" className="button-secondary mt-6">
                Browse the full catalog
              </Link>
            ) : (
              <Link to="/contact" className="button-secondary mt-6">
                Contact us
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
