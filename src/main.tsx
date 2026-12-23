import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles/app.css';

const isProdBuild =
  (import.meta as unknown as { env?: { PROD?: boolean } }).env?.PROD ?? true;

if (typeof window !== 'undefined' && 'serviceWorker' in navigator && isProdBuild) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
