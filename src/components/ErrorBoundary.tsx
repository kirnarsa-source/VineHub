import React from 'react';

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<{children: React.ReactNode}, State> {
  constructor(props: {children: React.ReactNode}) {
    super(props);
    this.state = {hasError: false};
  }

  static getDerivedStateFromError(): State {
    return {hasError: true};
  }

  componentDidCatch(error: Error) {
    console.error('VineHub UI error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#09090B] text-zinc-100 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#121216] border border-white/10 rounded-2xl p-8 text-center">
            <h1 className="font-display text-2xl font-bold text-white">Xatolik yuz berdi</h1>
            <p className="mt-3 text-sm text-zinc-400">
              Sahifani qayta yuklang. Muammo davom etsa, birozdan so‘ng urinib ko‘ring.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="mt-6 px-5 py-2.5 rounded-xl bg-[#FF4D2D] text-white text-sm font-semibold hover:bg-[#FF6245] transition-colors cursor-pointer"
            >
              Qayta yuklash
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
