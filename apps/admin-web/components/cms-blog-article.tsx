import Link from 'next/link';
import type { ReactNode } from 'react';
import type { PublishedCmsBlogPost } from '@/lib/cms-public';

function inline(text: string, keyPrefix: string): ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g).filter(Boolean);
  return tokens.map((token, index) => {
    const key = `${keyPrefix}-${index}`;
    if (token.startsWith('**') && token.endsWith('**')) return <strong key={key}>{token.slice(2, -2)}</strong>;
    if (token.startsWith('*') && token.endsWith('*')) return <em key={key}>{token.slice(1, -1)}</em>;
    if (token.startsWith('`') && token.endsWith('`')) return <code key={key}>{token.slice(1, -1)}</code>;
    const link = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) {
      const href = link[2]!;
      if (href.startsWith('/') && !href.startsWith('//')) return <Link key={key} href={href}>{link[1]}</Link>;
      try { if (new URL(href).protocol === 'https:') return <a key={key} href={href} rel="noopener noreferrer">{link[1]}</a>; } catch { /* render unsafe links as plain text */ }
      return link[1];
    }
    return token;
  });
}

function ArticleBody({ body }: { body: string }) {
  const blocks = body.trim().split(/\n\s*\n/).filter(Boolean);
  return <div className="cms-blog-body">{blocks.map((block, index) => {
    const lines = block.split('\n');
    const heading = block.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      const content = inline(heading[2]!, `h-${index}`);
      return heading[1]!.length === 1 ? <h2 key={index}>{content}</h2> : <h3 key={index}>{content}</h3>;
    }
    if (lines.every((line) => /^\s*[-*]\s+/.test(line))) return <ul key={index}>{lines.map((line, lineIndex) => <li key={lineIndex}>{inline(line.replace(/^\s*[-*]\s+/, ''), `u-${index}-${lineIndex}`)}</li>)}</ul>;
    if (lines.every((line) => /^\s*\d+\.\s+/.test(line))) return <ol key={index}>{lines.map((line, lineIndex) => <li key={lineIndex}>{inline(line.replace(/^\s*\d+\.\s+/, ''), `o-${index}-${lineIndex}`)}</li>)}</ol>;
    if (lines.every((line) => line.startsWith('> '))) return <blockquote key={index}>{inline(lines.map((line) => line.slice(2)).join(' '), `q-${index}`)}</blockquote>;
    return <p key={index}>{lines.map((line, lineIndex) => <span key={lineIndex}>{inline(line, `p-${index}-${lineIndex}`)}{lineIndex < lines.length - 1 && <br />}</span>)}</p>;
  })}</div>;
}

export function CmsBlogArticle({ post, labels = {} }: { post: PublishedCmsBlogPost; labels?: Record<string, string> }) {
  const published = post.publishedAt ? new Date(post.publishedAt) : null;
  const text = (key: string) => labels[key] ?? '';
  return <main className="cms-blog-article container">
    <Link href="/blog" className="cms-blog-back">← {text('backToArticlesLabel')}</Link>
    <header className="cms-blog-article-header">
      <div className="hero-eyebrow"><span className="section-badge">{post.category || text('defaultCategoryLabel')}</span></div>
      <h1 className="font-serif">{post.title}</h1>
      {post.excerpt && <p className="cms-blog-excerpt">{post.excerpt}</p>}
      <div className="cms-blog-byline">{post.author && <span>{text('authorPrefix')} {post.author}</span>}{published && <time dateTime={published.toISOString()}>{published.toLocaleDateString('en', { year: 'numeric', month: 'long', day: 'numeric' })}</time>}</div>
    </header>
    {post.coverImageUrl && <img className="cms-blog-cover" src={post.coverImageUrl} alt={post.coverImageAlt} />}
    <ArticleBody body={post.body} />
    {post.tags.length > 0 && <footer className="cms-blog-tags">{post.tags.map((tag) => <span key={tag}>{tag}</span>)}</footer>}
  </main>;
}
