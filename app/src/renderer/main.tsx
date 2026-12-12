import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/noto-sans-khmer/400.css';
import '@fontsource/noto-sans-khmer/600.css';
import '@fontsource/noto-sans-kr/400.css';
import '@fontsource/noto-sans-kr/600.css';
import './styles/index.css';
import { App } from './App';
import { logToMain } from './ipc/client';

window.addEventListener('error', (e) => logToMain('error', 'window', `uncaught: ${String(e.message).slice(0, 300)}`));
window.addEventListener('unhandledrejection', (e) =>
  logToMain('error', 'window', `unhandled rejection: ${e.reason instanceof Error ? e.reason.message.slice(0, 300) : 'unknown'}`),
);

const root = document.getElementById('root');
if (!root) throw new Error('missing #root');
document.documentElement.dataset['theme'] = 'dark';
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
