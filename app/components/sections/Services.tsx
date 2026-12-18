import {Link} from 'react-router';
import {ALS_HANDLE} from '~/lib/als';
import {b2bLabel, useB2B} from '~/lib/b2b';
import gym from '~/assets/resort-1.jpg?url';
import {responsive} from '~/lib/utils';

export function Services({volume}: {volume: boolean}) {
  const trade = b2bLabel(useB2B());

  return (
    <div id="services" className="bg-parchment">
      <section className="container-page grid items-center gap-6 pt-section md:grid-cols-2">
        <div className="lg:pr-gutter">
          <h2 className="type-display max-w-[18ch]">
            Lighting installation in Los Angeles
          </h2>
          <p className="type-body mt-4 max-w-[43ch] text-ink-muted">
            Our C-10 electricians install new fixtures, retrofit existing lights
            and upgrade panels.
          </p>
          <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            <Link to="/?service=Installation#quote" className="button-primary">
              Request installation
            </Link>
            <Link to="/services" className="link-line">
              All services
            </Link>
          </div>
        </div>
        <div className="media-frame hidden md:block">
          <img
            {...responsive(gym)}
            sizes="(min-width: 768px) 50vw, 100vw"
            loading="lazy"
            width={1600}
            height={900}
            alt="Linear lighting installed above the fitness center at The Resort in Playa Vista"
            className="aspect-video max-h-[44svh] w-full object-cover"
          />
        </div>
      </section>
      <div id="trade" className="container-page py-8 lg:py-10">
        <div className="grid gap-6 border-t border-hairline pt-6 md:grid-cols-2 lg:pt-8">
          {volume && (
            <section>
              <h3 className="type-tagline">Automatic volume pricing</h3>
              <p className="type-body mt-2 max-w-[45ch] text-ink-muted">
                The 3D builder estimates your ALS volume discount as you add
                sections.
              </p>
              <Link to={`/products/${ALS_HANDLE}/design`} className="link-line">
                Design an ALS layout
              </Link>
            </section>
          )}
          <section>
            <h3 className="type-tagline">Trade pricing</h3>
            <p className="type-body mt-2 max-w-[45ch] text-ink-muted">
              {trade
                ? `You’re signed in with ${trade}.`
                : 'Contractors and wholesale buyers can see account pricing when signed in.'}
            </p>
            {trade ? (
              <Link to="/collections" className="link-line">
                Shop with trade pricing
              </Link>
            ) : (
              <a href="/account/login" className="link-line">
                Sign in for trade pricing
              </a>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
