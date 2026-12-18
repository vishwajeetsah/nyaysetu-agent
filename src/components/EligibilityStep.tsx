import { AlertCircle, ArrowLeft, Check, HelpCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { evaluateSection12 } from "../../shared/eligibility";
import type {
  EligibilityAnswer,
  EligibilityResponses,
  Language,
  ProtectedGroupSubOption,
} from "../../shared/types";
import type { UiCopy } from "../data/translations";

interface EligibilityStepProps {
  copy: UiCopy;
  lang: Language;
  responses: EligibilityResponses;
  onChangeResponses: (next: EligibilityResponses) => void;
  isGenerating: boolean;
  errorMessage: string | null;
  onBack: () => void;
  onGenerate: () => void;
}

export function EligibilityStep({
  copy,
  lang,
  responses,
  onChangeResponses,
  isGenerating,
  errorMessage,
  onBack,
  onGenerate,
}: EligibilityStepProps) {
  const [localError, setLocalError] = useState<string | null>(null);
  const [stageIndex, setStageIndex] = useState(0);

  useEffect(() => {
    if (!isGenerating) {
      setStageIndex(0);
      return;
    }
    const id = window.setInterval(() => {
      setStageIndex((prev) => (prev + 1) % copy.eligibility.loadingStages.length);
    }, 2200);
    return () => window.clearInterval(id);
  }, [isGenerating, copy.eligibility.loadingStages.length]);

  const answeredCount = [
    responses.womanOrChild,
    responses.scOrSt,
    responses.protectedGroup,
    responses.lowIncome,
  ].filter((a) => a !== null).length;

  const allAnswered = answeredCount === 4;
  const preview = allAnswered ? evaluateSection12(responses) : null;

  const setAnswer = (
    key: "womanOrChild" | "scOrSt" | "protectedGroup" | "lowIncome",
    value: Exclude<EligibilityAnswer, null>,
  ) => {
    setLocalError(null);
    const next: EligibilityResponses = { ...responses, [key]: value };
    if (key === "protectedGroup" && value !== "yes") {
      next.protectedSubOptions = [];
    }
    onChangeResponses(next);
  };

  const toggleSubOption = (opt: ProtectedGroupSubOption) => {
    const exists = responses.protectedSubOptions.includes(opt);
    const nextSubs = exists
      ? responses.protectedSubOptions.filter((s) => s !== opt)
      : [...responses.protectedSubOptions, opt];
    onChangeResponses({ ...responses, protectedSubOptions: nextSubs });
  };

  const handleSubmit = () => {
    if (!allAnswered) {
      setLocalError(copy.eligibility.incompleteError);
      return;
    }
    setLocalError(null);
    onGenerate();
  };

  if (isGenerating) {
    return (
      <section
        aria-live="polite"
        aria-busy="true"
        className="bg-paper border border-rule rounded-2xl p-8 sm:p-12 text-center"
      >
        <p className="text-xs font-medium text-gold-ink tabular-nums">
          {stageIndex + 1} / {copy.eligibility.loadingStages.length}
        </p>
        <h2 className="text-2xl font-semibold text-espresso mt-3 max-w-lg mx-auto">
          {copy.eligibility.loadingStages[stageIndex]}
        </h2>
        <div className="mt-6 max-w-md mx-auto h-1 bg-parchment overflow-hidden rounded-sm">
          <div className="h-full w-full bg-gold nyay-progress-bar" />
        </div>
        <p className="text-sm text-cocoa mt-5 max-w-md mx-auto">{copy.eligibility.loadingNote}</p>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="eligibility-heading"
      className="bg-paper border border-rule rounded-2xl p-5 sm:p-8"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="eligibility-heading" className="text-2xl sm:text-[28px] font-semibold text-espresso">
          {copy.eligibility.heading}
        </h2>
        <span className="text-xs font-medium text-cocoa tabular-nums">
          {copy.eligibility.answeredCount(answeredCount)}
        </span>
      </div>
      <p className="text-sm sm:text-base text-umber mt-2 leading-relaxed max-w-2xl">
        {copy.eligibility.intro}
      </p>

      <ol className="mt-7 divide-y divide-rule-soft">
        {copy.eligibility.questions.map((q, idx) => {
          const current = responses[q.key];
          const options: Array<{ value: Exclude<EligibilityAnswer, null>; label: string }> = [
            { value: "yes", label: copy.eligibility.yes },
            { value: "no", label: copy.eligibility.no },
            { value: "unsure", label: copy.eligibility.unsure },
          ];
          return (
            <li key={q.key} className="py-6 first:pt-2">
              <div className="text-xs text-gold-ink font-medium tabular-nums">
                {String(idx + 1).padStart(2, "0")} · {q.clause}
              </div>
              <p className="text-base font-semibold text-espresso mt-1.5 leading-snug">
                {q.question}
              </p>
              <p className="text-xs sm:text-sm text-cocoa mt-1 leading-relaxed">{q.helper}</p>

              <div
                role="radiogroup"
                aria-label={q.question}
                className="mt-4 grid grid-cols-3 gap-2.5 max-w-md"
              >
                {options.map((opt) => {
                  const selected = current === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setAnswer(q.key, opt.value)}
                      className={`min-h-[48px] px-3 py-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        selected
                          ? "bg-walnut text-ivory"
                          : "bg-parchment text-umber hover:bg-parchment-deep hover:text-espresso"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {q.key === "protectedGroup" && current === "yes" && (
                <div className="mt-4 pt-3">
                  <p className="text-xs font-medium text-umber mb-2.5">
                    {copy.eligibility.subOptionPrompt}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {copy.eligibility.subOptions.map((sub) => {
                      const active = responses.protectedSubOptions.includes(sub.key);
                      return (
                        <button
                          key={sub.key}
                          type="button"
                          aria-pressed={active}
                          onClick={() => toggleSubOption(sub.key)}
                          className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                            active
                              ? "bg-gold-soft text-espresso ring-1 ring-inset ring-gold"
                              : "bg-ivory border border-rule text-umber hover:border-walnut"
                          }`}
                        >
                          {active && <Check className="w-3.5 h-3.5 text-gold-ink shrink-0" aria-hidden="true" />}
                          <span>{sub.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>

      {/* Preliminary live preview */}
      {preview && (
        <div
          role="status"
          className={`mt-4 rounded-xl p-4 sm:p-5 ${
            preview.status === "likely_eligible"
              ? "bg-olive-bg text-olive"
              : preview.status === "verify_with_dlsa"
                ? "bg-ochre-bg text-ochre"
                : "bg-parchment text-espresso"
          }`}
        >
          <div className="flex items-start gap-3">
            {preview.status === "likely_eligible" ? (
              <Check className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            ) : preview.status === "verify_with_dlsa" ? (
              <HelpCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-umber" aria-hidden="true" />
            )}
            <div>
              <p className="text-xs font-medium opacity-85">{copy.eligibility.previewLabel}</p>
              <p className="text-base font-semibold mt-0.5">{preview.headline[lang]}</p>
              <p className="text-sm mt-1 leading-relaxed opacity-95">{preview.explanation[lang]}</p>
              {preview.status === "may_not_qualify" && (
                <p className="text-xs mt-2 text-umber">{copy.eligibility.notApplicableNote}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {(localError || errorMessage) && (
        <p role="alert" className="mt-5 text-sm font-medium text-garnet bg-garnet-bg px-4 py-3 rounded-lg">
          {localError || errorMessage}
        </p>
      )}

      <div className="mt-7 pt-6 border-t border-rule flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="w-full sm:w-auto min-h-[48px] px-5 py-3 rounded-xl border border-rule text-umber font-semibold text-sm inline-flex items-center justify-center gap-2 hover:border-walnut hover:text-espresso transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{copy.eligibility.backBtn}</span>
        </button>

        <button
          type="button"
          onClick={handleSubmit}
          className={`w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            allAnswered
              ? "bg-walnut text-ivory hover:bg-walnut-hover"
              : "bg-walnut/80 text-ivory hover:bg-walnut"
          }`}
        >
          <span>{copy.eligibility.generateBtn}</span>
        </button>
      </div>
    </section>
  );
}
