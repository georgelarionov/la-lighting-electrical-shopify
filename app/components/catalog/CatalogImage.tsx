import {useState} from 'react';
import {Image} from '@shopify/hydrogen';
import {Box, ImageOff} from 'lucide-react';
import {ALS_HANDLE} from '~/lib/als';
import {cardImage} from '~/lib/catalog-media';
import {ALS_CARD_DETAIL, type CatalogProduct} from '~/lib/catalog';
import {cn, responsive} from '~/lib/utils';

type Props = {
  handle: string;
  image: CatalogProduct['featuredImage'] | null;
  alt: string;
  sizes: string;
  loading?: 'lazy' | 'eager';
};

/** Keep the label still while the fixture responds to hover and focus. */
export function ProductCardMedia({
  className,
  ...props
}: Omit<Props, 'alt'> & {className?: string}) {
  return (
    <div className={cn('media-frame aspect-square w-full bg-tile', className)}>
      <div className="size-full motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out motion-safe:group-hover:scale-105 motion-safe:group-focus-visible:scale-105 motion-safe:group-active:scale-98">
        <CatalogImage {...props} alt="" />
      </div>
      {props.handle === ALS_HANDLE && (
        <span className="type-eyebrow absolute top-2 left-2 inline-flex items-center gap-1.5 text-ink md:top-4 md:left-4">
          <Box
            size={16}
            strokeWidth={1.5}
            aria-hidden
            className="hidden sm:block"
          />
          3D configurator
        </span>
      )}
    </div>
  );
}

/** For related products and compact search results with thumbnail images. */
export function ConfiguratorHint({handle}: {handle: string}) {
  if (handle !== ALS_HANDLE) return null;
  return (
    <p className="type-caption mt-1 text-pretty text-ink-subtle">
      {ALS_CARD_DETAIL}
    </p>
  );
}

/** Local cutouts and native-ratio Shopify photos share the same stage. */
export function CatalogImage({
  handle,
  image,
  alt,
  sizes,
  loading = 'lazy',
}: Props) {
  const cutout = cardImage(handle);
  const [failedCutout, setFailedCutout] = useState<string>();
  const [failedPhoto, setFailedPhoto] = useState<string>();
  const className = 'h-full w-full object-contain p-[6%]';
  if (cutout && cutout !== failedCutout) {
    return (
      <img
        data-cutout
        {...responsive(cutout)}
        sizes={sizes}
        alt={alt}
        className={className}
        loading={loading}
        decoding="async"
        onError={() => setFailedCutout(cutout)}
      />
    );
  }
  if (!image?.url || image.url === failedPhoto) {
    return (
      <span className="grid size-full place-items-center text-ink-subtle">
        <ImageOff size={20} strokeWidth={1.5} aria-hidden />
        <span className="sr-only">Image unavailable</span>
      </span>
    );
  }
  // Hydrogen fills empty alt from data.altText unless we clear both.
  return (
    <Image
      data={alt ? image : {...image, altText: ''}}
      alt={alt && (image.altText || alt)}
      sizes={sizes}
      loading={loading}
      className={className}
      onError={() => setFailedPhoto(image.url)}
    />
  );
}
