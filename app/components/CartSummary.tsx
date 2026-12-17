import type {CartApiQueryFragment} from 'storefrontapi.generated';
import type {CartLayout} from '~/components/CartMain';
import {
  CartForm,
  Money,
  type CartQueryDataReturn,
  type OptimisticCart,
} from '@shopify/hydrogen';
import {useEffect, useId, useRef, useState} from 'react';
import {Link, type FetcherWithComponents} from 'react-router';
import {useAside} from '~/components/Aside';
import {cn} from '~/lib/utils';
import {ALS_HANDLE, CONNECTORS} from '~/lib/als';
import {parseTiers, tierFor, bulkUnit} from '~/lib/bulk';
import {CONTACT} from '~/lib/site';
import {b2bLabel, useB2B} from '~/lib/b2b';
import {HINT} from '~/lib/home-forms';

type CartSummaryProps = {
  cart: OptimisticCart<CartApiQueryFragment | null>;
  layout: CartLayout;
};

// Never replace Shopify's amount with the configurator estimate. Check the
// actual per-line totals once the add/update has settled, including connectors.
function missingAlsRate(cart: CartSummaryProps['cart']) {
  if (!cart || cart.isOptimistic) return false;
  const lines = cart.lines.nodes;
  const sections = lines.filter(
    (l) => l.merchandise.product.handle === ALS_HANDLE,
  );
  const product = sections[0]?.merchandise.product;
  if (!product || !('volumeTiers' in product)) return false;
  const tiers = parseTiers(product.volumeTiers?.value);
  const tier = tierFor(
    sections.reduce((n, l) => n + l.quantity, 0),
    tiers,
  );
  if (!tier) return false;
  return lines.some(({merchandise, quantity, cost}) => {
    const {handle} = merchandise.product;
    if (
      handle !== ALS_HANDLE &&
      !Object.values(CONNECTORS).some((c) => c.handle === handle)
    )
      return false;
    const expected = bulkUnit(Number(merchandise.price.amount), tier.pct);
    return (
      Math.round(Number(cost.totalAmount.amount) * 100) >
      Math.round(expected * 100) * quantity
    );
  });
}

export function CartSummary({cart, layout}: CartSummaryProps) {
  const {close} = useAside();
  const drawer = layout === 'aside';
  const count = cart?.totalQuantity ?? 0;
  const summaryId = useId();
  const b2b = b2bLabel(useB2B());
  const missingRate = missingAlsRate(cart);

  return (
    <div
      data-cart-summary={layout}
      aria-labelledby={summaryId}
      className={
        drawer
          ? 'border-t border-hairline pt-4'
          : 'rounded-lg bg-parchment p-5 sm:p-6'
      }
    >
      <h2
        id={summaryId}
        className={drawer ? 'sr-only' : 'type-body-strong text-ink'}
      >
        Order summary
      </h2>
      <dl
        role="group"
        className={cn(
          'type-body flex flex-wrap items-baseline justify-between gap-x-2 text-ink',
          !drawer && 'mt-4 border-b border-hairline pb-4',
        )}
      >
        <dt className="text-ink-muted">
          Subtotal{drawer && ` (${count} ${count === 1 ? 'item' : 'items'})`}
        </dt>
        <dd aria-live="polite" className="type-body-strong tabular-nums">
          {cart?.isOptimistic ? (
            'Updating…'
          ) : cart?.cost?.subtotalAmount?.amount ? (
            <Money data={cart?.cost?.subtotalAmount} />
          ) : (
            '-'
          )}
        </dd>
      </dl>
      {!drawer && (
        <p className="type-caption mt-3 text-ink-subtle">
          Shipping and tax are calculated at checkout.
        </p>
      )}
      {missingRate ? (
        <p role="status" className="mt-3 type-caption text-ink">
          This subtotal doesn’t include the full ALS volume discount. Call{' '}
          <a className="underline underline-offset-4" href={CONTACT.phoneHref}>
            {CONTACT.phoneDisplay}
          </a>{' '}
          to confirm pricing before checkout.
        </p>
      ) : (
        b2b && (
          <p className="mt-3 type-caption text-ink-muted">
            B2B pricing ({b2b}) is already in the line prices above.
          </p>
        )
      )}
      {layout === 'page' ? (
        <CheckoutDetails cart={cart} />
      ) : (
        <div className="mt-4 flex flex-wrap gap-x-2 gap-y-1">
          <Link
            to="/cart"
            prefetch="intent"
            className="button-primary flex-1 whitespace-nowrap px-3"
          >
            View cart
          </Link>
          {cart?.isOptimistic ? (
            <button
              type="button"
              disabled
              className="button-secondary flex-1 whitespace-nowrap px-3"
            >
              Fast checkout
            </button>
          ) : cart?.checkoutUrl ? (
            <a
              href={cart.checkoutUrl}
              target="_self"
              className="button-secondary flex-1 whitespace-nowrap px-3"
            >
              Fast checkout
            </a>
          ) : null}
          <button
            type="button"
            onClick={close}
            className="link-line w-full text-ink-subtle hover:text-ink"
          >
            Continue shopping
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Who is buying, collected before the handoff to Shopify checkout.
 *
 * Email and phone go onto the cart's buyerIdentity, which is Shopify's own
 * prefill mechanism — they arrive filled in at checkout. The name has no
 * buyerIdentity field (and `deliveryAddressPreferences` was deprecated in
 * 2025-01), so it rides along as a cart attribute: it reaches the merchant on
 * the order, but it does not prefill the checkout name box. Putting it behind a
 * partial delivery address would prefill it at the cost of pinning an
 * incomplete address on the cart and disturbing delivery groups.
 *
 * One submit does both and then hands off, so nothing depends on the visitor
 * blurring the last field before they click.
 */
function CheckoutDetails({
  cart,
}: {
  cart: OptimisticCart<CartApiQueryFragment | null>;
}) {
  const nameId = useId();
  const emailId = useId();
  const phoneId = useId();
  const savedName =
    cart?.attributes?.find((a) => a.key === 'Name')?.value ?? '';
  const [name, setName] = useState(savedName);
  const [email, setEmail] = useState(cart?.buyerIdentity?.email ?? '');
  const [phone, setPhone] = useState(cart?.buyerIdentity?.phone ?? '');

  return (
    <CartForm
      route="/cart"
      action={CartForm.ACTIONS.BuyerIdentityUpdate}
      inputs={{buyerIdentity: {email: email || null, phone: phone || null}}}
    >
      {(fetcher: FetcherWithComponents<CartQueryDataReturn>) => (
        <div className="flex flex-col gap-4 pt-5">
          <p className="type-caption-strong text-ink">
            Your details{' '}
            <span className="font-normal text-ink-subtle">(optional)</span>
          </p>
          {/* Read by the /cart action alongside the buyer identity, so both
              land in a single request. */}
          <input type="hidden" name="customerName" value={name} />
          <DetailField
            id={nameId}
            label="Name"
            placeholder={HINT.name}
            value={name}
            onChange={setName}
            autoComplete="name"
          />
          <DetailField
            id={emailId}
            label="Email"
            type="email"
            placeholder={HINT.email}
            value={email}
            onChange={setEmail}
            autoComplete="email"
          />
          <DetailField
            id={phoneId}
            label="Phone"
            type="tel"
            placeholder={HINT.phone}
            value={phone}
            onChange={setPhone}
            autoComplete="tel"
          />
          <CheckoutHandoff
            fetcher={fetcher}
            checkoutUrl={cart?.checkoutUrl}
            updating={cart?.isOptimistic}
          />
        </div>
      )}
    </CartForm>
  );
}

function DetailField({
  id,
  label,
  value,
  onChange,
  type = 'text',
  autoComplete,
  placeholder,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  autoComplete?: string;
  placeholder?: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="type-caption text-ink-muted">
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        autoComplete={autoComplete}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 w-full rounded-sm border border-input bg-canvas px-3.5 type-body text-ink placeholder:text-ink-subtle"
      />
    </div>
  );
}

/**
 * Submits the details, then leaves for Shopify checkout once the cart has
 * actually been updated. A plain link would race the save; a redirect from the
 * action would be a cross-origin redirect out of a fetcher.
 */
function CheckoutHandoff({
  fetcher,
  checkoutUrl,
  updating,
}: {
  fetcher: FetcherWithComponents<CartQueryDataReturn>;
  checkoutUrl?: string;
  updating?: boolean;
}) {
  const submitted = useRef(false);
  const pending = fetcher.state !== 'idle';
  const result = fetcher.data;
  const error =
    result?.userErrors?.[0]?.message ||
    (result && (!result.cart || result.errors?.length)
      ? 'We couldn’t save your details. Please try again.'
      : '');

  useEffect(() => {
    if (pending) {
      submitted.current = true;
    } else if (submitted.current) {
      submitted.current = false;
      if (checkoutUrl && result && !error) {
        // The prop, not the mutation's URL: Hydrogen's cart.get adds logged_in=true.
        window.location.href = checkoutUrl;
      }
    }
  }, [pending, result, error, checkoutUrl]);

  return (
    <>
      <button
        type="submit"
        disabled={pending || updating || !checkoutUrl}
        aria-busy={pending}
        className="button-primary mt-1 w-full"
      >
        {pending ? 'Taking you to checkout…' : 'Continue to checkout'}
      </button>
      {!pending && (error || !checkoutUrl) && (
        <p role="alert" className="type-caption text-destructive">
          {error || 'Checkout is unavailable. Refresh the cart to try again.'}
        </p>
      )}
    </>
  );
}
