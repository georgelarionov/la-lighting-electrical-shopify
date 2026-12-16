import {useState} from 'react';
import {Image} from '@shopify/hydrogen';
import {ImageOff} from 'lucide-react';
import {cardImage} from '~/lib/catalog-media';
import type {CatalogProduct} from '~/lib/catalog';

type Props = {
  handle: string;
  image: CatalogProduct['featuredImage'] | null;
  alt: string;
  sizes: string;
  loading?: 'lazy' | 'eager';
};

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
        src={cutout}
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
