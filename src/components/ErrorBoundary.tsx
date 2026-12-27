import React, { Component, ReactNode, ErrorInfo } from 'react';

export interface ErrorBoundaryProps {
  children: ReactNode;
}

export interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

const ERROR_COPY: Record<string, { title: string; desc: string; reset: string }> = {
  ko: {
    title: '화면을 불러오는 중 문제가 발생했습니다',
    desc: '일시적인 로컬 브라우저 상태 충돌일 수 있습니다. 아래 버튼을 눌러 초기화하고 다시 접속하세요.',
    reset: '상태 초기화 및 새로고침',
  },
  en: {
    title: 'Something went wrong while loading this view',
    desc: 'This may be caused by a temporary browser state conflict. Reset below to reload cleanly.',
    reset: 'Reset State & Reload',
  },
  ja: {
    title: '画面の読み込み中に問題が発生しました',
    desc: '一時的なブラウザ状態の競合の可能性があります。下のボタンで初期化して再読み込みしてください。',
    reset: '状態を初期化して再読み込み',
  },
  zh: {
    title: '加载页面时出现问题',
    desc: '这可能是临时的浏览器状态冲突。请点击下方按钮重置并重新加载。',
    reset: '重置状态并刷新',
  },
  es: {
    title: 'Hubo un problema al cargar esta pantalla',
    desc: 'Puede tratarse de un conflicto temporal del navegador. Restablece el estado para recargar.',
    reset: 'Restablecer y recargar',
  },
  de: {
    title: 'Beim Laden dieser Ansicht ist ein Fehler aufgetreten',
    desc: 'Dies kann an einem temporären Browser-Statuskonflikt liegen. Zurücksetzen und neu laden.',
    reset: 'Status zurücksetzen & neu laden',
  },
  fr: {
    title: 'Un problème est survenu lors du chargement',
    desc: 'Il peut s’agir d’un conflit temporaire du navigateur. Réinitialisez pour recharger.',
    reset: 'Réinitialiser et recharger',
  },
};

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('[ErrorBoundary caught an error]:', error, errorInfo);
  }

  handleReset = (): void => {
    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch {
      // ignore
    }
    window.location.href = '/';
  };

  render(): ReactNode {
    const { hasError, error } = this.state;
    const { children } = this.props;

    if (hasError) {
      let savedLang = 'en';
      try {
        const stored = localStorage.getItem('kfc_language_v2');
        if (stored && stored in ERROR_COPY) savedLang = stored;
      } catch {
        // ignore
      }
      const copy = ERROR_COPY[savedLang] || ERROR_COPY.en;

      return (
        <div className="min-h-screen bg-[#f7f6f3] text-[#37352f] flex flex-col items-center justify-center p-6 text-center">
          <div className="max-w-md w-full bg-white p-6 rounded-2xl border border-[#e3e2de] shadow-sm space-y-4">
            <div className="text-xs font-mono font-bold uppercase tracking-widest text-zinc-500">ERROR</div>
            <h2 className="text-lg font-bold font-sans text-black">
              {copy.title}
            </h2>
            <p className="text-xs text-zinc-600 leading-relaxed">
              {copy.desc}
            </p>
            {error && (
              <pre className="text-[11px] font-mono text-zinc-800 bg-zinc-100 border border-zinc-200 p-3 rounded-lg text-left overflow-x-auto max-h-36">
                {error.message}
              </pre>
            )}
            <button
              type="button"
              onClick={this.handleReset}
              className="w-full py-2.5 px-4 rounded-lg bg-black hover:bg-zinc-800 text-white text-xs font-semibold font-sans cursor-pointer transition-colors"
            >
              {copy.reset}
            </button>
          </div>
        </div>
      );
    }

    return children;
  }
}
