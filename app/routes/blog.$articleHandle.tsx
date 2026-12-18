import {useEffect, useState} from 'react';
import {Link, redirect, useLoaderData} from 'react-router';
import {Image} from '@shopify/hydrogen';
import type {Route} from './+types/blog.$articleHandle';
import {Clock} from 'lucide-react';
import {redirectIfHandleIsLocalized} from '~/lib/redirect';
import {Reveal} from '~/components/Reveal';
import {absUrl, seo, SITE_URL, ORG_ID, ORG_LOGO} from '~/lib/seo';
import {COMPANY_NAME} from '~/lib/site';
import {categoryServiceHref} from '~/lib/blog';
import russAvatar from '~/assets/russ-avatar.jpg?url';
import {responsive} from '~/lib/utils';

// The blog's real author. When an article's Shopify author matches, the byline
// links to the author bio page and carries a photo (EEAT). The byline uses a
// tight head-and-shoulders crop so the face reads in the small avatar circle.
const AUTHOR_RUSS = {
  name: 'Russ Oshkin',
  href: '/team/russ-oshkin',
  photo: russAvatar,
  linkedin: 'https://www.linkedin.com/in/russ-oshkin/',
};

/* ============================================================
   Article (blog post) — 1:1 port of the MagicPath "Blog Post".
   Renders real Shopify articles only.
   ============================================================ */

type NormArticle = {
  title: string;
  category: string;
  author: {name: string; bio: string; href?: string; photo?: string};
  dateISO: string;
  readMins: number;
  hero: string | null;
  heroAlt: string;
  description: string;
  html: string;
};

// The Shopify blog these articles live in. URLs are flat (/blog/<handle>) —
// the blog handle is fixed here, not part of the path.
const BLOG_HANDLE = 'news';

const RETIRED = new Set([
  'choosing-color-temperature',
  'led-retrofits-that-pay',
  'what-title-24-means',
]);

export const meta: Route.MetaFunction = ({data, location}) => {
  const a = data?.article;
  const img = a?.hero ? absUrl(a.hero) : undefined;
  const base = seo({
    title: `${a?.title ?? 'Blog'} | ${COMPANY_NAME}`,
    description: a?.description,
    url: location.pathname,
    type: 'article',
    image: img,
    preload: a?.hero
      ? {src: a.hero, sizes: '(min-width: 1280px) 1200px, 100vw'}
      : undefined,
  });
  if (!a) return base;

  const isRuss = a.author.name === AUTHOR_RUSS.name;
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: a.title,
    ...(img ? {image: [img]} : {}),
    datePublished: a.dateISO,
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': `${SITE_URL}${location.pathname}`,
    },
    author: {
      '@type': 'Person',
      name: a.author.name,
      ...(a.author.href ? {url: `${SITE_URL}${a.author.href}`} : {}),
      ...(isRuss ? {jobTitle: 'Owner', sameAs: [AUTHOR_RUSS.linkedin]} : {}),
    },
    publisher: {
      '@type': 'Organization',
      '@id': ORG_ID,
      name: COMPANY_NAME,
      url: SITE_URL,
      logo: {'@type': 'ImageObject', url: ORG_LOGO},
    },
  };
  return [...base, {'script:ld+json': ld}];
};

/** Article photos come from the editor at full size; let the CDN resize them. */
function resizeImages(html: string) {
  return html.replace(
    /<img(?![^>]*\ssrcset=)([^>]*?\ssrc="(https:\/\/cdn\.shopify\.com\/[^"]+)")/gi,
    (_, attrs: string, src: string) =>
      `<img srcset="${responsive(src.replaceAll('&amp;', '&')).srcSet?.replaceAll('&', '&amp;')}" sizes="(min-width: 768px) 720px, 100vw"${attrs}`,
  );
}

function readTime(html: string) {
  const words = html
    .replace(/<[^>]+>/g, ' ')
    .trim()
    .split(/\s+/).length;
  return Math.max(1, Math.round(words / 200));
}

const initials = (n: string) =>
  n
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('');

export async function loader(args: Route.LoaderArgs) {
  const criticalData = await loadCriticalData(args);
  return {...criticalData};
}

async function loadCriticalData({context, request, params}: Route.LoaderArgs) {
  const {articleHandle} = params;

  if (!articleHandle) {
    throw new Response('Not found', {status: 404});
  }

  const {blog} = await context.storefront.query(ARTICLE_QUERY, {
    variables: {blogHandle: BLOG_HANDLE, articleHandle},
  });

  // Real Shopify article — render it in the same template.
  if (blog?.articleByHandle) {
    redirectIfHandleIsLocalized(request, {
      handle: articleHandle,
      data: blog.articleByHandle,
    });

    const a = blog.articleByHandle;
    const authorName = a.author?.name ?? 'LA Lighting Team';
    const isRuss = authorName === AUTHOR_RUSS.name;
    const article: NormArticle = {
      title: a.title,
      category: a.tags?.[0] ?? 'Article',
      author: {
        name: authorName,
        bio: isRuss
          ? `Owner of ${COMPANY_NAME}, a boutique C-10 licensed lighting and electrical contractor in Los Angeles. Designing, fabricating and installing architectural lighting since 2004.`
          : `Writes about the practical side of getting light right in real rooms, for ${COMPANY_NAME}.`,
        href: isRuss ? AUTHOR_RUSS.href : undefined,
        photo: isRuss ? AUTHOR_RUSS.photo : undefined,
      },
      dateISO: a.publishedAt,
      readMins: readTime(a.contentHtml),
      hero: a.image?.url ?? null,
      // Rule: a blog post's cover image alt always matches the article title.
      heroAlt: a.title,
      description:
        a.seo?.description ?? `${a.title} — notes from ${COMPANY_NAME}.`,
      html: a.contentHtml,
    };
    const related = blog.articles.nodes
      .filter((r) => r.handle !== a.handle)
      .slice(0, 3);
    return {article, related};
  }

  // Retired demo posts: send old links to the blog instead of a 404.
  if (RETIRED.has(articleHandle)) throw redirect('/blog', 301);

  throw new Response(null, {status: 404});
}

/** Thin top reading-progress bar driven by scroll position. */
function ProgressBar() {
  const [pct, setPct] = useState(0);
  useEffect(() => {
    const onScroll = () => {
      const el = document.documentElement;
      const max = el.scrollHeight - el.clientHeight;
      setPct(max > 0 ? Math.min(100, (el.scrollTop / max) * 100) : 0);
    };
    window.addEventListener('scroll', onScroll, {passive: true});
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return (
    <div className="fixed inset-x-0 top-0 z-[60] h-0.5 bg-transparent">
      <div
        className="h-full bg-primary transition-[width] duration-150"
        style={{width: `${pct}%`}}
      />
    </div>
  );
}

export default function Article() {
  const {article, related} = useLoaderData<typeof loader>();
  const {title, hero, heroAlt, category, author, html, readMins} = article;
  const backTo = '/blog';
  const serviceHref = categoryServiceHref(category);

  const publishedDate = new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(article.dateISO));

  return (
    <div className="bg-canvas font-body text-ink antialiased">
      <ProgressBar />

      {/* title block */}
      <div className="mx-auto max-w-[760px] px-5 pt-9 pb-8 sm:px-6 md:pt-14">
        <Link
          to={backTo}
          prefetch="intent"
          className="press inline-flex items-center gap-1 text-[13px] text-ink-subtle transition-colors hover:text-ink"
        >
          Back to the blog
        </Link>
        <Reveal>
          <div className="mt-6 flex items-center gap-3 text-[12px] text-ink-subtle">
            {serviceHref ? (
              <Link
                to={serviceHref}
                prefetch="intent"
                className="rounded-sm bg-parchment px-2.5 py-1 font-medium text-ink transition-colors hover:bg-ink hover:text-white"
              >
                {category}
              </Link>
            ) : (
              <span className="rounded-sm bg-parchment px-2.5 py-1 font-medium text-ink">
                {category}
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3.5" /> {readMins} min read
            </span>
          </div>
          <h1 className="mt-5 font-heading text-[34px] leading-[1.08] tracking-[-0.02em] text-ink sm:text-[44px]">
            {title}
          </h1>
          <div className="mt-6 flex items-center gap-3">
            {author.photo ? (
              <img
                {...responsive(author.photo)}
                sizes="48px"
                alt={author.name}
                className="size-10 rounded-full object-cover"
              />
            ) : (
              <span className="grid size-10 place-items-center rounded-full bg-parchment text-[13px] font-semibold text-ink">
                {initials(author.name)}
              </span>
            )}
            <div className="leading-tight">
              <p className="text-[13.5px] font-medium text-ink">
                {author.href ? (
                  <Link
                    to={author.href}
                    prefetch="intent"
                    className="transition-colors hover:text-primary"
                  >
                    {author.name}
                  </Link>
                ) : (
                  author.name
                )}
              </p>
              <time
                dateTime={article.dateISO}
                className="text-[12px] text-ink-subtle"
              >
                {publishedDate}
              </time>
            </div>
          </div>
        </Reveal>
      </div>

      {/* hero image */}
      {hero && (
        <div className="mx-auto max-w-[1120px] px-5 sm:px-8">
          <Reveal>
            <div className="overflow-hidden rounded-lg border border-hairline">
              <img
                {...responsive(hero)}
                fetchPriority="high"
                sizes="(min-width: 1280px) 1200px, 100vw"
                alt={heroAlt}
                className="aspect-[16/9] w-full object-cover"
              />
            </div>
          </Reveal>
        </div>
      )}

      {/* body */}
      <article className="mx-auto max-w-[720px] px-5 py-14 sm:px-6">
        <div className="flex flex-col gap-6 text-[17px] leading-[1.7] text-ink/85">
          <div className="rich-text" dangerouslySetInnerHTML={{__html: resizeImages(html)}} />
        </div>

        {/* author card */}
        <div className="mt-12 flex items-start gap-4 rounded-lg border border-hairline bg-parchment p-6">
          {author.photo ? (
            <img
              {...responsive(author.photo)}
                sizes="48px"
              alt={author.name}
              className="size-12 shrink-0 rounded-full object-cover"
            />
          ) : (
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-canvas text-[15px] font-semibold text-ink">
              {initials(author.name)}
            </span>
          )}
          <div>
            <p className="text-[14.5px] font-medium text-ink">
              {author.href ? (
                <Link
                  to={author.href}
                  prefetch="intent"
                  className="transition-colors hover:text-primary"
                >
                  {author.name}
                </Link>
              ) : (
                author.name
              )}
            </p>
            <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">
              {author.bio}
            </p>
            {author.href ? (
              <Link
                to={author.href}
                prefetch="intent"
                className="mt-2 inline-flex items-center gap-1 text-[12.5px] font-medium text-primary hover:underline"
              >
                More about {author.name.split(' ')[0]}
              </Link>
            ) : null}
          </div>
        </div>
      </article>

      {/* CTA band */}
      <section className="bg-onyx text-white">
        <div className="mx-auto flex max-w-[820px] flex-col items-center px-5 py-16 text-center sm:px-8">
          <Reveal className="flex flex-col items-center">
            <h2 className="max-w-lg font-heading text-[28px] leading-tight tracking-[-0.02em] sm:text-[38px]">
              Not sure what to spec? We’ll draw it.
            </h2>
            <p className="mt-4 max-w-md text-[15px] text-white/70">
              Send us your space and get a free photometric plan — fixture list,
              spacing and color temperature, matched to how you’ll use the room.
            </p>
            <Link
              to="/lighting-calculator"
              prefetch="intent"
              className="press mt-7 inline-flex h-12 items-center gap-2 rounded-sm bg-white px-7 text-[14px] font-medium text-ink hover:bg-white/90"
            >
              Start my free lighting plan
            </Link>
          </Reveal>
        </div>
      </section>

      {/* related: real articles only; hidden until there are others */}
      {related.length > 0 ? (
        <section className="container-page section-y">
          <div className="flex items-end justify-between gap-6">
            <h2 className="type-display-sm text-ink">Keep reading</h2>
            <Link to="/blog" className="link-line shrink-0">
              All articles
            </Link>
          </div>
          <ul className="mt-8 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((r) => (
              <li key={r.handle}>
                <Link
                  to={`/blog/${r.handle}`}
                  prefetch="intent"
                  className="group block"
                >
                  {r.image ? (
                    <div className="media-frame">
                      <Image
                        data={r.image}
                        alt=""
                        aspectRatio="3/2"
                        sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw"
                        className="w-full object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-out motion-safe:group-hover:scale-[1.03]"
                      />
                    </div>
                  ) : null}
                  {r.tags?.[0] ? (
                    <p className="type-caption mt-4 text-ink-subtle">
                      {r.tags[0]}
                    </p>
                  ) : null}
                  <h3 className="type-tagline mt-1.5 text-ink underline-offset-4 group-hover:underline">
                    {r.title}
                  </h3>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <div className="container-page py-10 text-center">
          <Link to="/blog" className="link-line">
            Browse all articles
          </Link>
        </div>
      )}
    </div>
  );
}

// NOTE: https://shopify.dev/docs/api/storefront/latest/objects/blog#field-blog-articlebyhandle
const ARTICLE_QUERY = `#graphql
  query Article(
    $articleHandle: String!
    $blogHandle: String!
    $country: CountryCode
    $language: LanguageCode
  ) @inContext(language: $language, country: $country) {
    blog(handle: $blogHandle) {
      handle
      articles(first: 4, sortKey: PUBLISHED_AT, reverse: true) {
        nodes {
          handle
          title
          tags
          image {
            url
            altText
            width
            height
          }
        }
      }
      articleByHandle(handle: $articleHandle) {
        handle
        title
        contentHtml
        publishedAt
        tags
        author: authorV2 {
          name
        }
        image {
          id
          altText
          url
          width
          height
        }
        seo {
          description
          title
        }
      }
    }
  }
` as const;
