import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const rootEl = document.getElementById('root')!;

const showFatalFallback = (msg: string) => {
  if (!rootEl.hasChildNodes() && msg) {
    rootEl.style.padding = '24px';
    rootEl.style.fontFamily = 'system-ui, -apple-system, sans-serif';
    rootEl.style.color = '#1C1917';
    rootEl.style.background = '#FAF9F6';
    rootEl.style.minHeight = '100vh';
    rootEl.textContent = `Error al iniciar el TPV: ${msg}`;
  }
};

window.addEventListener('error', (event) => {
  showFatalFallback(event.message || 'Error inesperado de JavaScript.');
});

window.addEventListener('unhandledrejection', (event) => {
  const reason =
    event.reason instanceof Error ? event.reason.message : String(event.reason || '');
  showFatalFallback(reason || 'Error inesperado al cargar datos.');
});

try {
  createRoot(rootEl).render(<App />);
} catch (err) {
  showFatalFallback(err instanceof Error ? err.message : String(err));
}
