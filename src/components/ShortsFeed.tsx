import React, {useEffect, useRef, useState} from 'react';
import {
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Heart,
  Loader2,
  MessageCircle,
  Share2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {MediaEmbed} from './MediaEmbed';
import {PLATFORM_LABELS, type VineVideo} from '../types/video';

interface ShortsFeedProps {
  videos: VineVideo[];
  savedIds: Set<string>;
  likedIds: Set<string>;
  loadingMore: boolean;
  onLoadMore: () => void;
  onToggleSave: (video: VineVideo) => void;
  onToggleLike: (video: VineVideo) => void;
  onOpenComments: (video: VineVideo) => void;
  onDownload: (video: VineVideo) => void;
  onShare: (video: VineVideo) => void;
  initialVideoId?: string | null;
}

export const ShortsFeed: React.FC<ShortsFeedProps> = ({
  videos,
  savedIds,
  likedIds,
  loadingMore,
  onLoadMore,
  onToggleSave,
  onToggleLike,
  onOpenComments,
  onDownload,
  onShare,
  initialVideoId,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [muted, setMuted] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!initialVideoId) return;
    const idx = videos.findIndex((v) => v.id === initialVideoId);
    if (idx >= 0) {
      setActiveIndex(idx);
      const el = containerRef.current?.children[idx] as HTMLElement | undefined;
      el?.scrollIntoView({behavior: 'auto', block: 'start'});
    }
  }, [initialVideoId, videos.length]);

  const scrollToIndex = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(videos.length - 1, nextIdx));
    setActiveIndex(clamped);
    const el = containerRef.current?.children[clamped] as HTMLElement | undefined;
    el?.scrollIntoView({behavior: 'smooth', block: 'start'});
    if (clamped >= videos.length - 3) {
      onLoadMore();
    }
  };

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowDown' || e.key === 'j') {
        e.preventDefault();
        scrollToIndex(activeIndex + 1);
      } else if (e.key === 'ArrowUp' || e.key === 'k') {
        e.preventDefault();
        scrollToIndex(activeIndex - 1);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  });

  const handleScroll = () => {
    const node = containerRef.current;
    if (!node) return;
    const height = node.clientHeight;
    if (height <= 0) return;
    const idx = Math.round(node.scrollTop / height);
    if (idx !== activeIndex && idx >= 0 && idx < videos.length) {
      setActiveIndex(idx);
      if (idx >= videos.length - 3 && !loadingMore) {
        onLoadMore();
      }
    }
  };

  if (videos.length === 0) {
    return (
      <div className="h-[calc(100vh-140px)] flex flex-col items-center justify-center text-center px-6">
        <Loader2 className="w-8 h-8 text-[#FF4D2D] animate-spin mb-3" />
        <p className="text-sm text-zinc-400">O‘zbekcha Shorts vaynlar yuklanmoqda…</p>
      </div>
    );
  }

  return (
    <div className="relative h-[calc(100dvh-114px)] md:h-[calc(100dvh-64px)] w-full flex items-center justify-center bg-[#09090B]">
      {/* Desktop Prev / Next controls */}
      <div className="hidden lg:flex flex-col gap-3 fixed right-10 top-1/2 -translate-y-1/2 z-30">
        <button
          type="button"
          onClick={() => scrollToIndex(activeIndex - 1)}
          disabled={activeIndex === 0}
          aria-label="Oldingi vayn"
          className="w-12 h-12 rounded-full bg-[#18181D] border border-white/10 text-white flex items-center justify-center hover:bg-[#23232A] disabled:opacity-35 transition-colors cursor-pointer"
        >
          <ChevronUp className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={() => scrollToIndex(activeIndex + 1)}
          aria-label="Keyingi vayn"
          className="w-12 h-12 rounded-full bg-[#18181D] border border-white/10 text-white flex items-center justify-center hover:bg-[#23232A] transition-colors cursor-pointer"
        >
          <ChevronDown className="w-5 h-5" />
        </button>
        <div className="text-center text-xs text-zinc-500 tabular-nums mt-1">
          {activeIndex + 1} / {videos.length}+
        </div>
      </div>

      {/* Snap scroll feed */}
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="shorts-snap no-scrollbar h-full w-full max-w-[460px] mx-auto"
      >
        {videos.map((video, idx) => {
          const isCurrent = idx === activeIndex;
          const isLiked = likedIds.has(video.id);
          const isSaved = savedIds.has(video.id);
          const shouldMountPlayer = Math.abs(idx - activeIndex) <= 1;

          return (
            <section
              key={video.id}
              className="shorts-item relative h-full w-full flex items-center justify-center py-0 md:py-4 px-0 md:px-2"
            >
              <div className="relative h-full w-full md:rounded-2xl overflow-hidden bg-black border-0 md:border md:border-white/10">
                {shouldMountPlayer ? (
                  <MediaEmbed video={video} autoplay={isCurrent} muted={muted} />
                ) : (
                  <img
                    src={video.thumbnailUrl}
                    alt={video.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover opacity-70"
                  />
                )}

                {/* Subtle bottom scrim */}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/90 via-black/45 to-transparent" />

                {/* Mute button */}
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  aria-label={muted ? 'Ovozni yoqish' : 'Ovozni o‘chirish'}
                  className="absolute top-4 right-4 z-20 w-10 h-10 rounded-full bg-black/55 backdrop-blur-md text-white flex items-center justify-center hover:bg-black/75 transition-colors cursor-pointer"
                >
                  {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>

                {/* Right-side vertical interaction stack */}
                <div className="absolute right-3 bottom-20 z-20 flex flex-col items-center gap-4">
                  <button
                    type="button"
                    onClick={() => onToggleLike(video)}
                    aria-label="Yoqdi"
                    className="flex flex-col items-center gap-1 min-w-[44px] min-h-[44px] justify-center cursor-pointer"
                  >
                    <span
                      className={`w-11 h-11 rounded-full backdrop-blur-md flex items-center justify-center transition-colors ${
                        isLiked
                          ? 'bg-[#FF4D2D] text-white'
                          : 'bg-black/50 text-white hover:bg-black/70'
                      }`}
                    >
                      <Heart className={`w-5 h-5 ${isLiked ? 'fill-white' : ''}`} />
                    </span>
                    <span className="text-[11px] font-medium text-white tabular-nums drop-shadow">
                      {typeof video.likesCount === 'number'
                        ? video.likesCount + (isLiked ? 0 : 0)
                        : isLiked
                          ? 'Yoqdi'
                          : 'Layk'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenComments(video)}
                    aria-label="Izohlar"
                    className="flex flex-col items-center gap-1 min-w-[44px] min-h-[44px] justify-center cursor-pointer"
                  >
                    <span className="w-11 h-11 rounded-full bg-black/50 backdrop-blur-md text-white flex items-center justify-center hover:bg-black/70 transition-colors">
                      <MessageCircle className="w-5 h-5" />
                    </span>
                    <span className="text-[11px] font-medium text-white drop-shadow">Izoh</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleSave(video)}
                    aria-label="Saqlash"
                    className="flex flex-col items-center gap-1 min-w-[44px] min-h-[44px] justify-center cursor-pointer"
                  >
                    <span
                      className={`w-11 h-11 rounded-full backdrop-blur-md flex items-center justify-center transition-colors ${
                        isSaved
                          ? 'bg-white text-black'
                          : 'bg-black/50 text-white hover:bg-black/70'
                      }`}
                    >
                      {isSaved ? <Check className="w-5 h-5" /> : <Bookmark className="w-5 h-5" />}
                    </span>
                    <span className="text-[11px] font-medium text-white drop-shadow">
                      {isSaved ? 'Saqlangan' : 'Saqlash'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onDownload(video)}
                    aria-label="Yuklab olish"
                    className="flex flex-col items-center gap-1 min-w-[44px] min-h-[44px] justify-center cursor-pointer"
                  >
                    <span className="w-11 h-11 rounded-full bg-black/50 backdrop-blur-md text-white flex items-center justify-center hover:bg-black/70 transition-colors">
                      <Download className="w-5 h-5" />
                    </span>
                    <span className="text-[11px] font-medium text-white drop-shadow">Yuklab</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onShare(video)}
                    aria-label="Ulashish"
                    className="flex flex-col items-center gap-1 min-w-[44px] min-h-[44px] justify-center cursor-pointer"
                  >
                    <span className="w-11 h-11 rounded-full bg-black/50 backdrop-blur-md text-white flex items-center justify-center hover:bg-black/70 transition-colors">
                      <Share2 className="w-5 h-5" />
                    </span>
                    <span className="text-[11px] font-medium text-white drop-shadow">Ulashish</span>
                  </button>
                </div>

                {/* Bottom video caption */}
                <div className="absolute left-4 right-20 bottom-5 z-20 pointer-events-none">
                  <p className="text-xs font-medium text-white/85 flex items-center gap-1.5">
                    <span>{video.author}</span>
                    <span aria-hidden="true">·</span>
                    <span>{PLATFORM_LABELS[video.platform]}</span>
                  </p>
                  <h2 className="mt-1 text-sm md:text-[15px] font-semibold text-white leading-snug line-clamp-2 drop-shadow">
                    {video.title}
                  </h2>
                </div>
              </div>
            </section>
          );
        })}

        {loadingMore && (
          <div className="h-24 flex items-center justify-center text-zinc-400 text-xs gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#FF4D2D]" />
            <span>Yangi vaynlar yuklanmoqda…</span>
          </div>
        )}
      </div>
    </div>
  );
};
