import { useState } from 'react';
import { Gamepad2 } from 'lucide-react';

interface GameCoverImageProps {
  src: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  loading?: 'lazy' | 'eager';
}

/**
 * Consistent 16:9 Nintendo Switch cover container.
 * Uses `object-contain` inside an `aspect-video` frame so 16:9 eShop hero art
 * fills edge-to-edge while non-16:9 / square art never crops titles or logos.
 */
export function GameCoverImage({
  src,
  alt,
  className = '',
  imgClassName = '',
  loading = 'lazy',
}: GameCoverImageProps) {
  const [failed, setFailed] = useState(false);

  return (
    <div
      className={`relative aspect-video w-full overflow-hidden bg-slate-900 ${className}`}
    >
      {!failed && src ? (
        <img
          src={src}
          alt={alt}
          loading={loading}
          onError={() => setFailed(true)}
          className={`h-full w-full object-contain object-center ${imgClassName}`}
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-slate-800 px-3 text-center text-slate-300">
          <Gamepad2 className="h-6 w-6 text-[#e60012]" />
          <span className="line-clamp-2 text-xs font-semibold">{alt}</span>
        </div>
      )}
    </div>
  );
}
