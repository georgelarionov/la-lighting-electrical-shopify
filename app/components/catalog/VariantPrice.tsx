import type {PredictiveProductFragment} from 'storefrontapi.generated';
import {ALS_HANDLE} from '~/lib/als';
import {B2BMoney} from '~/lib/b2b';
import {cn} from '~/lib/utils';

/** The price is for this exact variant. An ALS layout can need multiple sections. */
export function VariantPrice({
  handle,
  variant,
  className,
}: {
  handle: string;
  variant: NonNullable<
    PredictiveProductFragment['selectedOrFirstAvailableVariant']
  >;
  className?: string;
}) {
  const size =
    handle === ALS_HANDLE
      ? variant.selectedOptions.find(({name}) => name === 'Size')?.value
      : null;
  return (
    <div
      className={cn(
        'type-caption-strong flex flex-wrap items-baseline gap-x-1.5 text-ink tabular-nums',
        className,
      )}
    >
      <B2BMoney data={variant.price} prices={variant.b2bPrices?.value} />
      {size && (
        <span className="font-normal text-ink-subtle">per {size} section</span>
      )}
    </div>
  );
}
