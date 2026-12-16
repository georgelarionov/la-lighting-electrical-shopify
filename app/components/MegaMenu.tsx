import {useRef} from 'react';
import {Link} from 'react-router';
import {ChevronDown} from 'lucide-react';
import {NavigationMenu} from 'radix-ui';
import {cn} from '~/lib/utils';

export type MegaItem = {
  key: string;
  title: string;
  blurb: string;
  url: string;
  /** Category or service photo. */
  thumb?: React.ReactNode;
};

/**
 * One mega-menu panel — used by both Catalog and Services.
 *
 * Same shape for both on purpose: a nav where one panel leads with pictures and
 * the other with a list would read as two different menus glued into one bar.
 * A few flagship items get image cards, everything else is a compact list, and
 * a full-width row closes the panel.
 *
 * The trigger is a real link (`href`), not just a disclosure button: hovering
 * opens the panel, clicking goes to the section's own index page. Radix carries
 * the parts that are easy to get subtly wrong by hand — hover intent, roving
 * focus, Escape, focus return.
 *
 * Placement note: Radix wraps the *List* in its own position:relative div, so a
 * panel positioned from inside an Item could only ever be as wide as the nav
 * links. Sizing therefore lives on the Viewport in `Header.tsx`, which Radix
 * renders this content into.
 */
export function MegaMenuItem({
  label,
  href,
  onOpen,
  featuredHeading,
  featured,
  restHeading,
  rest,
  footerLabel,
  footerHref,
  aside,
  wideRest,
}: {
  label: string;
  href: string;
  onOpen: (value: string) => void;
  featuredHeading: string;
  featured: MegaItem[];
  restHeading: string;
  rest: MegaItem[];
  footerLabel: string;
  footerHref: string;
  /** Right-hand closing note — a secondary link, not a decorated banner. */
  aside?: React.ReactNode;
  /** Two-column compact list, for a long `rest` (Services has 13). */
  wideRest?: boolean;
}) {
  const content = useRef<HTMLDivElement>(null);
  return (
    <NavigationMenu.Item value={href}>
      <NavigationMenu.Trigger asChild>
        <Link
          to={href}
          prefetch="intent"
          onKeyDown={(event) => {
            // Enter follows the link. Radix handles ArrowDown only once the
            // panel is open, so also provide a way in from a closed trigger.
            if (
              event.key !== 'ArrowDown' ||
              event.currentTarget.getAttribute('aria-expanded') === 'true'
            )
              return;
            event.preventDefault();
            onOpen(href);
            requestAnimationFrame(() =>
              content.current?.querySelector<HTMLElement>('a[href]')?.focus(),
            );
          }}
          className={cn(
            'group inline-flex min-h-11 items-center gap-1 type-caption font-medium text-ink',
            'underline-offset-4 hover:underline data-[state=open]:underline',
            'rounded-sm',
          )}
        >
          {label}
          <ChevronDown
            className="size-3.5 motion-safe:transition-transform duration-200 ease-out group-data-[state=open]:rotate-180"
            strokeWidth={2}
          />
        </Link>
      </NavigationMenu.Trigger>

      <NavigationMenu.Content ref={content}>
        <div
          className={cn(
            'container-page grid gap-x-12 gap-y-8 py-8',
            rest.length > 0 &&
              (wideRest
                ? 'lg:grid-cols-[1fr_31rem] xl:grid-cols-[1fr_34rem]'
                : 'lg:grid-cols-[1fr_17rem]'),
          )}
        >
          <div>
            <PanelHeading>{featuredHeading}</PanelHeading>
            <ul className="mt-5 grid list-none grid-cols-3 gap-6">
              {featured.map((item) => (
                <li key={item.key}>
                  <PanelLink to={item.url} className="group block">
                    <div className="media-frame aspect-8/5 bg-tile">
                      <div className="size-full motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out motion-safe:group-hover:scale-105 motion-safe:group-focus-visible:scale-105 motion-safe:group-active:scale-98">
                        {item.thumb ?? <ThumbFallback title={item.title} />}
                      </div>
                    </div>
                    <p className="mt-3 type-body-strong text-ink underline-offset-4 group-hover:underline">
                      {item.title}
                    </p>
                    <p className="mt-1 type-caption text-ink-subtle">
                      {item.blurb}
                    </p>
                  </PanelLink>
                </li>
              ))}
            </ul>
          </div>

          {rest.length > 0 && (
            <div className="lg:border-l lg:border-hairline lg:pl-12">
              <PanelHeading>{restHeading}</PanelHeading>
              {/* No rules between rows: the divider sat directly under the item
                you were pointing at, so hovering read as the link sprouting an
                underline. Spacing separates them just as well. */}
              <ul
                className={cn(
                  'mt-4 grid list-none grid-cols-2 gap-x-8 gap-y-1',
                  !wideRest && 'lg:grid-cols-1',
                )}
              >
                {rest.map((item) => (
                  <li key={item.key}>
                    <PanelLink
                      to={item.url}
                      className="group flex min-h-11 flex-col justify-center py-1.5"
                    >
                      <span className="type-caption font-medium text-ink underline-offset-4 group-hover:underline">
                        {item.title}
                      </span>
                      {item.blurb ? (
                        <span className="mt-0.5 block type-fine text-ink-subtle">
                          {item.blurb}
                        </span>
                      ) : null}
                    </PanelLink>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Full-width closing row. Stacked under the right column instead, it
            made that column outrun the left and left a band of dead space
            across the bottom of the panel. */}
        <div className="container-page flex flex-wrap items-center justify-between gap-x-10 gap-y-4 border-t border-hairline py-3">
          <PanelLink to={footerHref} className="link-line">
            {footerLabel}
          </PanelLink>
          {aside}
        </div>
      </NavigationMenu.Content>
    </NavigationMenu.Item>
  );
}

/**
 * The same panel on mobile, as an in-place accordion inside the burger.
 *
 * Put the index link first so a phone visitor can open it without scrolling
 * past the entire service directory. Native details handles keyboard input.
 */
export function MobileMegaSection({
  label,
  href,
  featured,
  rest,
  footerLabel,
  onNavigate,
}: {
  label: string;
  href: string;
  featured: MegaItem[];
  rest: MegaItem[];
  footerLabel: string;
  onNavigate: () => void;
}) {
  return (
    <details className="group border-b border-white/12">
      <summary className="flex cursor-pointer list-none items-center justify-between py-3.5 type-display-sm text-white [&::-webkit-details-marker]:hidden">
        {label}
        <ChevronDown
          className="size-6 shrink-0 text-white/60 motion-safe:transition-transform duration-200 ease-out group-open:rotate-180"
          strokeWidth={1.75}
        />
      </summary>

      <ul className="list-none pb-4 motion-safe:animate-enter">
        <li>
          <Link
            to={href}
            prefetch="intent"
            onClick={onNavigate}
            className="flex min-h-11 items-center border-t border-white/8 py-3 type-body-strong text-white underline underline-offset-4"
          >
            {footerLabel}
          </Link>
        </li>
        {featured.map((item) => (
          <li key={item.key}>
            <Link
              to={item.url}
              prefetch="intent"
              onClick={onNavigate}
              className="flex items-center gap-3.5 active:opacity-75 border-t border-white/8 py-3"
            >
              <span className="relative size-16 shrink-0 overflow-hidden rounded-sm bg-tile">
                {item.thumb}
              </span>
              <span className="min-w-0">
                <span className="block type-body font-medium text-white">
                  {item.title}
                </span>
                {item.blurb ? (
                  <span className="mt-0.5 hidden type-caption text-body-muted sm:block">
                    {item.blurb}
                  </span>
                ) : null}
              </span>
            </Link>
          </li>
        ))}

        {rest.map((item) => (
          <li key={item.key}>
            <Link
              to={item.url}
              prefetch="intent"
              onClick={onNavigate}
              className="block active:opacity-75 border-t border-white/8 py-3 type-body font-medium text-white"
            >
              {item.title}
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}

/**
 * Some categories have no photo yet — several products are still drafts without
 * imagery. A quiet monogram beats a broken frame or an empty grey box.
 */
function ThumbFallback({title}: {title: string}) {
  const initials = title
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('');
  return (
    <div
      className="absolute inset-0 flex items-center justify-center bg-parchment"
      aria-hidden
    >
      <span className="type-display-sm text-ink-subtle">{initials}</span>
    </div>
  );
}

function PanelHeading({children}: {children: React.ReactNode}) {
  return <h2 className="type-caption-strong text-ink-subtle">{children}</h2>;
}

/**
 * Radix owns the panel's focus and dismiss behaviour, so every in-panel link
 * goes through `NavigationMenu.Link` — that is what closes the menu on select
 * and returns focus to the trigger.
 */
export function PanelLink({
  to,
  className,
  children,
}: {
  to: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <NavigationMenu.Link asChild>
      <Link to={to} prefetch="intent" className={cn('rounded-sm', className)}>
        {children}
      </Link>
    </NavigationMenu.Link>
  );
}
