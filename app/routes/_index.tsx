import {useLoaderData} from 'react-router';
import type {Route} from './+types/_index';
import {seo} from '~/lib/seo';
import {TrustStrip} from '~/components/sections/TrustStrip';
import {CatalogSlider} from '~/components/sections/CatalogSlider';
import {TwoUp} from '~/components/sections/TwoUp';
import {Projects} from '~/components/sections/Projects';
import {PromiseSection} from '~/components/sections/Promise';
import {QuoteCta} from '~/components/sections/QuoteCta';
import {BlogPosts} from '~/components/sections/BlogPosts';
import {Offer} from '~/components/sections/Offer';
import {AlsHero, VisualizerTile, NewGrid} from '~/components/sections/Spotlight';
import {ALS_HANDLE} from '~/lib/als';
import {FTC_HANDLE} from '~/lib/ftc';
import {
  validateQuote,
  describeQuoteLead,
  type HomeActionData,
} from '~/lib/home-forms';
import {createZohoLead} from '~/lib/zoho';
import {COMPANY_NAME} from '~/lib/site';

export const meta: Route.MetaFunction = ({location}) => {
  return seo({
    title: `${COMPANY_NAME} | Architectural Lighting & Licensed Electrical Services`,
    description:
      'Design an ALS linear light in 3D, see any fixture in your own room, and book licensed electrical work with up-front pricing — lighting and electrical across Los Angeles County.',
    url: location.pathname,
  });
};

export async function loader(args: Route.LoaderArgs) {
  const criticalData = await loadCriticalData(args);
  return {...criticalData};
}

async function loadCriticalData({context}: Route.LoaderArgs) {
  const [featuredResult, articlesResult, spotlight] = await Promise.all([
    context.storefront.query(HOME_FEATURED_QUERY).catch((error: Error) => {
      console.error(error);
      return null;
    }),
    context.storefront.query(HOME_ARTICLES_QUERY).catch((error: Error) => {
      console.error(error);
      return null;
    }),
    context.storefront
      .query(HOME_SPOTLIGHT_QUERY, {variables: {als: ALS_HANDLE, eco: FTC_HANDLE}})
      .catch((error: Error) => {
        console.error(error);
        return null;
      }),
  ]);

  return {
    featured: featuredResult?.collection?.products?.nodes ?? [],
    articles: articlesResult?.articles?.nodes ?? [],
    als: spotlight?.als ?? null,
    eco: spotlight?.eco ?? null,
  };
}

export async function action({
  request,
  context,
}: Route.ActionArgs): Promise<HomeActionData> {
  const formData = await request.formData();
  // The homepage handles the Request a Quote form; newsletter + referral post
  // to the /api/subscribe resource route.
  const {ok, errors, values} = validateQuote(formData);
  if (ok) {
    await createZohoLead(context.env, {
      name: values.name,
      email: values.email,
      phone: values.phone,
      source: 'Website — homepage quote',
      description: describeQuoteLead(values, {
        smsConsent: formData.get('smsConsent') === 'yes',
      }),
    });
  }
  return {intent: 'quote', ok, errors};
}

export default function Homepage() {
  const data = useLoaderData<typeof loader>();
  return (
    <>
      {/* What's new leads (owner, 2026-12); the brand story follows. */}
      <AlsHero als={data.als} />
      <VisualizerTile />
      <NewGrid eco={data.eco} />
      <TrustStrip />
      <CatalogSlider products={data.featured} />
      <TwoUp />
      <Projects />
      <PromiseSection />
      <QuoteCta />
      <BlogPosts articles={data.articles} />
      <Offer />
    </>
  );
}

// Featured products for the homepage are whatever the merchant puts in the
// "Home page" collection (handle `frontpage`, Shopify's built-in featured
// collection) — add / remove / reorder them in admin, no code change.
// COLLECTION_DEFAULT respects the collection's manual sort order.
const HOME_FEATURED_QUERY = `#graphql
  fragment HomeFeaturedProduct on Product {
    id
    title
    handle
    productType
    featuredImage {
      id
      url
      altText
      width
      height
    }
    priceRange {
      minVariantPrice {
        amount
        currencyCode
      }
    }
  }
  query HomeFeatured($country: CountryCode, $language: LanguageCode)
    @inContext(country: $country, language: $language) {
    collection(handle: "frontpage") {
      products(first: 12, sortKey: COLLECTION_DEFAULT) {
        nodes {
          ...HomeFeaturedProduct
        }
      }
    }
  }
` as const;

// Live prices + volume tiers for the "what's new" tiles.
const HOME_SPOTLIGHT_QUERY = `#graphql
  fragment HomeSpotProduct on Product {
    handle
    priceRange {
      minVariantPrice {
        amount
        currencyCode
      }
    }
    compareAtPriceRange {
      minVariantPrice {
        amount
        currencyCode
      }
    }
    volumeTiers: metafield(namespace: "custom", key: "volume_tiers") {
      value
    }
  }
  query HomeSpotlight(
    $als: String!
    $eco: String!
    $country: CountryCode
    $language: LanguageCode
  ) @inContext(country: $country, language: $language) {
    als: product(handle: $als) {
      ...HomeSpotProduct
    }
    eco: product(handle: $eco) {
      ...HomeSpotProduct
    }
  }
` as const;

const HOME_ARTICLES_QUERY = `#graphql
  fragment HomeArticle on Article {
    id
    title
    handle
    excerpt
    publishedAt
    image {
      id
      url
      altText
      width
      height
    }
    author: authorV2 {
      name
    }
    blog {
      handle
    }
  }
  query HomeArticles($country: CountryCode, $language: LanguageCode)
    @inContext(country: $country, language: $language) {
    articles(first: 3, sortKey: PUBLISHED_AT, reverse: true) {
      nodes {
        ...HomeArticle
      }
    }
  }
` as const;
