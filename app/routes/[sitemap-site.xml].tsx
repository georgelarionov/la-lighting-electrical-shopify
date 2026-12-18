import {PROJECTS} from '~/lib/projects';
import {SITE_URL} from '~/lib/seo';
import {SERVICES} from '~/lib/services-catalog';

/**
 * Pages that live in code, not in Shopify, so Hydrogen's sitemap can't see
 * them. Linked from the index in `[sitemap.xml].tsx`. Add new static routes here.
 */
const PATHS = [
  '/',
  '/collections',
  '/services',
  ...SERVICES.map((s) => `/services/${s.id}`),
  '/projects',
  ...PROJECTS.map((p) => `/projects/${p.handle}`),
  '/visualizer',
  '/lighting-calculator',
  '/contact',
  '/pages/about',
  '/team/russ-oshkin',
  '/privacy-policy',
  '/terms',
];

export function loader() {
  const urls = PATHS.map((p) => `<url><loc>${SITE_URL}${p}</loc></url>`);
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`,
    {
      headers: {
        'Content-Type': 'application/xml',
        'Cache-Control': `max-age=${60 * 60 * 24}`,
      },
    },
  );
}
