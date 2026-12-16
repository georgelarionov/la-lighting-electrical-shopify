// NOTE: https://shopify.dev/docs/api/storefront/latest/queries/cart
export const CART_QUERY_FRAGMENT = `#graphql
  fragment Money on MoneyV2 {
    currencyCode
    amount
  }
  fragment CartLine on CartLine {
    id
    quantity
    attributes {
      key
      value
    }
    cost {
      # Before line-level discounts (the B2B code, a sale): struck through in
      # the cart when it differs from totalAmount.
      subtotalAmount {
        ...Money
      }
      totalAmount {
        ...Money
      }
      amountPerQuantity {
        ...Money
      }
      compareAtAmountPerQuantity {
        ...Money
      }
    }
    merchandise {
      ... on ProductVariant {
        id
        availableForSale
        compareAtPrice {
          ...Money
        }
        price {
          ...Money
        }
        requiresShipping
        title
        image {
          id
          url
          altText
          width
          height

        }
        product {
          handle
          title
          id
          vendor
          volumeTiers: metafield(namespace: "custom", key: "volume_tiers") { value }
        }
        selectedOptions {
          name
          value
        }
      }
    }
    parentRelationship {
      parent {
        id
      }
    }
  }
  fragment CartLineComponent on ComponentizableCartLine {
    id
    quantity
    attributes {
      key
      value
    }
    cost {
      # Before line-level discounts (the B2B code, a sale): struck through in
      # the cart when it differs from totalAmount.
      subtotalAmount {
        ...Money
      }
      totalAmount {
        ...Money
      }
      amountPerQuantity {
        ...Money
      }
      compareAtAmountPerQuantity {
        ...Money
      }
    }
    merchandise {
      ... on ProductVariant {
        id
        availableForSale
        compareAtPrice {
          ...Money
        }
        price {
          ...Money
        }
        requiresShipping
        title
        image {
          id
          url
          altText
          width
          height
        }
        product {
          handle
          title
          id
          vendor
          volumeTiers: metafield(namespace: "custom", key: "volume_tiers") { value }
        }
        selectedOptions {
          name
          value
        }
      }
    }
    lineComponents {
      ...CartLine
    }
  }
  fragment CartApiQuery on Cart {
    updatedAt
    id
    # Carries the buyer's name. buyerIdentity has no name field, and its
    # deliveryAddressPreferences was deprecated in 2025-01, so the name rides on
    # the cart as an attribute and reaches the merchant on the order.
    attributes {
      key
      value
    }
    appliedGiftCards {
      id
      lastCharacters
      amountUsed {
        ...Money
      }
    }
    checkoutUrl
    totalQuantity
    buyerIdentity {
      countryCode
      customer {
        id
        email
        firstName
        lastName
        displayName
      }
      email
      phone
    }
    lines(first: $numCartLines) {
      nodes {
        ...CartLine
      }
      nodes {
        ...CartLineComponent
      }
    }
    cost {
      subtotalAmount {
        ...Money
      }
      totalAmount {
        ...Money
      }
      totalDutyAmount {
        ...Money
      }
      totalTaxAmount {
        ...Money
      }
    }
    note
    attributes {
      key
      value
    }
    discountCodes {
      code
      applicable
    }
  }
` as const;

/**
 * Returned by every cart mutation. Hydrogen's default is id/quantity/checkoutUrl
 * only; buyerIdentity.customer lets the /cart action see whether the cart is
 * already tied to the signed-in customer without another query.
 */
export const CART_MUTATE_FRAGMENT = `#graphql
  fragment CartApiMutation on Cart {
    id
    totalQuantity
    checkoutUrl
    buyerIdentity {
      customer {
        id
      }
    }
  }
` as const;

// Shopify's featuredImage is equivalent to images(first: 1). custom.specs
// is a list of metaobject references. Fetch only enough to establish presence.
export const LISTING_FRAGMENT = `#graphql
  fragment Listing on Product {
    handle
    featuredImage {
      url
      altText
      width
      height
    }
    specs: metafield(namespace: "custom", key: "specs") {
      references(first: 1) {
        nodes {
          ... on Metaobject { id }
        }
      }
    }
  }
` as const;

// Use the collection's order for the first complete product. Its first
// published product may still be missing a photo or specifications.
export const NAV_QUERY = `#graphql
  ${LISTING_FRAGMENT}
  query Nav($country: CountryCode, $language: LanguageCode)
    @inContext(language: $language, country: $country) {
    collections(first: 25) {
      nodes {
        handle
        title
        products(first: 250) {
          nodes { ...Listing }
        }
      }
    }
  }
` as const;
