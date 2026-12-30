import { useEffect, useRef } from 'react';
import { company } from '@bri/brand/company';

const frameUrl = import.meta.env.VITE_TURNSTILE_FRAME_URL as string | undefined;
export const captchaEnabled = Boolean(frameUrl);

/**
 * The Turnstile check runs on the website's own origin, inside a frame, and hands over its token by
 * message. That way no third-party script ever loads on the portal. Change `attempt` for a new token.
 */
export function Captcha({ onToken, attempt }: { onToken: (token: string | null) => void; attempt: number }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const origin = frameUrl ? new URL(frameUrl).origin : '';
  useEffect(() => {
    const receive = (event: MessageEvent<{ type?: string; token?: string | null } | null>) => {
      if (event.origin !== origin || event.source !== frame.current?.contentWindow) return;
      if (event.data?.type === 'turnstile') onToken(event.data.token ?? null);
    };
    addEventListener('message', receive);
    return () => removeEventListener('message', receive);
  }, [onToken, origin]);
  useEffect(() => {
    if (attempt > 0) frame.current?.contentWindow?.postMessage('reset', origin);
  }, [attempt, origin]);
  if (!frameUrl) return null;
  return (
    <iframe
      ref={frame}
      src={frameUrl}
      title={`${company.name} security check`}
      className="mt-4 h-18 w-full border-0"
    />
  );
}
