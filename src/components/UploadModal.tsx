import React, {useEffect, useRef, useState} from 'react';
import {Film, Link2, Loader2, UploadCloud, X} from 'lucide-react';
import type {User} from 'firebase/auth';
import {createCommunityVideo} from '../lib/vineService';
import {extractVideoMetadata, saveLocalUploadedVideo} from '../lib/localVideoStore';
import {
  CATEGORIES,
  extractInstagramCode,
  extractTikTokId,
  extractYouTubeId,
  isSafeHttpUrl,
  type VideoFormat,
  type VineVideo,
} from '../types/video';

interface UploadModalProps {
  user: User | null;
  onClose: () => void;
  onVideoAdded: (video: VineVideo) => void;
  onRequestSignIn: () => void;
}

const UPLOAD_CATEGORIES = CATEGORIES.filter((c) => c !== 'Barchasi');

export const UploadModal: React.FC<UploadModalProps> = ({
  user,
  onClose,
  onVideoAdded,
  onRequestSignIn,
}) => {
  const [mode, setMode] = useState<'link' | 'file'>('file');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<string>('Top kulgu');
  const [format, setFormat] = useState<VideoFormat>('shorts');
  const [sourceUrl, setSourceUrl] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  const handleFileChange = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('video/')) {
      setError('Faqat video fayl tanlang (MP4, WebM, MOV).');
      return;
    }
    if (file.size > 150 * 1024 * 1024) {
      setError('Fayl hajmi 150 MB dan oshmasligi kerak.');
      return;
    }
    setError('');
    setSelectedFile(file);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 100));
    }
  };

  const detectFromUrl = (rawUrl: string) => {
    const trimmed = rawUrl.trim();
    const ytId = extractYouTubeId(trimmed);
    if (ytId) {
      return {
        platform: 'youtube' as const,
        externalId: ytId,
        thumbnailUrl: `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
        isShortHint: trimmed.includes('/shorts/'),
      };
    }
    const igCode = extractInstagramCode(trimmed);
    if (igCode) {
      return {
        platform: 'instagram' as const,
        externalId: igCode,
        thumbnailUrl: '/src/assets/images/vinehub_uzbek_creator_1797799726466.jpg',
        isShortHint: true,
      };
    }
    const ttId = extractTikTokId(trimmed);
    if (ttId) {
      return {
        platform: 'tiktok' as const,
        externalId: ttId,
        thumbnailUrl: '/src/assets/images/vinehub_studio_upload_1797799726130.jpg',
        isShortHint: true,
      };
    }
    if (/\.(mp4|webm|mov)(\?|$)/i.test(trimmed)) {
      return {
        platform: 'direct' as const,
        externalId: `mp4_${Date.now()}`,
        thumbnailUrl: '/src/assets/images/vinehub_studio_upload_1797799726130.jpg',
        isShortHint: false,
      };
    }
    return null;
  };

  const detected = sourceUrl.trim() ? detectFromUrl(sourceUrl) : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanTitle = title.trim();
    if (cleanTitle.length < 2) {
      setError('Video sarlavhasini kiriting.');
      return;
    }

    if (mode === 'file') {
      if (!selectedFile) {
        setError('Avval video faylini tanlang.');
        return;
      }
      setSubmitting(true);
      try {
        const meta = await extractVideoMetadata(selectedFile);
        const videoId = `local_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const resolvedFormat: VideoFormat = meta.isVertical ? 'shorts' : format;
        const newVideo: VineVideo = {
          id: videoId,
          title: cleanTitle.slice(0, 140),
          author: user?.displayName || 'Mening videom',
          description: description.trim().slice(0, 500),
          platform: 'local',
          format: resolvedFormat,
          category,
          externalId: videoId,
          sourceUrl: '',
          thumbnailUrl: meta.thumbnailDataUrl || '/src/assets/images/vinehub_studio_upload_1797799726130.jpg',
          duration: meta.duration,
          views: 'Shu qurilmada',
          published: 'Hozirgina',
          isLocalUpload: true,
          localFileSize: selectedFile.size,
          createdAtMs: Date.now(),
        };
        await saveLocalUploadedVideo(newVideo, selectedFile, newVideo.thumbnailUrl);
        onVideoAdded(newVideo);
        onClose();
      } catch {
        setError('Video faylini saqlashda xatolik yuz berdi.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Link mode -> save to Firestore (shared across all users!)
    if (!user) {
      onRequestSignIn();
      return;
    }
    const cleanUrl = sourceUrl.trim();
    if (!isSafeHttpUrl(cleanUrl)) {
      setError('To‘g‘ri havola kiriting (https://…).');
      return;
    }
    if (!detected) {
      setError('YouTube, Instagram Reel, TikTok yoki to‘g‘ridan-to‘g‘ri MP4 havola kiriting.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await createCommunityVideo({
        user,
        title: cleanTitle,
        description: description.trim(),
        platform: detected.platform,
        format: detected.isShortHint && format === 'shorts' ? 'shorts' : format,
        category,
        externalId: detected.externalId,
        sourceUrl: cleanUrl,
        thumbnailUrl: detected.thumbnailUrl,
        duration: format === 'shorts' ? '0:45' : '3:00',
      });
      onVideoAdded(created);
      onClose();
    } catch {
      setError('Videoni joylashda xatolik yuz berdi. Qayta urinib ko‘ring.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Video yuklash"
    >
      <div className="w-full max-w-lg bg-[#121216] border-t md:border border-white/10 rounded-t-3xl md:rounded-2xl overflow-hidden max-h-[92dvh] flex flex-col">
        <div className="flex items-center justify-between px-6 h-16 border-b border-white/[0.08] shrink-0">
          <h2 className="font-display text-xl font-bold text-white">Video yuklash</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Yopish"
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5">
          {/* Segmented mode switch */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#1B1B22] rounded-xl">
            <button
              type="button"
              onClick={() => {
                setMode('file');
                setError('');
              }}
              className={`min-h-[40px] rounded-lg text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                mode === 'file' ? 'bg-[#09090B] text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <UploadCloud className="w-4 h-4" />
              <span>Fayl yuklash</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('link');
                setError('');
              }}
              className={`min-h-[40px] rounded-lg text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                mode === 'link' ? 'bg-[#09090B] text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Link2 className="w-4 h-4" />
              <span>Havola qo‘shish</span>
            </button>
          </div>

          {mode === 'file' ? (
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="video/*"
                className="hidden"
                onChange={(e) => handleFileChange(e.target.files?.[0])}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleFileChange(e.dataTransfer.files?.[0]);
                }}
                className="w-full rounded-2xl border border-dashed border-white/20 hover:border-[#FF4D2D] bg-[#16161B] p-6 text-center transition-colors cursor-pointer"
              >
                {selectedFile ? (
                  <div className="flex flex-col items-center gap-2">
                    <Film className="w-8 h-8 text-[#FF4D2D]" />
                    <p className="text-sm font-semibold text-white truncate max-w-full">
                      {selectedFile.name}
                    </p>
                    <p className="text-xs text-zinc-400 tabular-nums">
                      {(selectedFile.size / (1024 * 1024)).toFixed(1)} MB · almashtirish uchun
                      bosing
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2">
                    <UploadCloud className="w-8 h-8 text-zinc-400" />
                    <p className="text-sm font-medium text-white">
                      Telefondan yoki kompyuterdan video tanlang
                    </p>
                    <p className="text-xs text-zinc-500">
                      MP4, WebM, MOV · 150 MB gacha · oflayn ishlaydi va yuklab olinadi
                    </p>
                  </div>
                )}
              </button>
            </div>
          ) : (
            <div>
              <label htmlFor="vh-url" className="block text-xs font-medium text-zinc-300 mb-2">
                YouTube, Shorts, Instagram Reel, TikTok yoki MP4 havola
              </label>
              <input
                id="vh-url"
                type="url"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://youtube.com/shorts/..."
                className="w-full min-h-[44px] px-4 rounded-xl bg-[#16161B] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#FF4D2D]"
              />
              {detected && (
                <p className="mt-2 text-xs text-emerald-400">
                  Aniqlangan platforma: {detected.platform.toUpperCase()}
                </p>
              )}
              {!user && (
                <p className="mt-2 text-xs text-amber-400">
                  Umumiy lentaga joylash uchun Google orqali kiring.
                </p>
              )}
            </div>
          )}

          <div>
            <label htmlFor="vh-title" className="block text-xs font-medium text-zinc-300 mb-2">
              Sarlavha
            </label>
            <input
              id="vh-title"
              type="text"
              required
              maxLength={140}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Masalan: Toshkentda taksist bilan kulguli voqea"
              className="w-full min-h-[44px] px-4 rounded-xl bg-[#16161B] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#FF4D2D]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="vh-cat" className="block text-xs font-medium text-zinc-300 mb-2">
                Bo‘lim
              </label>
              <select
                id="vh-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#16161B] border border-white/10 text-sm text-white focus:outline-none focus:border-[#FF4D2D]"
              >
                {UPLOAD_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="vh-fmt" className="block text-xs font-medium text-zinc-300 mb-2">
                Format
              </label>
              <select
                id="vh-fmt"
                value={format}
                onChange={(e) => setFormat(e.target.value as VideoFormat)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#16161B] border border-white/10 text-sm text-white focus:outline-none focus:border-[#FF4D2D]"
              >
                <option value="shorts">Shorts (9:16)</option>
                <option value="long">Katta video (16:9)</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="vh-desc" className="block text-xs font-medium text-zinc-300 mb-2">
              Izoh (ixtiyoriy)
            </label>
            <textarea
              id="vh-desc"
              rows={2}
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Video haqida qisqacha…"
              className="w-full p-3 rounded-xl bg-[#16161B] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#FF4D2D] resize-none"
            />
          </div>

          {error && <p className="text-xs text-red-400">{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[48px] rounded-xl bg-[#FF4D2D] hover:bg-[#FF6245] disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>
              {mode === 'file'
                ? 'Qurilmaga va VineHubga qo‘shish'
                : user
                  ? 'Lentaga joylash'
                  : 'Google bilan kirib joylash'}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
};
