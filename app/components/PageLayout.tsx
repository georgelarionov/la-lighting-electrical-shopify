import {Await, Link} from 'react-router';
import {Suspense, useEffect, useId, useState} from 'react';
import {useOptimisticCart} from '@shopify/hydrogen';
import type {CartApiQueryFragment, NavQuery} from 'storefrontapi.generated';
import {Aside, useAside} from '~/components/Aside';
import {QuoteAside} from '~/components/QuoteAside';
import {VisualizerPill} from '~/components/VisualizerPill';
import {CartMain} from '~/components/CartMain';
import {Footer} from '~/components/Footer';
import {Header} from '~/components/Header';
import {
  SEARCH_ENDPOINT,
  SearchFormPredictive,
} from '~/components/SearchFormPredictive';
import {SearchResultsPredictive} from '~/components/SearchResultsPredictive';

interface PageLayoutProps {
  cart: Promise<CartApiQueryFragment | null>;
  nav: NavQuery;
  isLoggedIn: boolean;
  publicStoreDomain: string;
  children?: React.ReactNode;
}

export function PageLayout({
  cart,
  children = null,
  nav,
  isLoggedIn,
  publicStoreDomain,
}: PageLayoutProps) {
  return (
    <Aside.Provider>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-2 focus:z-100 focus:rounded-sm focus:bg-canvas focus:px-4 focus:py-3"
      >
        Skip to main content
      </a>
      <CartAside cart={cart} />
      <SearchAside />
      <QuoteAside />
      <Header
        nav={nav}
        cart={cart}
        isLoggedIn={isLoggedIn}
        publicStoreDomain={publicStoreDomain}
      />
      <main id="main" tabIndex={-1} className="min-h-[60vh] outline-none">
        {children}
      </main>
      <Footer nav={nav} isLoggedIn={isLoggedIn} />
      <VisualizerPill />
    </Aside.Provider>
  );
}

/** Mount lazily, then keep the drawer painted through its exit. */
function CartAside({cart}: {cart: PageLayoutProps['cart']}) {
  const {type} = useAside();
  const [visited, setVisited] = useState(false);
  useEffect(() => {
    if (type === 'cart') setVisited(true);
  }, [type]);
  if (!visited && type !== 'cart') return null;
  return (
    <Aside type="cart" heading="Added to cart">
      <Suspense
        fallback={<p className="type-body text-ink-subtle">Loading cart…</p>}
      >
        <Await
          resolve={cart}
          errorElement={
            <p role="alert">
              Couldn’t load the cart.{' '}
              <Link className="link-line" to="/cart">
                View cart
              </Link>
            </p>
          }
        >
          {(cart) => <CartDrawerBody cart={cart} />}
        </Await>
      </Suspense>
    </Aside>
  );
}

function CartDrawerBody({cart}: {cart: CartApiQueryFragment | null}) {
  const {close} = useAside();
  const optimistic = useOptimisticCart(cart);
  if (!optimistic?.totalQuantity) {
    return <CartMain cart={cart} layout="aside" />;
  }
  return (
    <>
      <CartMain cart={cart} layout="aside" />
      <div className="mt-6 flex flex-col gap-3 border-t border-hairline pt-6">
        {/* Skips the cart page entirely. Named for what it does — the buyer
            details step lives on the cart page, so this is the shortcut past
            it, not the same button under another word. */}
        {optimistic?.checkoutUrl ? (
          <a
            href={optimistic.checkoutUrl}
            target="_self"
            className="button-secondary"
          >
            Fast checkout
          </a>
        ) : null}
        <button
          type="button"
          onClick={close}
          className="link-line text-ink-subtle hover:text-ink"
        >
          Continue shopping
        </button>
      </div>
    </>
  );
}

function SearchAside() {
  const queriesDatalistId = useId();
  return (
    <Aside type="search" heading="Search">
      <div className="flex flex-col gap-5 wrap-anywhere">
        <SearchFormPredictive>
          {({fetchResults, inputRef}) => (
            <div className="flex items-center gap-2">
              <input
                name="q"
                onChange={fetchResults}
                onFocus={fetchResults}
                placeholder="Search lighting"
                ref={inputRef}
                type="search"
                aria-label="Search products and collections"
                list={queriesDatalistId}
                className="h-11 min-w-0 w-full rounded-sm border border-input bg-canvas px-3 type-body text-ink placeholder:text-ink-subtle"
              />
              <button
                type="submit"
                className="button-primary shrink-0 px-4 py-2"
              >
                Search
              </button>
            </div>
          )}
        </SearchFormPredictive>

        <SearchResultsPredictive>
          {({items, total, term, state, closeSearch}) => {
            const {articles, collections, pages, products, queries} = items;

            if (state === 'loading' && term.current) {
              return (
                <div role="status" className="type-caption text-ink-subtle">
                  Searching…
                </div>
              );
            }

            if (!total) {
              return <SearchResultsPredictive.Empty term={term} />;
            }

            return (
              <>
                <span role="status" className="sr-only">
                  Suggestions for {term.current}
                </span>
                <SearchResultsPredictive.Queries
                  queries={queries}
                  queriesDatalistId={queriesDatalistId}
                />
                <SearchResultsPredictive.Products
                  products={products}
                  closeSearch={closeSearch}
                  term={term}
                />
                <SearchResultsPredictive.Collections
                  collections={collections}
                  closeSearch={closeSearch}
                  term={term}
                />
                <SearchResultsPredictive.Pages
                  pages={pages}
                  closeSearch={closeSearch}
                  term={term}
                />
                <SearchResultsPredictive.Articles
                  articles={articles}
                  closeSearch={closeSearch}
                  term={term}
                />
                {term.current && total ? (
                  <Link
                    onClick={closeSearch}
                    to={`${SEARCH_ENDPOINT}?q=${encodeURIComponent(term.current)}`}
                    className="link-line"
                  >
                    View all results for “{term.current}”
                  </Link>
                ) : null}
              </>
            );
          }}
        </SearchResultsPredictive>
      </div>
    </Aside>
  );
}
