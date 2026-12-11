// WordPress REST API client for the headless blog.
//
// Reads published posts from the WordPress.com site set by
// NEXT_PUBLIC_WP_API_URL. Defaults to the tulliaarticles.wordpress.com
// public endpoint so local dev / preview deploys work without env config.
//
// Cache strategy: on-demand revalidation. Every WordPress fetch is tagged
// WP_CACHE_TAG; POST /api/revalidate?secret=... (called when a post is
// published or edited) refreshes all blog pages at once. The timed
// revalidate below is only a once-a-day safety net in case a publish
// never triggers the hook. It used to be 60 seconds, which regenerated
// every blog page each minute it was visited and drove ISR writes and
// function invocations.

const DEFAULT_WP_API_URL =
  'https://public-api.wordpress.com/wp/v2/sites/tulliaarticles.wordpress.com';

const WP_API_URL = (
  process.env.NEXT_PUBLIC_WP_API_URL || DEFAULT_WP_API_URL
).replace(/\/$/, '');

export const REVALIDATE_SECONDS = 86400; // 1 day fallback
export const WP_CACHE_TAG = 'wp-posts';

export type WPRendered = { rendered: string };

export type WPMedia = {
  id: number;
  source_url: string;
  alt_text: string;
  media_details?: {
    width?: number;
    height?: number;
    sizes?: Record<string, { source_url: string; width: number; height: number }>;
  };
};

export type WPTerm = {
  id: number;
  name: string;
  slug: string;
  taxonomy: 'category' | 'post_tag' | string;
};

export type WPAuthor = {
  id: number;
  name: string;
  slug: string;
  avatar_urls?: Record<string, string>;
};

export type WPPost = {
  id: number;
  slug: string;
  date: string;
  modified: string;
  title: WPRendered;
  excerpt: WPRendered;
  content: WPRendered;
  featured_media: number;
  jetpack_featured_media_url?: string;
  link: string;
  _embedded?: {
    author?: WPAuthor[];
    'wp:featuredmedia'?: WPMedia[];
    'wp:term'?: WPTerm[][];
  };
};

export type ArticleSummary = {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  date: string;
  modifiedDate: string;
  featuredImage: { url: string; alt: string } | null;
  category: string | null;
  authorName: string | null;
  readingTimeMinutes: number;
};

export type Article = ArticleSummary & {
  contentHtml: string;
};

function decodeHtmlEntities(input: string): string {
  if (!input) return '';
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&#8217;/g, '’')
    .replace(/&#8216;/g, '‘')
    .replace(/&#8220;/g, '“')
    .replace(/&#8221;/g, '”')
    .replace(/&hellip;/g, '…')
    .replace(/&nbsp;/g, ' ');
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, '').trim();
}

function estimateReadingTimeMinutes(html: string): number {
  const wordCount = stripHtml(html).split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(wordCount / 220));
}

function featuredImageFromPost(post: WPPost): ArticleSummary['featuredImage'] {
  const embedded = post._embedded?.['wp:featuredmedia']?.[0];
  if (embedded?.source_url) {
    return { url: embedded.source_url, alt: embedded.alt_text || '' };
  }
  if (post.jetpack_featured_media_url) {
    return { url: post.jetpack_featured_media_url, alt: '' };
  }
  return null;
}

function categoryFromPost(post: WPPost): string | null {
  const terms = post._embedded?.['wp:term']?.flat() ?? [];
  const category = terms.find((t) => t.taxonomy === 'category');
  return category ? decodeHtmlEntities(category.name) : null;
}

function authorFromPost(post: WPPost): string | null {
  const author = post._embedded?.author?.[0];
  return author ? decodeHtmlEntities(author.name) : null;
}

function toSummary(post: WPPost): ArticleSummary {
  return {
    id: post.id,
    slug: post.slug,
    title: decodeHtmlEntities(post.title.rendered),
    excerpt: decodeHtmlEntities(stripHtml(post.excerpt.rendered)),
    date: post.date,
    modifiedDate: post.modified,
    featuredImage: featuredImageFromPost(post),
    category: categoryFromPost(post),
    authorName: authorFromPost(post),
    readingTimeMinutes: estimateReadingTimeMinutes(post.content.rendered),
  };
}

function toArticle(post: WPPost): Article {
  return {
    ...toSummary(post),
    contentHtml: post.content.rendered,
  };
}

async function wpFetch<T>(path: string): Promise<T | null> {
  const url = `${WP_API_URL}${path}`;
  try {
    const res = await fetch(url, {
      next: { revalidate: REVALIDATE_SECONDS, tags: [WP_CACHE_TAG] },
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      if (res.status === 404) return null;
      console.error(`WP fetch failed: ${res.status} ${url}`);
      return null;
    }
    return (await res.json()) as T;
  } catch (err) {
    console.error(`WP fetch error: ${url}`, err);
    return null;
  }
}

export async function getPosts(options: { perPage?: number; page?: number } = {}): Promise<ArticleSummary[]> {
  const { perPage = 20, page = 1 } = options;
  const params = new URLSearchParams({
    per_page: String(perPage),
    page: String(page),
    _embed: 'true',
    status: 'publish',
    orderby: 'date',
    order: 'desc',
  });
  const posts = await wpFetch<WPPost[]>(`/posts?${params.toString()}`);
  if (!posts) return [];
  return posts.map(toSummary);
}

// WordPress slugs are lowercase letters, digits and hyphens (percent-encoded
// for non-ASCII titles). Anything else is a probe or a typo.
const SLUG_PATTERN = /^[a-z0-9%-]{1,200}$/;

export async function getPostBySlug(slug: string): Promise<Article | null> {
  // Bots and crawlers request made-up /blog/<slug> URLs. Each one used to
  // cost a WordPress fetch and a new data-cache entry. Reject anything that
  // isn't a known published slug first, using the single cached slug list.
  if (!SLUG_PATTERN.test(slug)) return null;
  const known = await getAllPostSlugs();
  // The list holds at most 100 slugs (see getAllPostSlugs); past that it
  // is incomplete, so fall through to the per-slug lookup.
  if (known.length > 0 && known.length < 100 && !known.includes(slug)) return null;
  const params = new URLSearchParams({ slug, _embed: 'true' });
  const posts = await wpFetch<WPPost[]>(`/posts?${params.toString()}`);
  if (!posts || posts.length === 0) return null;
  return toArticle(posts[0]);
}

export async function getAllPostSlugs(): Promise<string[]> {
  // Pull up to 100 slugs for generateStaticParams. If you ever exceed
  // that, paginate here.
  const params = new URLSearchParams({
    per_page: '100',
    status: 'publish',
    _fields: 'slug',
  });
  const posts = await wpFetch<{ slug: string }[]>(`/posts?${params.toString()}`);
  if (!posts) return [];
  return posts.map((p) => p.slug);
}
