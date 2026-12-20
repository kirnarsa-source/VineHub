export type VideoPlatform = 'youtube' | 'instagram' | 'tiktok' | 'direct' | 'local';
export type VideoFormat = 'shorts' | 'long';
export type NavSection = 'home' | 'shorts' | 'long' | 'saved';

export interface VineVideo {
  id: string;
  title: string;
  author: string;
  description?: string;
  platform: VideoPlatform;
  format: VideoFormat;
  category: string;
  externalId: string;
  sourceUrl: string;
  thumbnailUrl: string;
  duration: string;
  views: string;
  published: string;
  likesCount?: number;
  ownerId?: string;
  isCommunity?: boolean;
  isLocalUpload?: boolean;
  localFileSize?: number;
  createdAtMs?: number;
}

export interface VideoCommentItem {
  id: string;
  userId: string;
  authorName: string;
  authorPhoto: string;
  text: string;
  createdAt: Date | null;
}

export const CATEGORIES = [
  'Barchasi',
  'Top kulgu',
  'Mittivine',
  'Bobur Mansurov',
  'Instagram vaynlar',
  'TikTok prikol',
  'Qodir Tolipov',
  'Zebo Raximova',
  'Oila va kelin',
  'Yangi 2026',
] as const;

export const PLATFORM_LABELS: Record<VideoPlatform, string> = {
  youtube: 'YouTube',
  instagram: 'Instagram',
  tiktok: 'TikTok',
  direct: 'MP4 Video',
  local: 'Qurilmadan',
};

export function extractYouTubeId(url: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/|youtube-nocookie\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /^([a-zA-Z0-9_-]{11})$/,
  ];
  for (const p of patterns) {
    const m = trimmed.match(p);
    if (m) return m[1];
  }
  return null;
}

export function extractInstagramCode(url: string): string | null {
  const m = url.match(/instagram\.com\/(?:reel|reels|p|tv)\/([a-zA-Z0-9_-]+)/i);
  return m ? m[1] : null;
}

export function extractTikTokId(url: string): string | null {
  const m = url.match(/tiktok\.com\/.*\/video\/(\d+)/i);
  return m ? m[1] : null;
}

export function sanitizeFirestoreId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || 'video_item';
}

export function isSafeHttpUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export function formatCompactNumber(num: number): string {
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')} mln`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1).replace(/\.0$/, '')} ming`;
  return String(Math.max(0, Math.floor(num)));
}
