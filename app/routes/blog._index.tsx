import {useMemo, useState} from 'react';
import {Link, useLoaderData} from 'react-router';
import {Image} from '@shopify/hydrogen';
import {Clock} from 'lucide-react';
import type {Route} from './+types/blog._index';
import {seo} from '~/lib/seo';
import {Reveal} from '~/components/Reveal';
import {COMPANY_NAME} from '~/lib/site';
import {cn, responsive} from '~/lib/utils';
import {categoryServiceHref} from '~/lib/blog';
import {Subscription} from '~/components/Footer';
import installation from '~/assets/resort-3.jpg?url';
import russAvatar from '~/assets/russ-avatar.jpg?url';

export const meta: Route.MetaFunction = ({location}) => {
  return seo({
    title: `Blog | ${COMPANY_NAME}`,
    description:
      'Practical notes on lighting, energy and code — from the team that designs and installs it across Los Angeles.',
    url: location.pathname,
  });
};

export async function loader({context}: Route.LoaderArgs) {
  const result = await context.storefront
    .query(JOURNAL_QUERY)
    .catch((error: Error) => {
      console.error(error);
      return null;
    });
  return {articles: result?.articles?.nodes ?? []};
}

type Post = {
  image?: {
    url: string;
    altText?: string | null;
    width?: number | null;
    height?: number | null;
  } | null;
  cat: string;
  title: string;
  excerpt: string;
  author: string;
  authorPhoto?: string;
  authorHref?: string;
  date: string;
  href: string;
  read: string;
};

const initials = (n: string) =>
  n
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('');
// Same estimate as the article page (blog.$articleHandle) so the two match.
const readTime = (html: string) =>
  Math.max(
    1,
    Math.round(
      html
        .replace(/<[^>]+>/g, ' ')
        .trim()
        .split(/\s+/).length / 200,
    ),
  );
const fmtDate = (iso?: string | null) =>
  iso
    ? new Intl.DateTimeFormat('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      }).format(new Date(iso))
    : '';

/** Category chip — links to the related service when one is mapped. */
function CategoryBadge({cat, className}: {cat: string; className?: string}) {
  const href = categoryServiceHref(cat);
  const base = cn('rounded-sm bg-parchment font-medium text-ink', className);
  return href ? (
    <Link
      to={href}
      prefetch="intent"
      className={cn(
        base,
        'inline-flex min-h-11 items-center hover:bg-ink hover:text-white',
      )}
    >
      {cat}
    </Link>
  ) : (
    <span className={base}>{cat}</span>
  );
}

/** Author avatar + name + date. Name/photo link to the author page when set. */
function AuthorMeta({
  post,
  avatarClass,
  initialsClass,
  className,
}: {
  post: Post;
  avatarClass: string;
  initialsClass: string;
  className?: string;
}) {
  const avatar = post.authorPhoto ? (
    <img src={post.authorPhoto} alt={post.author} className={avatarClass} />
  ) : (
    <span className={initialsClass}>{initials(post.author)}</span>
  );
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      {post.authorHref ? (
        <Link
          to={post.authorHref}
          prefetch="intent"
          aria-hidden
          tabIndex={-1}
          className="grid size-11 place-items-center"
        >
          {avatar}
        </Link>
      ) : (
        avatar
      )}
      <div className="leading-tight">
        <p className="type-fine font-medium text-ink">
          {post.authorHref ? (
            <Link
              to={post.authorHref}
              prefetch="intent"
              className="inline-flex min-h-11 items-center underline-offset-4 hover:underline"
            >
              {post.author}
            </Link>
          ) : (
            post.author
          )}
        </p>
        <p className="type-fine text-ink-subtle">{post.date}</p>
      </div>
    </div>
  );
}

export default function Journal() {
  const {articles} = useLoaderData<typeof loader>();

  const posts: Post[] = articles.map((a) => ({
    image: a.image,
    cat: a.tags?.[0] ?? 'Article',
    title: a.title,
    excerpt: a.excerpt ?? '',
    author: a.author?.name ?? 'LA Lighting Team',
    authorPhoto: a.author?.name === 'Russ Oshkin' ? russAvatar : undefined,
    authorHref:
      a.author?.name === 'Russ Oshkin' ? '/team/russ-oshkin' : undefined,
    date: fmtDate(a.publishedAt),
    href: `/blog/${a.handle}`,
    read: `${readTime(a.contentHtml ?? '')} min`,
  }));

  const categories = useMemo(
    () => ['All', ...new Set(posts.map((p) => p.cat))],
    [posts],
  );
  const [tab, setTab] = useState('All');
  const filtered = tab === 'All' ? posts : posts.filter((p) => p.cat === tab);
  const [featured, ...rest] = filtered;

  return (
    <div className="bg-canvas">
      {/* header */}
      <header className="border-b border-hairline">
        <div className="container-page pt-12 pb-10 md:pt-16">
          <Reveal>
            <h1 className="type-display max-w-2xl">
              Notes on light, energy &amp; code.
            </h1>
            <p className="type-body mt-4 max-w-xl text-ink-muted">
              Practical writing on lighting, energy and getting a room to feel
              right — from the team that designs and installs it.
            </p>
          </Reveal>
        </div>
      </header>

      <section className="container-page py-12">
        {categories.length > 2 && (
          <Reveal>
            <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setTab(cat)}
                  className={cn(
                    'press min-h-11 shrink-0 rounded-sm border px-4 py-2 type-caption font-medium',
                    tab === cat
                      ? 'border-ink bg-ink text-white'
                      : 'border-hairline bg-canvas text-ink hover:border-ink/40',
                  )}
                >
                  {cat}
                </button>
              ))}
            </div>
          </Reveal>
        )}

        {posts.length === 0 && (
          <p className="type-body">
            No articles are available right now.{' '}
            <Link to="/projects" className="link-line">
              Explore lighting projects
            </Link>
          </p>
        )}

        {/* featured */}
        {featured && (
          <Reveal>
            <div
              className={`lift group grid overflow-hidden rounded-lg border border-hairline bg-canvas md:grid-cols-2 ${categories.length > 2 ? 'mt-8' : ''}`}
            >
              <Link
                to={featured.href}
                prefetch="intent"
                aria-hidden
                tabIndex={-1}
                className="img-zoom relative block aspect-[16/10] overflow-hidden md:order-2 md:aspect-auto md:min-h-80"
              >
                <PostImage
                  post={featured}
                  eager
                  className="h-full w-full object-cover md:absolute md:inset-0"
                />
              </Link>
              <div className="flex flex-col justify-center p-7 sm:p-10 md:order-1">
                <div className="flex items-center gap-3 type-fine text-ink-subtle">
                  <CategoryBadge cat={featured.cat} className="px-2.5 py-1" />
                  <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap">
                    <Clock className="size-3.5" /> {featured.read} read
                  </span>
                </div>
                <h2 className="type-display-sm mt-4 line-clamp-2 text-ink">
                  <Link
                    to={featured.href}
                    prefetch="intent"
                    className="inline-flex min-h-11 items-center underline-offset-4 hover:underline"
                  >
                    {featured.title}
                  </Link>
                </h2>
                {featured.excerpt && (
                  <p className="type-body mt-3 line-clamp-3 max-w-md text-ink-muted">
                    {featured.excerpt}
                  </p>
                )}
                <AuthorMeta
                  post={featured}
                  className="mt-6"
                  avatarClass="size-9 rounded-full object-cover"
                  initialsClass="grid size-9 place-items-center rounded-full bg-parchment type-caption-strong text-ink"
                />
              </div>
            </div>
          </Reveal>
        )}

        {/* grid */}
        <div
          className={`grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 ${rest.length ? 'mt-8' : ''}`}
        >
          {rest.map((p, i) => (
            <Reveal as="article" key={p.title} delay={(i % 3) * 60}>
              <div className="lift group flex h-full flex-col overflow-hidden rounded-lg border border-hairline bg-canvas">
                <Link
                  to={p.href}
                  prefetch="intent"
                  aria-hidden
                  tabIndex={-1}
                  className="img-zoom block overflow-hidden"
                  style={{aspectRatio: '11 / 6'}}
                >
                  <PostImage post={p} className="h-full w-full object-cover" />
                </Link>
                <div className="flex flex-1 flex-col p-6">
                  <div className="flex items-center gap-3 type-fine text-ink-subtle">
                    <CategoryBadge cat={p.cat} className="px-2 py-0.5" />
                    <span className="inline-flex items-center gap-1">
                      <Clock className="size-3" /> {p.read}
                    </span>
                  </div>
                  <h3 className="mt-3 text-lg font-semibold leading-snug tracking-tight text-ink">
                    <Link
                      to={p.href}
                      prefetch="intent"
                      className="inline-flex min-h-11 items-center underline-offset-4 hover:underline"
                    >
                      {p.title}
                    </Link>
                  </h3>
                  {p.excerpt && (
                    <p className="type-caption mt-2.5 flex-1 text-ink-muted">
                      {p.excerpt}
                    </p>
                  )}
                  <AuthorMeta
                    post={p}
                    className="mt-5"
                    avatarClass="size-8 rounded-full object-cover"
                    initialsClass="grid size-8 place-items-center rounded-full bg-parchment type-fine font-semibold text-ink"
                  />
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* newsletter band */}
      <section className="bg-parchment">
        <div className="container-page section-y">
          <Reveal className="mx-auto max-w-md text-center">
            <h2 className="type-display-sm text-ink">
              Get new posts in your inbox.
            </h2>
            <p className="type-body mt-3 text-ink-muted">
              A short note when we publish — lighting, energy and code, no
              filler.
            </p>
            <div className="text-left">
              <Subscription intent="newsletter" id="blog" />
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  );
}

function PostImage({
  post,
  className,
  eager,
}: {
  post: Post;
  className?: string;
  eager?: boolean;
}) {
  if (post.image) {
    return (
      <Image
        data={post.image}
        alt={post.title}
        // The featured (eager) image fills half the page, not a grid card.
        sizes={eager ? '(min-width: 768px) 50vw, 100vw' : '(min-width: 1024px) 400px, 100vw'}
        loading={eager ? 'eager' : 'lazy'}
        className={className}
      />
    );
  }
  return (
    <img
      {...responsive(installation)}
      sizes="(min-width: 768px) 50vw, 100vw"
      alt="Lighting at The Resort, Playa Vista"
      loading={eager ? 'eager' : 'lazy'}
      className={className}
    />
  );
}

const JOURNAL_QUERY = `#graphql
  query Journal($country: CountryCode, $language: LanguageCode)
    @inContext(country: $country, language: $language) {
    articles(first: 13, sortKey: PUBLISHED_AT, reverse: true) {
      nodes {
        id
        title
        handle
        excerpt
        contentHtml
        publishedAt
        tags
        image {
          id
          url
          altText
          width
          height
        }
        author: authorV2 {
          name
        }
        blog {
          handle
        }
      }
    }
  }
` as const;
