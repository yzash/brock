import { PUBLIC_PORTAL_URL, PUBLIC_TURNSTILE_SITE_KEY } from 'astro:env/client';
import { mountTurnstile } from './turnstile';

const portal = new URL(PUBLIC_PORTAL_URL).origin;
const send = (token: string | null) => parent.postMessage({ type: 'turnstile', token }, portal);

mountTurnstile(document.querySelector<HTMLElement>('#turnstile')!, PUBLIC_TURNSTILE_SITE_KEY, send)
  .then((reset) => {
    addEventListener('message', (event) => {
      if (event.origin === portal && event.data === 'reset') reset();
    });
  })
  .catch(() => send(null));
