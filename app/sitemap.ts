import type { MetadataRoute } from 'next';
import { SITE } from '@/src/config/site';
import { PRODUCTS, CATEGORIES } from '@/src/data/products';
import { SUBCATEGORY_HUBS } from '@/src/data/subcategoryHubs';
import { BRAND_HUBS } from '@/src/data/brandHubs';
import { BLOG_POSTS } from '@/src/data/blog';
import { brandHubProducts, subcategoryHubProducts, hubIsIndexable } from '@/src/utils/hubs';

const BASE = `https://${SITE.domain}`;

// Next's built-in sitemap serializer (resolveSitemap in
// next/dist/.../resolve-route-data.js) does zero XML-escaping — it
// interpolates url/image strings straight into <loc>/<image:loc>. A raw
// "&" in a URL's query string (e.g. Unsplash's ?auto=format&fit=crop) is
// therefore invalid XML, and Google/Bing reject the WHOLE sitemap with a
// parsing error on that one line. Escape it ourselves before Next ever
// sees it. (Confirmed live 2026-09-11: GSC flagged exactly this.)
const xmlEscape = (s: string) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

// Most product/post images are relative paths under /images/... but a few
// are already-absolute (hotlinked stock photos) — only prepend BASE to
// the relative ones, or it produces a garbage concatenated URL.
const absoluteImage = (url: string) => (url.startsWith('http') ? url : `${BASE}${url}`);

export default function sitemap(): MetadataRoute.Sitemap {
  const staticPages: MetadataRoute.Sitemap = [
    { url: `${BASE}/`, changeFrequency: 'daily', priority: 1.0 },
    { url: `${BASE}/shop/`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${BASE}/shop/brands/`, changeFrequency: 'weekly', priority: 0.85 },
    { url: `${BASE}/about/`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${BASE}/blog/`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${BASE}/faq/`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${BASE}/wholesale/`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${BASE}/contact/`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${BASE}/shipping/`, changeFrequency: 'yearly', priority: 0.4 },
    { url: `${BASE}/refund/`, changeFrequency: 'yearly', priority: 0.4 },
    { url: `${BASE}/privacy/`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${BASE}/terms/`, changeFrequency: 'yearly', priority: 0.3 },
  ];

  const categoryPages: MetadataRoute.Sitemap = CATEGORIES.map((c) => ({
    url: `${BASE}/shop/${c.slug}/`,
    changeFrequency: 'weekly',
    priority: 0.7,
  }));

  // Only list hubs deep enough to be indexed — thin hubs (< 3 products)
  // carry robots:noindex, so including them here just wastes crawl budget
  // and sends mixed signals. They stay reachable via on-page links.
  const subcategoryHubPages: MetadataRoute.Sitemap = SUBCATEGORY_HUBS.filter((h) =>
    hubIsIndexable(subcategoryHubProducts(h, PRODUCTS).length)
  ).map((h) => ({
    url: `${BASE}/shop/${h.categorySlug}/${h.hubSlug}/`,
    changeFrequency: 'weekly',
    priority: 0.65,
  }));

  const brandHubPages: MetadataRoute.Sitemap = BRAND_HUBS.filter((h) =>
    hubIsIndexable(brandHubProducts(h, PRODUCTS).length)
  ).map((h) => ({
    url: `${BASE}/shop/${h.categorySlug}/${h.hubSlug}/`,
    changeFrequency: 'weekly',
    priority: 0.6,
  }));

  // Product entries carry their primary image (image sitemap) — Google
  // prefers products with images and it's one of the few free rich-result
  // wins. No lastModified: there's no genuine per-product timestamp, and an
  // always-"now" value on ~1,300 URLs just trains Google to ignore lastmod.
  const productPages: MetadataRoute.Sitemap = PRODUCTS
    // Skip "Coming Soon" products that only carry a category placeholder
    // image — they're noindexed until genuinely stocked.
    .filter((p) => !p.images.every((i) => i.includes('/images/categories/')))
    .map((p) => ({
      url: `${BASE}/shop/${p.category}/${p.slug}/`,
      changeFrequency: 'monthly',
      priority: 0.6,
      images: p.images?.length ? [xmlEscape(absoluteImage(p.images[0]))] : undefined,
    }));

  const blogPages: MetadataRoute.Sitemap = BLOG_POSTS.map((post) => ({
    url: `${BASE}/blog/${post.slug}/`,
    lastModified: (post.isoDateModified || post.isoDate) ? new Date(post.isoDateModified || post.isoDate) : undefined,
    changeFrequency: 'monthly',
    priority: 0.6,
    images: post.image ? [xmlEscape(absoluteImage(post.image))] : undefined,
  }));

  // Defensive: escape every <loc> too, not just images. Slugs never carry
  // XML-reserved characters today, but one bad entry already took the
  // whole sitemap down once — this is cheap insurance against the next one.
  return [
    ...staticPages,
    ...categoryPages,
    ...subcategoryHubPages,
    ...brandHubPages,
    ...productPages,
    ...blogPages,
  ].map((entry) => ({ ...entry, url: xmlEscape(entry.url) }));
}
