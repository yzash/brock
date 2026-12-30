interface Turnstile {
  render(
    element: HTMLElement,
    options: {
      sitekey: string;
      callback(token: string): void;
      'expired-callback'(): void;
      'error-callback'(): void;
    },
  ): string;
  reset(id: string): void;
}
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

/** Loads Cloudflare Turnstile and calls back with a token, or null when the token stops being valid. */
export async function mountTurnstile(
  element: HTMLElement,
  sitekey: string,
  onToken: (token: string | null) => void,
): Promise<() => void> {
  await new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Turnstile did not load'));
    document.head.append(script);
  });
  const id = window.turnstile!.render(element, {
    sitekey,
    callback: onToken,
    'expired-callback': () => onToken(null),
    'error-callback': () => onToken(null),
  });
  return () => window.turnstile!.reset(id);
}
