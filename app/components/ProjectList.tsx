import {Link} from 'react-router';
import type {Project} from '~/lib/projects';
import {responsive} from '~/lib/utils';

/** Photo cards for the project index and "More projects". */
export function ProjectList({projects}: {projects: readonly Project[]}) {
  return (
    <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
      {projects.map((project) => (
        <li key={project.handle}>
          <Link
            to={`/projects/${project.handle}`}
            prefetch="intent"
            className="group block"
          >
            <div className="media-frame">
              <img
                {...responsive(project.image)}
                sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                alt=""
                width={1200}
                height={900}
                loading="lazy"
                className="aspect-[4/3] w-full object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-out motion-safe:group-hover:scale-[1.03]"
              />
            </div>
            <p className="type-caption mt-4 text-ink-subtle">
              {project.location} · {project.category} · {project.year}
            </p>
            <h3 className="type-tagline mt-1.5 text-ink underline-offset-4 group-hover:underline group-focus-visible:underline">
              {project.title}
            </h3>
            <p className="type-caption mt-2 max-w-[46ch] text-ink-muted">
              {project.summary}
            </p>
          </Link>
        </li>
      ))}
    </ul>
  );
}
