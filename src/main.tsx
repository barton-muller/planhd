import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import { App } from './App';
import { StoreProvider } from './store';
import { finishSignIn } from './auth';
import { ssSet } from './storage';
import { finishGoogleRedirect } from './google';
import { registerSW } from 'virtual:pwa-register';

// When the app runs from the bundled files inside the Tauri shell (tauri: / tauri.localhost) a service worker is not needed.
if (location.protocol !== 'tauri:' && !/(^|\.)tauri\.localhost$/.test(location.hostname)) registerSW({
  immediate: true,
  onRegisteredSW(_url, reg) {
    if (!reg) return;
    // An installed app is reopened without a page load, so ask for a newer version whenever it comes to the front.
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  },
});
finishGoogleRedirect();
// A failed sign-in used to vanish here; Settings shows the message.
finishSignIn().catch((e) => { ssSet('signin-error', e instanceof Error ? e.message : 'GitHub sign-in did not finish. Try again.'); }).finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <StoreProvider>
        <App />
      </StoreProvider>
    </StrictMode>,
  );
});
