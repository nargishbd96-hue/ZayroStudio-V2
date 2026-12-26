import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  try {
    const isTopLevel = window.self === window.top;
    const isDevHost =
      window.location.hostname.includes('localhost') ||
      window.location.hostname.includes('127.0.0.1') ||
      window.location.hostname.includes('ais-dev');
    if (import.meta.env.PROD && isTopLevel && !isDevHost) {
      registerSW({ immediate: true });
    }
  } catch (err) {
    console.warn('PWA service worker registration skipped in iframe/preview:', err);
  }
}

const rootElement = document.getElementById('root');
if (rootElement) {
  createRoot(rootElement).render(<App />);
}
