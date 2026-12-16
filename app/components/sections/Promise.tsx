import {Link} from 'react-router';
import {ArrowUpRight} from 'lucide-react';
import {PROMISE_ITEMS} from '~/lib/site';

export function PromiseSection() {
  return (
    <section className="bg-parchment">
      <div className="container-page section-y">
        <h2 className="type-display">From floor plan to installation</h2>
        <ol className="mt-5 grid max-md:divide-y max-md:divide-hairline md:mt-8 md:grid-cols-3 md:gap-6">
          {PROMISE_ITEMS.map(({title, body, to}) => (
            <li key={title}>
              <h3 className="type-tagline">
                <Link
                  to={to}
                  className="press flex min-h-14 items-center justify-between gap-3 underline-offset-4 hover:underline md:inline-flex md:min-h-11"
                >
                  {title}
                  <ArrowUpRight size={18} strokeWidth={1.5} aria-hidden />
                </Link>
              </h3>
              <p className="type-body mt-1 hidden max-w-[36ch] text-ink-muted md:block">
                {body}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
