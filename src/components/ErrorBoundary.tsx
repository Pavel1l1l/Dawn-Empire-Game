import React from 'react';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';
import { Language } from '../i18n/translations';

interface ErrorBoundaryProps {
  lang: Language;
  onReturnHome: () => void;
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: unknown): void {
    console.error('Dawn Empires UI Boundary caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      const isRu = this.props.lang === 'ru';
      return (
        <div className="flex h-screen w-screen items-center justify-center bg-[#060C18] p-4 text-slate-100">
          <div className="w-full max-w-md rounded-2xl border border-rose-500/40 bg-[#0B1220] p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-rose-500/40 bg-rose-500/15 text-rose-300">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h2 className="mt-4 font-display text-2xl font-bold text-white">
              {isRu ? 'Сбой интерфейса' : 'Interface Interrupted'}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              {isRu
                ? 'Возникла временная ошибка отрисовки на устройстве. Вы можете вернуться в меню или перезагрузить экран.'
                : 'A temporary rendering issue occurred on this device. You can safely return to the main menu or reload.'}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false });
                  this.props.onReturnHome();
                }}
                className="flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-700 cursor-pointer"
              >
                <Home className="h-4 w-4" />
                <span>{isRu ? 'Главное меню' : 'Main Menu'}</span>
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="flex min-h-[42px] items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                <span>{isRu ? 'Перезагрузить' : 'Reload'}</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
