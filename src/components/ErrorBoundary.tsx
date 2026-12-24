import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error.message || 'Ha ocurrido un error inesperado.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('TPV ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let humanMsg = this.state.errorMessage;
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed?.error) {
          humanMsg = `Error de permisos o conexión con Firebase (${parsed.operationType} en ${parsed.path}): ${parsed.error}`;
        }
      } catch {
        // Keep raw message
      }
      return (
        <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E5E0D8] rounded-xl p-8 text-center">
            <h1 className="font-display text-2xl font-semibold text-[#1C1917] mb-2">
              Algo no ha salido bien
            </h1>
            <p className="text-sm text-[#57534E] mb-6 leading-relaxed break-words">{humanMsg}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#1C1917] text-white text-sm font-medium rounded-lg hover:bg-[#2E2925] transition-colors cursor-pointer"
            >
              Recargar TPV
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
