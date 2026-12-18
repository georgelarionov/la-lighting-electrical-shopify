import {clsx, type ClassValue} from 'clsx';
import {twMerge} from 'tailwind-merge';

/**
 * Merge conditional class names and de-duplicate conflicting Tailwind
 * utilities. Used by every shadcn primitive and section component.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * `src` + `srcSet` for our own photos: `<img {...responsive(photo)} sizes="…">`.
 * On Oxygen assets sit on Shopify's CDN, which resizes by `?width=` and serves
 * AVIF/WebP; locally the parameter is ignored.
 */
export function responsive(src: string) {
  if (/^(blob|data):/.test(src)) return {src};
  const join = src.includes('?') ? '&' : '?';
  return {
    src,
    srcSet: [320, 480, 800, 1200, 1800]
      .map((w) => `${src}${join}width=${w} ${w}w`)
      .join(', '),
  };
}
