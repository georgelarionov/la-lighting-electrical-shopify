import {useLoaderData} from 'react-router';
import type {Route} from './+types/collections._index';
import {Catalog} from '~/components/catalog/Catalog';
import {loadCatalog} from '~/lib/catalog.server';
import {seo, SITE_URL} from '~/lib/seo';
import {COMPANY_NAME} from '~/lib/site';

export const meta: Route.MetaFunction = ({data, location}) => [
  ...seo({
    title: `Lighting catalog | ${COMPANY_NAME}`,
    description:
      'Shop linear pendants, track lights and accessories. Compare prices, finishes and color temperatures, or design an ALS layout in 3D.',
    url: location.pathname,
  }),
  {
    'script:ld+json': {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'Lighting catalog',
      url: `${SITE_URL}/collections`,
      mainEntity: {
        '@type': 'ItemList',
        itemListElement: data?.products.map((product, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: product.title,
          url: `${SITE_URL}/products/${product.handle}`,
        })),
      },
    },
  },
];

export async function loader({context}: Route.LoaderArgs) {
  return {products: await loadCatalog(context.storefront)};
}

export default function CatalogIndex() {
  const {products} = useLoaderData<typeof loader>();
  return <Catalog products={products} />;
}
