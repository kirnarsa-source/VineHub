import express, {type Request, type Response} from 'express';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

type PlatformType = 'youtube' | 'instagram' | 'tiktok';
type FormatType = 'shorts' | 'long';

interface FeedItem {
  id: string;
  title: string;
  author: string;
  platform: PlatformType;
  format: FormatType;
  category: string;
  externalId: string;
  sourceUrl: string;
  thumbnailUrl: string;
  duration: string;
  views: string;
  published: string;
}

const CATEGORY_QUERIES: Record<string, string[]> = {
  Barchasi: [
    'uzbek vine kulguli prikol 2026',
    'oʻzbekcha vaynlar toʻplami mittivine bobur mansurov',
    'instagram uzbek vaynlar toplami',
    'tiktok uzbek prikollar kulguli',
    'qodir tolipov zebo raximova vayn',
    'andijonlik bola vayn prikol uzbek',
    'uzbek komediya qisqa videolar',
  ],
  'Top kulgu': [
    'eng kulguli uzbek vaynlar toplami',
    'kulgidan yiqilasiz uzbek vine',
    'top uzbek vines prikollar',
  ],
  Mittivine: ['mittivine yangi vayn', 'mittivine kulguli videolar', 'mittivines prikol'],
  'Bobur Mansurov': [
    'bobur mansurov vine',
    'bobur mansurov kulguli videolar',
    'bobur mansurov yangi vayn',
  ],
  'Instagram vaynlar': [
    'instagram uzbek vaynlar toplami',
    'instagram kulguli videolar uzbek',
    'instavines uzbek yangi',
  ],
  'TikTok prikol': [
    'tiktok uzbek prikollar kulguli',
    'tiktok uzbek vaynlar toplami',
    'uzbek tiktok comedy',
  ],
  'Qodir Tolipov': ['qodir tolipov vine', 'qodir tolipov kulguli videolar'],
  'Zebo Raximova': ['zebo raximova vayn', 'zebo rahimova umidvines'],
  'Oila va kelin': ['kelin va qaynona uzbek vine', 'oila hazillari uzbek prikol'],
  'Yangi 2026': ['yangi uzbek vaynlar 2026', 'kulgili videolar 2026 uzbek'],
};

const SHORTS_QUERIES = [
  'uzbek vine prikol #shorts',
  'mittivine bobur mansurov #shorts',
  'instagram uzbek vayn #shorts',
  'tiktok uzbek kulguli #shorts',
  'zebo rahimova qodir tolipov #shorts',
  'uzbek prikollar #shorts',
  'oʻzbekcha kulgu #shorts',
  'bekvines azimchik #shorts',
];

const cache = new Map<string, {ts: number; items: FeedItem[]}>();
const CACHE_TTL_MS = 1000 * 60 * 5;

function detectPlatform(title: string, preferred: string): PlatformType {
  if (preferred === 'instagram' || preferred === 'tiktok' || preferred === 'youtube') {
    return preferred;
  }
  const lower = title.toLowerCase();
  if (lower.includes('instagram') || lower.includes('insta') || lower.includes('reels')) {
    return 'instagram';
  }
  if (lower.includes('tiktok') || lower.includes('tik tok') || lower.includes('tiktop')) {
    return 'tiktok';
  }
  return 'youtube';
}

function parseDurationToSeconds(duration: string): number {
  if (!duration) return 45;
  const parts = duration.split(':').map((n) => parseInt(n, 10));
  if (parts.some((n) => Number.isNaN(n))) return 45;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 45;
}

async function fetchYouTubeSearch(
  query: string,
  format: 'all' | 'shorts' | 'long',
  category: string,
  preferredPlatform: string,
): Promise<FeedItem[]> {
  const cacheKey = `${query}__${format}__${preferredPlatform}`;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.ts < CACHE_TTL_MS) {
    return hit.items;
  }

  const spParam = format === 'shorts' ? '&sp=EgIYAQ%253D%253D' : '';
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}${spParam}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7500);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept-Language': 'uz,ru;q=0.9,en;q=0.8',
      },
    });
    if (!res.ok) return [];
    const html = await res.text();
    const match = html.match(/var ytInitialData = ({.*?});<\/script>/s);
    if (!match) return [];

    const data = JSON.parse(match[1]);
    const contents =
      data?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer
        ?.contents || [];

    const items: FeedItem[] = [];
    const seen = new Set<string>();

    const pushItem = (item: FeedItem) => {
      if (!item.externalId || !/^[a-zA-Z0-9_-]{11}$/.test(item.externalId)) return;
      if (!item.title || seen.has(item.externalId)) return;
      seen.add(item.externalId);
      items.push(item);
    };

    for (const section of contents) {
      const list = section?.itemSectionRenderer?.contents || [];
      for (const node of list) {
        if (node.gridShelfViewModel?.contents) {
          for (const g of node.gridShelfViewModel.contents) {
            const sl = g?.shortsLockupViewModel;
            const vid = sl?.onTap?.innertubeCommand?.reelWatchEndpoint?.videoId;
            const title = sl?.overlayMetadata?.primaryText?.content || '';
            const views = sl?.overlayMetadata?.secondaryText?.content || 'Ommabop';
            if (vid && title) {
              pushItem({
                id: `yt_${vid}`,
                title: title.trim(),
                author: 'O‘zbek Shorts',
                platform: detectPlatform(title, preferredPlatform),
                format: 'shorts',
                category: category === 'Barchasi' ? 'Top kulgu' : category,
                externalId: vid,
                sourceUrl: `https://www.youtube.com/shorts/${vid}`,
                thumbnailUrl: `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
                duration: '0:45',
                views: views.replace(/views/gi, 'ko‘rish').trim() || 'Yangi',
                published: 'Short',
              });
            }
          }
        }

        if (node.reelShelfRenderer?.items) {
          for (const ri of node.reelShelfRenderer.items) {
            const r = ri?.reelItemRenderer;
            const vid = r?.videoId;
            const title = r?.headline?.simpleText || '';
            const views = r?.viewCountText?.simpleText || 'Yangi';
            if (vid && title) {
              pushItem({
                id: `yt_${vid}`,
                title: title.trim(),
                author: 'O‘zbek Shorts',
                platform: detectPlatform(title, preferredPlatform),
                format: 'shorts',
                category: category === 'Barchasi' ? 'Top kulgu' : category,
                externalId: vid,
                sourceUrl: `https://www.youtube.com/shorts/${vid}`,
                thumbnailUrl: `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
                duration: '0:45',
                views,
                published: 'Short',
              });
            }
          }
        }

        if (node.videoRenderer) {
          const v = node.videoRenderer;
          const vid = v.videoId as string;
          const title = (v.title?.runs?.map((r: {text?: string}) => r.text || '').join('') || '')
            .trim();
          const author = (v.ownerText?.runs?.[0]?.text || 'VineHub Creator').trim();
          const duration = (v.lengthText?.simpleText || '').trim();
          const views = (
            v.shortViewCountText?.simpleText ||
            v.viewCountText?.simpleText ||
            'Ommabop'
          )
            .replace(/views/gi, '')
            .trim();
          const published = (v.publishedTimeText?.simpleText || 'Yangi').trim();
          const seconds = parseDurationToSeconds(duration);
          const isShortVideo =
            !duration ||
            seconds <= 75 ||
            title.toLowerCase().includes('#shorts') ||
            title.toLowerCase().includes('#short');

          if (format === 'long' && seconds < 70) continue;

          const itemFormat: FormatType =
            format === 'shorts' ? 'shorts' : isShortVideo ? 'shorts' : 'long';

          pushItem({
            id: `yt_${vid}`,
            title,
            author,
            platform: detectPlatform(title, preferredPlatform),
            format: itemFormat,
            category: category === 'Barchasi' ? 'Top kulgu' : category,
            externalId: vid,
            sourceUrl:
              itemFormat === 'shorts'
                ? `https://www.youtube.com/shorts/${vid}`
                : `https://www.youtube.com/watch?v=${vid}`,
            thumbnailUrl: `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
            duration: duration || '0:45',
            views: views || 'Ommabop',
            published,
          });
        }
      }
    }

    cache.set(cacheKey, {ts: Date.now(), items});
    return items;
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({limit: '1mb'}));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({status: 'ok'});
  });

  app.get('/api/videos', async (req: Request, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';
    const category =
      typeof req.query.category === 'string' ? req.query.category.trim().slice(0, 50) : 'Barchasi';
    const formatRaw = typeof req.query.format === 'string' ? req.query.format : 'all';
    const format: 'all' | 'shorts' | 'long' =
      formatRaw === 'shorts' || formatRaw === 'long' ? formatRaw : 'all';
    const platform =
      typeof req.query.platform === 'string' ? req.query.platform.trim().toLowerCase() : 'all';
    const page = Math.max(0, Math.min(50, Number(req.query.page || 0) || 0));

    let query = '';
    if (q) {
      const platformSuffix =
        platform === 'instagram'
          ? ' instagram'
          : platform === 'tiktok'
            ? ' tiktok'
            : '';
      const shortSuffix = format === 'shorts' ? ' #shorts' : '';
      const pageModifiers = ['', ' eng kulguli', ' yangi 2026', ' prikol', ' top'];
      const mod = pageModifiers[page % pageModifiers.length];
      query = `${q} uzbek${platformSuffix}${shortSuffix}${mod}`.trim();
    } else if (format === 'shorts') {
      const basePool =
        category !== 'Barchasi' && CATEGORY_QUERIES[category]
          ? CATEGORY_QUERIES[category].map((s) => `${s} #shorts`)
          : SHORTS_QUERIES;
      query = basePool[page % basePool.length];
    } else if (platform === 'instagram') {
      const instaPool = [
        'instagram uzbek vaynlar toplami',
        'instagram kulguli uzbek videolar',
        'instavines uzbek yangi 2026',
        'uzbek instagram reels prikol',
      ];
      query = instaPool[page % instaPool.length];
    } else if (platform === 'tiktok') {
      const ttPool = [
        'tiktok uzbek prikollar kulguli',
        'tiktok uzbek vaynlar toplami',
        'uzbek tiktok comedy 2026',
        'tiktok trend uzbek hazil',
      ];
      query = ttPool[page % ttPool.length];
    } else {
      const pool = CATEGORY_QUERIES[category] || CATEGORY_QUERIES.Barchasi;
      query = pool[page % pool.length];
    }

    const items = await fetchYouTubeSearch(query, format, category, platform);
    res.json({
      items,
      query,
      page,
      hasMore: true,
    });
  });

  if (!isProduction) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    const wellKnown = path.resolve(__dirname, 'public/.well-known');
    if (fs.existsSync(wellKnown)) {
      app.use('/.well-known', express.static(wellKnown));
    }
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VineHub server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
