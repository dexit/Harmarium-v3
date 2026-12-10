import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const WP_BASE = 'https://harmarium.com/wp-json/wp/v2';
const WC_STORE_BASE = 'https://harmarium.com/wp-json/wc/store/v1';
const CACHE_TTL_MS = 10 * 60 * 1000;

interface WpMediaSize {
  source_url?: string;
  width?: number;
  height?: number;
}

interface WpRawPost {
  id: number;
  date: string;
  slug: string;
  link: string;
  title?: { rendered?: string };
  excerpt?: { rendered?: string };
  content?: { rendered?: string };
  _embedded?: {
    'wp:featuredmedia'?: Array<{
      source_url?: string;
      alt_text?: string;
      media_details?: {
        width?: number;
        height?: number;
        sizes?: Record<string, WpMediaSize>;
      };
    }>;
    'wp:term'?: Array<
      Array<{
        id: number;
        name: string;
        slug: string;
        taxonomy: string;
      }>
    >;
  };
}

interface WcStoreProduct {
  id: number;
  name: string;
  permalink: string;
  prices?: {
    price?: string;
    currency_symbol?: string;
    currency_minor_unit?: number;
  };
}

export interface NormalizedPortfolioItem {
  id: number;
  postType: 'portfolio' | 'product';
  slug: string;
  title: string;
  description: string;
  date: string;
  year: number;
  link: string;
  productUrl?: string;
  priceFormatted?: string;
  categories: Array<{ id: number; slug: string; name: string }>;
  tags: string[];
  thumbUrl: string;
  galleryUrl: string;
  fullUrl: string;
  width: number;
  height: number;
  altText: string;
}

interface PortfolioCache {
  fetchedAt: number;
  total: number;
  portfolioCount: number;
  productCount: number;
  items: NormalizedPortfolioItem[];
}

let portfolioCache: PortfolioCache | null = null;
let inflightFetch: Promise<PortfolioCache> | null = null;

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) =>
      String.fromCharCode(parseInt(hex, 16))
    )
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&hellip;/g, '…')
    .replace(/&ndash;/g, '–')
    .replace(/&mdash;/g, '—');
}

function stripHtml(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function toProxiedMediaUrl(remoteUrl: string): string {
  if (!remoteUrl) return '';
  const normalized = remoteUrl.replace(/^http:\/\//i, 'https://');
  return `/api/media?url=${encodeURIComponent(normalized)}`;
}

function extractNumericTokens(text: string): string[] {
  return (text.match(/\b\d{4}\b/g) || []).filter(
    (n) => n !== '2020' && n !== '2021' && n !== '2022' && n !== '2023' && n !== '2024' && n !== '2025'
  );
}

function formatWcPrice(wc?: WcStoreProduct): string | undefined {
  if (!wc?.prices?.price) return undefined;
  const raw = Number(wc.prices.price);
  if (!Number.isFinite(raw) || raw <= 0) return undefined;
  const minor = wc.prices.currency_minor_unit ?? 2;
  const amount = (raw / Math.pow(10, minor)).toFixed(minor);
  const symbol = wc.prices.currency_symbol || '£';
  return `${symbol}${amount}`;
}

async function fetchAllPagesForPostType(endpoint: string): Promise<WpRawPost[]> {
  const headers = {
    Accept: 'application/json',
    'User-Agent': 'HarmariumGallery/1.0 (+https://harmarium.com)',
  };
  const firstRes = await fetch(`${WP_BASE}/${endpoint}?_embed&per_page=100&page=1`, {
    headers,
  });
  if (!firstRes.ok) {
    throw new Error(`WordPress ${endpoint} returned ${firstRes.status}`);
  }
  const totalPages = Math.max(
    1,
    Number(firstRes.headers.get('x-wp-totalpages') || '1')
  );
  const firstBatch = (await firstRes.json()) as WpRawPost[];

  const remaining: Array<Promise<WpRawPost[]>> = [];
  for (let page = 2; page <= totalPages; page++) {
    remaining.push(
      fetch(`${WP_BASE}/${endpoint}?_embed&per_page=100&page=${page}`, {
        headers,
      }).then((r) => (r.ok ? (r.json() as Promise<WpRawPost[]>) : []))
    );
  }
  const batches = await Promise.all(remaining);
  return [firstBatch, ...batches].flat();
}

function mapProductCategorySlug(name: string, slug: string): string {
  const s = `${name} ${slug}`.toLowerCase();
  if (s.includes('sketch') || s.includes('drawing')) return 'sketch';
  if (s.includes('digital')) return 'digital';
  if (s.includes('early')) return 'earlydays';
  if (s.includes('photo')) return 'photo';
  return 'painting';
}

function normalizeWpPost(
  post: WpRawPost,
  postType: 'portfolio' | 'product',
  wcMap: Map<number, WcStoreProduct>
): NormalizedPortfolioItem | null {
  const media = post._embedded?.['wp:featuredmedia']?.[0];
  const fullRemote = media?.source_url || '';
  if (!fullRemote) return null;

  const sizes = media?.media_details?.sizes;
  const mediumRemote =
    sizes?.medium_large?.source_url ||
    sizes?.medium?.source_url ||
    sizes?.large?.source_url ||
    fullRemote;
  const galleryRemote =
    sizes?.large?.source_url ||
    sizes?.['1536x1536']?.source_url ||
    sizes?.medium_large?.source_url ||
    fullRemote;

  const rawWidth = media?.media_details?.width || 1200;
  const rawHeight = media?.media_details?.height || 1500;

  const termsFlat = (post._embedded?.['wp:term'] || []).flat();
  const categories =
    postType === 'portfolio'
      ? termsFlat
          .filter((t) => t.taxonomy === 'portfolio_category')
          .map((t) => ({ id: t.id, slug: t.slug, name: decodeHtmlEntities(t.name) }))
      : termsFlat
          .filter((t) => t.taxonomy === 'product_cat')
          .map((t) => ({
            id: t.id,
            slug: mapProductCategorySlug(t.name, t.slug),
            name: decodeHtmlEntities(t.name),
          }));

  const tags = termsFlat
    .filter(
      (t) =>
        t.taxonomy === 'portfolio_tag' ||
        t.taxonomy === 'product_tag' ||
        t.taxonomy === 'artwork_type'
    )
    .map((t) => decodeHtmlEntities(t.name));

  const title = stripHtml(post.title?.rendered || '') || `Study #${post.id}`;
  const rawDesc =
    stripHtml(post.excerpt?.rendered || '') ||
    stripHtml(post.content?.rendered || '');
  const year = new Date(post.date).getFullYear() || 2025;
  const wcMatch = postType === 'product' ? wcMap.get(post.id) : undefined;

  return {
    id: post.id,
    postType,
    slug: post.slug,
    title,
    description: rawDesc,
    date: post.date,
    year,
    link: post.link,
    productUrl: postType === 'product' ? wcMatch?.permalink || post.link : undefined,
    priceFormatted: formatWcPrice(wcMatch),
    categories:
      categories.length > 0
        ? categories
        : [{ id: 0, slug: 'painting', name: 'PAINTING' }],
    tags,
    thumbUrl: toProxiedMediaUrl(mediumRemote),
    galleryUrl: toProxiedMediaUrl(galleryRemote),
    fullUrl: toProxiedMediaUrl(fullRemote),
    width: rawWidth,
    height: rawHeight,
    altText: stripHtml(media?.alt_text || '') || title,
  };
}

async function fetchAllPortfolioWorks(): Promise<PortfolioCache> {
  if (portfolioCache && Date.now() - portfolioCache.fetchedAt < CACHE_TTL_MS) {
    return portfolioCache;
  }
  if (inflightFetch) {
    return inflightFetch;
  }

  inflightFetch = (async () => {
    try {
      const [rawPortfolio, rawProducts, wcStoreItems] = await Promise.all([
        fetchAllPagesForPostType('portfolio'),
        fetchAllPagesForPostType('product').catch(() => [] as WpRawPost[]),
        fetch(`${WC_STORE_BASE}/products?per_page=100`, {
          headers: { Accept: 'application/json' },
        })
          .then((r) => (r.ok ? (r.json() as Promise<WcStoreProduct[]>) : []))
          .catch(() => [] as WcStoreProduct[]),
      ]);

      const wcMap = new Map<number, WcStoreProduct>();
      wcStoreItems.forEach((wc) => wcMap.set(wc.id, wc));

      const portfolioItems = rawPortfolio
        .map((p) => normalizeWpPost(p, 'portfolio', wcMap))
        .filter((item): item is NormalizedPortfolioItem => item !== null);

      const productItems = rawProducts
        .map((p) => normalizeWpPost(p, 'product', wcMap))
        .filter((item): item is NormalizedPortfolioItem => item !== null);

      // Build lookup indexes to link matching Portfolio entries to Shop Products
      const productByCode = new Map<string, NormalizedPortfolioItem>();
      const productByTitle = new Map<string, NormalizedPortfolioItem>();
      productItems.forEach((prod) => {
        productByTitle.set(prod.title.toLowerCase(), prod);
        extractNumericTokens(`${prod.title} ${prod.slug}`).forEach((tok) => {
          productByCode.set(tok, prod);
        });
      });

      const matchedProductIds = new Set<number>();

      const enrichedPortfolio = portfolioItems.map((item) => {
        const directTitle = productByTitle.get(item.title.toLowerCase());
        const tokens = extractNumericTokens(`${item.title} ${item.slug} ${item.altText}`);
        const codeMatch = tokens.map((t) => productByCode.get(t)).find(Boolean);
        const match = directTitle || codeMatch;
        if (match) {
          matchedProductIds.add(match.id);
          return {
            ...item,
            productUrl: match.productUrl || match.link,
            priceFormatted: match.priceFormatted,
          };
        }
        return item;
      });

      // Append remaining Shop Products not already represented in Portfolio so every shop artwork is accessible
      const extraProducts = productItems.filter((p) => !matchedProductIds.has(p.id));
      const combined = [...enrichedPortfolio, ...extraProducts];

      const nextCache: PortfolioCache = {
        fetchedAt: Date.now(),
        total: combined.length,
        portfolioCount: enrichedPortfolio.length,
        productCount: productItems.length,
        items: combined,
      };
      portfolioCache = nextCache;
      return nextCache;
    } finally {
      inflightFetch = null;
    }
  })();

  return inflightFetch;
}

function isAllowedHarmariumMediaUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    const hostOk =
      parsed.hostname === 'harmarium.com' ||
      parsed.hostname === 'www.harmarium.com' ||
      parsed.hostname.endsWith('.wp.com');
    const protoOk = parsed.protocol === 'https:' || parsed.protocol === 'http:';
    const pathOk = parsed.pathname.includes('/wp-content/uploads/');
    if (!hostOk || !protoOk || !pathOk) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.get('/api/portfolio', async (_req, res) => {
    try {
      const data = await fetchAllPortfolioWorks();
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.json({
        source: 'harmarium.com/wp-json/wp/v2/portfolio+product',
        total: data.total,
        portfolioCount: data.portfolioCount,
        productCount: data.productCount,
        fetchedAt: data.fetchedAt,
        items: data.items,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load portfolio';
      res.status(502).json({ error: message });
    }
  });

  app.get('/api/media', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    const parsed = isAllowedHarmariumMediaUrl(rawUrl);
    if (!parsed) {
      res.status(400).json({ error: 'Invalid or disallowed media URL' });
      return;
    }

    try {
      const upstream = await fetch(parsed.toString());
      if (!upstream.ok || !upstream.body) {
        res.status(upstream.status || 502).end();
        return;
      }

      const contentType = upstream.headers.get('content-type') || 'image/jpeg';
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.setHeader('Access-Control-Allow-Origin', '*');

      const arrayBuf = await upstream.arrayBuffer();
      res.send(Buffer.from(arrayBuf));
    } catch {
      res.status(502).end();
    }
  });

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Harmarium server listening on http://0.0.0.0:${port}`);
    fetchAllPortfolioWorks().catch((err) => {
      console.warn('Initial WordPress portfolio warm failed:', err);
    });
  });
}

startServer();
