import React, {useEffect, useState} from 'react';
import {
  Bookmark,
  Check,
  Download,
  Heart,
  Loader2,
  Send,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import type {User} from 'firebase/auth';
import {MediaEmbed} from './MediaEmbed';
import {fetchVideoComments, postVideoComment} from '../lib/vineService';
import {PLATFORM_LABELS, type VideoCommentItem, type VineVideo} from '../types/video';

interface VideoPlayerModalProps {
  video: VineVideo;
  upNext: VineVideo[];
  user: User | null;
  isSaved: boolean;
  isLiked: boolean;
  onClose: () => void;
  onSelectVideo: (video: VineVideo) => void;
  onToggleSave: (video: VineVideo) => void;
  onToggleLike: (video: VineVideo) => void;
  onDownload: (video: VineVideo) => void;
  onShare: (video: VineVideo) => void;
  onDelete?: (video: VineVideo) => void;
  onRequestSignIn: () => void;
}

export const VideoPlayerModal: React.FC<VideoPlayerModalProps> = ({
  video,
  upNext,
  user,
  isSaved,
  isLiked,
  onClose,
  onSelectVideo,
  onToggleSave,
  onToggleLike,
  onDownload,
  onShare,
  onDelete,
  onRequestSignIn,
}) => {
  const [comments, setComments] = useState<VideoCommentItem[]>([]);
  const [loadingComments, setLoadingComments] = useState(true);
  const [commentText, setCommentText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    setLoadingComments(true);
    fetchVideoComments(video.id, Boolean(video.isCommunity)).then((rows) => {
      if (active) {
        setComments(rows);
        setLoadingComments(false);
      }
    });
    return () => {
      active = false;
    };
  }, [video.id, video.isCommunity]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequestSignIn();
      return;
    }
    const clean = commentText.trim();
    if (!clean || submitting) return;
    setSubmitting(true);
    try {
      const created = await postVideoComment(video.id, Boolean(video.isCommunity), user, clean);
      setComments((prev) => [created, ...prev]);
      setCommentText('');
    } finally {
      setSubmitting(false);
    }
  };

  const canDelete =
    Boolean(onDelete) &&
    (video.isLocalUpload || (user && video.ownerId && video.ownerId === user.uid));

  return (
    <div
      className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-start md:items-center justify-center p-0 md:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={video.title}
    >
      <div className="relative w-full max-w-6xl bg-[#0E0E12] md:rounded-2xl md:border md:border-white/10 overflow-hidden my-auto max-h-[100dvh] md:max-h-[92vh] flex flex-col">
        {/* Top strip */}
        <div className="flex items-center justify-between px-4 md:px-6 h-14 border-b border-white/[0.08] shrink-0">
          <p className="text-xs font-medium text-zinc-400 truncate flex items-center gap-1.5">
            <span>{PLATFORM_LABELS[video.platform]}</span>
            <span aria-hidden="true">·</span>
            <span>{video.category}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{video.duration}</span>
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Yopish"
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-zinc-300 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body grid */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
          {/* Player + Meta + Comments */}
          <div className="lg:col-span-8 flex flex-col border-b lg:border-b-0 lg:border-r border-white/[0.08]">
            <div
              className={`w-full bg-black ${
                video.format === 'shorts'
                  ? 'max-h-[60vh] aspect-[9/16] mx-auto'
                  : 'aspect-video'
              }`}
            >
              <MediaEmbed video={video} autoplay muted={false} />
            </div>

            <div className="p-4 md:p-6">
              <h2 className="font-display text-xl md:text-2xl font-bold text-white leading-snug text-balance">
                {video.title}
              </h2>
              <p className="mt-2 text-xs md:text-sm text-zinc-400 flex items-center gap-2 flex-wrap tabular-nums">
                <span className="text-zinc-200 font-medium">{video.author}</span>
                <span aria-hidden="true">·</span>
                <span>{video.views}</span>
                <span aria-hidden="true">·</span>
                <span>{video.published}</span>
              </p>

              {video.description && (
                <p className="mt-3 text-sm text-zinc-300 leading-relaxed max-w-2xl">
                  {video.description}
                </p>
              )}

              {/* Actions */}
              <div className="mt-5 pt-5 border-t border-white/[0.08] flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onToggleLike(video)}
                  className={`inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                    isLiked
                      ? 'bg-[#FF4D2D] text-white'
                      : 'bg-[#18181D] text-zinc-200 hover:bg-[#222229]'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${isLiked ? 'fill-white' : ''}`} />
                  <span>{isLiked ? 'Yoqdi' : 'Layk'}</span>
                  {typeof video.likesCount === 'number' && video.likesCount > 0 && (
                    <span className="tabular-nums opacity-85">({video.likesCount})</span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onToggleSave(video)}
                  className={`inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                    isSaved
                      ? 'bg-white text-black'
                      : 'bg-[#18181D] text-zinc-200 hover:bg-[#222229]'
                  }`}
                >
                  {isSaved ? <Check className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                  <span>{isSaved ? 'Saqlangan' : 'Saqlash'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onDownload(video)}
                  className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-xl bg-[#18181D] text-zinc-200 hover:bg-[#222229] text-sm font-medium transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Yuklab olish</span>
                </button>

                <button
                  type="button"
                  onClick={() => onShare(video)}
                  className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-xl bg-[#18181D] text-zinc-200 hover:bg-[#222229] text-sm font-medium transition-colors cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                  <span>Ulashish</span>
                </button>

                {canDelete && onDelete && (
                  <button
                    type="button"
                    onClick={() => onDelete(video)}
                    className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-xl bg-red-500/12 text-red-400 hover:bg-red-500/20 text-sm font-medium transition-colors cursor-pointer ml-auto"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>O‘chirish</span>
                  </button>
                )}
              </div>

              {/* Comments */}
              <div className="mt-8">
                <h3 className="text-sm font-semibold text-white mb-4 tabular-nums">
                  Izohlar ({comments.length})
                </h3>

                <form onSubmit={handlePostComment} className="flex items-center gap-2.5 mb-6">
                  <input
                    type="text"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    maxLength={400}
                    placeholder={
                      user ? 'Fikringizni yozing…' : 'Izoh yozish uchun Google bilan kiring'
                    }
                    className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#16161B] border border-white/[0.08] text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#FF4D2D]"
                  />
                  <button
                    type="submit"
                    disabled={submitting || (Boolean(user) && !commentText.trim())}
                    className="min-h-[44px] px-4 rounded-xl bg-[#FF4D2D] hover:bg-[#FF6245] disabled:opacity-45 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer shrink-0"
                  >
                    {submitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    <span className="hidden sm:inline">{user ? 'Yuborish' : 'Kirish'}</span>
                  </button>
                </form>

                {loadingComments ? (
                  <div className="py-4 text-xs text-zinc-500 flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Izohlar yuklanmoqda…
                  </div>
                ) : comments.length === 0 ? (
                  <p className="text-sm text-zinc-500 py-2">
                    Hozircha izoh yo‘q. Birinchi bo‘lib fikr qoldiring!
                  </p>
                ) : (
                  <ul className="space-y-4">
                    {comments.map((c) => (
                      <li key={c.id} className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-full bg-[#222229] overflow-hidden shrink-0 flex items-center justify-center text-xs font-semibold text-zinc-300">
                          {c.authorPhoto ? (
                            <img
                              src={c.authorPhoto}
                              alt={c.authorName}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            c.authorName.slice(0, 1).toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs text-zinc-400 flex items-center gap-2">
                            <span className="font-semibold text-zinc-200">{c.authorName}</span>
                            {c.createdAt && (
                              <span>
                                {c.createdAt.toLocaleDateString('uz-UZ', {
                                  day: 'numeric',
                                  month: 'short',
                                })}
                              </span>
                            )}
                          </p>
                          <p className="mt-1 text-sm text-zinc-200 leading-relaxed break-words">
                            {c.text}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>

          {/* Up Next queue */}
          <aside className="lg:col-span-4 p-4 md:p-6">
            <h3 className="text-sm font-semibold text-white mb-4">Keyingi vaynlar</h3>
            <div className="space-y-3">
              {upNext.slice(0, 10).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectVideo(item)}
                  className="w-full text-left flex items-start gap-3 p-2 -mx-2 rounded-xl hover:bg-white/[0.05] transition-colors cursor-pointer"
                >
                  <div className="relative w-28 aspect-video rounded-lg overflow-hidden bg-[#18181D] shrink-0">
                    <img
                      src={item.thumbnailUrl}
                      alt={item.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/80 text-[10px] font-medium text-white tabular-nums">
                      {item.duration}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-zinc-100 line-clamp-2 leading-snug">
                      {item.title}
                    </p>
                    <p className="mt-1 text-xs text-zinc-400 truncate">
                      {item.author} · {item.views}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
