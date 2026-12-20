import React, {useEffect, useState} from 'react';
import {Bookmark, Check, Copy, Download, ExternalLink, X} from 'lucide-react';
import {getLocalVideoBlob} from '../lib/localVideoStore';
import {PLATFORM_LABELS, type VineVideo} from '../types/video';

interface DownloadModalProps {
  video: VineVideo;
  isSaved: boolean;
  onClose: () => void;
  onSaveOffline: (video: VineVideo) => void;
}

export const DownloadModal: React.FC<DownloadModalProps> = ({
  video,
  isSaved,
  onClose,
  onSaveOffline,
}) => {
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const canDirectDownload = video.platform === 'local' || video.isLocalUpload || video.platform === 'direct';

  const handleDirectDownload = async () => {
    setDownloading(true);
    try {
      const safeName =
        video.title.replace(/[^a-zA-Z0-9\u0400-\u04FF_-]+/g, '_').slice(0, 60) || 'vinehub_video';
      if (video.platform === 'local' || video.isLocalUpload) {
        const blob = await getLocalVideoBlob(video.id);
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${safeName}.mp4`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } else {
        const a = document.createElement('a');
        a.href = video.sourceUrl;
        a.download = `${safeName}.mp4`;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
    } finally {
      setDownloading(false);
    }
  };

  const handleCopy = async () => {
    const target = video.sourceUrl || window.location.href;
    await navigator.clipboard.writeText(target);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Videoni yuklab olish"
    >
      <div className="w-full max-w-md bg-[#121216] border-t md:border border-white/10 rounded-t-3xl md:rounded-2xl p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-display text-xl font-bold text-white">Yuklab olish</h2>
            <p className="mt-1 text-xs text-zinc-400 truncate">
              {video.title} · {PLATFORM_LABELS[video.platform]}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Yopish"
            className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-5 space-y-3">
          {canDirectDownload ? (
            <button
              type="button"
              disabled={downloading}
              onClick={handleDirectDownload}
              className="w-full min-h-[48px] rounded-xl bg-[#FF4D2D] hover:bg-[#FF6245] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{downloading ? 'Tayyorlanmoqda…' : 'MP4 faylni yuklab olish'}</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onSaveOffline(video)}
                className={`w-full min-h-[48px] rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  isSaved
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                    : 'bg-[#FF4D2D] hover:bg-[#FF6245] text-white'
                }`}
              >
                {isSaved ? <Check className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                <span>
                  {isSaved ? 'Saqlangan ro‘yxatda mavjud' : 'VineHub kutubxonasiga saqlash'}
                </span>
              </button>

              {video.sourceUrl && (
                <a
                  href={video.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[46px] rounded-xl bg-[#1B1B22] hover:bg-[#24242D] text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>{PLATFORM_LABELS[video.platform]} ilovasida ochish</span>
                </a>
              )}

              <p className="text-xs text-zinc-500 leading-relaxed pt-1">
                {PLATFORM_LABELS[video.platform]} qoidalariga muvofiq tashqi videolar to‘g‘ridan-to‘g‘ri
                saqlanmaydi; o‘zingiz yuklagan va MP4 videolar esa bitta tugma bilan qurilmaga yuklab
                olinadi.
              </p>
            </>
          )}

          <button
            type="button"
            onClick={handleCopy}
            className="w-full min-h-[44px] rounded-xl border border-white/10 hover:bg-white/[0.05] text-zinc-200 text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? 'Havola nusxalandi' : 'Video havolasini nusxalash'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
