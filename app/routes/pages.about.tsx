import {Link} from 'react-router';
import type {Route} from './+types/pages.about';
import {seo} from '~/lib/seo';
import {COMPANY_NAME, CONTACT} from '~/lib/site';
import {ALS_HANDLE} from '~/lib/als';
import {QuoteButton} from '~/components/QuoteButton';
import {Reveal} from '~/components/Reveal';
import russ from '~/assets/russ-oshkin.jpg?url';
import gym from '~/assets/resort-4.jpg?url';
import walkway from '~/assets/resort-6.jpg?url';
import {responsive} from '~/lib/utils';

export const meta: Route.MetaFunction = ({location}) =>
  seo({
    title: `About | ${COMPANY_NAME}`,
    description:
      'Meet Russ Oshkin and the Los Angeles team that designs lighting plans, supplies LED fixtures and installs them.',
    url: location.pathname,
  });

export default function About() {
  return (
    <>
      <div className="container-page section-y grid items-center gap-8 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <h1 className="type-display">{COMPANY_NAME}</h1>
          <p className="type-lead mt-5 max-w-[48ch] text-ink-muted">
            Our Gardena team plans lighting, supplies LED fixtures and installs
            them across Los Angeles. We’re C‑10 licensed and fully insured.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2">
            <QuoteButton className="button-primary">
              Request a quote
            </QuoteButton>
            <a href={CONTACT.phoneHref} className="link-line">
              {CONTACT.phoneDisplay}
            </a>
          </div>
        </div>
        <div className="media-frame lg:col-span-7">
          <img
            {...responsive(gym)}
            sizes="(min-width: 768px) 50vw, 100vw"
            alt="Two lines of suspended lighting over the fitness center at The Resort in Playa Vista"
            width={1600}
            height={900}
            fetchPriority="high"
            className="aspect-video w-full object-cover lg:aspect-[3/2]"
          />
        </div>
      </div>

      <section className="bg-parchment">
        <Reveal className="container-page section-y grid items-center gap-7 md:grid-cols-12 md:gap-10">
          <div className="media-frame max-md:max-w-68 md:col-span-4 md:col-start-2">
            <img
              src={russ}
              alt="Russ Oshkin at a job site"
              width={900}
              height={1134}
              loading="lazy"
              className="w-full"
            />
          </div>
          <div className="md:col-span-6 md:col-start-7">
            <h2 className="type-display-sm">Meet Russ Oshkin</h2>
            <p className="type-body mt-4 max-w-[54ch] text-ink-muted">
              Russ owns Los Angeles Lighting &amp; Electrical and leads our
              electricians. Our team has completed more than 1,000
              installations.
            </p>
            <Link to="/team/russ-oshkin" className="link-line mt-3">
              Read Russ’s story
            </Link>
          </div>
        </Reveal>
      </section>

      <Reveal
        as="section"
        className="container-page section-y grid items-center gap-7 lg:grid-cols-12 lg:gap-12"
      >
        <div className="lg:col-span-5">
          <h2 className="type-display-sm">The Resort, Playa Vista</h2>
          <p className="type-body mt-4 max-w-prose text-ink-muted">
            At The Resort, our team replaced a custom lighting system with
            modular ALS pendants. Straight sections and connectors let us follow
            the walkways and turn corners above the fitness center.
          </p>
          <Link
            className="link-line mt-3"
            to="/projects/the-resort-playa-vista"
          >
            See the installation
          </Link>
        </div>
        <div className="media-frame max-lg:order-first lg:col-span-7">
          <img
            {...responsive(walkway)}
            sizes="(min-width: 1280px) 1200px, 100vw"
            alt="Linear lights following the glass walkway in Playa Vista"
            width={1600}
            height={900}
            loading="lazy"
            className="w-full"
          />
        </div>
      </Reveal>

      <section className="container-page pb-section">
        <div className="flex flex-wrap items-center justify-between gap-6 border-t border-hairline pt-section">
          <h2 className="type-display-sm">Plan your project</h2>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <Link to={`/products/${ALS_HANDLE}/design`} className="link-line">
              Design in 3D
            </Link>
            <Link to="/services" className="link-line">
              Electrical services
            </Link>
            <QuoteButton className="button-primary">
              Get a free lighting plan
            </QuoteButton>
          </div>
        </div>
      </section>
    </>
  );
}
