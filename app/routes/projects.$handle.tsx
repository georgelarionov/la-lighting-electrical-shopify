import {Link, useLoaderData} from 'react-router';
import type {Route} from './+types/projects.$handle';
import {absUrl, seo} from '~/lib/seo';
import {Check} from 'lucide-react';
import {PROJECTS, getProject} from '~/lib/projects';
import {getServiceEntry} from '~/lib/services-catalog';
import {PageHeader} from '~/components/PageHeader';
import {ProjectList} from '~/components/ProjectList';
import {ProjectVideo, VIDEO_POSTER} from '~/components/ProjectVideo';
import {ProjectGallery} from '~/components/ProjectGallery';
import {QuoteButton} from '~/components/QuoteButton';
import {COMPANY_NAME} from '~/lib/site';
import {responsive} from '~/lib/utils';

export const meta: Route.MetaFunction = ({data, location}) => {
  if (!data?.project) {
    return seo({title: `Projects | ${COMPANY_NAME}`, url: location.pathname});
  }
  const {title, location: place, summary, image} = data.project;
  const city = place.split(',')[0];
  return seo({
    title: `${title.includes(city) ? title : `${title}, ${city}`} | ${COMPANY_NAME}`,
    description: summary,
    url: location.pathname,
    image: absUrl(image),
    preload: {
      src: data.project.youtubeId ? VIDEO_POSTER : image,
      sizes: '(min-width: 1280px) 1200px, 100vw',
    },
  });
};

export async function loader({params}: Route.LoaderArgs) {
  const project = params.handle ? getProject(params.handle) : undefined;

  if (!project) {
    throw new Response('Project not found', {status: 404});
  }

  const services = project.services
    .map((handle) => {
      const service = getServiceEntry(handle);
      return service ? {handle: service.id, title: service.name} : null;
    })
    .filter((s): s is {handle: string; title: string} => s !== null);

  const others = PROJECTS.filter((p) => p.handle !== project.handle).slice(
    0,
    3,
  );

  return {project, services, others};
}

export default function ProjectDetail() {
  const {project, services, others} = useLoaderData<typeof loader>();

  const facts = [
    {label: 'Location', value: project.location},
    {label: 'Type', value: project.category},
    {label: 'Year', value: project.year},
  ];

  return (
    <div className="bg-canvas">
      <PageHeader
        back={{to: '/projects', label: 'All projects'}}
        title={project.title}
        description={project.summary}
      />

      <div className="container-page pt-7">
        <div className="media-frame">
          {project.youtubeId ? (
            <ProjectVideo youtubeId={project.youtubeId} alt={project.title} />
          ) : (
            <img
              {...responsive(project.image)}
              fetchPriority="high"
              sizes="(min-width: 1280px) 1200px, 100vw"
              alt={project.title}
              width={1600}
              height={900}
              className="aspect-video w-full object-cover"
            />
          )}
        </div>
      </div>

      <ProjectGallery handle={project.handle} />

      <div className="container-page section-y">
        <div className="grid gap-12 lg:grid-cols-[1fr_340px] lg:gap-16">
          {/* Main column */}
          <div>
            <dl className="grid gap-4 sm:grid-cols-3 border-b border-hairline pb-8">
              {facts.map((fact) => (
                <div key={fact.label}>
                  <dt className="type-caption text-ink-subtle">{fact.label}</dt>
                  <dd className="type-body-strong mt-1 text-ink">
                    {fact.value}
                  </dd>
                </div>
              ))}
            </dl>

            <div className="mt-8 flex flex-col gap-4">
              {project.description.map((paragraph) => (
                <p
                  key={paragraph}
                  className="type-body max-w-prose text-ink-muted"
                >
                  {paragraph}
                </p>
              ))}
            </div>

            <div className="mt-12">
              <h2 className="type-body-strong text-ink">Scope of work</h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {project.scope.map((item) => (
                  <li key={item} className="flex gap-3">
                    <Check
                      className="mt-0.5 size-5 shrink-0 text-primary"
                      strokeWidth={2}
                    />
                    <span className="type-body text-ink-muted">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Sticky aside */}
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-lg border border-hairline bg-parchment p-7">
              <h2 className="type-body-strong text-ink">
                Planning something similar?
              </h2>
              <p className="type-caption mt-2 text-ink-muted">
                Tell us about the space and the work you need for a free
                estimate.
              </p>
              <QuoteButton className="button-primary mt-5 w-full">
                Request a quote
              </QuoteButton>
            </div>

            {services.length ? (
              <div className="mt-8">
                <h2 className="type-body-strong text-ink">Services used</h2>
                <ul className="mt-3 divide-y divide-hairline border-y border-hairline">
                  {services.map((service) => (
                    <li key={service.handle}>
                      <Link
                        to={`/services/${service.handle}`}
                        prefetch="intent"
                        className="group flex items-center justify-between gap-3 py-3.5"
                      >
                        <span className="type-body text-ink underline-offset-4 group-hover:underline">
                          {service.title}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </aside>
        </div>

        {/* More projects */}
        {others.length ? (
          <div className="mt-16 border-t border-hairline pt-12 md:mt-20 md:pt-16">
            <div className="flex items-end justify-between gap-6">
              <h2 className="type-display-sm text-ink">More projects</h2>
              <Link to="/projects" className="link-line type-body shrink-0">
                View all
              </Link>
            </div>
            <div className="mt-8">
              <ProjectList projects={others} />
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
