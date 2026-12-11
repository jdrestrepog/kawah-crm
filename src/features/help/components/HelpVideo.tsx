import { Play } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { getEnv } from '@/lib/env';
import { VIDEO_CLIPS, videoClipUrl, type VideoClipName } from '../video-clips';

function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

/**
 * Video corto en bucle de la ayuda (H-08). Se descarga solo cuando entra en
 * pantalla; si la persona pidió reducir el movimiento, no se reproduce solo.
 * Si el clip todavía no se ha subido, no muestra nada.
 */
export function HelpVideo({ name }: { name: VideoClipName }) {
  const ref = useRef<HTMLVideoElement>(null);
  // Sin IntersectionObserver (navegadores viejos) se carga de una vez.
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === 'undefined');
  const [failed, setFailed] = useState(false);
  const [paused, setPaused] = useState(true);
  const base = getEnv().VITE_SUPABASE_URL;
  const label = VIDEO_CLIPS[name];

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '200px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!visible || !el || prefersReducedMotion()) return;
    el.play().catch(() => setPaused(true));
  }, [visible]);

  if (failed) return null;

  return (
    <figure className="my-4">
      <div className="relative overflow-hidden rounded-card border border-border bg-muted">
        <video
          ref={ref}
          className="block h-auto w-full"
          muted
          loop
          playsInline
          preload="none"
          poster={visible ? videoClipUrl(base, name, 'webp') : undefined}
          aria-label={label}
          onPlay={() => setPaused(false)}
          onPause={() => setPaused(true)}
          onError={() => setFailed(true)}
        >
          {visible && (
            <>
              <source
                src={videoClipUrl(base, name, 'webm')}
                type="video/webm"
                onError={() => undefined}
              />
              <source
                src={videoClipUrl(base, name, 'mp4')}
                type="video/mp4"
                onError={() => setFailed(true)}
              />
            </>
          )}
        </video>
        {paused && visible && (
          <button
            type="button"
            onClick={() => void ref.current?.play()}
            className="absolute inset-0 flex cursor-pointer items-center justify-center bg-black/10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            aria-label={`Reproducir: ${label}`}
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-chip bg-card/90 text-foreground shadow">
              <Play className="h-5 w-5" aria-hidden="true" />
            </span>
          </button>
        )}
      </div>
      <figcaption className="mt-1.5 text-xs text-muted-foreground">🎬 {label}</figcaption>
    </figure>
  );
}
