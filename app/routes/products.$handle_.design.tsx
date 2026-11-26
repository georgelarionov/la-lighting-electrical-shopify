import {useLoaderData} from 'react-router';
import type {Route} from './+types/products.$handle_.design';
import {seo} from '~/lib/seo';
import {COMPANY_NAME} from '~/lib/site';
import {ALS_HANDLE, BUILDERS, DEFAULT_CCT, DEFAULT_FINISH, SHAPES, TIERS, clampSide, frameIndex} from '~/lib/als';
import {parseTiers} from '~/lib/bulk';
import {decode, encode} from '~/lib/als-grid';
import {AlsDesign, type DesignInit, type Photo} from '~/components/als/AlsDesign';

/**
 * /products/als-architectural-linear-system/design — the ALS configurator
 * (Apple buy page × Tesla design page). The build lives in the query string
 * (?shape=&a=&b=&finish=&cct=&qty=, a/b = side lengths in ft; shape=custom&c=
 * = a custom grid, see app/lib/als-grid.ts), so a layout can be shared as a link.
 * Other handles 404: only ALS is built from parts.
 */
export const meta: Route.MetaFunction = ({location}) =>
  seo({
    title: `Design your ALS layout | ${COMPANY_NAME}`,
    description:
      'Pick a shape, side lengths, finish and color temperature. See every ALS section and connector it takes, priced, and add them to your cart.',
    url: location.pathname,
    type: 'product',
    // Preview-stage page: keep it out of search until the owner signs off.
    noindex: true,
  });

export async function loader({context, params, request}: Route.LoaderArgs) {
  if (params.handle !== ALS_HANDLE) throw new Response(null, {status: 404});
  const data = await context.storefront.query(ALS_DESIGN_QUERY);
  if (!data.als) throw new Response(null, {status: 404});

  const photos: Record<number, Photo> = {};
  for (const img of data.als.images.nodes) photos[frameIndex(img.url)] = img;

  const q = new URL(request.url).searchParams;
  const grid = q.get('shape') === 'custom' ? decode(q.get('c')) : null;
  const shape = SHAPES.find((s) => s.id === q.get('shape')) ?? SHAPES[0];
  const pick = (v: string | null, ok: string[], d: string) => (v && ok.includes(v) ? v : d);
  const b = BUILDERS[shape.id];
  const initial: DesignInit = {
    shape: grid ? 'custom' : shape.id,
    custom: grid ? encode(grid) : null,
    dims: b.sides.map((s, i) => clampSide(Number(q.get(i ? 'b' : 'a')) || b.def[i], s)),
    finish: pick(q.get('finish'), ['Black', 'White'], DEFAULT_FINISH),
    cct: pick(q.get('cct'), ['3000K', '3500K', '4000K'], DEFAULT_CCT),
    qty: Math.min(99, Math.max(1, Number(q.get('qty')) || 1)),
  };

  // Live steps from custom.volume_tiers (the cart Function reads the same);
  // until that is set, the preview ladder in app/lib/als.ts shows as a mock.
  const live = parseTiers(data.als.tiers?.value);

  return {
    photos,
    initial,
    tiers: live.length ? live : TIERS,
    live: live.length > 0,
    parts: {
      sections: data.als.variants.nodes,
      connectors: {
        L: data.l?.variants.nodes ?? [],
        T: data.t?.variants.nodes ?? [],
        X: data.x?.variants.nodes ?? [],
        Y: data.y?.variants.nodes ?? [],
      },
    },
  };
}

export default function AlsDesignRoute() {
  const {parts, photos, initial, tiers, live} = useLoaderData<typeof loader>();
  return <AlsDesign parts={parts} photos={photos} initial={initial} tiers={tiers} live={live} path={`/products/${ALS_HANDLE}/design`} />;
}

const ALS_DESIGN_QUERY = `#graphql
  fragment AlsDesignPart on ProductVariant {
    id
    availableForSale
    price { amount currencyCode }
    selectedOptions { name value }
  }
  query AlsDesign($country: CountryCode, $language: LanguageCode)
  @inContext(country: $country, language: $language) {
    als: product(handle: "als-architectural-linear-system") {
      images(first: 30) { nodes { id url altText width height } }
      tiers: metafield(namespace: "custom", key: "volume_tiers") { value }
      variants(first: 50) { nodes { ...AlsDesignPart } }
    }
    l: product(handle: "l-connector-als-system") {
      variants(first: 5) { nodes { ...AlsDesignPart } }
    }
    t: product(handle: "t-connector-als-system") {
      variants(first: 5) { nodes { ...AlsDesignPart } }
    }
    x: product(handle: "x-connector-als-system") {
      variants(first: 5) { nodes { ...AlsDesignPart } }
    }
    y: product(handle: "y-connector-als-system") {
      variants(first: 5) { nodes { ...AlsDesignPart } }
    }
  }
` as const;
