import {useSectionEnter} from '~/lib/useSectionEnter';
import {useLoaderData} from 'react-router';
import type {Route} from './+types/_index';
import {CategoryStrip, HomeCatalog} from '~/components/catalog/HomeCatalog';
import {DesignTools, HERO, HomeHero} from '~/components/sections/Spotlight';
import {TrustStrip} from '~/components/sections/TrustStrip';
import {Services} from '~/components/sections/Services';
import {Projects} from '~/components/sections/Projects';
import {BlogPosts} from '~/components/sections/BlogPosts';
import {PromiseSection} from '~/components/sections/Promise';
import {QuoteCta} from '~/components/sections/QuoteCta';
import {ALS_HANDLE} from '~/lib/als';
import {parseTiers} from '~/lib/bulk';
import {loadCatalog} from '~/lib/catalog.server';
import {
  validateQuote,
  describeQuoteLead,
  type HomeActionData,
} from '~/lib/home-forms';
import {seo, SITE_URL} from '~/lib/seo';
import {COMPANY_NAME} from '~/lib/site';
import {createZohoLead} from '~/lib/zoho';

export const meta: Route.MetaFunction = ({location}) => [
  ...seo({
    title: 'Commercial LED Lighting & Electrical in Los Angeles | LALE',
    description:
      'Shop commercial LED lighting, design an ALS layout in 3D or preview a fixture in your room. Get a free lighting plan and licensed installation in Los Angeles.',
    url: location.pathname,
    preload: HERO,
  }),
  // The name Google shows above the result.
  {
    'script:ld+json': {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: COMPANY_NAME,
      alternateName: 'LALE',
      url: `${SITE_URL}/`,
    },
  },
];

export async function loader({context}: Route.LoaderArgs) {
  const [products, articles] = await Promise.all([
    loadCatalog(context.storefront).catch((error) => {
      console.error('Unable to load homepage products', error);
      return [];
    }),
    context.storefront
      .query(HOME_ARTICLES_QUERY)
      .then((r) => r.articles.nodes)
      .catch((error: Error) => {
        console.error('Unable to load homepage articles', error);
        return [];
      }),
  ]);
  const als = products.find((p) => p.handle === ALS_HANDLE);
  return {
    products,
    articles,
    volume: Boolean(
      als?.availableForSale && parseTiers(als.volumeTiers?.value).length,
    ),
  };
}

export async function action({
  request,
  context,
}: Route.ActionArgs): Promise<HomeActionData> {
  const formData = await request.formData();
  const {ok, errors, values} = validateQuote(formData);
  if (!ok) return {intent: 'quote', ok, errors};

  const delivered = await createZohoLead(context.env, {
    name: values.name,
    company: values.company,
    email: values.email,
    phone: values.phone,
    source: 'Website — homepage quote',
    description: describeQuoteLead(values, {
      smsConsent: formData.get('smsConsent') === 'yes',
    }),
  });
  return {intent: 'quote', ok: delivered};
}

export default function Homepage() {
  const {products, articles, volume} = useLoaderData<typeof loader>();
  const page = useSectionEnter();

  return (
    <div ref={page} data-home>
      <HomeHero />
      <CategoryStrip />
      <TrustStrip />
      <DesignTools />
      <Services volume={volume} />
      <HomeCatalog products={products} />
      <Projects />
      <BlogPosts articles={articles} />
      <PromiseSection />
      <QuoteCta />
    </div>
  );
}

const HOME_ARTICLES_QUERY = `#graphql
  query HomeArticles($country: CountryCode, $language: LanguageCode)
    @inContext(country: $country, language: $language) {
    articles(first: 2, sortKey: PUBLISHED_AT, reverse: true) {
      nodes {
        id
        title
        handle
        excerpt
        tags
        image {
          id
          url
          altText
          width
          height
        }
      }
    }
  }
` as const;
