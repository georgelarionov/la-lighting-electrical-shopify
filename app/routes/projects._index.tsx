import {useState} from 'react';
import {Link} from 'react-router';
import type {Route} from './+types/projects._index';
import {seo} from '~/lib/seo';
import {PROJECTS} from '~/lib/projects';
import {QuoteButton} from '~/components/QuoteButton';
import {PageHeader} from '~/components/PageHeader';
import {ProjectList} from '~/components/ProjectList';
import {COMPANY_NAME} from '~/lib/site';
import {responsive} from '~/lib/utils';

export const meta: Route.MetaFunction = ({location}) =>
  seo({
    title: `Projects | ${COMPANY_NAME}`,
    description:
      'Explore lighting and electrical work across Los Angeles, from a fitness center in Playa Vista to shops and homes.',
    url: location.pathname,
  });

const featured = PROJECTS.find((p) => p.handle === 'the-resort-playa-vista');
const categories = ['All', ...new Set(PROJECTS.map((p) => p.category))];

export default function ProjectsIndex() {
  const [category, setCategory] = useState('All');
  const list = PROJECTS.filter(
    (p) => p !== featured && (category === 'All' || category === p.category),
  );
  const showFeature =
    featured && (category === 'All' || category === featured.category);

  const count = list.length + (showFeature ? 1 : 0);
  return (
    <>
      <PageHeader
        border={false}
        title="Lighting projects"
        actions={
          <QuoteButton className="button-primary">Start a project</QuoteButton>
        }
      />
      <div className="container-page pb-section">
        <label className="type-caption flex min-h-11 items-center justify-between gap-4 border-b border-hairline sm:hidden">
          Category
          <select
            className="type-body h-11 min-w-0 pr-1 text-right"
            value={category}
            onChange={(event) => setCategory(event.currentTarget.value)}
          >
            {categories.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
        <div
          role="group"
          aria-label="Filter projects"
          className="hidden gap-x-6 border-b border-hairline sm:flex"
        >
          {categories.map((item) => (
            <button
              type="button"
              key={item}
              onClick={() => setCategory(item)}
              aria-pressed={item === category}
              className="press type-body min-h-11 min-w-11 border-b-2 border-transparent text-ink-subtle hover:text-ink aria-pressed:border-ink aria-pressed:font-medium aria-pressed:text-ink"
            >
              {item}
            </button>
          ))}
        </div>
        <p role="status" className="sr-only">
          {count} {count === 1 ? 'project' : 'projects'}
        </p>
        {showFeature && (
          <Link
            to={`/projects/${featured.handle}`}
            prefetch="intent"
            className="group my-7 grid items-center gap-5 md:my-10 md:grid-cols-12 md:gap-10"
          >
            <div className="media-frame md:col-span-7">
              <img
                {...responsive(featured.image)}
                sizes="(min-width: 768px) 58vw, 100vw"
                alt="Linear lighting over the staircase and mezzanine in Playa Vista"
                loading="eager"
                width={1600}
                height={900}
                className="w-full motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out motion-safe:group-hover:scale-[1.02]"
              />
            </div>
            <div className="md:col-span-5">
              <h2 className="type-display-sm">The Resort, Playa Vista</h2>
              <p className="type-body mt-3 max-w-[42ch] text-ink-muted">
                We designed and installed a modular linear lighting system for
                the fitness center, mezzanine and walkways.
              </p>
              <span className="link-line mt-3 group-hover:opacity-75">
                View project and video
              </span>
            </div>
          </Link>
        )}
        <div className={showFeature ? 'mt-14 md:mt-20' : 'mt-8'}>
          <ProjectList projects={list} />
        </div>
      </div>
    </>
  );
}
