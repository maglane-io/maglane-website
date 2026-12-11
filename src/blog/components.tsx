import { Logo } from '../components/Logo';
import { LINKS } from '../content';
import Footer from '../sections/Footer';
import type { ParsedBlogPost } from './markdown';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatDisplayDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  if (!year || !month || !day || !MONTHS[month - 1]) return isoDate;
  return `${MONTHS[month - 1]} ${day}, ${year}`;
}

/** "Dec 6": the index shows the year once per group, so entries omit it. */
function formatMonthDay(isoDate: string): string {
  const [, month, day] = isoDate.split('-').map(Number);
  if (!month || !day || !MONTHS[month - 1]) return isoDate;
  return `${MONTHS[month - 1]} ${day}`;
}

/** Posts arrive sorted newest first, so consecutive runs share a year. */
function groupByYear(posts: ParsedBlogPost[]): { year: string; posts: ParsedBlogPost[] }[] {
  const groups: { year: string; posts: ParsedBlogPost[] }[] = [];
  for (const post of posts) {
    const year = post.date.slice(0, 4);
    const last = groups[groups.length - 1];
    if (last && last.year === year) last.posts.push(post);
    else groups.push({ year, posts: [post] });
  }
  return groups;
}

export function BlogHeader({ active = 'blog' }: { active?: 'blog' | 'post' }) {
  return (
    <div className="blog-topbar">
      <header className="wrap head">
        <Logo href="/" />
        <nav className="nav" aria-label="Main">
          <a className="nav-hide" href="/#how-it-works">
            How it works
          </a>
          <a href={LINKS.blog} aria-current={active === 'blog' ? 'page' : undefined}>
            Blog
          </a>
          <a href={LINKS.docs}>Docs</a>
          <a className="btn btn-cream btn-sm" href={LINKS.github} target="_blank" rel="noopener noreferrer">
            GitHub
          </a>
        </nav>
      </header>
    </div>
  );
}

export function BlogIndexPage({ posts }: { posts: ParsedBlogPost[] }) {
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <BlogHeader active="blog" />
      <main id="main" className="blog-main">
        <div className="wrap">
          <nav className="blog-crumb" aria-label="Breadcrumb">
            <a href="/">Home</a>
            <span aria-hidden="true">/</span>
            <span aria-current="page">Blog</span>
          </nav>

          <header className="blog-index-head">
            <div>
              <h1 className="blog-h1">Blog</h1>
              <p className="lead">
                Migration guides and operational notes for running self-hosted rotating proxy pools.
              </p>
            </div>
            <nav className="blog-index-links" aria-label="Blog links">
              <a href={LINKS.rss}>RSS feed</a>
              <a href={LINKS.docs}>Documentation</a>
            </nav>
          </header>

          {groupByYear(posts).map(({ year, posts: yearPosts }) => (
            <section key={year} className="blog-year" aria-labelledby={`blog-year-${year}`}>
              <h2 id={`blog-year-${year}`} className="blog-year-label">
                {year}
              </h2>
              <ol className="blog-entries">
                {yearPosts.map((post) => (
                  <li key={post.slug} className="blog-entry">
                    <article>
                      <h3 className="blog-entry-title">
                        <a href={`/blog/${post.slug}/`}>{post.title}</a>
                      </h3>
                      <p className="blog-entry-desc">{post.description}</p>
                      <p className="blog-entry-meta">
                        <time dateTime={post.date}>{formatMonthDay(post.date)}</time>
                        <span aria-hidden="true">·</span>
                        <span>{post.readingMinutes} min read</span>
                      </p>
                    </article>
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      </main>
      <Footer homeHref="/" />
    </>
  );
}

export function BlogPostPage({
  post,
  otherPosts,
}: {
  post: ParsedBlogPost;
  otherPosts: ParsedBlogPost[];
}) {
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <BlogHeader active="post" />
      <main id="main" className="blog-main">
        <div className="wrap blog-shell">
          <nav className="blog-crumb" aria-label="Breadcrumb">
            <a href="/">Home</a>
            <span aria-hidden="true">/</span>
            <a href={LINKS.blog}>Blog</a>
            <span aria-hidden="true">/</span>
            <span aria-current="page">{post.title}</span>
          </nav>

          <article className="blog-article">
            <header className="blog-post-head">
              <div className="blog-meta">
                <time dateTime={post.date}>Published {formatDisplayDate(post.date)}</time>
                {post.updated !== post.date ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <time dateTime={post.updated}>Updated {formatDisplayDate(post.updated)}</time>
                  </>
                ) : null}
                <span aria-hidden="true">·</span>
                <span>{post.readingMinutes} min read</span>
                <span aria-hidden="true">·</span>
                <span>
                  By{' '}
                  <a href={post.authorUrl} target="_blank" rel="noopener noreferrer">
                    {post.author}
                  </a>
                </span>
              </div>
              <h1 className="blog-h1">{post.title}</h1>
              <p className="blog-post-lead">{post.description}</p>
              {post.tags.length > 0 ? (
                <ul className="blog-tag-list" aria-label="Topics">
                  {post.tags.map((tag) => (
                    <li key={tag}>{tag}</li>
                  ))}
                </ul>
              ) : null}
            </header>

            <div className="prose" dangerouslySetInnerHTML={{ __html: post.html }} />

            <aside className="blog-cta" aria-label="Next steps">
              <p className="blog-cta-k">next steps</p>
              <p className="blog-cta-p">
                Ready to run Maglane on your own hardware? Start with the{' '}
                <a href={LINKS.installation}>installation guide</a>, walk through{' '}
                <a href={LINKS.firstProxy}>your first proxy workflow</a>, or ask a setup question in{' '}
                <a href={LINKS.discussions} target="_blank" rel="noopener noreferrer">
                  GitHub Discussions
                </a>
                .
              </p>
            </aside>
          </article>

          {otherPosts.length > 0 ? (
            <section className="blog-more" aria-labelledby="blog-more-title">
              <h2 id="blog-more-title" className="blog-more-title">
                More from the Maglane blog
              </h2>
              <ul className="blog-more-list">
                {otherPosts.map((item) => (
                  <li key={item.slug}>
                    <a href={`/blog/${item.slug}/`}>{item.title}</a>
                    <span>{formatDisplayDate(item.date)}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </main>
      <Footer homeHref="/" />
    </>
  );
}
