import type { Metadata } from 'next';
import { preload } from 'react-dom';
import { PRODUCTS, CATEGORIES } from '@/src/data/products';
import { BLOG_POSTS } from '@/src/data/blog';
import { FAQ_ITEMS } from '@/src/data/faq';
import { HomeView } from '@/src/views/HomeView';
import { JsonLd } from '@/src/components/JsonLd';
import { SITE } from '@/src/config/site';

export const metadata: Metadata = {
  title: 'Best Whiskey Online — Rare & Allocated Spirits',
  description: 'Shop the best whiskey online — rare allocated bourbon, single malt scotch, and curated spirits from Napa Valley. Free shipping on $300+.',
  alternates: { canonical: `https://${SITE.domain}/` },
};

export default function HomePage() {
  const prices = PRODUCTS.map((p) => p.price).filter((p) => p > 0);
  const homepageStats = {
    numberOfItems: PRODUCTS.length,
    lowPrice: Math.min(...prices),
    highPrice: Math.max(...prices),
  };

  // Filter on the server and hand HomeView only the 8 it actually renders.
  // It used to receive the entire 1,347-product catalog just to run this
  // same filter client-side — every field of every product (full
  // descriptions, tasting notes, SEO keywords) was getting serialized into
  // the homepage's hydration payload for no reason, ballooning it to 1.8MB
  // of HTML and triggering an "HTML size is too long" flag in Bing
  // Webmaster Tools' URL inspection.
  //
  // One per category, in CATEGORIES order, instead of a blind slice(0, 8) —
  // the old version always resolved to 8 bourbon-whiskey products (every
  // `featured: true` flag in all 20 other categories was dead weight,
  // because bourbon-whiskey is the first category block in products.ts).
  // That meant the homepage — the single highest-authority page on the
  // site — sent zero internal-link equity to rum, gin, vodka, cognac, wine,
  // champagne, beer, cider, tequila/mezcal, scotch, Irish, Japanese whisky,
  // liqueurs, or bar essentials, which lines up with GSC/BWMT showing
  // almost all real ranking signal concentrated on bourbon + one tequila
  // brand (Nov 2026 audit). Spreading the grid across categories gives the
  // other 20 a real shot at the same homepage link weight bourbon always had.
  const FEATURED_SLOTS = 8;
  // Evenly spaced indices across all 21 categories (not just the first 8)
  // so the grid reaches rum, cognac, wine, champagne, beer, cider, and the
  // non-alcoholic categories too — not only the whiskey/vodka/tequila/gin
  // cluster that happens to lead CATEGORIES' own definition order.
  const categoryPicks = Array.from({ length: FEATURED_SLOTS }, (_, i) =>
    CATEGORIES[Math.floor((i * CATEGORIES.length) / FEATURED_SLOTS)]
  );
  const featuredProducts = categoryPicks
    .map((cat) => PRODUCTS.find((p) => p.category === cat.slug && p.featured))
    .filter((p): p is (typeof PRODUCTS)[number] => Boolean(p));

  // Same reasoning for the "Journal" strip: hand HomeView only the 3 cards
  // it renders, slimmed, instead of letting it import the ~970 KB
  // BLOG_POSTS module (full article bodies and all) into the client bundle.
  const latestPosts = BLOG_POSTS.slice(0, 3).map((p) => ({
    slug: p.slug,
    title: p.title,
    excerpt: p.excerpt,
    image: p.image,
    category: p.category,
    author: p.author,
    readTime: p.readTime,
  }));

  // Explicit resource hint for the LCP element (hero slide 1's background
  // image). `next/image`'s `priority` prop already renders eagerly, but
  // PageSpeed Insights' "LCP request discovery" audit flagged it as not
  // discoverable early enough (confirmed live, Nov 2026: LCP 4.1s vs the
  // <2.5s target) — this pushes the preload into <head> before the rest of
  // the page's CSS/JS is parsed.
  preload('/images/hero/hero-1.webp', { as: 'image', fetchPriority: 'high' });

  return (
    <>
      <JsonLd type="homepage" data={homepageStats} />
      <JsonLd type="faq" data={FAQ_ITEMS.slice(0, 5)} />
      <HomeView
        featuredProducts={featuredProducts}
        totalProductCount={PRODUCTS.length}
        latestPosts={latestPosts}
      />
    </>
  );
}
