import { ArrowRight, Check, HelpCircle, AlertCircle } from "lucide-react";
import type { Language, LegalAidPacket } from "../../shared/types";
import type { UiCopy } from "../data/translations";
import { EditorialImage } from "./EditorialImage";
import { NalsaCard } from "./NalsaCard";

const COURTHOUSE_IMAGE = "/src/assets/images/nyaysetu_courthouse_arch_1797573443193.jpg";

interface CompanionRailProps {
  copy: UiCopy;
  lang: Language;
  activeStep: 1 | 2 | 3;
  packet: LegalAidPacket | null;
  onOpenFactsTab: () => void;
}

export function CompanionRail({
  copy,
  lang,
  activeStep,
  packet,
  onOpenFactsTab,
}: CompanionRailProps) {
  if (activeStep === 3 && packet) {
    return (
      <aside aria-label="Case summary" className="no-print space-y-6 lg:sticky lg:top-20">
        {/* Eligibility summary */}
        <section className="bg-paper border border-rule rounded-2xl p-6">
          <p className="text-xs font-semibold text-gold-ink">{copy.rail.eligibilitySummaryTitle}</p>
          <div className="mt-2 flex items-start gap-2.5">
            {packet.eligibility.status === "likely_eligible" ? (
              <Check className="w-5 h-5 text-olive shrink-0 mt-0.5" aria-hidden="true" />
            ) : packet.eligibility.status === "verify_with_dlsa" ? (
              <HelpCircle className="w-5 h-5 text-ochre shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <AlertCircle className="w-5 h-5 text-umber shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <h3 className="text-lg font-semibold text-espresso leading-snug">
              {packet.eligibility.headline[lang]}
            </h3>
          </div>
          <p className="text-xs sm:text-sm text-umber mt-2 leading-relaxed">
            {packet.eligibility.explanation[lang]}
          </p>
          {packet.eligibility.matchedClauses.length > 0 && (
            <ul className="mt-4 pt-3 border-t border-rule-soft space-y-1.5 text-xs text-umber">
              {packet.eligibility.matchedClauses.map((clause) => (
                <li key={clause.code}>
                  <span className="font-semibold text-espresso">{clause.code}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{clause.label[lang]}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Missing details quick list */}
        <section className="bg-paper border border-rule rounded-2xl p-6">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-base font-semibold text-espresso">
              {copy.rail.missingSummaryTitle}
            </h3>
            <span className="text-xs font-semibold text-ochre tabular-nums">
              {packet.missingDetails.length}
            </span>
          </div>
          {packet.missingDetails.length === 0 ? (
            <p className="text-xs text-cocoa mt-2">{copy.rail.allClearMissing}</p>
          ) : (
            <ul className="mt-3 space-y-2 text-xs sm:text-sm text-umber list-disc pl-4">
              {packet.missingDetails.slice(0, 6).map((item, idx) => (
                <li key={idx}>{item.field[lang]}</li>
              ))}
            </ul>
          )}
          <button
            type="button"
            onClick={onOpenFactsTab}
            className="mt-4 min-h-[40px] inline-flex items-center gap-1.5 text-xs font-semibold text-walnut hover:text-gold-ink transition-colors cursor-pointer"
          >
            <span>{copy.rail.viewAllFacts}</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </section>

        <NalsaCard copy={copy} />
      </aside>
    );
  }

  return (
    <aside aria-label="Guidance and helpline" className="no-print space-y-6">
      <figure className="bg-paper border border-rule rounded-2xl overflow-hidden">
        <EditorialImage
          src={COURTHOUSE_IMAGE}
          alt={copy.rail.courthouseCaption}
          className="aspect-[4/3] object-center"
        />
        <figcaption className="px-5 py-4 text-xs text-umber leading-relaxed">
          {copy.rail.courthouseCaption}
        </figcaption>
      </figure>

      <NalsaCard copy={copy} />

      <section className="bg-paper border border-rule rounded-2xl p-6">
        <h3 className="text-lg font-semibold text-espresso">{copy.rail.promiseHeading}</h3>
        <ul className="mt-3 divide-y divide-rule-soft text-sm text-umber">
          {copy.rail.promises.map((line, idx) => (
            <li key={idx} className="py-3 first:pt-1 last:pb-0 leading-relaxed">
              {line}
            </li>
          ))}
        </ul>
      </section>
    </aside>
  );
}
