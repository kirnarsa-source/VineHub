import React, {useEffect, useState} from 'react';
import {Loader2, Send, X} from 'lucide-react';
import type {User} from 'firebase/auth';
import {fetchVideoComments, postVideoComment} from '../lib/vineService';
import type {VideoCommentItem, VineVideo} from '../types/video';

interface CommentsDrawerProps {
  video: VineVideo;
  user: User | null;
  onClose: () => void;
  onRequestSignIn: () => void;
}

export const CommentsDrawer: React.FC<CommentsDrawerProps> = ({
  video,
  user,
  onClose,
  onRequestSignIn,
}) => {
  const [comments, setComments] = useState<VideoCommentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    let active = true;
    fetchVideoComments(video.id, Boolean(video.isCommunity)).then((rows) => {
      if (active) {
        setComments(rows);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [video.id, video.isCommunity]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequestSignIn();
      return;
    }
    if (!text.trim() || sending) return;
    setSending(true);
    try {
      const created = await postVideoComment(video.id, Boolean(video.isCommunity), user, text);
      setComments((prev) => [created, ...prev]);
      setText('');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Izohlar"
    >
      <div className="w-full max-w-md bg-[#121216] border-t md:border border-white/10 rounded-t-3xl md:rounded-2xl max-h-[75dvh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 h-14 border-b border-white/[0.08] shrink-0">
          <h3 className="text-sm font-semibold text-white tabular-nums">
            Izohlar ({comments.length})
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Yopish"
            className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {loading ? (
            <div className="py-8 flex items-center justify-center text-zinc-400 text-xs gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-[#FF4D2D]" />
              <span>Yuklanmoqda…</span>
            </div>
          ) : comments.length === 0 ? (
            <p className="text-sm text-zinc-500 text-center py-8">
              Hozircha izoh yo‘q. Birinchi bo‘lib yozing!
            </p>
          ) : (
            comments.map((c) => (
              <div key={c.id} className="flex items-start gap-3">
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
                  <p className="text-xs font-semibold text-zinc-200">{c.authorName}</p>
                  <p className="mt-0.5 text-sm text-zinc-300 break-words">{c.text}</p>
                </div>
              </div>
            ))
          )}
        </div>

        <form onSubmit={handleSend} className="p-4 border-t border-white/[0.08] flex gap-2 shrink-0">
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={400}
            placeholder={user ? 'Izoh yozing…' : 'Izoh uchun Google bilan kiring'}
            className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-[#1A1A22] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#FF4D2D]"
          />
          <button
            type="submit"
            disabled={sending || (Boolean(user) && !text.trim())}
            className="min-h-[42px] px-4 rounded-xl bg-[#FF4D2D] text-white text-sm font-semibold disabled:opacity-45 cursor-pointer"
          >
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </button>
        </form>
      </div>
    </div>
  );
};
