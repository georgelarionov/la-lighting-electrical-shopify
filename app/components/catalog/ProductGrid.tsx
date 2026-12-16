import {Link} from 'react-router';
import {ALS_HANDLE} from '~/lib/als';
import {B2BMoney} from '~/lib/b2b';
import type {CatalogProduct} from '~/lib/catalog';
import {FTC_HANDLE} from '~/lib/ftc';
import {CatalogImage} from './CatalogImage';

/** Keep the connector's distinguishing shape and mounting type visible on phones. */
function cardCopy(product: CatalogProduct) {
  const connector = product.title.match(
    /^Magnetic Track System: (.+ Connector) (?:\((.+)\)|(.+))$/,
  );
  if (connector) {
    return {
      title: `Magnetic ${connector[1]}`,
      detail: connector[2] ?? connector[3],
    };
  }

  const format =
    product.handle === ALS_HANDLE
      ? 'Linkable'
      : product.handle === FTC_HANDLE
        ? 'Standalone'
        : '';
  const finish = product.finish.join(' / ');
  const temperature =
    product.cct.length > 1
      ? `${product.cct[0]} to ${product.cct.at(-1)}`
      : product.cct[0];
  return {
    title: product.title,
    format,
    detail: finish || temperature || product.cat,
  };
}

export function ProductGrid({
  products,
  home = false,
}: {
  products: CatalogProduct[];
  home?: boolean;
}) {
  const {columns, sizes} = home
    ? {columns: 'md:grid-cols-4', sizes: '(min-width: 768px) 23vw, 46vw'}
    : products.length === 3
      ? {columns: 'md:grid-cols-3', sizes: '(min-width: 768px) 31vw, 46vw'}
      : {
          columns: 'md:grid-cols-3 lg:grid-cols-4',
          sizes: '(min-width: 1024px) 23vw, (min-width: 768px) 31vw, 46vw',
        };
  return (
    <ul
      className={`grid grid-cols-2 gap-x-4 gap-y-9 md:gap-x-6 md:gap-y-12 ${columns} ${home ? 'max-md:[&>li:nth-child(n+3)]:hidden' : ''}`}
    >
      {products.map((product, index) => {
        const {minVariantPrice, maxVariantPrice} = product.priceRange;
        const from =
          Number(minVariantPrice.amount) < Number(maxVariantPrice.amount);
        const {title, format, detail} = cardCopy(product);

        return (
          <li key={product.id} className="flex min-w-0 flex-col wrap-anywhere">
            <Link
              to={`/products/${product.handle}`}
              prefetch="intent"
              className="group flex flex-1 flex-col rounded-lg"
            >
              <div className="media-frame aspect-square w-full bg-tile md:max-h-[44svh]">
                <div className="size-full motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out motion-safe:group-hover:scale-105 motion-safe:group-focus-visible:scale-105 motion-safe:group-active:scale-98">
                  <CatalogImage
                    handle={product.handle}
                    image={product.featuredImage}
                    alt=""
                    sizes={sizes}
                    loading={!home && index < 2 ? 'eager' : 'lazy'}
                  />
                </div>
              </div>
              <h3 className="type-body mt-3 line-clamp-3 text-ink underline-offset-4 group-hover:underline md:mt-4 md:text-lead">
                {title}
              </h3>
              <p className="type-caption mt-1 mb-auto text-balance text-ink-subtle">
                {!product.availableForSale ? (
                  'Sold out'
                ) : format ? (
                  <>
                    {format}
                    <span className="hidden sm:inline"> · {detail}</span>
                  </>
                ) : (
                  detail
                )}
              </p>
              <div className="type-body-strong mt-2 flex flex-wrap items-baseline gap-x-1.5 text-ink tabular-nums">
                {from && (
                  <span className="type-caption font-normal text-ink-muted">
                    From
                  </span>
                )}
                <B2BMoney data={minVariantPrice} />
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
