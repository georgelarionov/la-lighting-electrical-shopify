// Clean product card images: app/assets/catalog/<product-handle>.jpg — square,
// seamless #f0f0f0 background, the whole product in frame. Each is a retouch of
// that product's own Shopify photo (same product, new background), never an
// invented scene. Drop a file in with the handle as its name; no code change.
const files = import.meta.glob<string>('../assets/catalog/*.jpg', {
  eager: true,
  query: '?url',
  import: 'default',
});

const byHandle: Record<string, string> = Object.fromEntries(
  Object.entries(files).map(([path, url]) => [
    path.slice(path.lastIndexOf('/') + 1, -'.jpg'.length),
    url,
  ]),
);

export const cardImage = (handle: string): string | undefined =>
  byHandle[handle];
