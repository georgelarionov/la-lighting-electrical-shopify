import {Link} from 'react-router';
import {Image} from '@shopify/hydrogen';
import type {HomeArticlesQuery} from 'storefrontapi.generated';

type Article = HomeArticlesQuery['articles']['nodes'][number];

/** Latest two real articles; a quiet "coming soon" tile holds the second slot on desktop. */
export function BlogPosts({articles}: {articles: Article[]}) {
  if (!articles.length) return null;
  const posts = articles.slice(0, 2);
  const single = posts.length === 1;

  return (
    <section className="container-page pb-section">
      <div className="mb-5 flex items-center justify-between gap-5 md:mb-7">
        <h2 className="type-display">From the blog</h2>
        <Link to="/blog" className="link-line">
          All articles
        </Link>
      </div>
      <ul
        className={`grid gap-x-6 gap-y-10 ${single ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}
      >
        {posts.map((post) => (
          <li key={post.id} className={single ? 'md:col-span-2' : undefined}>
            <Link
              to={`/blog/${post.handle}`}
              prefetch="intent"
              className="group block"
            >
              {post.image ? (
                <div className="media-frame">
                  <Image
                    data={post.image}
                    alt=""
                    aspectRatio={single ? '16/9' : '3/2'}
                    sizes={
                      single
                        ? '(min-width: 768px) 66vw, 100vw'
                        : '(min-width: 768px) 50vw, 100vw'
                    }
                    loading="lazy"
                    className="w-full object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-out motion-safe:group-hover:scale-[1.02]"
                  />
                </div>
              ) : null}
              {post.tags[0] ? (
                <p className="type-caption mt-4 text-ink-subtle">
                  {post.tags[0]}
                </p>
              ) : null}
              <h3 className="type-tagline mt-1.5 text-ink underline-offset-4 group-hover:underline">
                {post.title}
              </h3>
              {post.excerpt ? (
                <p className="type-caption mt-2 line-clamp-2 max-w-[56ch] text-ink-muted">
                  {post.excerpt}
                </p>
              ) : null}
            </Link>
          </li>
        ))}
        {single && (
          <li
            aria-hidden
            className="hidden h-40 place-items-center self-start rounded-lg bg-parchment md:grid"
          >
            <p className="type-caption text-ink-subtle">
              More articles coming soon
            </p>
          </li>
        )}
      </ul>
    </section>
  );
}
