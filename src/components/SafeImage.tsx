import React, { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';

interface SafeImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  fallbackLabel?: string;
  fallbackClassName?: string;
}

export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  alt,
  className = '',
  fallbackLabel,
  fallbackClassName = '',
  loading = 'lazy',
  decoding = 'async',
  referrerPolicy = 'no-referrer',
  onError,
  ...rest
}) => {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  if (!src || hasError) {
    return (
      <div
        role="img"
        aria-label={alt || fallbackLabel || 'Imagem indisponível'}
        className={`w-full h-full flex flex-col items-center justify-center gap-1.5 bg-[#0A0A0C] text-stone-500 p-3 text-center ${fallbackClassName}`}
      >
        <ImageOff className="w-5 h-5 text-stone-600 shrink-0" />
        <span className="text-[10px] font-mono uppercase tracking-wider leading-tight">
          {fallbackLabel || 'Arquivo Visual'}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      decoding={decoding}
      referrerPolicy={referrerPolicy}
      onError={(e) => {
        setHasError(true);
        if (onError) onError(e);
      }}
      className={className}
      {...rest}
    />
  );
};
