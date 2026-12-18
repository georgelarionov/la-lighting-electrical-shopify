import {useState} from 'react';
import {Link, redirect, useLoaderData} from 'react-router';
import type {Route} from './+types/services.$handle';
import {absUrl, breadcrumbLd, ORG_ID, seo, SITE_URL} from '~/lib/seo';
import {ServiceCard} from '~/components/ServiceCard';
import {ServiceSteps} from '~/components/ServiceSteps';
import {useSectionEnter} from '~/lib/useSectionEnter';
import {Check, ChevronDown, ChevronLeft, ChevronRight} from 'lucide-react';
import {QuoteButton} from '~/components/QuoteButton';
import {
  getServiceEntry,
  SERVICE_REDIRECTS,
  PRICE_FOOTNOTE,
  priceLabel,
  type ServiceEntry,
  type ServiceDetail,
} from '~/lib/services-catalog';
import {COMPANY_NAME, CONTACT} from '~/lib/site';
import linear from '~/assets/mp/svc-linear.jpg?url';
import track from '~/assets/mp/svc-track.jpg?url';
import hospitality from '~/assets/project-6.jpg?url';
import residential from '~/assets/mp/svc-design-hero.jpg?url';
import gallery from '~/assets/mp/svc-museum.jpg?url';
import {responsive} from '~/lib/utils';

export const meta: Route.MetaFunction = ({data, location}) => {
  if (!data?.service)
    return seo({title: `Services | ${COMPANY_NAME}`, url: location.pathname});
  const {id, name, blurb, price, img} = data.service;
  const path = `/services/${id}`;
  const title = `${name} in Los Angeles`;
  // As much as fits a search snippet (~160 characters).
  const description = [
    price && `${priceLabel(price)}.`,
    'Licensed C-10 electricians in Los Angeles County.',
  ].reduce<string>(
    (text, next) =>
      next && `${text} ${next}`.length <= 160 ? `${text} ${next}` : text,
    blurb,
  );
  return [
    ...seo({
      title: `${title} | ${COMPANY_NAME}`,
      description,
      url: location.pathname,
      image: absUrl(img),
      preload: {src: img, sizes: '(min-width: 768px) 50vw, 100vw'},
    }),
    {
      'script:ld+json': {
        '@context': 'https://schema.org',
        '@graph': [
          breadcrumbLd([
            {name: 'Services', path: '/services'},
            {name, path},
          ]),
          {
            '@type': 'Service',
            name: title,
            serviceType: name,
            description: blurb,
            url: `${SITE_URL}${path}`,
            image: absUrl(img),
            provider: {'@id': ORG_ID},
            areaServed: {
              '@type': 'AdministrativeArea',
              name: 'Los Angeles County',
            },
            ...(typeof price === 'object'
              ? {
                  offers: {
                    '@type': 'Offer',
                    priceSpecification: {
                      '@type': 'PriceSpecification',
                      minPrice: price.from,
                      priceCurrency: 'USD',
                      ...(price.unit ? {unitText: price.unit} : {}),
                    },
                  },
                }
              : {}),
          },
        ],
      },
    },
  ];
};

export async function loader({params}: Route.LoaderArgs) {
  const handle = params.handle ?? '';
  // Retired handles (track/linear, the old 6-service set) keep their links alive.
  if (Object.hasOwn(SERVICE_REDIRECTS, handle)) {
    throw redirect(SERVICE_REDIRECTS[handle], 301);
  }
  const service = getServiceEntry(handle);
  if (!service) throw new Response('Service not found', {status: 404});
  return {service};
}

const DESIGN_RELATED = [
  'recessed-lighting',
  'architectural-led-lighting',
  'commercial-lighting',
];
const DESIGN_FAQS = [
  {
    q: 'What’s included in my lighting plan?',
    a: 'You’ll receive a light-level map, fixture schedule and mounting dimensions. We also review dimming controls and check the layout against Title 24 requirements.',
  },
  {
    q: 'Is the plan free?',
    a: 'Yes, the plan is free when we supply or install the fixtures.',
  },
  {
    q: 'What do you need from me?',
    a: 'Send a floor plan or a few photos, the ceiling height and how you use the space.',
  },
  {
    q: 'How long does it take?',
    a: 'Most plans take a few business days. For larger projects, we agree on a schedule with you first.',
  },
  {
    q: 'Do I have to buy from you?',
    a: 'You can review the plan and quote before you decide.',
  },
  {
    q: 'Can you match an existing fixture?',
    a: 'Send us the model number so we can check whether it fits the layout.',
  },
];

export default function ServiceRoute() {
  const {service} = useLoaderData<typeof loader>();
  return <ServicePage key={service.id} service={service} />;
}

function ServicePage({service}: {service: ServiceEntry}) {
  const page = useSectionEnter();
  const {detail, price} = service;
  const quote = {
    productTitle: service.name,
    quantity: 1,
    path: `/services/${service.id}`,
    kind: 'service' as const,
  };
  const related = (detail?.related ?? DESIGN_RELATED)
    .map(getServiceEntry)
    .filter((s): s is ServiceEntry => Boolean(s));

  return (
    <div ref={page}>
      <nav
        className="container-page flex flex-wrap items-center gap-x-3 pt-3 type-caption text-ink-muted"
        aria-label="Breadcrumb"
      >
        <Link
          to="/"
          className="inline-flex min-h-11 min-w-11 items-center underline-offset-4 hover:underline"
        >
          Home
        </Link>
        <span aria-hidden>/</span>
        <Link
          to="/services"
          className="inline-flex min-h-11 min-w-11 items-center underline-offset-4 hover:underline"
        >
          Services
        </Link>
        <span aria-hidden className="hidden sm:inline">
          /
        </span>
        <span aria-current="page" className="hidden sm:inline">
          {service.name}
        </span>
      </nav>
      <section className="container-page grid items-center gap-6 pt-3 pb-section md:grid-cols-2 md:gap-gutter md:pt-6">
        <div>
          <h1 className="type-display">{service.name} in Los Angeles</h1>
          <p className="type-body mt-4 max-w-[56ch] text-ink-subtle">
            {detail?.lead ??
              'Send us a floor plan or photos. We’ll map the light levels in your room and send a layout, fixture list and quote.'}
          </p>
          {price && (
            <div className="mt-6">
              <p className="type-tagline tabular-nums">{priceLabel(price)}</p>
              {typeof price === 'object' && price.note && (
                <p className="type-caption mt-1 text-ink-muted">{price.note}</p>
              )}
            </div>
          )}
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2">
            {detail ? (
              <>
                <QuoteButton context={quote} className="button-primary">
                  Get a free estimate
                </QuoteButton>
                <a href={CONTACT.phoneHref} className="link-line">
                  Call {CONTACT.phoneDisplay}
                </a>
              </>
            ) : (
              <>
                <Link
                  to="/lighting-calculator"
                  prefetch="intent"
                  className="button-primary"
                >
                  Start my free plan
                </Link>
                <a href="#process" className="link-line">
                  See how it works
                </a>
              </>
            )}
          </div>
        </div>
        <div className="media-frame aspect-4/3 w-full bg-tile md:max-h-[60svh]">
          <img
            {...responsive(service.img)}
            sizes="(min-width: 768px) 50vw, 100vw"
            alt={service.name}
            width={1280}
            height={853}
            fetchPriority="high"
            className="size-full object-cover"
          />
        </div>
      </section>

      {detail ? (
        <>
          <section className="container-page border-t border-hairline section-y">
            <div className="grid gap-x-gutter gap-y-8 md:grid-cols-2">
              <div>
                <h2 className="type-tagline">What’s included</h2>
                <ul className="mt-5 space-y-3">
                  {detail.includes.map((item) => (
                    <li
                      key={item}
                      className="type-body flex items-start gap-3 text-ink-subtle"
                    >
                      <Check aria-hidden className="mt-1 size-4 shrink-0" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h2 className="type-tagline">When to call us</h2>
                <ul className="type-body mt-5 list-disc space-y-3 pl-5 text-ink-subtle marker:text-ink-muted">
                  {detail.signs.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
            <details className="group mt-5">
              <summary className="type-caption-strong inline-flex min-h-11 list-none items-center gap-2 underline-offset-4 hover:underline [&::-webkit-details-marker]:hidden">
                More about this service
                <ChevronDown
                  aria-hidden
                  className="size-4 group-open:rotate-180 motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out"
                />
              </summary>
              <div className="grid gap-x-gutter gap-y-4 pt-3 motion-safe:animate-enter md:grid-cols-2">
                {detail.overview.map((text) => (
                  <p
                    key={text}
                    className="type-body max-w-prose text-ink-subtle"
                  >
                    {text}
                  </p>
                ))}
              </div>
            </details>
          </section>
          <section className="container-page grid gap-x-gutter gap-y-6 pb-section md:grid-cols-2">
            <div>
              <h2 className="type-display-sm">What affects the price?</h2>
              <p className="type-body mt-4 max-w-[46ch] text-ink-subtle">
                {price
                  ? PRICE_FOOTNOTE
                  : 'Tell us about the job and where it is. We’ll send you a written estimate.'}
              </p>
              <QuoteButton context={quote} className="link-line mt-2">
                Get a free estimate
              </QuoteButton>
            </div>
            <ul className="type-body divide-y divide-hairline border-y border-hairline text-ink-subtle">
              {detail.factors.map((item) => (
                <li key={item} className="py-3">
                  {item}
                </li>
              ))}
            </ul>
          </section>
          <ServiceSteps />
        </>
      ) : (
        <LightingDesign />
      )}

      <ServiceQuestions faqs={detail?.faqs ?? DESIGN_FAQS} />

      <section className="container-page pb-section">
        <h2 className="type-display-sm">Related services</h2>
        <ul className="mt-6 grid gap-4 sm:grid-cols-3 sm:gap-6">
          {related.map((item) => (
            <li key={item.id}>
              <ServiceCard service={item} related />
            </li>
          ))}
        </ul>
      </section>

      <section className="container-page pb-section">
        <div className="flex flex-wrap items-center justify-between gap-6 border-t border-hairline pt-8">
          <h2 className="type-display-sm">
            {detail
              ? 'Tell us about your project'
              : 'Get a lighting plan for your space'}
          </h2>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            {detail ? (
              <QuoteButton context={quote} className="button-primary">
                Get a free estimate
              </QuoteButton>
            ) : (
              <Link
                to="/lighting-calculator"
                prefetch="intent"
                className="button-primary"
              >
                Start my free plan
              </Link>
            )}
            <a href={CONTACT.phoneHref} className="link-line">
              Call {CONTACT.phoneDisplay}
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}

function ServiceQuestions({faqs}: {faqs: ServiceDetail['faqs']}) {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section>
      <div className="container-page section-y grid items-start gap-x-gutter gap-y-6 md:grid-cols-[1fr_1.5fr]">
        <h2 className="type-display-sm">Common questions</h2>
        <div className="divide-y divide-hairline border-y border-hairline">
          {faqs.map(({q, a}, i) => (
            <div key={q}>
              <h3>
                <button
                  type="button"
                  onClick={() => setOpen(open === i ? null : i)}
                  aria-expanded={open === i}
                  aria-controls={`service-answer-${i}`}
                  className="group type-body-strong flex w-full items-center justify-between gap-4 py-4 text-left underline-offset-4 hover:underline"
                >
                  {q}
                  <ChevronDown
                    aria-hidden
                    className="size-5 shrink-0 text-ink-subtle group-aria-expanded:rotate-180 motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out"
                  />
                </button>
              </h3>
              <p
                id={`service-answer-${i}`}
                hidden={open !== i}
                className="type-body max-w-prose pr-8 pb-5 text-ink-subtle motion-safe:animate-enter"
              >
                {a}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const DESIGN_STEPS = [
  {
    title: 'Share your space',
    body: 'Send a floor plan or a few photos. Tell us the ceiling height and how you use the room.',
  },
  {
    title: 'Review light levels',
    body: 'We model the room and test fixture spacing, beam angles and dimming options against the light levels you need.',
  },
  {
    title: 'Check the layout',
    body: 'You receive a light-level map, mounting dimensions and a fixture list with the models, finishes and quantities.',
  },
  {
    title: 'Review your quote',
    body: 'The quote covers fixtures and optional installation. The plan is free when we supply or install the fixtures.',
  },
  {
    title: 'Schedule installation',
    body: 'Choose installation by our licensed C-10 electricians or share the layout with your installer.',
  },
];

const APPLICATIONS = [
  {
    id: 'Office',
    img: linear,
    body: 'Place linear fixtures above work areas and check screens for glare.',
  },
  {
    id: 'Retail',
    img: track,
    body: 'Aim track lighting at displays and keep aisles evenly lit.',
  },
  {
    id: 'Hospitality',
    img: hospitality,
    body: 'Plan separate lighting controls for dining and service areas.',
  },
  {
    id: 'Residential',
    img: residential,
    body: 'Choose fixture locations room by room, from kitchen counters to reading areas.',
  },
  {
    id: 'Gallery',
    img: gallery,
    body: 'Plan beam angles around the artwork and check light levels on each wall.',
  },
];

function LightingDesign() {
  const [step, setStep] = useState(0);
  const [app, setApp] = useState(0);
  return (
    <>
      <section id="process" className="bg-parchment">
        <div className="container-page section-y">
          <h2 className="type-display-sm">How we plan your lighting</h2>
          <div className="mt-6 grid gap-x-gutter gap-y-6 md:grid-cols-2">
            <div role="group" aria-label="Design steps">
              {DESIGN_STEPS.map(({title}, i) => (
                <button
                  type="button"
                  key={title}
                  aria-pressed={step === i}
                  onClick={() => setStep(i)}
                  className="type-body flex min-h-11 w-full items-center gap-4 border-b border-hairline py-3 text-left text-ink-muted hover:text-ink aria-pressed:border-ink aria-pressed:text-ink"
                >
                  <span className="type-caption tabular-nums">0{i + 1}</span>
                  {title}
                </button>
              ))}
            </div>
            <div className="self-center">
              <div aria-live="polite" aria-atomic>
                <div key={step} className="motion-safe:animate-enter">
                  <h3 className="type-tagline">{DESIGN_STEPS[step].title}</h3>
                  <p className="type-body mt-3 max-w-[48ch] text-ink-subtle">
                    {DESIGN_STEPS[step].body}
                  </p>
                </div>
              </div>
              <div className="mt-6 flex items-center gap-3">
                <button
                  type="button"
                  aria-label="Previous step"
                  disabled={step === 0}
                  className="button-secondary size-11 p-0"
                  onClick={() => setStep(step - 1)}
                >
                  <ChevronLeft aria-hidden size={18} />
                </button>
                <button
                  type="button"
                  aria-label="Next step"
                  disabled={step === DESIGN_STEPS.length - 1}
                  className="button-secondary size-11 p-0"
                  onClick={() => setStep(step + 1)}
                >
                  <ChevronRight aria-hidden size={18} />
                </button>
                <span className="type-caption tabular-nums text-ink-muted">
                  Step {step + 1} of {DESIGN_STEPS.length}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>
      <section className="container-page section-y grid items-center gap-x-gutter gap-y-6 md:grid-cols-2">
        <div>
          <h2 className="type-display-sm">Lighting by space</h2>
          <div
            className="mt-4 flex flex-wrap gap-x-5"
            role="group"
            aria-label="Space"
          >
            {APPLICATIONS.map(({id}, i) => (
              <button
                key={id}
                type="button"
                aria-pressed={app === i}
                onClick={() => setApp(i)}
                className="press type-caption-strong min-h-11 border-b border-transparent text-ink-muted hover:text-ink aria-pressed:border-ink aria-pressed:text-ink"
              >
                {id}
              </button>
            ))}
          </div>
          <p
            aria-live="polite"
            className="type-body mt-5 max-w-[48ch] text-ink-subtle"
          >
            {APPLICATIONS[app].body}
          </p>
        </div>
        <div className="media-frame aspect-3/2 bg-tile">
          <img
            key={app}
            {...responsive(APPLICATIONS[app].img)}
            sizes="(min-width: 768px) 50vw, 100vw"
            alt=""
            loading="lazy"
            className="size-full object-cover motion-safe:animate-enter"
          />
        </div>
      </section>
    </>
  );
}
