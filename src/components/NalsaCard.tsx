import { Check, Copy, Phone } from "lucide-react";
import { useState } from "react";
import type { UiCopy } from "../data/translations";
import { copyToClipboard } from "../utils/formatPacket";

interface NalsaCardProps {
  copy: UiCopy;
}

export function NalsaCard({ copy }: NalsaCardProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await copyToClipboard("15100");
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <section
      aria-label={copy.rail.nalsaTitle}
      className="bg-walnut text-ivory rounded-2xl p-6"
    >
      <p className="text-sm text-gold-soft">{copy.rail.nalsaTitle}</p>
      <p className="font-display text-4xl font-semibold tracking-tight tabular-nums text-ivory mt-1">
        15100
      </p>
      <p className="text-sm text-ivory/90 mt-2 leading-relaxed">{copy.rail.nalsaSub}</p>
      <p className="text-xs text-ivory/75 mt-1">{copy.rail.nalsaHours}</p>

      <div className="mt-5 flex flex-wrap gap-3">
        <a
          href="tel:15100"
          className="flex-1 min-h-[44px] px-4 py-2.5 rounded-lg bg-gold-soft text-espresso font-semibold text-sm inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 hover:bg-ivory transition-colors"
        >
          <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{copy.call15100}</span>
        </a>
        <button
          type="button"
          onClick={handleCopy}
          className="min-h-[44px] px-4 py-2.5 rounded-lg border border-ivory/35 text-ivory font-medium text-sm inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 hover:bg-ivory/10 transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{copy.copied}</span>
            </>
          ) : (
            <>
              <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{copy.copyNumber}</span>
            </>
          )}
        </button>
      </div>

      <p className="text-xs text-ivory/80 mt-4 pt-3 border-t border-ivory/15">
        {copy.rail.nalsaPortal}
      </p>
    </section>
  );
}
