import { useEffect, useState, type ImgHTMLAttributes } from 'react';
import { tokens } from '../api/tokens';

type AuthenticatedImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> & {
  src: string;
};

/** Tải ảnh qua fetch để gắn Bearer token trước khi hiển thị bằng object URL. */
export function AuthenticatedImage({ src, alt, onError, ...props }: AuthenticatedImageProps) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);

  useEffect(() => {
    let disposed = false;
    let createdUrl: string | null = null;
    setObjectUrl(null);

    if (!src) return () => { disposed = true; };
    if (src.startsWith('blob:') || src.startsWith('data:')) {
      setObjectUrl(src);
      return () => { disposed = true; };
    }

    // URL ngoai he thong khong duoc gui kem access token. Ngoai viec tranh lo
    // token sang domain khac, cach nay van giu tuong thich voi o nhap URL anh
    // trong cac form quan tri.
    let resolved: URL;
    try {
      resolved = new URL(src, window.location.href);
    } catch {
      return () => { disposed = true; };
    }
    if (resolved.origin !== window.location.origin) {
      setObjectUrl(resolved.href);
      return () => { disposed = true; };
    }

    const load = async () => {
      try {
        const token = tokens.access();
        const response = await fetch(resolved.href, {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });
        if (!response.ok) throw new Error(`Image request failed: ${response.status}`);
        const blob = await response.blob();
        if (disposed) return;
        createdUrl = URL.createObjectURL(blob);
        setObjectUrl(createdUrl);
      } catch {
        if (!disposed) setObjectUrl(null);
      }
    };

    void load();
    return () => {
      disposed = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [src]);

  if (!objectUrl) return null;
  return <img {...props} src={objectUrl} alt={alt} onError={onError} />;
}
