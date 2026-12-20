import React from 'react';
import {Bookmark, Film, Home, Plus, Smartphone, Upload} from 'lucide-react';
import type {NavSection} from '../types/video';

interface HeaderProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  onOpenUpload: () => void;
  savedCount: number;
}

const NAV_ITEMS: {id: NavSection; label: string}[] = [
  {id: 'home', label: 'Asosiy'},
  {id: 'shorts', label: 'Shorts'},
  {id: 'long', label: 'Katta video'},
  {id: 'saved', label: 'Saqlangan'},
];

export const Header: React.FC<HeaderProps> = ({
  activeSection,
  onSelectSection,
  onOpenUpload,
  savedCount,
}) => {
  return (
    <>
      {/* Desktop & Mobile Top Bar — strictly 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-40 h-14 md:h-16 bg-[#09090B]/88 backdrop-blur-xl border-b border-white/[0.08]">
        <div className="max-w-7xl mx-auto h-full px-4 md:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Single wordmark */}
          <button
            type="button"
            onClick={() => onSelectSection('home')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D2D] rounded-lg"
            aria-label="VineHub bosh sahifa"
          >
            <img
              src="/pwa-192x192.png"
              alt="VineHub"
              width={28}
              height={28}
              className="w-7 h-7 rounded-lg object-cover shrink-0"
              referrerPolicy="no-referrer"
            />
            <span className="font-display text-lg md:text-xl font-bold tracking-tight text-white">
              VineHub
            </span>
          </button>

          {/* Zone 2: 4 concise single-line nav links */}
          <nav
            aria-label="Asosiy menyu"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectSection(item.id)}
                  className={`relative py-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active ? 'text-white' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {item.label}
                  {item.id === 'saved' && savedCount > 0 ? (
                    <span className="ml-1.5 text-xs text-zinc-500 tabular-nums">
                      ({savedCount})
                    </span>
                  ) : null}
                  {active && (
                    <span className="absolute left-0 right-0 -bottom-[17px] h-[2px] bg-[#FF4D2D]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary CTA action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onOpenUpload}
              className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-xl bg-[#FF4D2D] hover:bg-[#FF6245] text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <Upload className="w-4 h-4 shrink-0" />
              <span>Yuklash</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Thumb Tab Bar (60px height — combined with 56px top bar stays under 15% cap) */}
      <nav
        aria-label="Mobil navigatsiya"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#09090B]/95 backdrop-blur-xl border-t border-white/[0.08] pb-safe"
      >
        <div className="grid grid-cols-5 h-[58px] items-center">
          <button
            type="button"
            onClick={() => onSelectSection('home')}
            className={`flex flex-col items-center justify-center min-h-[44px] transition-colors ${
              activeSection === 'home' ? 'text-[#FF4D2D]' : 'text-zinc-400'
            }`}
          >
            <Home className="w-5 h-5" />
            <span className="text-[10px] font-medium mt-1 whitespace-nowrap">Asosiy</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectSection('shorts')}
            className={`flex flex-col items-center justify-center min-h-[44px] transition-colors ${
              activeSection === 'shorts' ? 'text-[#FF4D2D]' : 'text-zinc-400'
            }`}
          >
            <Smartphone className="w-5 h-5" />
            <span className="text-[10px] font-medium mt-1 whitespace-nowrap">Shorts</span>
          </button>

          <button
            type="button"
            onClick={onOpenUpload}
            aria-label="Video yuklash"
            className="flex flex-col items-center justify-center min-h-[44px]"
          >
            <span className="w-10 h-10 rounded-xl bg-[#FF4D2D] text-white flex items-center justify-center">
              <Plus className="w-5 h-5" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSelectSection('long')}
            className={`flex flex-col items-center justify-center min-h-[44px] transition-colors ${
              activeSection === 'long' ? 'text-[#FF4D2D]' : 'text-zinc-400'
            }`}
          >
            <Film className="w-5 h-5" />
            <span className="text-[10px] font-medium mt-1 whitespace-nowrap">Katta</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectSection('saved')}
            className={`flex flex-col items-center justify-center min-h-[44px] transition-colors ${
              activeSection === 'saved' ? 'text-[#FF4D2D]' : 'text-zinc-400'
            }`}
          >
            <Bookmark className="w-5 h-5" />
            <span className="text-[10px] font-medium mt-1 whitespace-nowrap">Saqlangan</span>
          </button>
        </div>
      </nav>
    </>
  );
};
