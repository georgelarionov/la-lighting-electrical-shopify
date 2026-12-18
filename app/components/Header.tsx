import {forwardRef, useEffect, useState} from 'react';
import {Link, NavLink} from 'react-router';
import {
  type CartViewPayload,
  useAnalytics,
  useOptimisticCart,
} from '@shopify/hydrogen';
import type {NavQuery, CartApiQueryFragment} from 'storefrontapi.generated';
import {
  Menu as MenuIcon,
  Search,
  ShoppingBag,
  UserRound,
  X,
} from 'lucide-react';
import {NavigationMenu} from 'radix-ui';
import {useAside, useShellDialog} from '~/components/Aside';
import {
  MegaMenuItem,
  MobileMegaSection,
  type MegaItem,
} from '~/components/MegaMenu';
import {CatalogImage} from '~/components/catalog/CatalogImage';
import {Logo} from '~/components/Logo';
import {buildNav} from '~/lib/nav';
import {SERVICES} from '~/lib/services-catalog';
import {CONTACT, MOBILE_NAV, PRIMARY_NAV} from '~/lib/site';
import {cn, responsive} from '~/lib/utils';

interface HeaderProps {
  nav: NavQuery;
  cart: Promise<CartApiQueryFragment | null>;
  isLoggedIn: boolean;
  publicStoreDomain: string;
}

/**
 * Pencil "Header / Desktop" (GPmqO) + "Header / Mobile" (lYup1): a slim black
 * utility bar (desktop only) above a sticky white nav — logo left, primary nav
 * centered, "Request a Quote" + cart on the right. On mobile it collapses to
 * logo + cart + hamburger, which opens the full-screen MobileNav (VMWan).
 *
 * Catalog and Services each open a mega-menu on hover; their triggers are real
 * links, so clicking one still goes straight to /collections or /services.
 */
export function Header({cart, nav, isLoggedIn}: HeaderProps) {
  const {open} = useAside();
  const [panel, setPanel] = useState('');
  const categories = buildNav(nav);

  const categoryItems = categories.map((c) => ({
    key: c.handle,
    title: c.title,
    blurb: c.blurb,
    url: c.url,
    featured: c.featured,
    thumb: (
      <CatalogImage
        handle={c.productHandle}
        image={c.image}
        alt=""
        sizes="(min-width: 1152px) 30vw, 5rem"
        loading="lazy"
      />
    ),
  }));

  // Services lead with the free lighting plan (the magnet) and the two biggest
  // electrical jobs (panel upgrade, EV charger) — owner's pick, 2026-12.
  const FEATURED_SERVICES = [
    'lighting-design',
    'panel-upgrades',
    'ev-charger-installation',
  ];
  const serviceItems = SERVICES.map((s) => ({
    key: s.id,
    title: s.name,
    blurb: s.blurb,
    url: `/services/${s.id}`,
    thumb: (
      <img
        {...responsive(s.img)}
        sizes="320px"
        alt=""
        width={1200}
        height={1200}
        className="size-full object-contain p-[6%]"
        loading="lazy"
        decoding="async"
      />
    ),
  }));
  const serviceFeatured = FEATURED_SERVICES.map((id) =>
    serviceItems.find((s) => s.key === id),
  ).filter((s): s is (typeof serviceItems)[number] => Boolean(s));
  // Titles only in the secondary list: repeating every blurb made the Services
  // panel twice the height of the Catalog one, and the names ("Ceiling Fan
  // Installation") already say what they are.
  const serviceRest = serviceItems
    .filter((s) => !FEATURED_SERVICES.includes(s.key))
    .map((s) => ({...s, blurb: ''}));

  return (
    <header className="relative z-50 md:sticky md:-top-10">
      <UtilityBar />
      <div className="relative z-50 border-b border-hairline bg-canvas">
        {/* Radix wraps the *List* in its own position:relative div, so a panel
            positioned from inside an Item can only ever be as wide as the five
            centered nav links. The Viewport below is the escape hatch: Radix
            renders open content into it wherever it sits, so it hangs off
            `relative` on Root and spans the full bar. */}
        <NavigationMenu.Root
          value={panel}
          onValueChange={setPanel}
          delayDuration={120}
          aria-label="Primary"
          className="relative"
        >
          <div className="container-page flex h-14 items-center justify-between gap-1 md:h-16 nav:grid nav:grid-cols-[1fr_auto_1fr] nav:gap-4">
            {/* Logo — left on every viewport */}
            <div className="flex min-w-0 md:justify-start [&>a]:min-h-11">
              <Logo className="h-auto w-full max-w-48 md:h-7 md:max-w-none md:w-auto nav:max-xl:h-6" />
            </div>

            {/* Primary nav — centered, desktop only */}
            <NavigationMenu.List
              onClick={() => setPanel('')}
              className="hidden list-none items-center justify-center gap-3 nav:flex xl:gap-5 2xl:gap-7"
            >
              {PRIMARY_NAV.map((item) => {
                if (item.mega === 'catalog') {
                  return (
                    <MegaMenuItem
                      key={item.to}
                      label={item.label}
                      href={item.to}
                      onOpen={setPanel}
                      featuredHeading="Shop by system"
                      featured={categoryItems.filter((c) => c.featured)}
                      restHeading="More categories"
                      rest={categoryItems.filter((c) => !c.featured)}
                      footerLabel={`Browse all ${categoryItems.length} categories`}
                      footerHref="/collections"
                      aside={
                        <button
                          type="button"
                          onClick={() => open('quote')}
                          className="group inline-flex min-h-11 items-center gap-2 text-left type-caption text-ink-subtle hover:text-ink"
                        >
                          Not sure what you need?
                          <span className="font-medium text-ink group-hover:text-primary">
                            Get a free lighting plan
                          </span>
                        </button>
                      }
                    />
                  );
                }
                if (item.mega === 'services') {
                  return (
                    <MegaMenuItem
                      key={item.to}
                      label={item.label}
                      href={item.to}
                      onOpen={setPanel}
                      featuredHeading="Most requested"
                      featured={serviceFeatured}
                      restHeading="All services"
                      rest={serviceRest}
                      wideRest
                      footerLabel="See all services"
                      footerHref="/services"
                      aside={
                        <Link
                          to="/lighting-calculator"
                          prefetch="intent"
                          className="group inline-flex min-h-11 items-center gap-2 type-caption text-ink-subtle hover:text-ink"
                        >
                          Sizing a room yourself?
                          <span className="font-medium text-ink group-hover:text-primary">
                            Try the lighting calculator
                          </span>
                        </Link>
                      }
                    />
                  );
                }
                return (
                  <NavigationMenu.Item key={item.to}>
                    <NavigationMenu.Link asChild>
                      <HeaderNavLink
                        to={item.to}
                        className="inline-flex items-center"
                      >
                        {item.label}
                        {item.badge ? (
                          <span className="ml-1.5 rounded-sm bg-tile px-1.5 py-px type-fine font-medium text-ink-muted">
                            {item.badge}
                          </span>
                        ) : null}
                      </HeaderNavLink>
                    </NavigationMenu.Link>
                  </NavigationMenu.Item>
                );
              })}
            </NavigationMenu.List>

            {/* Actions — right */}
            <div className="flex items-center justify-end md:gap-1">
              <button
                type="button"
                aria-haspopup="dialog"
                onClick={() => open('quote')}
                className="button-primary hidden whitespace-nowrap px-4 py-2 md:inline-flex"
              >
                Request a Quote
              </button>
              <button
                type="button"
                onClick={() => open('search')}
                aria-label="Search"
                aria-haspopup="dialog"
                className="press inline-flex size-11 items-center justify-center rounded-sm hover:bg-tile md:bg-parchment"
              >
                <Search className="size-5" strokeWidth={1.75} />
              </button>
              <AccountLink
                isLoggedIn={isLoggedIn}
                className="hidden md:inline-flex"
                pill
              />
              <CartToggle cart={cart} className="hidden md:inline-flex" pill />
              <AccountLink
                isLoggedIn={isLoggedIn}
                className="text-ink hover:text-primary md:hidden"
              />
              <CartToggle
                cart={cart}
                className="text-ink hover:text-primary md:hidden"
              />
              <MobileMenuToggle />
            </div>
          </div>

          <div className="absolute inset-x-0 top-full hidden nav:block">
            <NavigationMenu.Viewport
              className={cn(
                'max-h-[calc(100dvh-6.5rem)] w-full origin-top overflow-y-auto overscroll-contain border-b border-hairline bg-canvas',
                'motion-safe:data-[state=open]:animate-in motion-safe:data-[state=closed]:animate-out',
                'data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0',
                'data-[state=closed]:slide-out-to-top-1 data-[state=open]:slide-in-from-top-1',
                'duration-200 ease-out',
              )}
            />
          </div>
        </NavigationMenu.Root>
      </div>
      <MobileNav
        cart={cart}
        categoryFeatured={categoryItems.filter((c) => c.featured)}
        categoryRest={categoryItems.filter((c) => !c.featured)}
        serviceFeatured={serviceFeatured}
        serviceRest={serviceRest}
      />
    </header>
  );
}

/**
 * Sign in / Account, next to the cart. Signing in is how a B2B customer gets
 * their prices (see ~/lib/b2b.ts), so it sits where the cart is, on every
 * viewport. `/account/login` starts the Shopify customer-account flow.
 */
function AccountLink({
  isLoggedIn,
  className,
  pill,
}: {
  isLoggedIn: boolean;
  className?: string;
  pill?: boolean;
}) {
  return (
    <Link
      to={isLoggedIn ? '/account' : '/account/login'}
      prefetch="intent"
      aria-label={isLoggedIn ? 'Account' : 'Sign in'}
      title={isLoggedIn ? 'Account' : 'Sign in'}
      className={cn(
        'press relative inline-flex items-center justify-center',
        pill
          ? 'size-11 rounded-sm bg-parchment text-ink hover:bg-tile'
          : 'size-11',
        className,
      )}
    >
      <UserRound className="size-5" strokeWidth={1.75} />
      {isLoggedIn && (
        <span
          aria-hidden
          className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-primary"
        />
      )}
    </Link>
  );
}

/** Slim near-black bar (desktop only): phone, hours, address, C-10 credential. */
function UtilityBar() {
  return (
    <div className="hidden bg-ink-black text-white md:block">
      <div className="container-page flex h-10 items-center justify-between gap-6 type-fine">
        <div className="flex min-w-0 items-center gap-6">
          <a
            href={CONTACT.phoneHref}
            className="inline-flex min-h-11 items-center whitespace-nowrap font-medium underline-offset-4 hover:underline"
          >
            {CONTACT.phoneDisplay}
          </a>
          <span className="whitespace-nowrap text-body-muted">
            {CONTACT.hoursDisplay}
          </span>
          <a
            href={CONTACT.mapHref}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden min-h-11 min-w-0 truncate py-3 text-body-muted underline-offset-4 hover:text-white hover:underline lg:block"
          >
            {CONTACT.addressFull}
          </a>
        </div>
        <span className="whitespace-nowrap">{CONTACT.licenseLine}</span>
      </div>
    </div>
  );
}

/**
 * Rendered under `NavigationMenu.Link asChild`, so it must forward both the ref
 * and the pointer/keyboard props Radix injects — otherwise the plain nav items
 * silently drop out of the menu's roving focus.
 */
const HeaderNavLink = forwardRef<
  HTMLAnchorElement,
  {to: string; children: React.ReactNode; className?: string}
>(function HeaderNavLink({to, children, className, ...rest}, ref) {
  return (
    <NavLink
      {...rest}
      ref={ref}
      to={to}
      prefetch="intent"
      className={({isActive}) =>
        cn(
          'min-h-11 min-w-11 justify-center type-caption font-medium text-ink underline-offset-4 hover:underline',
          'rounded-sm',
          // Same-page hash links resolve to pathname "/", so NavLink reports
          // them active on the homepage — only highlight real route targets.
          isActive && !to.includes('#') && 'underline',
          className,
        )
      }
    >
      {children}
    </NavLink>
  );
});

function MobileMenuToggle() {
  const {open} = useAside();
  return (
    <button
      type="button"
      className="press -mr-2 inline-flex size-11 items-center justify-center rounded-sm text-ink hover:bg-tile nav:hidden"
      onClick={() => open('mobile')}
      aria-label="Open menu"
      aria-haspopup="dialog"
    >
      <MenuIcon className="size-6" strokeWidth={1.75} />
    </button>
  );
}

/**
 * Full-screen dark mobile menu (Pencil "Header / Mobile — Menu Open" VMWan):
 * white logo + cart + close on top, a large nav list, and a quote CTA with
 * contact details pinned to the bottom. Driven by the shared `mobile` aside
 * state so the hamburger / close / nav links all toggle it.
 */
function MobileNav({
  cart,
  categoryFeatured,
  categoryRest,
  serviceFeatured,
  serviceRest,
}: Pick<HeaderProps, 'cart'> & {
  categoryFeatured: MegaItem[];
  categoryRest: MegaItem[];
  serviceFeatured: MegaItem[];
  serviceRest: MegaItem[];
}) {
  const {open} = useAside();
  const {dialog, expanded, close} = useShellDialog('mobile');

  useEffect(() => {
    if (!expanded) return;
    const desktop = window.matchMedia('(min-width: 72rem)');
    const onChange = () => {
      if (desktop.matches) close();
    };
    desktop.addEventListener('change', onChange);
    return () => desktop.removeEventListener('change', onChange);
  }, [expanded, close]);

  return (
    <dialog
      ref={dialog}
      tabIndex={-1}
      onCancel={close}
      aria-label="Menu"
      className="shell-dialog fixed inset-0 h-full max-h-none w-full max-w-none overflow-hidden bg-tile-deep p-0 text-white backdrop:bg-transparent"
    >
      <nav
        aria-label="Primary"
        className="flex h-full flex-col [&_:focus-visible]:outline-white"
      >
        <div className="flex h-14 shrink-0 items-center justify-between px-5">
          <Link
            to="/"
            onClick={close}
            aria-label="Home"
            className="inline-flex min-h-11 items-center"
          >
            <Logo className="h-5 brightness-0 invert" withLink={false} />
          </Link>
          <div className="flex items-center gap-1">
            <CartToggle
              cart={cart}
              onNavigate={close}
              className="size-11 text-white hover:text-white/80"
            />
            <button
              type="button"
              onClick={close}
              aria-label="Close menu"
              className="press -mr-2 inline-flex size-11 items-center justify-center rounded-sm text-white hover:bg-white/10"
            >
              <X className="size-6" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        <div className="flex flex-1 flex-col justify-between gap-8 overflow-y-auto overscroll-contain px-gutter pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4">
          <div className="flex flex-col">
            <MobileMegaSection
              label="Catalog"
              href="/collections"
              featured={categoryFeatured}
              rest={categoryRest}
              footerLabel="Browse all products"
              onNavigate={close}
            />
            <MobileMegaSection
              label="Services"
              href="/services"
              featured={serviceFeatured}
              rest={serviceRest}
              footerLabel="See all services"
              onNavigate={close}
            />

            {MOBILE_NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                prefetch="intent"
                onClick={close}
                className={({isActive}) =>
                  cn(
                    'py-3.5 type-display-sm text-white underline-offset-4 hover:underline',
                    isActive && !item.to.includes('#') && 'underline',
                  )
                }
              >
                {item.label}
                {item.to === '/visualizer' && (
                  <span className="ml-2 align-middle type-fine text-body-muted">
                    New
                  </span>
                )}
              </NavLink>
            ))}
          </div>

          <div className="flex shrink-0 flex-col gap-5">
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => open('quote')}
              className="press h-12 w-full rounded-sm bg-canvas text-base font-medium text-ink hover:bg-tile"
            >
              Request a Quote
            </button>
            <div className="flex flex-col gap-1">
              <a
                href={CONTACT.phoneHref}
                className="type-tagline inline-flex min-h-11 items-center text-white"
              >
                {CONTACT.phoneDisplay}
              </a>
              <div className="flex flex-col gap-1.5 type-caption text-body-muted">
                <span>{CONTACT.hoursDisplay}</span>
                <span>{CONTACT.addressFull}</span>
                <a
                  href={`mailto:${CONTACT.emailSales}`}
                  className="inline-flex min-h-11 items-center wrap-anywhere hover:text-white"
                >
                  {CONTACT.emailSales}
                </a>
              </div>
            </div>
          </div>
        </div>
      </nav>
    </dialog>
  );
}

function CartToggle({
  cart,
  className,
  pill,
  onNavigate,
}: Pick<HeaderProps, 'cart'> & {
  className?: string;
  pill?: boolean;
  /** Dismiss the mobile overlay — it would otherwise cover the cart page. */
  onNavigate?: () => void;
}) {
  // Resolve after hydration so both responsive badges stay in sync during
  // revalidation without suspending the navigation.
  const [resolved, setResolved] = useState<CartApiQueryFragment | null>(null);
  useEffect(() => {
    let current = true;
    void cart.then(
      (value) => {
        if (current) setResolved(value);
      },
      () => {
        if (current) setResolved(null);
      },
    );
    return () => {
      current = false;
    };
  }, [cart]);
  const optimistic = useOptimisticCart(resolved);
  return (
    <CartBadge
      count={optimistic?.totalQuantity ?? 0}
      className={className}
      pill={pill}
      onNavigate={onNavigate}
    />
  );
}

function CartBadge({
  count,
  className,
  pill,
  onNavigate,
}: {
  count: number;
  className?: string;
  pill?: boolean;
  onNavigate?: () => void;
}) {
  const {publish, shop, cart, prevCart} = useAnalytics();

  // A link, not a drawer trigger: the cart is a real page with its own URL, so
  // it should be openable in a new tab, shareable, and reachable without JS.
  return (
    <Link
      to="/cart"
      prefetch="intent"
      aria-live="polite"
      aria-atomic="true"
      aria-label={`Cart, ${count} item${count === 1 ? '' : 's'}`}
      className={cn(
        'press relative inline-flex items-center justify-center',
        pill
          ? 'size-11 rounded-sm bg-parchment text-ink hover:bg-tile'
          : 'size-11',
        className,
      )}
      onClick={() => {
        onNavigate?.();
        publish('cart_viewed', {
          cart,
          prevCart,
          shop,
          url: window.location.href || '',
        } as CartViewPayload);
      }}
    >
      <ShoppingBag className="size-5" strokeWidth={1.75} />
      {count > 0 && (
        <span
          key={count}
          className="absolute -right-0.5 -top-0.5 tabular-nums motion-safe:animate-enter inline-flex min-w-4 items-center justify-center rounded-full bg-primary px-1 type-fine font-medium leading-4 text-primary-foreground"
        >
          {count}
        </span>
      )}
    </Link>
  );
}
