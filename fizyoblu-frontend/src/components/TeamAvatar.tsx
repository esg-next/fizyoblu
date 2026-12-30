import React, { useEffect, useState } from 'react';
import { User } from 'lucide-react';
import { getAssetUrl } from '../services/api';

interface TeamAvatarProps {
  src?: string | null;
  alt: string;
  className?: string;
  imgClassName?: string;
  compact?: boolean;
}

function getInitials(name: string): string {
  const cleaned = name
    .replace(/\b(fzt|dr|uzm|pt)\.?/gi, '')
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'FB';
  if (parts.length === 1) return parts[0].slice(0, 2).toLocaleUpperCase('tr');
  return (parts[0][0] + parts[parts.length - 1][0]).toLocaleUpperCase('tr');
}

export const TeamAvatar: React.FC<TeamAvatarProps> = ({
  src,
  alt,
  className = '',
  imgClassName = 'w-full h-full object-cover',
  compact = false
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const resolvedUrl = src ? getAssetUrl(src) : '';

  if (!resolvedUrl || failed) {
    if (compact) {
      return (
        <div
          className={`flex items-center justify-center bg-[#ECE8E0] text-[#6B7566] ${className}`}
          aria-label={alt}
        >
          <User className="w-4 h-4 opacity-75" />
        </div>
      );
    }

    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 bg-[#ECE8E0] text-[#6B7566] select-none ${className}`}
        aria-label={alt}
      >
        <div className="w-16 h-16 rounded-full border border-[#D4CEC2] bg-[#F5F2EB] flex items-center justify-center">
          <span className="font-serif text-xl tracking-wide text-[#4A5D4E]">
            {getInitials(alt)}
          </span>
        </div>
        <User className="w-4 h-4 opacity-40" />
      </div>
    );
  }

  return (
    <img
      src={resolvedUrl}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className={imgClassName}
    />
  );
};
