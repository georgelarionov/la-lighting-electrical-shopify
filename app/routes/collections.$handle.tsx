import {redirect, useLoaderData} from 'react-router';
import {Analytics} from '@shopify/hydrogen';
import type {Route} from './+types/collections.$handle';
import {Catalog} from '~/components/catalog/Catalog';
import {loadCollection} from '~/lib/catalog.server';
import {redirectIfHandleIsLocalized} from '~/lib/redirect';
import {seo, SITE_URL} from '~/lib/seo';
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
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'Catalog',
                item: `${SITE_URL}/collections`,
              },
              {
                '@type': 'ListItem',
                position: 2,
                name: c.title,
                item: `${SITE_URL}/collections/${c.handle}`,
              },
            ],
          },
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
