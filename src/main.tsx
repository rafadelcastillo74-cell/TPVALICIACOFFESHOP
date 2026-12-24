import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const rootEl = document.getElementById('root')!;

window.addEventListener('error', (event) => {
  if (!rootEl.hasChildNodes() && event.message) {
    rootEl.textContent = `Error al iniciar el TPV: ${event.message}`;
  }
});

createRoot(rootEl).render(<App />);
