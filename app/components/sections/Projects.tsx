import {Link} from 'react-router';
import mezzanine from '~/assets/resort-3.jpg?url';
import terrace from '~/assets/resort-2.jpg?url';
import {responsive} from '~/lib/utils';

const project = '/projects/the-resort-playa-vista';

export function Projects() {
  return (
    <section id="projects" className="container-page pb-section">
      <div className="mb-5 flex items-center justify-between gap-5 md:mb-7">
        <h2 className="type-display">Recent work</h2>
        <Link to="/projects" className="link-line">
          All projects
        </Link>
      </div>
      <div className="grid gap-5 md:grid-cols-3 md:gap-6">
        <Link to={project} className="media-frame group md:col-span-2">
          <img
            {...responsive(mezzanine)}
            sizes="(min-width: 768px) 60vw, 100vw"
            alt="Explore the lighting installation at The Resort in Playa Vista"
            width={1600}
            height={900}
            loading="lazy"
            className="aspect-video size-full max-h-[60svh] object-cover motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out motion-safe:group-hover:scale-[1.02]"
          />
        </Link>
        <div className="flex flex-col justify-between gap-6">
          <div className="media-frame hidden md:block">
            <img
              {...responsive(terrace)}
              sizes="(min-width: 768px) 50vw, 100vw"
              alt="Lighting along the outdoor walkway at dusk"
              width={1600}
              height={900}
              loading="lazy"
              className="aspect-video max-h-[28svh] w-full object-cover"
            />
          </div>
          <div>
            <h3 className="type-tagline">The Resort, Playa Vista</h3>
            <p className="type-body mt-2 max-w-[40ch] text-ink-muted">
              We replaced the lighting in the fitness center and along the
              walkways with a modular linear system.
            </p>
            <Link className="link-line mt-1" to={project}>
              View project
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
