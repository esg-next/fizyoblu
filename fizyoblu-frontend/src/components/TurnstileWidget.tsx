import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';

export interface TurnstileWidgetHandle {
  reset: () => void;
}

interface TurnstileWidgetProps {
  onVerify: (token: string) => void;
  onExpire?: () => void;
  onError?: () => void;
  className?: string;
}

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          theme?: 'light' | 'dark' | 'auto';
          language?: string;
          callback?: (token: string) => void;
          'expired-callback'?: () => void;
          'error-callback'?: () => void;
        }
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId: string) => void;
    };
  }
}

const TURNSTILE_SCRIPT_SRC =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

let scriptPromise: Promise<void> | null = null;

function loadTurnstileScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.resolve();
  }
  if (window.turnstile) {
    return Promise.resolve();
  }
  if (scriptPromise) {
    return scriptPromise;
  }

  scriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${TURNSTILE_SCRIPT_SRC}"]`
    );
    if (existing) {
      if (window.turnstile) {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Turnstile script yüklenemedi.')), {
        once: true
      });
      return;
    }

    const script = document.createElement('script');
    script.src = TURNSTILE_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptPromise = null;
      reject(new Error('Turnstile script yüklenemedi.'));
    };
    document.head.appendChild(script);
  });

  return scriptPromise;
}

function resolveSiteKey(): string {
  const configured =
    import.meta.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ||
    import.meta.env.VITE_TURNSTILE_SITE_KEY;

  if (configured && configured.trim().length > 0) {
    return configured.trim();
  }

  // Cloudflare official always-pass test site key for local development only
  if (import.meta.env.DEV) {
    return '1x00000000000000000000AA';
  }

  return '';
}

export const TurnstileWidget = React.forwardRef<TurnstileWidgetHandle, TurnstileWidgetProps>(
  ({ onVerify, onExpire, onError, className = '' }, ref) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const widgetIdRef = useRef<string | null>(null);
    const onVerifyRef = useRef(onVerify);
    const onExpireRef = useRef(onExpire);
    const onErrorRef = useRef(onError);
    const [loadFailed, setLoadFailed] = useState(false);

    onVerifyRef.current = onVerify;
    onExpireRef.current = onExpire;
    onErrorRef.current = onError;

    const siteKey = resolveSiteKey();

    useImperativeHandle(ref, () => ({
      reset: () => {
        if (widgetIdRef.current && window.turnstile) {
          window.turnstile.reset(widgetIdRef.current);
        }
      }
    }));

    useEffect(() => {
      if (!siteKey) return;

      let cancelled = false;

      loadTurnstileScript()
        .then(() => {
          if (cancelled || !containerRef.current || !window.turnstile) return;

          if (widgetIdRef.current) {
            window.turnstile.remove(widgetIdRef.current);
            widgetIdRef.current = null;
          }

          widgetIdRef.current = window.turnstile.render(containerRef.current, {
            sitekey: siteKey,
            theme: 'light',
            language: 'tr',
            callback: (token: string) => onVerifyRef.current(token),
            'expired-callback': () => {
              onExpireRef.current?.();
            },
            'error-callback': () => {
              onErrorRef.current?.();
            }
          });
        })
        .catch(() => {
          if (!cancelled) {
            setLoadFailed(true);
            onErrorRef.current?.();
          }
        });

      return () => {
        cancelled = true;
        if (widgetIdRef.current && window.turnstile) {
          window.turnstile.remove(widgetIdRef.current);
          widgetIdRef.current = null;
        }
      };
    }, [siteKey]);

    if (!siteKey) {
      return (
        <div className="p-3 bg-[#FBE9E7] border border-[#FFCCBC] text-[#C62828] text-xs">
          Güvenlik doğrulaması yapılandırılmamış (NEXT_PUBLIC_TURNSTILE_SITE_KEY eksik).
        </div>
      );
    }

    if (loadFailed) {
      return (
        <div className="p-3 bg-[#FBE9E7] border border-[#FFCCBC] text-[#C62828] text-xs">
          Güvenlik doğrulaması yüklenemedi. Lütfen sayfayı yenileyip tekrar deneyin.
        </div>
      );
    }

    return <div ref={containerRef} className={className} />;
  }
);

TurnstileWidget.displayName = 'TurnstileWidget';
