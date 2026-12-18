import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Check,
  Copy,
  Download,
  Edit3,
  Printer,
  RotateCcw,
  Square,
  Trash2,
  Volume2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type {
  ChecklistSection,
  Language,
  LegalAidPacket,
} from "../../shared/types";
import type { UiCopy } from "../data/translations";
import {
  buildSpeechSummary,
  copyToClipboard,
  downloadPacketPdf,
  getPdfFilename,
} from "../utils/formatPacket";
import { PrintablePacket } from "./PrintablePacket";

export type PacketTab = "application" | "checklist" | "next" | "facts";

interface PacketStepProps {
  copy: UiCopy;
  lang: Language;
  packet: LegalAidPacket;
  activeTab: PacketTab;
  onChangeTab: (tab: PacketTab) => void;
  checkedIds: string[];
  onToggleChecked: (id: string) => void;
  editedDrafts: Partial<Record<Language, string>>;
  onChangeEditedDraft: (lang: Language, value: string | undefined) => void;
  onEditIntake: () => void;
  onStartNew: () => void;
}

const BRACKET_TOKEN_REGEX = /(\[[^\]]+\])/g;

function HighlightedBrackets({ text }: { text: string }) {
  const parts = text.split(BRACKET_TOKEN_REGEX);
  return (
    <>
      {parts.map((part, idx) =>
        part.startsWith("[") && part.endsWith("]") ? (
          <span
            key={idx}
            className="bg-ochre-bg text-ochre font-medium px-1 rounded-sm"
          >
            {part}
          </span>
        ) : (
          <span key={idx}>{part}</span>
        ),
      )}
    </>
  );
}

export function PacketStep({
  copy,
  lang,
  packet,
  activeTab,
  onChangeTab,
  checkedIds,
  onToggleChecked,
  editedDrafts,
  onChangeEditedDraft,
  onEditIntake,
  onStartNew,
}: PacketStepProps) {
  const [copied, setCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [audioState, setAudioState] = useState<"idle" | "loading" | "playing">("idle");
  const [audioError, setAudioError] = useState<string | null>(null);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const customDraft = editedDrafts[lang];
  const isEdited = typeof customDraft === "string";
  const activeDraftText = isEdited ? customDraft : packet.application.fullDraftText[lang];

  useEffect(() => {
    setIsEditing(false);
    stopAudio();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, packet.generatedAt]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    setAudioState("idle");
  };

  const handleToggleListen = async () => {
    setAudioError(null);
    if (audioState === "playing") {
      stopAudio();
      return;
    }
    if (audioState === "loading") return;

    setAudioState("loading");
    try {
      const text = buildSpeechSummary(packet, lang);
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, language: lang }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        audioBase64?: string;
        mimeType?: string;
        error?: string;
      };
      if (!res.ok || !data.audioBase64) {
        setAudioError(data.error || copy.errors.ttsFailed);
        setAudioState("idle");
        return;
      }
      const audio = new Audio(`data:${data.mimeType || "audio/wav"};base64,${data.audioBase64}`);
      audioRef.current = audio;
      audio.onended = () => setAudioState("idle");
      audio.onerror = () => {
        setAudioError(copy.errors.ttsFailed);
        setAudioState("idle");
      };
      await audio.play();
      setAudioState("playing");
    } catch {
      setAudioError(copy.errors.ttsFailed);
      setAudioState("idle");
    }
  };

  const handleCopy = async () => {
    const content = activeDraftText.trim();
    const ok = await copyToClipboard(content);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownloadPdf = async () => {
    if (isDownloadingPdf) return;
    setPdfError(null);
    setIsDownloadingPdf(true);
    try {
      const result = await downloadPacketPdf({
        packet,
        language: lang,
        checkedIds,
        customDraft: isEdited ? customDraft : undefined,
      });
      if (!result.ok) {
        setPdfError(result.error || copy.errors.pdfFailed);
      }
    } catch {
      setPdfError(copy.errors.pdfFailed);
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const handlePrint = () => {
    const previousTitle = document.title;
    const printTitle = getPdfFilename(lang).replace(/\.pdf$/i, "");
    let restored = false;
    const restore = () => {
      if (restored) return;
      restored = true;
      document.title = previousTitle;
      window.removeEventListener("afterprint", restore);
    };
    document.title = printTitle;
    window.addEventListener("afterprint", restore);
    window.print();
    window.setTimeout(restore, 1500);
  };

  const totalChecklist = packet.checklist.length;
  const doneChecklist = packet.checklist.filter((item) => checkedIds.includes(item.id)).length;
  const checklistPct = totalChecklist > 0 ? Math.round((doneChecklist / totalChecklist) * 100) : 0;

  const sectionsOrder: ChecklistSection[] = ["identity", "eligibility", "case"];

  const clauseCodes = packet.eligibility.matchedClauses.map((c) => c.code).join(", ");
  const isCriminal = packet.matterCategory === "Criminal";

  const tabs: Array<{ id: PacketTab; label: string }> = [
    { id: "application", label: copy.packet.tabs.application },
    { id: "checklist", label: copy.packet.tabs.checklist },
    { id: "next", label: copy.packet.tabs.next },
    { id: "facts", label: copy.packet.tabs.facts },
  ];

  const showUrgencyBanner =
    packet.isChequeSection138 ||
    packet.urgencyLevel === "urgent" ||
    packet.urgencyLevel === "time_sensitive";

  return (
    <>
      <section
        aria-labelledby="packet-heading"
        className="no-print bg-paper border border-rule rounded-2xl p-5 sm:p-8"
      >
        {/* Unboxed case metadata line */}
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold">
          <span
            className={`inline-flex items-center gap-1.5 ${
              isCriminal ? "text-garnet" : "text-gold-ink"
            }`}
          >
            {isCriminal && <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
            <span>{packet.matterCategoryLabel[lang]}</span>
          </span>
          <span aria-hidden="true" className="text-rule font-normal">
            ·
          </span>
          <span className="text-umber font-medium">{packet.matterSubType[lang]}</span>
          <span aria-hidden="true" className="text-rule font-normal">
            ·
          </span>
          <span
            className={`font-medium ${
              packet.eligibility.status === "likely_eligible"
                ? "text-olive"
                : packet.eligibility.status === "verify_with_dlsa"
                  ? "text-ochre"
                  : "text-umber"
            }`}
          >
            {clauseCodes || packet.eligibility.headline[lang]}
          </span>
        </div>

        <h2
          id="packet-heading"
          className="text-2xl sm:text-[28px] font-semibold text-espresso mt-3 leading-snug"
        >
          {packet.application.subject[lang]}
        </h2>

        <p className="text-sm sm:text-base text-umber mt-2.5 leading-relaxed max-w-2xl">
          {packet.plainSummary[lang]}
        </p>

        {/* Statutory / urgency notice */}
        {showUrgencyBanner && (
          <div
            role="note"
            className={`mt-5 rounded-xl p-4 flex items-start gap-3 ${
              packet.urgencyLevel === "urgent" || packet.isChequeSection138
                ? "bg-garnet-bg text-garnet"
                : "bg-ochre-bg text-ochre"
            }`}
          >
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-sm leading-relaxed">
              <p className="font-semibold">
                {packet.isChequeSection138
                  ? copy.packet.cheque138BannerTitle
                  : packet.urgencyLevel === "urgent"
                    ? copy.packet.urgentBannerTitle
                    : copy.packet.timeSensitiveBannerTitle}
              </p>
              {packet.urgencyNote[lang] && (
                <p className="mt-1 opacity-95">{packet.urgencyNote[lang]}</p>
              )}
            </div>
          </div>
        )}

        {/* Primary & secondary action strip */}
        <div className="mt-6 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void handleDownloadPdf()}
            disabled={isDownloadingPdf}
            className="min-h-[44px] px-4 py-2 rounded-lg bg-walnut text-ivory font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-walnut-hover disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {isDownloadingPdf ? copy.packet.downloadingBtn : copy.packet.downloadBtn}
            </span>
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="min-h-[44px] px-4 py-2 rounded-lg bg-parchment text-espresso font-medium text-sm inline-flex items-center justify-center gap-2 hover:bg-parchment-deep transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{copy.packet.printBtn}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="min-h-[44px] px-4 py-2 rounded-lg border border-rule text-umber font-medium text-sm inline-flex items-center justify-center gap-2 hover:border-walnut hover:text-espresso transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-olive shrink-0" aria-hidden="true" />
                <span>{copy.copied}</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{copy.packet.copyBtn}</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => void handleToggleListen()}
            disabled={audioState === "loading"}
            className="min-h-[44px] px-4 py-2 rounded-lg border border-rule text-umber font-medium text-sm inline-flex items-center justify-center gap-2 hover:border-walnut hover:text-espresso disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {audioState === "playing" ? (
              <>
                <Square className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
                <span>{copy.packet.stopListenBtn}</span>
              </>
            ) : (
              <>
                <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {audioState === "loading" ? copy.packet.loadingAudioBtn : copy.packet.listenBtn}
                </span>
              </>
            )}
          </button>
        </div>

        {(pdfError || audioError) && (
          <p role="alert" className="mt-3 text-xs font-medium text-garnet">
            {pdfError || audioError}
          </p>
        )}

        {/* Section tabs */}
        <div
          role="tablist"
          aria-label="DLSA packet sections"
          className="mt-7 border-b border-rule flex items-center gap-1 sm:gap-6 overflow-x-auto -mx-1 px-1"
        >
          {tabs.map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => onChangeTab(tab.id)}
                className={`min-h-[44px] px-3 sm:px-1 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer -mb-px ${
                  selected
                    ? "border-gold text-espresso"
                    : "border-transparent text-cocoa hover:text-espresso"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Tab 1: DLSA Application */}
        {activeTab === "application" && (
          <div role="tabpanel" className="mt-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <p className="text-xs text-cocoa max-w-md">
                {isEdited ? copy.packet.editedNote : copy.packet.draftReminderBody}
              </p>
              <div className="flex items-center gap-2 shrink-0">
                {isEdited && (
                  <button
                    type="button"
                    onClick={() => {
                      onChangeEditedDraft(lang, undefined);
                      setIsEditing(false);
                    }}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium text-cocoa hover:text-espresso inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{copy.packet.resetDraftBtn}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (!isEditing && !isEdited) {
                      onChangeEditedDraft(lang, packet.application.fullDraftText[lang]);
                    }
                    setIsEditing((prev) => !prev);
                  }}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-parchment text-espresso text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-parchment-deep cursor-pointer whitespace-nowrap"
                >
                  {isEditing ? (
                    <>
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{copy.packet.doneEditBtn}</span>
                    </>
                  ) : (
                    <>
                      <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{copy.packet.editDraftBtn}</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {isEditing ? (
              <div>
                <p className="text-xs text-ochre mb-2">{copy.packet.editDraftHint}</p>
                <textarea
                  rows={22}
                  value={activeDraftText}
                  onChange={(e) => onChangeEditedDraft(lang, e.target.value)}
                  className="w-full rounded-xl bg-ivory border border-rule px-4 py-4 text-sm text-espresso leading-relaxed resize-y focus:border-gold focus:bg-paper"
                />
              </div>
            ) : isEdited ? (
              <article className="rounded-xl bg-ivory p-5 sm:p-8 text-sm sm:text-[15px] text-espresso leading-relaxed whitespace-pre-wrap">
                <HighlightedBrackets text={activeDraftText} />
              </article>
            ) : (
              <article className="rounded-xl bg-ivory p-5 sm:p-8 text-sm sm:text-[15px] text-espresso leading-relaxed">
                <div className="text-center pb-5 border-b border-rule">
                  <h3 className="text-xl sm:text-2xl font-semibold text-espresso">
                    {copy.packet.docHeaderTitle}
                  </h3>
                  <p className="text-xs sm:text-sm text-umber mt-1">
                    {copy.packet.docHeaderSub}
                  </p>
                </div>

                <div className="mt-6 space-y-0.5 text-espresso">
                  <p>{copy.packet.toLabel}</p>
                  <p className="font-semibold">{copy.packet.secretaryLine}</p>
                  <p>{copy.packet.dlsaLine}</p>
                  <p>
                    {packet.application.addressedDistrict ? (
                      packet.application.addressedDistrict
                    ) : (
                      <HighlightedBrackets text={copy.packet.districtMissing} />
                    )}
                  </p>
                </div>

                <dl className="mt-6 divide-y divide-rule-soft border-y border-rule">
                  <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4">
                    <dt className="text-xs font-semibold text-umber">{copy.packet.subjectLabel}</dt>
                    <dd className="sm:col-span-2 font-medium text-espresso">
                      <HighlightedBrackets text={packet.application.subject[lang]} />
                    </dd>
                  </div>
                  <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4">
                    <dt className="text-xs font-semibold text-umber">{copy.packet.categoryLabel}</dt>
                    <dd
                      className={`sm:col-span-2 font-semibold ${
                        isCriminal ? "text-garnet" : "text-espresso"
                      }`}
                    >
                      {packet.matterCategoryLabel[lang]} — {packet.matterSubType[lang]}
                    </dd>
                  </div>
                  <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4">
                    <dt className="text-xs font-semibold text-umber">
                      {copy.packet.eligibilityLabel}
                    </dt>
                    <dd className="sm:col-span-2 text-espresso">
                      {clauseCodes || copy.packet.verifyAtDlsa}
                    </dd>
                  </div>
                  {packet.application.applicantFields.map((field, idx) => (
                    <div
                      key={`${field.label.en}-${idx}`}
                      className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4"
                    >
                      <dt className="text-xs font-semibold text-umber">{field.label[lang]}</dt>
                      <dd className="sm:col-span-2 text-espresso tabular-nums">
                        {field.isMissing || !field.value ? (
                          <HighlightedBrackets text={copy.packet.notProvidedTag} />
                        ) : (
                          <HighlightedBrackets text={field.value} />
                        )}
                      </dd>
                    </div>
                  ))}
                </dl>

                <div className="mt-6">
                  <p className="text-sm font-semibold text-espresso">{copy.packet.factsHeading}</p>
                  <ol className="mt-3 space-y-2.5 list-decimal list-outside pl-5 text-espresso">
                    {packet.application.factsParagraphs.map((para, idx) => (
                      <li key={idx} className="leading-relaxed">
                        <HighlightedBrackets text={para[lang]} />
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="mt-6">
                  <p className="text-sm font-semibold text-espresso">{copy.packet.reliefHeading}</p>
                  <p className="mt-2 leading-relaxed">
                    <HighlightedBrackets text={packet.application.reliefRequested[lang]} />
                  </p>
                </div>

                <p className="mt-6 pt-5 border-t border-rule-soft text-xs sm:text-sm text-umber italic">
                  {copy.packet.declarationText}
                </p>

                <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
                  <div>
                    <span className="text-umber">{copy.packet.dateLabel}: </span>
                    <HighlightedBrackets text={copy.packet.datePlaceholder} />
                  </div>
                  <div className="sm:text-right">
                    <div className="inline-block border-t border-umber pt-2 min-w-[220px] text-xs text-umber">
                      {copy.packet.signatureLabel}
                    </div>
                  </div>
                </div>
              </article>
            )}
          </div>
        )}

        {/* Tab 2: Checklist */}
        {activeTab === "checklist" && (
          <div role="tabpanel" className="mt-6">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <p className="text-sm text-umber max-w-xl leading-relaxed">
                {copy.packet.checklistIntro}
              </p>
              <span className="text-xs font-semibold text-gold-ink tabular-nums whitespace-nowrap">
                {copy.packet.checklistProgress(doneChecklist, totalChecklist)}
              </span>
            </div>

            <svg
              viewBox="0 0 100 2"
              preserveAspectRatio="none"
              aria-hidden="true"
              className="mt-3 w-full h-1 rounded-sm overflow-hidden"
            >
              <rect x="0" y="0" width="100" height="2" className="fill-parchment-deep" />
              <rect x="0" y="0" width={checklistPct} height="2" className="fill-gold" />
            </svg>

            <div className="mt-6 space-y-8">
              {sectionsOrder.map((sectionKey) => {
                const items = packet.checklist.filter((c) => c.section === sectionKey);
                if (items.length === 0) return null;
                return (
                  <div key={sectionKey}>
                    <h3 className="text-base font-semibold text-espresso pb-2 border-b border-rule">
                      {copy.packet.checklistSections[sectionKey]}
                    </h3>
                    <ul className="divide-y divide-rule-soft">
                      {items.map((item) => {
                        const checked = checkedIds.includes(item.id);
                        return (
                          <li key={item.id}>
                            <button
                              type="button"
                              role="checkbox"
                              aria-checked={checked}
                              onClick={() => onToggleChecked(item.id)}
                              className="w-full min-h-[52px] py-3.5 text-left flex items-start gap-3.5 cursor-pointer group"
                            >
                              <span
                                className={`mt-0.5 w-5 h-5 rounded-md flex items-center justify-center shrink-0 transition-colors ${
                                  checked
                                    ? "bg-walnut text-ivory"
                                    : "border border-umber/60 bg-ivory group-hover:border-walnut"
                                }`}
                              >
                                {checked && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                              </span>
                              <span className="flex-1 min-w-0">
                                <span
                                  className={`block text-sm sm:text-base font-medium leading-snug ${
                                    checked ? "line-through text-cocoa" : "text-espresso"
                                  }`}
                                >
                                  {item.title[lang]}
                                </span>
                                <span className="block text-xs text-cocoa mt-1 leading-relaxed">
                                  <span
                                    className={`font-semibold ${
                                      item.priority === "required" ? "text-walnut" : "text-cocoa"
                                    }`}
                                  >
                                    {item.priority === "required"
                                      ? copy.packet.requiredText
                                      : copy.packet.ifAvailableText}
                                  </span>
                                  {item.note[lang] && (
                                    <>
                                      <span aria-hidden="true"> · </span>
                                      <span>{item.note[lang]}</span>
                                    </>
                                  )}
                                </span>
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
            </div>

            <p className="mt-6 rounded-xl bg-parchment px-4 py-3.5 text-xs sm:text-sm text-umber leading-relaxed">
              {copy.packet.checklistTip}
            </p>
          </div>
        )}

        {/* Tab 3: What Happens Next */}
        {activeTab === "next" && (
          <div role="tabpanel" className="mt-6">
            <p className="text-sm text-umber leading-relaxed max-w-xl">{copy.packet.nextIntro}</p>

            <ol className="mt-6 divide-y divide-rule-soft">
              {packet.whatHappensNext.map((step, idx) => (
                <li key={idx} className="py-5 first:pt-2 flex items-start gap-4">
                  <span className="font-display text-xl font-semibold text-gold-ink tabular-nums shrink-0 w-8">
                    {String(idx + 1).padStart(2, "0")}.
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-base sm:text-lg font-semibold text-espresso">
                      {step.stepTitle[lang]}
                    </h3>
                    <p className="text-sm text-umber mt-1 leading-relaxed">{step.detail[lang]}</p>
                  </div>
                </li>
              ))}
            </ol>

            {packet.cautions.length > 0 && (
              <div className="mt-6 rounded-xl bg-parchment p-5">
                <h3 className="text-base font-semibold text-espresso">
                  {copy.packet.cautionsHeading}
                </h3>
                <ul className="mt-3 space-y-2 text-sm text-umber list-disc pl-5 leading-relaxed">
                  {packet.cautions.map((item, idx) => (
                    <li key={idx}>{item[lang]}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* Tab 4: Facts Verified */}
        {activeTab === "facts" && (
          <div role="tabpanel" className="mt-6 space-y-7">
            <p className="text-sm text-umber leading-relaxed max-w-xl">{copy.packet.factsIntro}</p>

            {/* Classification basis */}
            <div className="rounded-xl bg-ivory p-4 sm:p-5">
              <p className="text-xs font-semibold text-gold-ink">
                {copy.packet.classificationHeading}
              </p>
              <p className="text-sm font-semibold text-espresso mt-1">
                {packet.matterCategoryLabel[lang]} · {packet.matterSubType[lang]}
              </p>
              <p className="text-sm text-umber mt-1.5 leading-relaxed">
                {packet.classificationReason[lang]}
              </p>
            </div>

            {/* Document warnings */}
            {packet.documentWarnings.length > 0 && (
              <div className="rounded-xl bg-ochre-bg p-4 sm:p-5 text-ochre">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-semibold">{copy.packet.noticeWarningsHeading}</p>
                    <ul className="mt-2 space-y-1.5 text-sm list-disc pl-5 leading-relaxed">
                      {packet.documentWarnings.map((w, idx) => (
                        <li key={idx}>{w[lang]}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}

            {packet.noticeReadSummary[lang] && (
              <div>
                <h3 className="text-base font-semibold text-espresso">
                  {copy.packet.noticeSummaryHeading}
                </h3>
                <p className="text-sm text-umber mt-1.5 leading-relaxed">
                  {packet.noticeReadSummary[lang]}
                </p>
              </div>
            )}

            {/* Stated facts used */}
            <div>
              <h3 className="text-base font-semibold text-espresso pb-2 border-b border-rule">
                {copy.packet.factsUsedHeading}
              </h3>
              {packet.extractedFacts.length === 0 ? (
                <p className="text-sm text-cocoa mt-3">{copy.packet.noFactsExtracted}</p>
              ) : (
                <dl className="divide-y divide-rule-soft">
                  {packet.extractedFacts.map((fact, idx) => (
                    <div
                      key={`${fact.label.en}-${idx}`}
                      className="py-3.5 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4 items-baseline"
                    >
                      <dt className="sm:col-span-4 text-xs font-semibold text-umber">
                        {fact.label[lang]}
                      </dt>
                      <dd className="sm:col-span-5 text-sm text-espresso font-medium tabular-nums">
                        {fact.value}
                      </dd>
                      <dd className="sm:col-span-3 sm:text-right text-xs text-cocoa">
                        <span>{copy.packet.factSources[fact.source]}</span>
                        <span aria-hidden="true"> · </span>
                        <span
                          className={
                            fact.status === "needs_check"
                              ? "text-ochre font-semibold"
                              : "text-olive font-medium"
                          }
                        >
                          {fact.status === "needs_check"
                            ? copy.packet.factNeedsCheck
                            : copy.packet.factClear}
                        </span>
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>

            {/* Missing details */}
            <div>
              <h3 className="text-base font-semibold text-espresso pb-2 border-b border-rule">
                {copy.packet.missingHeading}
              </h3>
              {packet.missingDetails.length === 0 ? (
                <p className="text-sm text-cocoa mt-3">{copy.packet.noMissing}</p>
              ) : (
                <ul className="divide-y divide-rule-soft">
                  {packet.missingDetails.map((item, idx) => (
                    <li key={idx} className="py-3">
                      <p className="text-sm font-semibold text-ochre">{item.field[lang]}</p>
                      <p className="text-xs text-cocoa mt-0.5 leading-relaxed">
                        {item.reason[lang]}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {/* Footer row inside packet */}
        <div className="mt-8 pt-6 border-t border-rule flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onEditIntake}
            className="min-h-[44px] px-4 py-2 rounded-lg border border-rule text-umber font-medium text-sm inline-flex items-center gap-2 hover:border-walnut hover:text-espresso transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{copy.packet.editIntakeBtn}</span>
          </button>

          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="min-h-[44px] px-4 py-2 rounded-lg text-cocoa hover:text-garnet font-medium text-sm inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{copy.packet.startNewBtn}</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmClear(false);
                  onStartNew();
                }}
                className="min-h-[40px] px-3.5 py-2 rounded-lg bg-garnet text-ivory font-semibold text-xs cursor-pointer whitespace-nowrap"
              >
                {copy.packet.confirmNew}
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="min-h-[40px] px-3.5 py-2 rounded-lg bg-parchment text-espresso font-medium text-xs cursor-pointer whitespace-nowrap"
              >
                {copy.packet.cancel}
              </button>
            </div>
          )}
        </div>
      </section>

      <PrintablePacket
        copy={copy}
        lang={lang}
        packet={packet}
        checkedIds={checkedIds}
        isEdited={isEdited}
        activeDraftText={activeDraftText}
      />
    </>
  );
}
