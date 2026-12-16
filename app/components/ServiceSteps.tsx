import {SERVICE_STEPS} from '~/lib/services-catalog';

export function ServiceSteps() {
  return (
    <section className="bg-parchment">
      <div className="container-page section-y">
        <h2 className="type-display-sm">From first call to final inspection</h2>
        <ol className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4 lg:gap-10">
          {SERVICE_STEPS.map(({n, t, d}) => (
            <li key={n} className="flex items-baseline gap-3">
              <span
                aria-hidden
                className="type-caption tabular-nums text-ink-muted"
              >
                {n}
              </span>
              <div>
                <h3 className="type-body-strong">{t}</h3>
                <p className="type-caption mt-2 max-w-prose text-ink-subtle">
                  {d}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
