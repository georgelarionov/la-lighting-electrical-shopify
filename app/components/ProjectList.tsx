import {Link} from 'react-router';
import type {Project} from '~/lib/projects';

/** Use the project record itself when there is no installation photo. */
export function ProjectList({projects}: {projects: readonly Project[]}) {
  return (
    <ul className="divide-y divide-hairline border-b border-hairline">
      {projects.map((project) => (
        <li key={project.handle}>
          <Link
            to={`/projects/${project.handle}`}
            prefetch="intent"
            className="group grid items-baseline gap-2 py-6 md:grid-cols-12 md:gap-6 md:py-8"
          >
            <span className="type-tagline underline-offset-4 group-hover:underline group-focus-visible:underline md:col-span-6">
              {project.title}
            </span>
            <span className="type-caption text-ink-muted md:col-span-3">
              {project.location}
            </span>
            <span className="type-caption text-ink-subtle md:col-span-3 md:text-right">
              {project.category} · {project.year}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
