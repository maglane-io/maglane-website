import SiteHeader from '../components/SiteHeader';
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
      <SiteHeader current={active === 'blog' ? 'blog' : undefined} />
    </div>
  );
}

function Breadcrumb({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav className="blog-crumb" aria-label="Breadcrumb">
      <ol>
        {items.map((item) => (
          <li key={item.label}>
            {item.href ? <a href={item.href}>{item.label}</a> : <span aria-current="page">{item.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

function RssIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
      <circle cx="3.5" cy="12.5" r="1.75" fill="currentColor" />
      <path
        d="M2 7a7 7 0 0 1 7 7M2 2a12 12 0 0 1 12 12"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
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
        <div className="wrap blog-index-shell">
          <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Blog' }]} />

          <header className="blog-index-head">
            <div>
              <h1 className="blog-h1">Maglane Blog</h1>
              <p className="lead">
                Migration guides and operational notes for running self-hosted rotating proxy pools
                with <a href="/">Maglane</a>, the open-source proxy scraper, checker and rotator.
              </p>
            </div>
            <a className="blog-rss" href={LINKS.rss}>
              <RssIcon />
              RSS feed
            </a>
          </header>

          {groupByYear(posts).map(({ year, posts: yearPosts }) => (
            <section key={year} className="blog-year" aria-labelledby={`blog-year-${year}`}>
              <h2 id={`blog-year-${year}`} className="blog-year-label">
                {year}
              </h2>
              <ol className="blog-entries">
                {yearPosts.map((post) => (
                  <li key={post.slug} className="blog-entry">
                    <article aria-labelledby={`post-${post.slug}`}>
                      <h3 id={`post-${post.slug}`} className="blog-entry-title">
                        <a href={`/blog/${post.slug}/`}>{post.title}</a>
                      </h3>
                      <p className="blog-entry-desc">{post.description}</p>
                      <div className="blog-entry-foot">
                        <p className="blog-entry-meta">
                          <time dateTime={post.date}>{formatMonthDay(post.date)}</time>
                          <span aria-hidden="true">·</span>
                          <span>{post.readingMinutes} min read</span>
                        </p>
                        {post.tags.length > 0 ? (
                          <ul className="blog-entry-tags" aria-label="Topics">
                            {post.tags.slice(0, 3).map((tag) => (
                              <li key={tag}>{tag}</li>
                            ))}
                          </ul>
                        ) : null}
                        <span className="blog-entry-go" aria-hidden="true">
                          Read guide <span>→</span>
                        </span>
                      </div>
                    </article>
                  </li>
                ))}
              </ol>
            </section>
          ))}

          <aside className="blog-cta blog-index-cta" aria-labelledby="blog-index-cta-title">
            <h2 id="blog-index-cta-title" className="blog-cta-k">
              new to maglane?
            </h2>
            <p className="blog-cta-p">
              Start with the <a href={LINKS.installation}>installation guide</a>, walk through{' '}
              <a href={LINKS.firstProxy}>your first proxy workflow</a>, browse the{' '}
              <a href={LINKS.docs}>documentation</a>, or ask a setup question in{' '}
              <a href={LINKS.discussions} target="_blank" rel="noopener noreferrer">
                GitHub Discussions
              </a>
              .
            </p>
          </aside>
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
          <Breadcrumb
            items={[{ label: 'Home', href: '/' }, { label: 'Blog', href: LINKS.blog }, { label: post.title }]}
          />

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
