import React, {useEffect, useState} from 'react';
import {ExternalLink, Loader2, Play} from 'lucide-react';
import {getLocalVideoBlobUrl} from '../lib/localVideoStore';
import {extractInstagramCode, extractTikTokId, extractYouTubeId, type VineVideo} from '../types/video';

interface MediaEmbedProps {
  video: VineVideo;
  autoplay?: boolean;
  muted?: boolean;
  className?: string;
}

export const MediaEmbed: React.FC<MediaEmbedProps> = ({
  video,
  autoplay = true,
  muted = false,
  className = '',
}) => {
  const [localUrl, setLocalUrl] = useState<string | null>(null);
  const [loadingLocal, setLoadingLocal] = useState(false);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;

    if (video.platform === 'local' || video.isLocalUpload) {
      setLoadingLocal(true);
      getLocalVideoBlobUrl(video.id).then((url) => {
        if (!active) {
          if (url) URL.revokeObjectURL(url);
          return;
        }
        createdUrl = url;
        setLocalUrl(url);
        setLoadingLocal(false);
      });
    } else {
      setLocalUrl(null);
      setLoadingLocal(false);
    }

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [video.id, video.platform, video.isLocalUpload]);

  if (video.platform === 'local' || video.isLocalUpload) {
    if (loadingLocal) {
      return (
        <div className={`w-full h-full bg-black flex items-center justify-center ${className}`}>
          <Loader2 className="w-7 h-7 text-[#FF4D2D] animate-spin" />
        </div>
      );
    }
    if (!localUrl) {
      return (
        <div
          className={`w-full h-full bg-[#121216] flex flex-col items-center justify-center p-6 text-center ${className}`}
        >
          <Play className="w-8 h-8 text-zinc-500 mb-2" />
          <p className="text-sm text-zinc-300">Video fayli ushbu qurilmada topilmadi.</p>
        </div>
      );
    }
    return (
      <video
        src={localUrl}
        controls
        autoPlay={autoplay}
        muted={muted}
        playsInline
        loop={video.format === 'shorts'}
        className={`w-full h-full object-contain bg-black ${className}`}
      />
    );
  }

  if (video.platform === 'direct') {
    return (
      <video
        src={video.sourceUrl}
        controls
        autoPlay={autoplay}
        muted={muted}
        playsInline
        loop={video.format === 'shorts'}
        poster={video.thumbnailUrl || undefined}
        className={`w-full h-full object-contain bg-black ${className}`}
      />
    );
  }

  const ytId =
    video.platform === 'youtube' || /^[a-zA-Z0-9_-]{11}$/.test(video.externalId)
      ? extractYouTubeId(video.externalId) || extractYouTubeId(video.sourceUrl)
      : null;

  if (ytId) {
    const params = new URLSearchParams({
      rel: '0',
      modestbranding: '1',
      playsinline: '1',
      autoplay: autoplay ? '1' : '0',
      mute: muted ? '1' : '0',
    });
    if (video.format === 'shorts') {
      params.set('loop', '1');
      params.set('playlist', ytId);
    }
    return (
      <iframe
        key={`${ytId}_${autoplay ? 1 : 0}_${muted ? 1 : 0}`}
        src={`https://www.youtube-nocookie.com/embed/${ytId}?${params.toString()}`}
        title={video.title}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
        className={`w-full h-full border-0 bg-black ${className}`}
      />
    );
  }

  const igCode = extractInstagramCode(video.sourceUrl) || (video.platform === 'instagram' ? video.externalId : null);
  if (igCode && /^[a-zA-Z0-9_-]+$/.test(igCode)) {
    return (
      <iframe
        key={igCode}
        src={`https://www.instagram.com/reel/${igCode}/embed/`}
        title={video.title}
        allow="autoplay; encrypted-media; picture-in-picture"
        allowFullScreen
        className={`w-full h-full border-0 bg-white ${className}`}
      />
    );
  }

  const ttId = extractTikTokId(video.sourceUrl) || (video.platform === 'tiktok' ? video.externalId : null);
  if (ttId && /^\d+$/.test(ttId)) {
    return (
      <iframe
        key={ttId}
        src={`https://www.tiktok.com/embed/v2/${ttId}`}
        title={video.title}
        allow="autoplay; encrypted-media; picture-in-picture"
        allowFullScreen
        className={`w-full h-full border-0 bg-black ${className}`}
      />
    );
  }

  return (
    <div
      className={`w-full h-full bg-[#121216] flex flex-col items-center justify-center p-6 text-center ${className}`}
    >
      <p className="text-sm text-zinc-300 mb-4 max-w-xs">{video.title}</p>
      <a
        href={video.sourceUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FF4D2D] text-white text-sm font-semibold hover:bg-[#FF6245] transition-colors"
      >
        <ExternalLink className="w-4 h-4" />
        Asl manbada ochish
      </a>
    </div>
  );
};
