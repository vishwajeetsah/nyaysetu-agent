import { useEffect, useState } from "react";
import type {
  ApplicantProfile,
  EligibilityResponses,
  Language,
  LegalAidPacket,
  NoticeAttachment,
} from "../shared/types";
import { CompanionRail } from "./components/CompanionRail";
import { EligibilityStep } from "./components/EligibilityStep";
import { Header } from "./components/Header";
import { IntakeStep } from "./components/IntakeStep";
import { PacketStep, type PacketTab } from "./components/PacketStep";
import { RightsGuide } from "./components/RightsGuide";
import { TRANSLATIONS } from "./data/translations";

const STORAGE_KEY = "nyaysetu_draft_v1";

const EMPTY_ELIGIBILITY: EligibilityResponses = {
  womanOrChild: null,
  scOrSt: null,
  protectedGroup: null,
  protectedSubOptions: [],
  lowIncome: null,
};

const EMPTY_PROFILE: ApplicantProfile = {
  fullName: "",
  districtState: "",
  phone: "",
};

interface PersistedDraft {
  lang: Language;
  text: string;
  voiceTranscript: string;
  hadAttachments: boolean;
  profile: ApplicantProfile;
  eligibility: EligibilityResponses;
  packet: LegalAidPacket | null;
  checkedIds: string[];
  editedDrafts: Partial<Record<Language, string>>;
}

function loadDraft(): PersistedDraft | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedDraft>;
    if (!parsed || typeof parsed !== "object") return null;
    return {
      lang: parsed.lang === "hi" ? "hi" : "en",
      text: typeof parsed.text === "string" ? parsed.text : "",
      voiceTranscript: typeof parsed.voiceTranscript === "string" ? parsed.voiceTranscript : "",
      hadAttachments: parsed.hadAttachments === true,
      profile: {
        fullName: typeof parsed.profile?.fullName === "string" ? parsed.profile.fullName : "",
        districtState:
          typeof parsed.profile?.districtState === "string" ? parsed.profile.districtState : "",
        phone: typeof parsed.profile?.phone === "string" ? parsed.profile.phone : "",
      },
      eligibility: {
        womanOrChild: parsed.eligibility?.womanOrChild ?? null,
        scOrSt: parsed.eligibility?.scOrSt ?? null,
        protectedGroup: parsed.eligibility?.protectedGroup ?? null,
        protectedSubOptions: Array.isArray(parsed.eligibility?.protectedSubOptions)
          ? parsed.eligibility.protectedSubOptions
          : [],
        lowIncome: parsed.eligibility?.lowIncome ?? null,
      },
      packet: parsed.packet && typeof parsed.packet === "object" ? parsed.packet : null,
      checkedIds: Array.isArray(parsed.checkedIds) ? parsed.checkedIds : [],
      editedDrafts:
        parsed.editedDrafts && typeof parsed.editedDrafts === "object" ? parsed.editedDrafts : {},
    };
  } catch {
    return null;
  }
}

export default function App() {
  const [initial] = useState<PersistedDraft | null>(() => loadDraft());
  const [lang, setLang] = useState<Language>(initial?.lang ?? "en");
  const [activeStep, setActiveStep] = useState<1 | 2 | 3>(initial?.packet ? 3 : 1);
  const [text, setText] = useState(initial?.text ?? "");
  const [voiceTranscript, setVoiceTranscript] = useState(initial?.voiceTranscript ?? "");
  const [attachments, setAttachments] = useState<NoticeAttachment[]>([]);
  const [showReloadAttachmentHint, setShowReloadAttachmentHint] = useState(
    Boolean(initial?.hadAttachments),
  );
  const [profile, setProfile] = useState<ApplicantProfile>(initial?.profile ?? EMPTY_PROFILE);
  const [eligibility, setEligibility] = useState<EligibilityResponses>(
    initial?.eligibility ?? EMPTY_ELIGIBILITY,
  );
  const [packet, setPacket] = useState<LegalAidPacket | null>(initial?.packet ?? null);
  const [activeTab, setActiveTab] = useState<PacketTab>("application");
  const [checkedIds, setCheckedIds] = useState<string[]>(initial?.checkedIds ?? []);
  const [editedDrafts, setEditedDrafts] = useState<Partial<Record<Language, string>>>(
    initial?.editedDrafts ?? {},
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);

  const copy = TRANSLATIONS[lang];

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title =
      lang === "hi"
        ? "न्यायसेतु — निःशुल्क विधिक सहायता का दावा करें"
        : "NyaySetu — Claim Free Legal Aid";
  }, [lang]);

  useEffect(() => {
    try {
      const payload: PersistedDraft = {
        lang,
        text,
        voiceTranscript,
        hadAttachments: attachments.length > 0 || showReloadAttachmentHint,
        profile,
        eligibility,
        packet,
        checkedIds,
        editedDrafts,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors in restricted browsing modes.
    }
  }, [
    lang,
    text,
    voiceTranscript,
    attachments.length,
    showReloadAttachmentHint,
    profile,
    eligibility,
    packet,
    checkedIds,
    editedDrafts,
  ]);

  const scrollToWorkspace = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleNavigateStep = (step: 1 | 2 | 3) => {
    if (step === 3 && !packet) return;
    setActiveStep(step);
    scrollToWorkspace();
  };

  const handleJumpHelp = () => {
    const el = document.getElementById("nalsa-help");
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  const handleGenerate = async () => {
    setGenerateError(null);
    if (!text.trim() && !voiceTranscript.trim() && attachments.length === 0) {
      setGenerateError(copy.intake.emptyError);
      return;
    }

    setIsGenerating(true);
    scrollToWorkspace();

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          voiceTranscript,
          preferredLanguage: lang,
          profile,
          eligibility,
          attachments: attachments.map((a) => ({
            name: a.name,
            mimeType: a.mimeType,
            base64Data: a.base64Data,
          })),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        packet?: LegalAidPacket;
        error?: string;
      };
      if (!res.ok || !data.packet) {
        setGenerateError(data.error || copy.errors.generic);
        return;
      }
      setPacket(data.packet);
      setEditedDrafts({});
      setCheckedIds([]);
      setActiveTab("application");
      setActiveStep(3);
      scrollToWorkspace();
    } catch {
      setGenerateError(copy.errors.network);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleToggleChecked = (id: string) => {
    setCheckedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleChangeEditedDraft = (targetLang: Language, value: string | undefined) => {
    setEditedDrafts((prev) => {
      const next = { ...prev };
      if (typeof value === "undefined") {
        delete next[targetLang];
      } else {
        next[targetLang] = value;
      }
      return next;
    });
  };

  const handleStartNew = () => {
    setText("");
    setVoiceTranscript("");
    setAttachments([]);
    setShowReloadAttachmentHint(false);
    setProfile(EMPTY_PROFILE);
    setEligibility(EMPTY_ELIGIBILITY);
    setPacket(null);
    setCheckedIds([]);
    setEditedDrafts({});
    setGenerateError(null);
    setActiveTab("application");
    setActiveStep(1);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage error.
    }
    scrollToWorkspace();
  };

  const stepItems: Array<{ num: 1 | 2 | 3; label: string; enabled: boolean }> = [
    { num: 1, label: copy.steps.one, enabled: !isGenerating },
    { num: 2, label: copy.steps.two, enabled: !isGenerating },
    { num: 3, label: copy.steps.three, enabled: Boolean(packet) && !isGenerating },
  ];

  return (
    <div className="print-root min-h-screen flex flex-col bg-ivory text-espresso">
      <Header
        copy={copy}
        activeStep={activeStep}
        hasPacket={Boolean(packet)}
        onNavigateStep={handleNavigateStep}
        onJumpHelp={handleJumpHelp}
      />

      <main className="print-main flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-16">
        {/* Quiet utility bar with Hindi / English toggle right above the fold */}
        <div className="no-print pb-4 border-b border-rule flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-cocoa leading-snug">{copy.actLine}</p>

          <div
            role="group"
            aria-label="Language"
            className="inline-flex items-center p-0.5 rounded-lg bg-parchment shrink-0"
          >
            <button
              type="button"
              aria-pressed={lang === "en"}
              onClick={() => setLang("en")}
              className={`min-h-[36px] px-3.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                lang === "en"
                  ? "bg-paper text-espresso shadow-2xs"
                  : "text-umber hover:text-espresso"
              }`}
            >
              English
            </button>
            <button
              type="button"
              aria-pressed={lang === "hi"}
              onClick={() => setLang("hi")}
              className={`min-h-[36px] px-3.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                lang === "hi"
                  ? "bg-paper text-espresso shadow-2xs"
                  : "text-umber hover:text-espresso"
              }`}
            >
              हिन्दी
            </button>
          </div>
        </div>

        {/* Hero intro (compact on mobile so intake starts immediately above the fold) */}
        <div className="no-print mt-6 sm:mt-8 max-w-2xl">
          <h1 className="text-[clamp(2rem,4vw,3rem)] font-semibold tracking-tight text-espresso leading-[1.12]">
            {copy.heroTitle}
          </h1>
          <p className="text-sm sm:text-base text-umber mt-2.5 leading-relaxed">
            {copy.heroSubtitle}
          </p>
        </div>

        {/* 3-step horizontal rail */}
        <nav
          aria-label="Application progress"
          className="no-print mt-6 grid grid-cols-3 gap-2 sm:gap-4 max-w-xl"
        >
          {stepItems.map((step) => {
            const isActive = activeStep === step.num;
            const isDone = activeStep > step.num;
            return (
              <button
                key={step.num}
                type="button"
                disabled={!step.enabled}
                aria-current={isActive ? "step" : undefined}
                onClick={() => handleNavigateStep(step.num)}
                className={`min-h-[44px] text-left pt-2 pb-1.5 border-t-2 transition-colors ${
                  isActive
                    ? "border-gold text-espresso cursor-pointer"
                    : isDone
                      ? "border-walnut/60 text-umber hover:text-espresso cursor-pointer"
                      : step.enabled
                        ? "border-rule text-cocoa hover:text-espresso cursor-pointer"
                        : "border-rule-soft text-cocoa/55 cursor-not-allowed"
                }`}
              >
                <span className="block text-xs sm:text-sm font-semibold truncate tabular-nums">
                  {step.label}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Primary two-column workspace */}
        <div className="print-grid mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          <div className="print-col lg:col-span-8 min-w-0">
            {activeStep === 1 && (
              <IntakeStep
                copy={copy}
                text={text}
                onChangeText={setText}
                voiceTranscript={voiceTranscript}
                onChangeVoiceTranscript={setVoiceTranscript}
                attachments={attachments}
                onChangeAttachments={(next) => {
                  setAttachments(next);
                  if (next.length > 0) setShowReloadAttachmentHint(false);
                }}
                profile={profile}
                onChangeProfile={setProfile}
                showReloadAttachmentHint={showReloadAttachmentHint}
                onContinue={() => {
                  setGenerateError(null);
                  setActiveStep(2);
                  scrollToWorkspace();
                }}
              />
            )}

            {activeStep === 2 && (
              <EligibilityStep
                copy={copy}
                lang={lang}
                responses={eligibility}
                onChangeResponses={setEligibility}
                isGenerating={isGenerating}
                errorMessage={generateError}
                onBack={() => {
                  setActiveStep(1);
                  scrollToWorkspace();
                }}
                onGenerate={() => void handleGenerate()}
              />
            )}

            {activeStep === 3 && packet && (
              <PacketStep
                copy={copy}
                lang={lang}
                packet={packet}
                activeTab={activeTab}
                onChangeTab={setActiveTab}
                checkedIds={checkedIds}
                onToggleChecked={handleToggleChecked}
                editedDrafts={editedDrafts}
                onChangeEditedDraft={handleChangeEditedDraft}
                onEditIntake={() => {
                  setActiveStep(1);
                  scrollToWorkspace();
                }}
                onStartNew={handleStartNew}
              />
            )}
          </div>

          <div className="no-print lg:col-span-4 min-w-0">
            <CompanionRail
              copy={copy}
              lang={lang}
              activeStep={activeStep}
              packet={packet}
              onOpenFactsTab={() => {
                setActiveTab("facts");
                scrollToWorkspace();
              }}
            />
          </div>
        </div>

        <RightsGuide copy={copy} />
      </main>

      <footer className="no-print border-t border-rule bg-parchment/55">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <p className="text-xs text-umber leading-relaxed max-w-2xl">{copy.footer.disclaimer}</p>
          <p className="text-xs font-medium text-cocoa sm:whitespace-nowrap sm:shrink-0 tabular-nums leading-relaxed">
            {copy.footer.rights}
          </p>
        </div>
      </footer>
    </div>
  );
}
