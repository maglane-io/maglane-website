import { Logo } from '../components/Logo';
import { LINKS } from '../content';
import Footer from '../sections/Footer';
import type { ParsedBlogPost } from './markdown';

function formatDisplayDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  if (!year || !month || !day || !months[month - 1]) return isoDate;
  return `${months[month - 1]} ${day}, ${year}`;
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
        <div className="wrap blog-shell">
          <nav className="blog-crumb" aria-label="Breadcrumb">
            <a href="/">Home</a>
            <span aria-hidden="true">/</span>
            <span aria-current="page">Blog</span>
          </nav>

          <header className="blog-index-head">
            <h1 className="blog-h1">Blog</h1>
            <p className="lead">
              Migration guides and operational notes for running self-hosted rotating proxy pools.
            </p>
            <p className="blog-index-links">
              <a href={LINKS.rss}>RSS feed</a>
              <span aria-hidden="true">·</span>
              <a href={LINKS.docs}>Documentation</a>
              <span aria-hidden="true">·</span>
              <a href={LINKS.github} target="_blank" rel="noopener noreferrer">
                GitHub
              </a>
            </p>
          </header>

          <ol className="blog-list">
            {posts.map((post) => (
              <li key={post.slug} className="blog-card">
                <article>
                  <div className="blog-meta">
                    <time dateTime={post.date}>{formatDisplayDate(post.date)}</time>
                    <span aria-hidden="true">·</span>
                    <span>{post.readingMinutes} min read</span>
                    {post.tags.length > 0 ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="blog-tags-inline">{post.tags.join(' · ')}</span>
                      </>
                    ) : null}
                  </div>
                  <h2 className="blog-card-title">
                    <a href={`/blog/${post.slug}/`}>{post.title}</a>
                  </h2>
                  <p className="blog-card-desc">{post.description}</p>
                  <a className="blog-card-more" href={`/blog/${post.slug}/`}>
                    Read guide →
                  </a>
                </article>
              </li>
            ))}
          </ol>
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
