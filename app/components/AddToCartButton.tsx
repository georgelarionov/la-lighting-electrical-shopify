import {useEffect, useRef} from 'react';
import {Link, type FetcherWithComponents} from 'react-router';
import {
  CartForm,
  type CartQueryDataReturn,
  type OptimisticCartLineInput,
} from '@shopify/hydrogen';
import {cn} from '~/lib/utils';

type AddProps = {
  analytics?: unknown;
  children: React.ReactNode;
  disabled?: boolean;
  lines: Array<OptimisticCartLineInput>;
  /** Opens the confirmation drawer once Shopify has accepted the lines. */
  onClick?: () => void;
  className?: string;
};

export function AddToCartButton({analytics, lines, ...props}: AddProps) {
  return (
    <CartForm route="/cart" inputs={{lines}} action={CartForm.ACTIONS.LinesAdd}>
      {(fetcher) => (
        <>
          <input
            name="analytics"
            type="hidden"
            value={JSON.stringify(analytics)}
          />
          <AddControl {...props} fetcher={fetcher} />
        </>
      )}
    </CartForm>
  );
}

function AddControl({
  children,
  disabled,
  className,
  onClick,
  fetcher,
}: Omit<AddProps, 'lines' | 'analytics'> & {
  fetcher: FetcherWithComponents<CartQueryDataReturn>;
}) {
  const pending = fetcher.state !== 'idle';
  const result = fetcher.data;
  const failed =
    result &&
    (!result.cart || result.errors?.length || result.userErrors?.length);
  const warning = result?.warnings?.[0]?.message;
  const submitted = useRef(false);

  useEffect(() => {
    if (pending) {
      submitted.current = true;
    } else if (submitted.current) {
      submitted.current = false;
      if (result && !failed && !warning) onClick?.();
    }
  }, [pending, result, failed, warning, onClick]);

  return (
    <>
      <button
        type="submit"
        disabled={disabled || pending}
        aria-busy={pending}
        className={cn(
          'press relative inline-flex h-12 w-full items-center justify-center rounded-sm bg-primary px-7 type-body-strong text-primary-foreground hover:bg-ink-muted sm:w-auto',
          'disabled:cursor-not-allowed disabled:opacity-60',
          className,
        )}
      >
        <span className={pending ? 'invisible' : undefined}>{children}</span>
        {pending && (
          <span className="absolute inset-0 grid place-items-center motion-safe:animate-enter">
            Adding…
          </span>
        )}
      </button>
      {!onClick && !pending && result && !failed && !warning && (
        <p role="status" className="mt-2 type-caption text-ink-muted">
          Added to cart
        </p>
      )}
      {!pending && (failed || warning) ? (
        <p role="alert" className="mt-2 type-caption text-ink wrap-anywhere">
          {failed
            ? result?.userErrors?.[0]?.message ||
              'We couldn’t add this item. Please try again.'
            : warning}{' '}
          <Link to="/cart" className="link-line">
            Check cart
          </Link>
        </p>
      ) : null}
    </>
  );
}
