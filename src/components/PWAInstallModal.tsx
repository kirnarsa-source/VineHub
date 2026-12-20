import React, {useState} from 'react';
import {CheckCircle2, Download, Share, Smartphone, X} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{compact?: boolean}> = ({compact = false}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          compact
            ? 'inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer'
            : 'inline-flex items-center gap-2.5 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#18181D] border border-white/12 hover:bg-[#23232A] text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer'
        }
      >
        <Download className="w-4 h-4 text-[#FF4D2D] shrink-0" />
        <span>Ilovani o‘rnatish</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="VineHub ilovasini o‘rnatish"
        >
          <div className="w-full max-w-md bg-[#121216] border-t md:border border-white/10 rounded-t-3xl md:rounded-2xl p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt="VineHub"
                  className="w-12 h-12 rounded-xl shrink-0"
                  referrerPolicy="no-referrer"
                />
                <div>
                  <h3 className="font-display text-lg font-bold text-white">
                    VineHub ilovasi
                  </h3>
                  <p className="text-xs text-zinc-400">Android, iOS va Google Play tayyor</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Yopish"
                className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-5 space-y-4 text-sm text-zinc-300">
              {isIOS ? (
                <div className="p-4 rounded-xl bg-[#18181D] space-y-2">
                  <p className="font-semibold text-white flex items-center gap-2">
                    <Share className="w-4 h-4 text-[#FF4D2D]" />
                    iPhone / iPad uchun:
                  </p>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    1. Safari pastki panelidagi <strong>Ulashish</strong> tugmasini bosing.
                    <br />
                    2. <strong>«Bosh ekranga qo‘shish»</strong> (Add to Home Screen) bandini tanlang.
                  </p>
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-[#18181D] space-y-2">
                  <p className="font-semibold text-white flex items-center gap-2">
                    <Smartphone className="w-4 h-4 text-[#FF4D2D]" />
                    Android / Chrome uchun:
                  </p>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    Brauzer menyusidan (⋮) <strong>«Ilovani o‘rnatish»</strong> yoki{' '}
                    <strong>«Bosh ekranga qo‘shish»</strong> bandini bosing — VineHub to‘liq ekranli
                    ilova bo‘lib ishlaydi.
                  </p>
                </div>
              )}

              <div className="p-4 rounded-xl bg-[#18181D] space-y-2">
                <p className="text-xs font-semibold text-white uppercase tracking-wide">
                  Google Play Store (TWA) tayyorgarligi
                </p>
                <ul className="space-y-1.5 text-xs text-zinc-400">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>Manifest va 192 / 512 / maskable PNG ikonlar</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>Service Worker va oflayn kesh</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>Digital Asset Links (`assetlinks.json`) shabloni</span>
                  </li>
                </ul>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full min-h-[44px] rounded-xl bg-[#FF4D2D] hover:bg-[#FF6245] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Tushunarli
            </button>
          </div>
        </div>
      )}
    </>
  );
};
