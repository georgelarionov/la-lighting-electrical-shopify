import {useState, useSyncExternalStore} from 'react';
import {Link, useRouteLoaderData} from 'react-router';
import {ChevronDown, ChevronLeft, ChevronRight} from 'lucide-react';
import type {RootLoader} from '~/root';
import {featuredRank, type CatalogProduct} from '~/lib/catalog';
import {buildNav} from '~/lib/nav';
import {CatalogImage} from './CatalogImage';
import {ProductGrid} from './ProductGrid';

export function CategoryStrip() {
  const categories = buildNav(useRouteLoaderData<RootLoader>('root')?.nav);
  if (!categories.length) return null;
  // Close the last row of three with an "all" tile, which then carries the
  // header's "View all" link.
  const all = categories.length % 3 !== 0;

  return (
    <section
      id="categories"
      className="container-page py-6 md:grid md:grid-cols-4 md:items-start md:gap-6 md:pt-8 md:pb-4"
      aria-labelledby="category-title"
    >
      <div className="mb-3 flex items-center justify-between gap-x-3 md:mb-0 md:block">
        <h2 id="category-title" className="type-display-sm">
          Shop by category
        </h2>
        {!all && (
          <Link to="/collections" className="link-line md:mt-2">
            <span className="md:hidden">View all</span>
            <span className="hidden md:inline">View all lighting</span>
          </Link>
        )}
      </div>
      <ul className="grid grid-cols-3 gap-3 md:col-span-3 md:gap-6">
        {categories.map((category) => (
          <li key={category.handle} className="min-w-0">
            <Link
              to={category.url}
              prefetch="intent"
              className="press group block rounded-lg focus-visible:-outline-offset-2"
            >
              <div className="category-stage media-frame">
                <CatalogImage
                  handle={category.productHandle}
                  image={category.image}
                  alt=""
                  sizes="(min-width: 768px) 23vw, 30vw"
                />
              </div>
              <h3 className="type-caption mt-3 text-ink underline-offset-4 group-hover:underline md:text-body xl:text-lead">
                <span className="sm:hidden">
                  {category.title.replace(/ lighting$/i, '')}
                </span>
                <span className="hidden sm:inline">{category.title}</span>
              </h3>
            </Link>
          </li>
        ))}
        {all && (
          <li className="min-w-0">
            <Link
              to="/collections"
              prefetch="intent"
              className="press group block rounded-lg focus-visible:-outline-offset-2"
            >
              <div className="category-stage media-frame grid place-items-center">
                <span className="type-body text-ink-muted group-hover:text-ink">
                  View all
                </span>
              </div>
              <h3 className="type-caption mt-3 text-ink underline-offset-4 group-hover:underline md:text-body xl:text-lead">
                All lighting
              </h3>
            </Link>
          </li>
        )}
      </ul>
    </section>
  );
}

// Match ProductGrid's md breakpoint. The server sends one desktop row, with
// cards three and four hidden by CSS on phones until hydration.
const desktop = '(min-width: 48rem)';
function subscribeToWidth(notify: () => void) {
  const query = window.matchMedia(desktop);
  query.addEventListener('change', notify);
  return () => query.removeEventListener('change', notify);
}
const pageSize = () => (window.matchMedia(desktop).matches ? 4 : 2);
const serverPageSize = () => 4;

export function HomeCatalog({products}: {products: CatalogProduct[]}) {
  const [selection, setSelection] = useState<string | null>(null);
  const [offset, setOffset] = useState(0);
  const size = useSyncExternalStore(subscribeToWidth, pageSize, serverPageSize);
  if (!products.length) return null;
  const sorted = [...products].sort(
    (a, b) => featuredRank(a) - featuredRank(b),
  );
  const categories = [...new Set(sorted.map((product) => product.cat))];
  const active = selection && categories.includes(selection) ? selection : null;
  const matching = active
    ? sorted.filter((product) => product.cat === active)
    : sorted;
  const pages = Math.ceil(matching.length / size);
  const current = Math.min(Math.floor(offset / size), pages - 1);
  const start = current * size;

  const select = (cat: string | null) => {
    setSelection(cat);
    setOffset(0);
  };

  return (
    <section
      id="products"
      className="container-page py-12 md:py-section"
      aria-labelledby="products-title"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <h2 id="products-title" className="type-display">
          Shop lighting
        </h2>
        <Link to="/collections" className="link-line">
          Full catalog
        </Link>
      </div>
      <div className="mt-3 mb-4 flex items-center gap-2 md:mb-6 md:gap-6">
        <label className="type-body relative flex min-w-0 flex-1 items-center lg:hidden">
          <select
            aria-label="Filter lighting"
            value={active ?? ''}
            onChange={(event) => select(event.target.value || null)}
            className="h-11 max-w-full cursor-pointer appearance-none truncate border-b border-ink bg-transparent pr-6"
          >
            <option value="">All products</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          <ChevronDown
            size={16}
            className="pointer-events-none -ml-4"
            aria-hidden
          />
        </label>
        <div
          role="group"
          aria-label="Filter lighting"
          className="no-scrollbar hidden flex-1 gap-6 overflow-x-auto lg:flex xl:gap-9"
        >
          {[null, ...categories].map((cat) => (
            <button
              type="button"
              key={cat ?? 'all'}
              aria-pressed={active === cat}
              className="press type-body min-h-11 min-w-11 shrink-0 border-b border-transparent text-ink-subtle hover:text-ink focus-visible:-outline-offset-2 aria-pressed:border-ink aria-pressed:text-ink"
              onClick={() => select(cat)}
            >
              {cat ?? 'All products'}
            </button>
          ))}
        </div>
        {pages > 1 && (
          <div className="-mr-2 flex items-center gap-1">
            <button
              type="button"
              className="press grid size-11 place-items-center rounded-sm text-ink enabled:hover:bg-tile disabled:opacity-40"
              disabled={current === 0}
              onClick={() => setOffset(start - size)}
              aria-label="Previous products"
            >
              <ChevronLeft size={22} strokeWidth={1.5} aria-hidden />
            </button>
            <span
              className="type-caption text-ink-muted tabular-nums"
              aria-hidden
            >
              {current + 1} / {pages}
            </span>
            <button
              type="button"
              className="press grid size-11 place-items-center rounded-sm text-ink enabled:hover:bg-tile disabled:opacity-40"
              disabled={current === pages - 1}
              onClick={() => setOffset(start + size)}
              aria-label="Next products"
            >
              <ChevronRight size={22} strokeWidth={1.5} aria-hidden />
            </button>
          </div>
        )}
      </div>
      <p className="sr-only" role="status">
        Showing {start + 1} to {Math.min(matching.length, start + size)} of{' '}
        {matching.length} {matching.length === 1 ? 'product' : 'products'}
      </p>
      <ProductGrid products={matching.slice(start, start + size)} home />
    </section>
  );
}
