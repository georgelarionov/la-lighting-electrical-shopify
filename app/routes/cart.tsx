import {Link, useLoaderData, data, type HeadersFunction} from 'react-router';
import type {Route} from './+types/cart';
import type {CartQueryDataReturn} from '@shopify/hydrogen';
import {CartForm} from '@shopify/hydrogen';
import type {CartUpsellItemFragment} from 'storefrontapi.generated';
import {AddToCartButton} from '~/components/AddToCartButton';
import {CartMain} from '~/components/CartMain';
import {
  ConfiguratorHint,
  ProductCardMedia,
} from '~/components/catalog/CatalogImage';
import {PageHeader} from '~/components/PageHeader';
import {COMPANY_NAME} from '~/lib/site';
import {seo} from '~/lib/seo';
import {attachCustomerToCart} from '~/lib/b2b.server';
import {VariantPrice} from '~/components/catalog/VariantPrice';
import {ALS_HANDLE} from '~/lib/als';
import {isListed, productCardTitle, productCardUrl} from '~/lib/catalog';
import {LISTING_FRAGMENT} from '~/lib/fragments';

export const meta: Route.MetaFunction = ({location}) => {
  return seo({
    title: `Cart | ${COMPANY_NAME}`,
    url: location.pathname,
    noindex: true,
  });
};

export const headers: HeadersFunction = ({actionHeaders}) => actionHeaders;

export async function action({request, context}: Route.ActionArgs) {
  const {cart} = context;

  const formData = await request.formData();

  const {action, inputs} = CartForm.getFormInput(formData);

  if (!action) {
    throw new Error('No action provided');
  }

  let status = 200;
  let result: CartQueryDataReturn;

  switch (action) {
    case CartForm.ACTIONS.LinesAdd:
      result = await cart.addLines(inputs.lines);
      break;
    case CartForm.ACTIONS.LinesUpdate:
      result = await cart.updateLines(inputs.lines);
      break;
    case CartForm.ACTIONS.LinesRemove:
      result = await cart.removeLines(inputs.lineIds);
      break;
    case CartForm.ACTIONS.DiscountCodesUpdate: {
      const formDiscountCode = inputs.discountCode;

      // User inputted discount code
      const discountCodes = (
        formDiscountCode ? [formDiscountCode] : []
      ) as string[];

      // Combine discount codes already applied on cart
      discountCodes.push(...inputs.discountCodes);

      result = await cart.updateDiscountCodes(discountCodes);
      break;
    }
    case CartForm.ACTIONS.GiftCardCodesAdd: {
      const formGiftCardCode = inputs.giftCardCode;

      const giftCardCodes = (
        formGiftCardCode ? [formGiftCardCode] : []
      ) as string[];

      result = await cart.addGiftCardCodes(giftCardCodes);
      break;
    }
    case CartForm.ACTIONS.GiftCardCodesRemove: {
      const appliedGiftCardIds = inputs.giftCardCodes as string[];
      result = await cart.removeGiftCardCodes(appliedGiftCardIds);
      break;
    }
    case CartForm.ACTIONS.BuyerIdentityUpdate: {
      // The name has no home on buyerIdentity, so it travels as a cart
      // attribute in the same request — one submit, one round trip, and the
      // returned cart already carries both.
      const customerName = formData.get('customerName');
      if (typeof customerName === 'string') {
        await cart.updateAttributes([
          {key: 'Name', value: customerName.trim()},
        ]);
      }
      result = await cart.updateBuyerIdentity({
        ...inputs.buyerIdentity,
      });
      break;
    }
    default:
      throw new Error(`${action} cart action is not defined`);
  }

  // Signed-in customers: keep the cart tied to their login, whatever the
  // mutation above was (the B2B discount function reads the customer off it).
  result = await attachCustomerToCart(context, result);

  const cartId = result?.cart?.id;
  const headers = cartId ? cart.setCartId(result.cart.id) : new Headers();
  const {cart: cartResult, errors, userErrors, warnings} = result;

  const redirectTo = formData.get('redirectTo') ?? null;
  if (typeof redirectTo === 'string') {
    status = 303;
    headers.set('Location', redirectTo);
  }

  return data(
    {
      cart: cartResult,
      errors,
      userErrors,
      warnings,
      analytics: {
        cartId,
      },
    },
    {status, headers},
  );
}

export async function loader({context}: Route.LoaderArgs) {
  const {cart, storefront} = context;
  const cartData = await cart.get();

  // Fall back to the merchant's frontpage collection when the first line
  // has no other listed products in its collection.
  const seedHandle =
    cartData?.lines?.nodes?.[0]?.merchandise &&
    'product' in cartData.lines.nodes[0].merchandise
      ? cartData.lines.nodes[0].merchandise.product.handle
      : '';

  const upsell = await storefront
    .query(CART_UPSELL_QUERY, {
      variables: {handle: seedHandle || 'x'},
      cache: storefront.CacheShort(),
    })
    .catch(() => null);

  const inCart = new Set(
    (cartData?.lines?.nodes ?? [])
      .map((l) =>
        l.merchandise && 'product' in l.merchandise
          ? l.merchandise.product.handle
          : null,
      )
      .filter(Boolean),
  );

  function recommendations(products: CartUpsellItemFragment[] = []) {
    return products
      .filter(isListed)
      .flatMap(
        ({
          id,
          handle,
          title,
          featuredImage,
          selectedOrFirstAvailableVariant: variant,
        }) =>
          variant && !inCart.has(handle)
            ? [{id, handle, title, featuredImage, variant}]
            : [],
      )
      .slice(0, 4);
  }

  const related = upsell?.product?.collections?.nodes?.[0];
  const matches = recommendations(related?.products.nodes);

  return {
    cart: cartData,
    recommendations: matches.length
      ? matches
      : recommendations(upsell?.fallback?.products.nodes),
    recommendationsHeading:
      matches.length && related && related.handle !== 'frontpage'
        ? `More from ${related.title}`
        : 'More lighting',
  };
}

export default function Cart() {
  const {cart, recommendations, recommendationsHeading} =
    useLoaderData<typeof loader>();
  const count = cart?.totalQuantity ?? 0;

  return (
    <div className="bg-canvas">
      <PageHeader
        back={{to: '/collections', label: 'Continue shopping'}}
        title="Your cart"
        description={
          count > 0 ? `${count} ${count === 1 ? 'item' : 'items'}` : undefined
        }
        border={false}
      />
      <div className="container-page pb-section">
        <CartMain layout="page" cart={cart} />
      </div>
      <CartRecommendations
        heading={recommendationsHeading}
        products={recommendations}
      />
    </div>
  );
}

/**
 * "Buy more" — the one-click add block under the cart.
 *
 * Deliberately not a carousel and not eight cards: four items, each with the
 * price visible and an Add button that posts straight to the cart action, so
 * topping up an order never costs a page load. Items already in the cart are
 * filtered out upstream, which is what stops it suggesting the thing you are
 * currently looking at.
 */
function CartRecommendations({
  heading,
  products,
}: {
  heading: string;
  products: Awaited<ReturnType<typeof loader>>['recommendations'];
}) {
  if (products.length === 0) return null;
  return (
    <section className="border-t border-hairline bg-parchment">
      <div
        className={`container-page section-y ${products.length <= 2 ? 'lg:grid lg:grid-cols-2 lg:gap-x-6' : ''}`}
      >
        <h2 className="type-display-sm text-ink">{heading}</h2>
        <ul
          className={`mt-8 grid list-none grid-cols-2 gap-x-5 gap-y-9 ${products.length <= 2 ? 'lg:mt-0' : 'lg:grid-cols-4'}`}
        >
          {products.map((p) => (
            <li key={p.id} className="flex min-w-0 flex-col wrap-anywhere">
              <Link
                to={productCardUrl(p.handle)}
                prefetch="intent"
                className="group mb-auto block"
              >
                <ProductCardMedia
                  handle={p.handle}
                  image={p.featuredImage}
                  sizes="(min-width: 1024px) 22vw, 45vw"
                />
                <h3 className="mt-3 type-caption-strong text-ink underline-offset-4 group-hover:underline">
                  {productCardTitle(p)}
                </h3>
                <ConfiguratorHint handle={p.handle} />
                {p.handle !== ALS_HANDLE &&
                  p.variant.title !== 'Default Title' && (
                    <p className="mt-1 type-caption text-ink-subtle">
                      {p.variant.title}
                    </p>
                  )}
              </Link>
              <VariantPrice
                handle={p.handle}
                variant={p.variant}
                className="mt-2"
              />
              <div className="mt-3">
                {p.handle === ALS_HANDLE ? (
                  <Link
                    className="button-primary w-full"
                    to={productCardUrl(p.handle)}
                  >
                    Design in 3D
                  </Link>
                ) : (
                  <AddToCartButton
                    lines={[
                      {
                        merchandiseId: p.variant.id,
                        quantity: 1,
                        // useOptimisticCart needs the variant itself to render
                        // the pending line; without it Hydrogen logs on every add.
                        selectedVariant: p.variant,
                      },
                    ]}
                    disabled={!p.variant.availableForSale}
                    className="h-11 w-full rounded-sm px-4 type-caption-strong sm:w-full"
                  >
                    {p.variant.availableForSale ? 'Add to cart' : 'Sold out'}
                  </AddToCartButton>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const CART_UPSELL_ITEM_FRAGMENT = `#graphql
  fragment CartUpsellItem on Product {
    ...Listing
    id
    title
    # Everything CartLineItem reads off a line. useOptimisticCart renders the
    # pending line straight from this variant, so a partial selection here does
    # not degrade gracefully — it throws mid-render on the first add.
    selectedOrFirstAvailableVariant {
      id
      b2bPrices: metafield(namespace: "custom", key: "b2b_prices") { value }
      availableForSale
      title
      image {
        url
        altText
        width
        height
      }
      price {
        amount
        currencyCode
      }
      selectedOptions {
        name
        value
      }
      product {
        handle
        title
      }
    }
  }
` as const;

const CART_UPSELL_QUERY = `#graphql
  ${LISTING_FRAGMENT}
  ${CART_UPSELL_ITEM_FRAGMENT}
  query CartUpsell($handle: String!, $country: CountryCode, $language: LanguageCode)
    @inContext(country: $country, language: $language) {
    product(handle: $handle) {
      collections(first: 1) {
        nodes {
          title
          handle
          products(first: 12) {
            nodes {
              ...CartUpsellItem
            }
          }
        }
      }
    }
    fallback: collection(handle: "frontpage") {
      products(first: 12) {
        nodes {
          ...CartUpsellItem
        }
      }
    }
  }
` as const;
