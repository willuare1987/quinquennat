import React, { Component, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/red-hat-display/600.css';
import '@fontsource/red-hat-display/700.css';
import '@fontsource/red-hat-display/800.css';
import '@fontsource/radio-canada-big/400.css';
import '@fontsource/radio-canada-big/500.css';
import '@fontsource/radio-canada-big/600.css';
import '@fontsource/radio-canada-big/700.css';
import '@fontsource/red-hat-mono/500.css';
import '@fontsource/red-hat-mono/600.css';
import '@fontsource/red-hat-mono/700.css';
import '@fontsource/newsreader/600.css';
import '@fontsource/newsreader/700.css';
import '@fontsource/newsreader/500-italic.css';
import App from './App';
import './index.css';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class ErrorBoundary extends Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Erreur inattendue dans l’interface.',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('Quinquennat ErrorBoundary:', error);
  }

  private handleResetSave = (): void => {
    try {
      localStorage.removeItem('quinquennat_save_v1');
      localStorage.removeItem('france_inc_save_v7');
    } catch {
      // ignore storage errors
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="h-screen w-screen bg-[#F4F6FB] text-[#0B1C30] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-3xl sculpted-card border border-[#FFDADA] p-7 space-y-4">
          <div className="inline-flex items-center px-3 py-1 rounded-full bg-[#FFDADA] text-[#BA0035] text-xs font-semibold">
            Erreur d’exécution récupérable
          </div>
          <h1 className="font-display text-2xl font-extrabold text-[#0B1C30] tracking-tight">
            Quinquennat a rencontré un problème
          </h1>
          <p className="text-sm text-[#434655] leading-relaxed">
            L’état local ou la session courante est peut-être corrompu. Vous pouvez réinitialiser la sauvegarde de partie en cours et relancer (vos records et archives sont conservés).
          </p>
          <div className="text-xs font-data bg-[#ECF1FA] rounded-2xl p-3 text-[#BA0035] break-words">
            {this.state.message}
          </div>
          <button
            onClick={this.handleResetSave}
            className="btn-primary w-full py-3 text-xs uppercase tracking-wider cursor-pointer"
          >
            Réinitialiser la sauvegarde locale et recharger
          </button>
        </div>
      </div>
    );
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
);
