import {redirect, useLoaderData} from 'react-router';
import {Analytics} from '@shopify/hydrogen';
import type {Route} from './+types/collections.$handle';
import {Catalog} from '~/components/catalog/Catalog';
import {loadCollection} from '~/lib/catalog.server';
import {redirectIfHandleIsLocalized} from '~/lib/redirect';
import {breadcrumbLd, seo, SITE_URL} from '~/lib/seo';
import {COMPANY_NAME} from '~/lib/site';

export const meta: Route.MetaFunction = ({data, location}) => {
  const c = data?.collection;
  if (!c) return seo({url: location.pathname});
  const base = seo({
    title: `${c.seo.title || c.title} | ${COMPANY_NAME}`,
    description: c.seo.description || c.description || undefined,
    url: location.pathname,
    image: c.image?.url ?? c.products[0]?.featuredImage.url,
    noindex: !c.products.length,
  });
  return [
    ...base,
    {
      'script:ld+json': {
        '@context': 'https://schema.org',
        '@graph': [
          breadcrumbLd([
            {name: 'Catalog', path: '/collections'},
            {name: c.title, path: `/collections/${c.handle}`},
          ]),
          {
            '@type': 'CollectionPage',
            name: c.title,
            description: c.seo?.description || c.description || undefined,
            url: `${SITE_URL}/collections/${c.handle}`,
            mainEntity: {
              '@type': 'ItemList',
              itemListElement: c.products.map((p, i) => ({
                '@type': 'ListItem',
                position: i + 1,
                name: p.title,
                url: `${SITE_URL}/products/${p.handle}`,
              })),
            },
          },
        ],
      },
    },
  ];
};

export async function loader({context, params, request}: Route.LoaderArgs) {
  const {handle} = params;
  if (!handle) throw redirect('/collections');
  // Shopify's built-in "Home page" collection only feeds the homepage.
  if (handle === 'frontpage') throw redirect('/collections', 301);
  const collection = await loadCollection(context.storefront, handle);
  redirectIfHandleIsLocalized(request, {handle, data: collection});
  return {collection};
}

export default function Collection() {
  const {collection} = useLoaderData<typeof loader>();
  return (
    <>
      <Catalog products={collection.products} collection={collection} />
      <Analytics.CollectionView
        data={{collection: {id: collection.id, handle: collection.handle}}}
      />
    </>
  );
}
