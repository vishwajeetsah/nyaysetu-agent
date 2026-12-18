import { Scale } from "lucide-react";
import { useState } from "react";

interface EditorialImageProps {
  src: string;
  alt: string;
  className?: string;
}

export function EditorialImage({ src, alt, className = "" }: EditorialImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-parchment text-cocoa p-6 ${className}`}
      >
        <Scale className="w-8 h-8 text-gold-ink mb-2" aria-hidden="true" />
        <span className="font-display text-sm text-umber text-center max-w-[22ch]">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`block w-full object-cover ${className}`}
    />
  );
}
