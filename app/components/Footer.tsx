import {useId, useState} from 'react';
import {Link, useFetcher} from 'react-router';
import type {NavQuery} from 'storefrontapi.generated';
import {Minus, Plus} from 'lucide-react';
import {buildNav} from '~/lib/nav';
import {ALS_HANDLE} from '~/lib/als';
import {
  COMPANY_NAME,
  CONTACT,
  FOOTER_COMPANY,
  FOOTER_SERVICES,
  LEGAL_NAV,
  SOCIAL,
} from '~/lib/site';
import type {SubscribeResult} from '~/lib/home-forms';

const linkStyle =
  'press inline-flex min-h-11 min-w-11 items-center text-left text-ink-muted underline-offset-4 hover:text-ink hover:underline';

export function Footer({
  nav,
  isLoggedIn,
}: {
  nav: NavQuery;
  isLoggedIn: boolean;
}) {
  const categories = buildNav(nav);

  return (
    <footer
      id="contact"
      className="mt-auto border-t border-hairline bg-parchment text-ink"
    >
      <div className="container-page">
        <div className="grid grid-cols-1 gap-x-6 pt-7 pb-9 sm:grid-cols-3 sm:gap-y-8 sm:py-12 lg:grid-cols-[1fr_1fr_0.8fr_1.6fr] lg:py-16">
          <FooterColumn
            heading="Lighting"
            items={[
              {label: 'Shop all lighting', to: '/collections'},
              ...categories.map((cat) => ({label: cat.title, to: cat.url})),
              // The builder takes every card click; this keeps the PDP linked.
              {label: 'ALS linear system', to: `/products/${ALS_HANDLE}`},
            ]}
          />
          <FooterColumn heading="For professionals" items={FOOTER_SERVICES} />
          <FooterColumn
            heading="Company"
            items={[
              ...FOOTER_COMPANY,
              isLoggedIn
                ? {label: 'My account', to: '/account'}
                : {label: 'Sign in', to: '/account/login'},
            ]}
          />
          <section className="mt-7 min-w-0 max-w-md sm:col-span-full sm:mt-0 lg:col-span-1">
            <h2 className="type-body-strong">Lighting newsletter</h2>
            <p className="mt-3 type-caption text-ink-muted">
              See new fixtures and recent installations in your inbox.
            </p>
            <Subscription intent="newsletter" />
            <details className="mt-2 type-caption">
              <summary className="inline-flex min-h-11 cursor-pointer list-none items-center underline underline-offset-4 hover:text-ink-muted [&::-webkit-details-marker]:hidden">
                Refer a project
              </summary>
              <p className="text-ink-muted">
                Enter your email to request referral details.
              </p>
              <Subscription intent="referral" />
            </details>
          </section>
        </div>
        <address className="grid justify-items-center gap-x-6 border-y border-hairline py-4 type-caption not-italic md:grid-cols-[1fr_auto_1fr] md:items-center md:max-lg:text-fine">
          <a
            className={`${linkStyle} md:justify-self-start`}
            href={CONTACT.phoneHref}
          >
            {CONTACT.phoneDisplay}
          </a>
          <a
            className={`${linkStyle} max-w-full wrap-anywhere text-center`}
            href={`mailto:${CONTACT.emailSales}`}
          >
            {CONTACT.emailSales}
          </a>
          <a
            className={`${linkStyle} md:justify-self-end`}
            href={CONTACT.mapHref}
            target="_blank"
            rel="noopener noreferrer"
          >
            <span className="text-center md:text-right">
              {CONTACT.addressLine1},{' '}
              <span className="whitespace-nowrap">{CONTACT.addressLine2}</span>
            </span>
          </a>
        </address>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-6 type-caption text-ink-muted">
          <p className="w-full">{CONTACT.licenseDisclosure}</p>
          <div className="flex flex-wrap items-center gap-x-5">
            <span>
              © {new Date().getFullYear()} {COMPANY_NAME}
            </span>
            {LEGAL_NAV.map(({label, to}) => (
              <Link key={to} to={to} className={linkStyle}>
                {label}
              </Link>
            ))}
          </div>
          <nav
            aria-label="Social media"
            className="grid grid-cols-2 gap-x-5 min-[380px]:flex min-[380px]:flex-wrap"
          >
            {SOCIAL.map(({href, label}) => (
              <a
                key={href}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className={linkStyle}
              >
                {label}
              </a>
            ))}
          </nav>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({
  heading,
  items,
}: {
  heading: string;
  items: ReadonlyArray<{label: string; to: string}>;
}) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  return (
    <nav aria-label={heading}>
      <h2 className="type-body-strong">
        <span className="hidden sm:inline">{heading}</span>
        <button
          type="button"
          className="press flex min-h-12 w-full items-center justify-between sm:hidden"
          aria-expanded={expanded}
          aria-controls={id}
          onClick={() => setExpanded(!expanded)}
        >
          {heading}
          {expanded ? (
            <Minus className="size-4" />
          ) : (
            <Plus className="size-4" />
          )}
        </button>
      </h2>
      <ul
        id={id}
        className={`type-caption sm:mt-3 sm:block ${expanded ? 'pb-3 sm:pb-0 motion-safe:animate-enter' : 'hidden'}`}
      >
        {items.map(({label, to}) => (
          <li key={to}>
            <Link to={to} prefetch="intent" className={linkStyle}>
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Both forms use the existing action. The referral lead requests program details. */
export function Subscription({
  intent,
  id = 'footer',
}: {
  intent: SubscribeResult['intent'];
  /** Prefix for element ids — unique per form on the page. */
  id?: string;
}) {
  const fetcher = useFetcher<SubscribeResult>();
  const referral = intent === 'referral';
  const submitting = fetcher.state !== 'idle';
  const data = fetcher.data;
  const [edited, setEdited] = useState(false);
  const error = !submitting && !edited && data?.error;

  if (data?.ok) {
    return (
      <p role="status" className="mt-4 type-caption motion-safe:animate-enter">
        {referral
          ? 'Thanks. We received your request for referral details.'
          : 'Thanks for subscribing.'}
      </p>
    );
  }

  return (
    <fetcher.Form
      method="post"
      action="/api/subscribe"
      className="mt-4"
      onSubmit={() => setEdited(false)}
      aria-busy={submitting}
    >
      <input type="hidden" name="intent" value={intent} />
      <div className="flex items-stretch gap-2 max-[362px]:flex-col">
        <label htmlFor={`${id}-${intent}`} className="sr-only">
          {referral ? 'Email for referral details' : 'Email for the newsletter'}
        </label>
        <input
          id={`${id}-${intent}`}
          name="email"
          type="email"
          autoComplete="email"
          placeholder="Email address"
          required
          readOnly={submitting}
          onChange={() => setEdited(true)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error-${intent}` : undefined}
          className="min-h-11 min-w-0 flex-1 rounded-sm border border-input bg-canvas px-3 type-body placeholder:text-ink-subtle"
        />
        <button
          type="submit"
          disabled={submitting}
          aria-live="polite"
          className="button-primary px-4 sm:px-4"
        >
          {submitting ? 'Sending…' : referral ? 'Request details' : 'Subscribe'}
        </button>
      </div>
      {error && (
        <p
          role="alert"
          id={`${id}-error-${intent}`}
          className="mt-2 type-caption text-destructive"
        >
          {error}
        </p>
      )}
    </fetcher.Form>
  );
}
