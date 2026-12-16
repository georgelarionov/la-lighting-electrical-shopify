import {useOptimisticCart} from '@shopify/hydrogen';
import {Link} from 'react-router';
import type {CartApiQueryFragment} from 'storefrontapi.generated';
import {CartLineItem, type CartLine} from '~/components/CartLineItem';
import {CartSummary} from './CartSummary';

export type CartLayout = 'page' | 'aside';

export type CartMainProps = {
  cart: CartApiQueryFragment | null;
  layout: CartLayout;
};

export type LineItemChildrenMap = {[parentId: string]: CartLine[]};
/** Returns a map of all line items and their children. */
function getLineItemChildrenMap(lines: CartLine[]): LineItemChildrenMap {
  const children: LineItemChildrenMap = {};
  for (const line of lines) {
    if ('parentRelationship' in line && line.parentRelationship?.parent) {
      const parentId = line.parentRelationship.parent.id;
      if (!children[parentId]) children[parentId] = [];
      children[parentId].push(line);
    }
    if ('lineComponents' in line) {
      const children = getLineItemChildrenMap(line.lineComponents);
      for (const [parentId, childIds] of Object.entries(children)) {
        if (!children[parentId]) children[parentId] = [];
        children[parentId].push(...childIds);
      }
    }
  }
  return children;
}
/**
 * The main cart component that displays the cart items and summary.
 * It is used by both the /cart route and the cart aside dialog.
 */
export function CartMain({layout, cart: originalCart}: CartMainProps) {
  // The useOptimisticCart hook applies pending actions to the cart
  // so the user immediately sees feedback when they modify the cart.
  const cart = useOptimisticCart(originalCart);

  const linesCount = Boolean(cart?.lines?.nodes?.length || 0);
  const cartHasItems = cart?.totalQuantity ? cart.totalQuantity > 0 : false;
  const childrenMap = getLineItemChildrenMap(cart?.lines?.nodes ?? []);

  const lines = (
    <ul aria-label="Line items" className="flex flex-col">
      {(cart?.lines?.nodes ?? []).map((line) => {
        // we do not render non-parent lines at the root of the cart
        if ('parentRelationship' in line && line.parentRelationship?.parent) {
          return null;
        }
        return (
          <CartLineItem
            key={line.id}
            line={line}
            layout={layout}
            childrenMap={childrenMap}
          />
        );
      })}
    </ul>
  );

  return (
    <section
      aria-label={layout === 'page' ? 'Cart page' : 'Cart drawer'}
      className={layout === 'aside' ? 'h-full' : undefined}
    >
      <CartEmpty hidden={linesCount} layout={layout} />
      {cartHasItems ? (
        layout === 'page' ? (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-14">
            <div>{lines}</div>
            <div className="lg:sticky lg:top-24 lg:self-start">
              <CartSummary cart={cart} layout={layout} />
            </div>
          </div>
        ) : (
          <div className="flex h-full flex-col">
            <div className="min-h-40 flex-1 overflow-y-auto overscroll-contain py-1.5">
              {lines}
            </div>
            <CartSummary cart={cart} layout={layout} />
          </div>
        )
      ) : null}
    </section>
  );
}

function CartEmpty({
  hidden = false,
}: {
  hidden: boolean;
  layout?: CartMainProps['layout'];
}) {
  return (
    <div hidden={hidden} className="py-6">
      <p className="type-body text-ink-muted">
        Your cart is empty. Browse the catalog to get started.
      </p>
      <Link
        to="/collections"
        prefetch="viewport"
        className="button-primary mt-5"
      >
        Continue shopping
      </Link>
    </div>
  );
}
