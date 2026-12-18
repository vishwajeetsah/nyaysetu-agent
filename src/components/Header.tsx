import { Phone } from "lucide-react";
import type { UiCopy } from "../data/translations";

interface HeaderProps {
  copy: UiCopy;
  activeStep: 1 | 2 | 3;
  hasPacket: boolean;
  onNavigateStep: (step: 1 | 2 | 3) => void;
  onJumpHelp: () => void;
}

export function Header({
  copy,
  activeStep,
  hasPacket,
  onNavigateStep,
  onJumpHelp,
}: HeaderProps) {
  return (
    <header className="no-print sticky top-0 z-30 h-14 bg-ivory/95 backdrop-blur-sm border-b border-rule">
      <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => onNavigateStep(1)}
          className="font-display text-xl font-semibold tracking-tight text-espresso whitespace-nowrap shrink-0 cursor-pointer min-h-[44px] flex items-center"
        >
          {copy.brand}
        </button>

        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-umber"
        >
          <button
            type="button"
            onClick={() => onNavigateStep(1)}
            className={`whitespace-nowrap shrink-0 cursor-pointer py-1 transition-colors border-b ${
              activeStep === 1
                ? "text-espresso border-gold"
                : "border-transparent hover:text-espresso hover:border-rule"
            }`}
          >
            {copy.nav.intake}
          </button>
          <button
            type="button"
            onClick={() => onNavigateStep(2)}
            className={`whitespace-nowrap shrink-0 cursor-pointer py-1 transition-colors border-b ${
              activeStep === 2
                ? "text-espresso border-gold"
                : "border-transparent hover:text-espresso hover:border-rule"
            }`}
          >
            {copy.nav.eligibility}
          </button>
          <button
            type="button"
            onClick={() => onNavigateStep(3)}
            disabled={!hasPacket}
            className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b ${
              activeStep === 3
                ? "text-espresso border-gold cursor-pointer"
                : hasPacket
                  ? "border-transparent hover:text-espresso hover:border-rule cursor-pointer"
                  : "border-transparent text-cocoa/55 cursor-not-allowed"
            }`}
          >
            {copy.nav.packet}
          </button>
          <button
            type="button"
            onClick={onJumpHelp}
            className="whitespace-nowrap shrink-0 cursor-pointer py-1 transition-colors border-b border-transparent hover:text-espresso hover:border-rule"
          >
            {copy.nav.help}
          </button>
        </nav>

        <a
          href="tel:15100"
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-lg border border-walnut text-walnut text-sm font-semibold tabular-nums whitespace-nowrap shrink-0 hover:bg-walnut hover:text-ivory transition-colors"
        >
          <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{copy.call15100}</span>
        </a>
      </div>
    </header>
  );
}
