import {Link} from 'react-router';
import {priceLabel, type ServiceEntry} from '~/lib/services-catalog';
import {cn, responsive} from '~/lib/utils';

export function ServiceCard({
  service,
  related = false,
}: {
  service: ServiceEntry;
  related?: boolean;
}) {
  return (
    <Link
      to={`/services/${service.id}`}
      prefetch="intent"
      className={cn(
        'group flex h-full min-w-0 flex-col rounded-lg',
        related &&
          'max-sm:grid max-sm:grid-cols-[5rem_1fr] max-sm:items-center max-sm:gap-x-4',
      )}
    >
      <div className="media-frame row-span-2 aspect-3/2 w-full bg-tile md:max-h-[44svh]">
        <img
          alt=""
          {...responsive(service.img)}
          sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          width={1280}
          height={853}
          loading="lazy"
          decoding="async"
          className="size-full object-cover motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out motion-safe:group-hover:scale-105 motion-safe:group-focus-visible:scale-105 motion-safe:group-active:scale-98"
        />
      </div>
      <h3
        className={cn(
          'type-body mt-3 text-ink underline-offset-4 group-hover:underline md:mt-4 md:text-lead',
          related && 'max-sm:mt-0 max-sm:self-end',
        )}
      >
        {service.name}
      </h3>
      <p className="type-caption mt-1 hidden text-ink-subtle sm:block">
        {service.blurb}
      </p>
      <p
        className={cn(
          'type-caption-strong mt-auto pt-2 text-ink tabular-nums md:text-body',
          related && 'max-sm:mt-0 max-sm:self-start max-sm:pt-1',
        )}
      >
        {priceLabel(service.price)}
      </p>
    </Link>
  );
}
