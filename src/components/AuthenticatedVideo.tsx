import { useEffect, useState, type VideoHTMLAttributes } from 'react';
import { tokens } from '../api/tokens';

type AuthenticatedVideoProps = Omit<VideoHTMLAttributes<HTMLVideoElement>, 'src'> & { src: string };

/** Tải video qua fetch để gắn Bearer token rồi phát bằng object URL (giống AuthenticatedImage). */
export function AuthenticatedVideo({ src, ...props }: AuthenticatedVideoProps) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let disposed = false;
    let createdUrl: string | null = null;
    setObjectUrl(null);
    setFailed(false);
    (async () => {
      try {
        const token = tokens.access();
        const res = await fetch(src, { headers: token ? { Authorization: `Bearer ${token}` } : undefined });
        if (!res.ok) throw new Error(`Video request failed: ${res.status}`);
        const blob = await res.blob();
        if (disposed) return;
        createdUrl = URL.createObjectURL(blob);
        setObjectUrl(createdUrl);
      } catch {
        if (!disposed) setFailed(true);
      }
    })();
    return () => {
      disposed = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [src]);

  if (failed) return <small style={{ color: 'var(--danger-color)' }}>Không tải được video.</small>;
  if (!objectUrl) return <small style={{ color: 'var(--text-muted)' }}>Đang tải video…</small>;
  return <video {...props} src={objectUrl} controls />;
}
