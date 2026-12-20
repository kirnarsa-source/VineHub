import React, {useState} from 'react';
import {Bookmark, Check, Download, Play} from 'lucide-react';
import {PLATFORM_LABELS, type VineVideo} from '../types/video';

interface VideoCardProps {
  video: VineVideo;
  isSaved: boolean;
  onPlay: (video: VineVideo) => void;
  onToggleSave: (video: VineVideo) => void;
  onDownload: (video: VineVideo) => void;
  variant?: 'long' | 'short';
}

export const VideoCard: React.FC<VideoCardProps> = ({
  video,
  isSaved,
  onPlay,
  onToggleSave,
  onDownload,
  variant = video.format === 'shorts' ? 'short' : 'long',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <article className="group flex flex-col">
      <div
        role="button"
        tabIndex={0}
        onClick={() => onPlay(video)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onPlay(video);
          }
        }}
        className={`relative w-full overflow-hidden rounded-2xl bg-[#16161B] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D2D] ${
          variant === 'short' ? 'aspect-[9/14]' : 'aspect-video'
        }`}
      >
        {!imgFailed && video.thumbnailUrl ? (
          <img
            src={video.thumbnailUrl}
            alt={video.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.035]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-gradient-to-br from-[#1C1C24] via-[#14141A] to-[#271614]">
            <Play className="w-8 h-8 text-[#FF4D2D] mb-2" />
            <span className="text-xs font-medium text-zinc-300 line-clamp-2">{video.title}</span>
          </div>
        )}

        {/* Measured scrim for overlay legibility */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/15 opacity-80 group-hover:opacity-100 transition-opacity" />

        {/* Play indicator on hover */}
        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200">
          <span className="w-12 h-12 rounded-full bg-[#FF4D2D] text-white flex items-center justify-center shadow-lg">
            <Play className="w-5 h-5 fill-white ml-0.5" />
          </span>
        </div>

        {/* Bottom unboxed duration & source text */}
        <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-xs font-medium text-white/95">
          <span className="truncate">{PLATFORM_LABELS[video.platform]}</span>
          <span className="tabular-nums shrink-0 ml-2">{video.duration}</span>
        </div>
      </div>

      {/* Card copy — Zero-pill clean unboxed metadata */}
      <div className="mt-3 flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3
            onClick={() => onPlay(video)}
            className="text-[15px] font-semibold text-zinc-100 leading-snug line-clamp-2 cursor-pointer group-hover:text-white transition-colors"
          >
            {video.title}
          </h3>
          <p className="mt-1.5 text-xs text-zinc-400 flex items-center gap-1.5 flex-wrap tabular-nums">
            <span className="truncate max-w-[140px]">{video.author}</span>
            <span aria-hidden="true">·</span>
            <span>{video.views}</span>
            {video.published && video.published !== 'Short' && (
              <>
                <span aria-hidden="true">·</span>
                <span>{video.published}</span>
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleSave(video);
            }}
            aria-label={isSaved ? 'Saqlangandan olish' : 'Saqlash'}
            title={isSaved ? 'Saqlangan' : 'Saqlash'}
            className={`min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
              isSaved
                ? 'text-[#FF4D2D] bg-[#FF4D2D]/12'
                : 'text-zinc-400 hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            {isSaved ? <Check className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDownload(video);
            }}
            aria-label="Yuklab olish"
            title="Yuklab olish"
            className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
          </button>
        </div>
      </div>
    </article>
  );
};
