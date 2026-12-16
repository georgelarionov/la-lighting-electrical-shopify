import type {CartLineUpdateInput} from '@shopify/hydrogen/storefront-api-types';
import type {CartLayout, LineItemChildrenMap} from '~/components/CartMain';
import {
  CartForm,
  type CartQueryDataReturn,
  type OptimisticCartLine,
} from '@shopify/hydrogen';
import {CatalogImage} from '~/components/catalog/CatalogImage';
import {ConnectorGlyph} from '~/components/als/AlsBlocks';
import {ALS_HANDLE, CONNECTORS, type ConnectorType} from '~/lib/als';
import {useVariantUrl} from '~/lib/variants';
import {productCardTitle} from '~/lib/catalog';
import {cn} from '~/lib/utils';
import {Link, useFetcher} from 'react-router';
import {ProductPrice} from './ProductPrice';
import {useAside} from './Aside';
import type {CartApiQueryFragment} from 'storefrontapi.generated';

export type CartLine = OptimisticCartLine<CartApiQueryFragment>;

/**
 * A single line item in the cart. It displays the product image, title, price.
 * It also provides controls to update the quantity or remove the line item.
 * If the line is a parent line that has child components (like warranties or gift wrapping), they are
 * rendered nested below the parent line.
 */
export function CartLineItem({
  layout,
  line,
  childrenMap,
}: {
  layout: CartLayout;
  line: CartLine;
  childrenMap: LineItemChildrenMap;
}) {
  const {id, merchandise} = line;
  const {product, image, selectedOptions} = merchandise;
  const lineItemUrl = useVariantUrl(product.handle, selectedOptions);
  const connector = (Object.keys(CONNECTORS) as ConnectorType[]).find(
    (type) => CONNECTORS[type].handle === product.handle,
  );
  const size =
    product.handle === ALS_HANDLE
      ? selectedOptions.find(({name}) => name === 'Size')
      : undefined;
  const title = size
    ? `ALS ${size.value} section`
    : connector
      ? `ALS ${connector} connector`
      : productCardTitle(product);
  const options = selectedOptions.filter(
    (option) => option !== size && option.value !== 'Default Title',
  );
  const page = layout === 'page';
  const {close} = useAside();
  const lineItemChildren = childrenMap[id];
  const childrenLabelId = `cart-line-children-${layout}-${id}`;

  return (
    <li
      key={id}
      className={cn(
        'border-b border-hairline first:pt-0 last:border-0',
        page ? 'py-5' : 'py-4',
      )}
    >
      <div className="flex gap-3 sm:gap-4">
        <Link
          prefetch="intent"
          to={lineItemUrl}
          aria-label={title}
          onClick={() => {
            if (layout === 'aside') close();
          }}
          className={cn(
            'press media-frame grid size-16 shrink-0 place-items-center bg-tile focus-visible:-outline-offset-2 min-[360px]:size-20',
            page && 'sm:size-28',
          )}
        >
          {connector ? (
            <ConnectorGlyph
              type={connector}
              className="size-3/5"
              finish={
                selectedOptions.find((o) => o.name === 'Body Color')?.value
              }
            />
          ) : (
            <CatalogImage
              handle={product.handle}
              image={image ?? null}
              alt=""
              sizes={layout === 'page' ? '128px' : '80px'}
            />
          )}
        </Link>

        <div
          className={cn(
            'min-w-0 flex-1',
            page && 'sm:grid sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-x-5',
          )}
        >
          <div>
            <Link
              prefetch="intent"
              to={lineItemUrl}
              onClick={() => {
                if (layout === 'aside') {
                  close();
                }
              }}
              className="press inline-flex min-h-11 items-center type-body-strong text-ink underline-offset-4 hover:underline wrap-anywhere"
            >
              {title}
            </Link>
            {options.length > 0 && (
              <p className="type-caption text-ink-subtle wrap-anywhere">
                {options.map(({name, value}, index) => (
                  <span key={name}>
                    {index > 0 && ' · '}
                    <span className="sr-only">{name}: </span>
                    {value}
                  </span>
                ))}
              </p>
            )}
          </div>
          <div
            className={cn(
              'mt-1 tabular-nums [&>div]:flex-wrap',
              page && 'sm:mt-2 sm:text-right sm:[&>div]:justify-end',
            )}
          >
            {/* Struck-through pre-discount total when a code (B2B, a sale)
                has actually been applied by Shopify. */}
            <ProductPrice
              price={line?.cost?.totalAmount}
              compareAtPrice={
                line?.cost?.subtotalAmount?.amount &&
                line.cost.subtotalAmount.amount !==
                  line.cost.totalAmount?.amount
                  ? line.cost.subtotalAmount
                  : null
              }
            />
          </div>
          <CartLineQuantity line={line} title={title} />
        </div>
      </div>

      {lineItemChildren ? (
        <div>
          <p id={childrenLabelId} className="sr-only">
            Line items with {title}
          </p>
          <ul aria-labelledby={childrenLabelId} className="mt-4 pl-8">
            {lineItemChildren.map((childLine) => (
              <CartLineItem
                childrenMap={childrenMap}
                key={childLine.id}
                line={childLine}
                layout={layout}
              />
            ))}
          </ul>
        </div>
      ) : null}
    </li>
  );
}

/**
 * Provides the controls to update the quantity of a line item in the cart.
 * These controls are disabled when the line item is new, and the server
 * hasn't yet responded that it was successfully added to the cart.
 */
function CartLineQuantity({line, title}: {line: CartLine; title: string}) {
  const update = useFetcher<CartQueryDataReturn>({
    key: getUpdateKey([line.id]),
  });
  const response = update.state === 'idle' ? update.data : undefined;
  const notice =
    response?.userErrors?.[0]?.message ||
    response?.warnings?.[0]?.message ||
    (response && (!response.cart || response.errors?.length)
      ? 'Cart update failed. Please try again.'
      : '');
  const {id: lineId, quantity, isOptimistic} = line;
  const prevQuantity = Number(Math.max(0, quantity - 1).toFixed(0));
  const nextQuantity = Number((quantity + 1).toFixed(0));

  return (
    <div
      role="group"
      aria-label={`Quantity for ${title}`}
      className="col-span-full mt-2 flex flex-wrap items-center gap-x-3 gap-y-1"
    >
      <div className="inline-flex items-center rounded-sm border border-hairline">
        <CartLineUpdateButton lines={[{id: lineId, quantity: prevQuantity}]}>
          <button
            aria-label="Decrease quantity"
            disabled={quantity <= 1 || !!isOptimistic}
            name="decrease-quantity"
            value={prevQuantity}
            className="press inline-flex size-11 items-center justify-center text-ink hover:bg-parchment disabled:opacity-30"
          >
            <span aria-hidden>&#8722;</span>
          </button>
        </CartLineUpdateButton>
        <span
          aria-live="polite"
          className="min-w-8 text-center tabular-nums type-caption-strong text-ink"
        >
          {quantity}
        </span>
        <CartLineUpdateButton lines={[{id: lineId, quantity: nextQuantity}]}>
          <button
            aria-label="Increase quantity"
            name="increase-quantity"
            value={nextQuantity}
            disabled={!!isOptimistic}
            className="press inline-flex size-11 items-center justify-center text-ink hover:bg-parchment disabled:opacity-30"
          >
            <span aria-hidden>&#43;</span>
          </button>
        </CartLineUpdateButton>
      </div>
      <CartLineRemoveButton lineIds={[lineId]} disabled={!!isOptimistic} />
      {notice && (
        <p role="alert" className="type-caption text-destructive">
          {notice}
        </p>
      )}
    </div>
  );
}

/**
 * A button that removes a line item from the cart. It is disabled
 * when the line item is new, and the server hasn't yet responded
 * that it was successfully added to the cart.
 */
function CartLineRemoveButton({
  lineIds,
  disabled,
}: {
  lineIds: string[];
  disabled: boolean;
}) {
  return (
    <CartForm
      fetcherKey={getUpdateKey(lineIds)}
      route="/cart"
      action={CartForm.ACTIONS.LinesRemove}
      inputs={{lineIds}}
    >
      <button
        disabled={disabled}
        type="submit"
        className="press min-h-11 type-caption text-ink-subtle underline-offset-4 hover:text-ink hover:underline disabled:opacity-40"
      >
        Remove
      </button>
    </CartForm>
  );
}

function CartLineUpdateButton({
  children,
  lines,
}: {
  children: React.ReactNode;
  lines: CartLineUpdateInput[];
}) {
  const lineIds = lines.map((line) => line.id);

  return (
    <CartForm
      fetcherKey={getUpdateKey(lineIds)}
      route="/cart"
      action={CartForm.ACTIONS.LinesUpdate}
      inputs={{lines}}
    >
      {children}
    </CartForm>
  );
}

/**
 * Returns a unique key for the update action. This is used to make sure actions modifying the same line
 * items are not run concurrently, but cancel each other. For example, if the user clicks "Increase quantity"
 * and "Decrease quantity" in rapid succession, the actions will cancel each other and only the last one will run.
 * @param lineIds - line ids affected by the update
 * @returns
 */
function getUpdateKey(lineIds: string[]) {
  return [CartForm.ACTIONS.LinesUpdate, ...lineIds].join('-');
}
