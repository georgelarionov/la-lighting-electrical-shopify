import {Link, useSearchParams} from 'react-router';
import type {Route} from './+types/services._index';
import {seo} from '~/lib/seo';
import {QuoteButton} from '~/components/QuoteButton';
import {ServiceCard} from '~/components/ServiceCard';
import {ServiceSteps} from '~/components/ServiceSteps';
import {
  SERVICES,
  SERVICE_TABS,
  PRICE_FOOTNOTE,
  type SvcCat,
} from '~/lib/services-catalog';
import {COMPANY_NAME, CONTACT} from '~/lib/site';
import {useSectionEnter} from '~/lib/useSectionEnter';
import exterior from '~/assets/resort-2.jpg?url';
import interior from '~/assets/resort-3.jpg?url';
import {responsive} from '~/lib/utils';

export const meta: Route.MetaFunction = ({location}) => {
  return seo({
    title: `Electrical Services in Los Angeles | ${COMPANY_NAME}`,
    description:
      'Residential and commercial electrical services in Los Angeles County — panel upgrades, EV chargers, wiring, lighting and repairs, with starting prices.',
    url: location.pathname,
  });
};

function EstimateActions() {
  return (
    <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2">
      <QuoteButton className="button-primary">Get a free estimate</QuoteButton>
      <a href={CONTACT.phoneHref} className="link-line">
        Call {CONTACT.phoneDisplay}
      </a>
    </div>
  );
}

export default function ServicesAll() {
  const page = useSectionEnter();
  const [params, setParams] = useSearchParams();
  const tab =
    SERVICE_TABS.find(({id}) => id === params.get('category'))?.id ?? 'All';
  function setTab(id: 'All' | SvcCat) {
    const next = new URLSearchParams(params);
    if (id === 'All') next.delete('category');
    else next.set('category', id);
    setParams(next, {preventScrollReset: true, replace: true});
  }
  const list = tab === 'All' ? SERVICES : SERVICES.filter((s) => s.cat === tab);
  return (
    <div ref={page}>
      <section className="container-page grid items-center gap-6 pt-8 md:grid-cols-2 md:gap-gutter md:pt-12">
        <div>
          <h1 className="type-display max-w-[18ch]">
            Electrical services in Los Angeles
          </h1>
          <p className="type-body mt-4 max-w-[50ch] text-ink-subtle">
            Our licensed C-10 electricians install lighting, upgrade panels and
            repair wiring for homes and businesses across Los Angeles County.
          </p>
          <EstimateActions />
        </div>
        <div className="media-frame">
          <img
            {...responsive(exterior)}
            sizes="(min-width: 768px) 50vw, 100vw"
            alt="Linear lighting above the outdoor walkway at The Resort in Playa Vista"
            width={1600}
            height={900}
            fetchPriority="high"
            className="aspect-video w-full object-cover"
          />
        </div>
      </section>

      <section className="container-page section-y">
        <h2 className="sr-only">Browse services</h2>
        <div
          role="group"
          aria-label="Filter by service"
          className="flex flex-wrap items-center gap-x-4 border-b border-hairline sm:gap-x-8"
        >
          {SERVICE_TABS.map(({id, label}) => (
            <button
              key={id}
              type="button"
              aria-pressed={tab === id}
              onClick={() => setTab(id)}
              className="press type-caption-strong min-h-11 min-w-11 border-b border-transparent text-ink-muted hover:text-ink aria-pressed:border-ink aria-pressed:text-ink sm:min-h-12 sm:text-body"
            >
              <span className="sm:hidden">{id}</span>
              <span className="hidden sm:inline">{label}</span>
            </button>
          ))}
        </div>
        <p role="status" className="sr-only">
          {list.length} services
        </p>
        <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-9 md:grid-cols-3 md:gap-x-6 md:gap-y-12 lg:grid-cols-4">
          {list.map((service) => (
            <li key={service.id} className="min-w-0">
              <ServiceCard service={service} />
            </li>
          ))}
        </ul>
        <p className="type-caption mt-8 text-ink-muted">{PRICE_FOOTNOTE}</p>
      </section>

      <ServiceSteps />

      <section className="container-page section-y grid items-center gap-6 md:grid-cols-2 md:gap-gutter">
        <div className="media-frame">
          <img
            {...responsive(interior)}
            sizes="(min-width: 768px) 50vw, 100vw"
            alt="New linear lighting over the gym and stairwell in Playa Vista"
            loading="lazy"
            width={1600}
            height={900}
            className="aspect-video w-full object-cover"
          />
        </div>
        <div>
          <h2 className="type-display-sm">The Resort in Playa Vista</h2>
          <p className="type-body mt-3 max-w-[48ch] text-ink-subtle">
            Our team mapped the light levels, designed a new layout and replaced
            the existing fixtures with our modular linear system.
          </p>
          <Link
            to="/projects/the-resort-playa-vista"
            prefetch="intent"
            className="link-line mt-2"
          >
            View the installation
          </Link>
        </div>
      </section>

      <section className="container-page pb-section">
        <div className="flex flex-wrap items-center justify-between gap-x-8 border-t border-hairline pt-8">
          <div>
            <h2 className="type-display-sm">Tell us about your project</h2>
            <p className="type-body mt-3 max-w-[48ch] text-ink-subtle">
              Share the job location and what you need. We’ll send a written
              estimate.
            </p>
          </div>
          <EstimateActions />
        </div>
      </section>
    </div>
  );
}
