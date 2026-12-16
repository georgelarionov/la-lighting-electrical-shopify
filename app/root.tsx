import {Analytics, getShopAnalytics, useNonce} from '@shopify/hydrogen';
import {
  Outlet,
  Link,
  useRouteError,
  isRouteErrorResponse,
  type ShouldRevalidateFunction,
  Links,
  Meta,
  Scripts,
  ScrollRestoration,
  useRouteLoaderData,
} from 'react-router';
import type {Route} from './+types/root';
import {seo, localBusinessLd} from '~/lib/seo';
import {NAV_QUERY} from '~/lib/fragments';
import {listedNav} from '~/lib/nav';
import {getB2B} from '~/lib/b2b.server';
import tailwindStyles from '~/styles/tailwind.css?url';
import resetStyles from '~/styles/reset.css?url';
import appStyles from '~/styles/app.css?url';
import {PageLayout} from './components/PageLayout';
// Dev-only annotation toolbar. `import.meta.env.DEV` is a Vite build-time
// constant (`false` in the Oxygen prod build), so this import and its render
// are dead-code-eliminated from production — it only ever runs on localhost.
import {Agentation} from 'agentation';

const showAnnotations = false;

export type RootLoader = typeof loader;

/**
 * This is important to avoid re-fetching root queries on sub-navigations
 */
export const shouldRevalidate: ShouldRevalidateFunction = ({
  formMethod,
  currentUrl,
  nextUrl,
}) => {
  // revalidate when a mutation is performed e.g add to cart, login...
  if (formMethod && formMethod !== 'GET') return true;

  // revalidate when manually revalidating via useRevalidator
  if (currentUrl.toString() === nextUrl.toString()) return true;

  // Defaulting to no revalidation for root loader data to improve performance.
  // When using this feature, you risk your UI getting out of sync with your server.
  // Use with caution. If you are uncomfortable with this optimization, update the
  // line below to `return defaultShouldRevalidate` instead.
  // For more details see: https://remix.run/docs/en/main/route/should-revalidate
  return false;
};

/**
 * The main and reset stylesheets are added in the Layout component
 * to prevent a bug in development HMR updates.
 *
 * This avoids the "failed to execute 'insertBefore' on 'Node'" error
 * that occurs after editing and navigating to another page.
 *
 * It's a temporary fix until the issue is resolved.
 * https://github.com/remix-run/remix/issues/9242
 */
export function links() {
  return [
    {
      rel: 'preconnect',
      href: 'https://cdn.shopify.com',
    },
    {
      rel: 'preconnect',
      href: 'https://shop.app',
    },
    {rel: 'icon', type: 'image/x-icon', href: '/favicon.ico', sizes: '48x48'},
    {rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg'},
    {rel: 'icon', type: 'image/png', href: '/favicon-96x96.png', sizes: '96x96'},
    {rel: 'apple-touch-icon', href: '/apple-touch-icon.png', sizes: '180x180'},
    {rel: 'manifest', href: '/site.webmanifest'},
  ];
}

/**
 * Sitewide metadata fallback: any route that doesn't export its own `meta`
 * inherits these Open Graph / Twitter / canonical defaults. Routes override by
 * returning `seo({...})` themselves.
 */
export const meta: Route.MetaFunction = ({location}) => {
  return seo({url: location?.pathname});
};

export async function loader(args: Route.LoaderArgs) {
  // Start fetching non-critical data without blocking time to first byte
  const deferredData = loadDeferredData(args);

  // Await the critical data required to render initial state of the page
  const criticalData = await loadCriticalData(args);

  const {storefront, env} = args.context;

  return {
    ...deferredData,
    ...criticalData,
    publicStoreDomain: env.PUBLIC_STORE_DOMAIN,
    shop: getShopAnalytics({
      storefront,
      publicStorefrontId: env.PUBLIC_STOREFRONT_ID,
    }),
    consent: {
      checkoutDomain: env.PUBLIC_CHECKOUT_DOMAIN,
      storefrontAccessToken: env.PUBLIC_STOREFRONT_API_TOKEN,
      withPrivacyBanner: false,
      // localize the privacy banner
      country: args.context.storefront.i18n.country,
      language: args.context.storefront.i18n.language,
    },
  };
}

/**
 * Load data necessary for rendering content above the fold. This is the critical data
 * needed to render the page. If it's unavailable, the whole page should 400 or 500 error.
 */
async function loadCriticalData({context}: Route.LoaderArgs) {
  const {storefront, customerAccount} = context;

  const [nav, isLoggedIn, b2b] = await Promise.all([
    // Category chrome for the header mega-menu and the footer Shop column.
    // Match the catalog's cache lifetime as specs and images arrive.
    storefront.query(NAV_QUERY).then(listedNav),
    // Both drive first paint (the header's Sign in/Account link and every
    // price on the page), so they are not deferred. isLoggedIn is a session
    // read; the B2B identity is one call per login, then session-cached.
    customerAccount.isLoggedIn(),
    getB2B(context),
  ]);

  return {nav, isLoggedIn, b2b};
}

/**
 * Load data for rendering content below the fold. This data is deferred and will be
 * fetched after the initial page load. If it's unavailable, the page should still 200.
 * Make sure to not throw any errors here, as it will cause the page to 500.
 */
function loadDeferredData({context}: Route.LoaderArgs) {
  const {cart} = context;

  return {
    cart: cart.get(),
  };
}

export function Layout({children}: {children?: React.ReactNode}) {
  const nonce = useNonce();

  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width,initial-scale=1" />
        <meta name="theme-color" content="#161616" />
        <link rel="stylesheet" href={resetStyles}></link>
        <link rel="stylesheet" href={appStyles}></link>
        <link rel="stylesheet" href={tailwindStyles}></link>
        <Meta />
        <Links />
        {/* Site-wide LocalBusiness schema for local SEO (present on every page). */}
        <script
          type="application/ld+json"
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(localBusinessLd()),
          }}
        />
      </head>
      <body>
        {children}
        {import.meta.env.DEV && showAnnotations && <Agentation />}
        {/* Zoho SalesIQ chat widget (hosts allowlisted in app/entry.server.tsx CSP). */}
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html:
              'window.$zoho=window.$zoho||{};$zoho.salesiq=$zoho.salesiq||{ready:function(){}}',
          }}
        />
        <script
          id="zsiqscript"
          nonce={nonce}
          src="https://salesiq.zohopublic.com/widget?wc=siqe0146aeba4dbaea7a91acb2ab0de53c8d29d3ae6b6f30c76bc63cf9305eb0038175d48a764ff876149fb01523e75409d"
          defer
        />
        <ScrollRestoration nonce={nonce} />
        <Scripts nonce={nonce} />
      </body>
    </html>
  );
}

export default function App() {
  const data = useRouteLoaderData<RootLoader>('root');

  if (!data) {
    return <Outlet />;
  }

  return (
    <Analytics.Provider
      cart={data.cart}
      shop={data.shop}
      consent={data.consent}
    >
      <PageLayout {...data}>
        <Outlet />
      </PageLayout>
    </Analytics.Provider>
  );
}

export function ErrorBoundary() {
  const error = useRouteError();
  const rootData = useRouteLoaderData<RootLoader>('root');
  const errorStatus = isRouteErrorResponse(error) ? error.status : 500;
  const isNotFound = errorStatus === 404;

  const content = (
    <section className="container-page flex min-h-[55svh] flex-col items-start justify-center py-section">
      <h1 className="type-display">
        {isNotFound ? 'Page not found' : 'We couldn’t load this page'}
      </h1>
      <p className="type-body mt-4 max-w-prose text-ink-muted">
        {isNotFound
          ? 'Check the address or browse lighting by category.'
          : 'Try refreshing the page or return to the catalog.'}
      </p>
      <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2">
        <Link to="/collections" className="button-primary">
          Browse the catalog
        </Link>
        <Link to="/" className="link-line">
          Back to home
        </Link>
      </div>
      <p className="type-caption mt-8 text-ink-subtle">Error {errorStatus}</p>
    </section>
  );

  // Wrap in the global chrome (header + footer) when the root loader succeeded —
  // i.e. for child-route 404s/errors. Analytics.Provider is required because the
  // Header cart toggle calls useAnalytics(). If the root loader itself failed,
  // rootData is undefined and we render the bare notice.
  if (rootData) {
    return (
      <Analytics.Provider
        cart={rootData.cart}
        shop={rootData.shop}
        consent={rootData.consent}
      >
        <PageLayout {...rootData}>{content}</PageLayout>
      </Analytics.Provider>
    );
  }
  return content;
}
