export type Language = "en" | "hi";

export interface LocalizedText {
  en: string;
  hi: string;
}

export type EligibilityAnswer = "yes" | "no" | "unsure" | null;

export type ProtectedGroupSubOption =
  | "disability"
  | "custody"
  | "workman"
  | "trafficking"
  | "disaster";

export interface EligibilityResponses {
  womanOrChild: EligibilityAnswer;
  scOrSt: EligibilityAnswer;
  protectedGroup: EligibilityAnswer;
  protectedSubOptions: ProtectedGroupSubOption[];
  lowIncome: EligibilityAnswer;
}

export type EligibilityStatus = "likely_eligible" | "verify_with_dlsa" | "may_not_qualify";

export interface MatchedClause {
  code: string;
  label: LocalizedText;
}

export interface EligibilityResult {
  status: EligibilityStatus;
  headline: LocalizedText;
  explanation: LocalizedText;
  matchedClauses: MatchedClause[];
  unsureCount: number;
}

export interface ApplicantProfile {
  fullName: string;
  districtState: string;
  phone: string;
}

export interface NoticeAttachment {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  base64Data: string;
  previewUrl?: string;
}

export interface AnalyzeRequestPayload {
  text: string;
  voiceTranscript: string;
  preferredLanguage: Language;
  profile: ApplicantProfile;
  eligibility: EligibilityResponses;
  attachments: Array<{
    name: string;
    mimeType: string;
    base64Data: string;
  }>;
}

export type MatterCategory =
  | "Criminal"
  | "Civil"
  | "Family & Matrimonial"
  | "Labour & Employment"
  | "Consumer"
  | "Property & Tenancy"
  | "Revenue & Land"
  | "Other / Needs DLSA Review";

export type UrgencyLevel = "standard" | "time_sensitive" | "urgent";

export type FactSource =
  | "user_text"
  | "voice_transcript"
  | "notice_image"
  | "profile_field";

export type FactStatus = "clear" | "needs_check";

export interface ExtractedFact {
  label: LocalizedText;
  value: string;
  source: FactSource;
  status: FactStatus;
}

export interface MissingDetail {
  field: LocalizedText;
  reason: LocalizedText;
}

export interface ApplicantField {
  label: LocalizedText;
  value: string;
  isMissing: boolean;
}

export interface DlsaApplication {
  subject: LocalizedText;
  addressedDistrict: string;
  applicantFields: ApplicantField[];
  factsParagraphs: LocalizedText[];
  reliefRequested: LocalizedText;
  fullDraftText: LocalizedText;
}

export type ChecklistSection = "identity" | "eligibility" | "case";

export interface ChecklistItem {
  id: string;
  section: ChecklistSection;
  title: LocalizedText;
  note: LocalizedText;
  priority: "required" | "if_available";
}

export interface NextStepItem {
  stepTitle: LocalizedText;
  detail: LocalizedText;
}

export interface LegalAidPacket {
  generatedAt: string;
  detectedInputLanguage: "en" | "hi" | "hinglish" | "mixed";
  matterCategory: MatterCategory;
  matterCategoryLabel: LocalizedText;
  matterSubType: LocalizedText;
  isChequeSection138: boolean;
  urgencyLevel: UrgencyLevel;
  urgencyNote: LocalizedText;
  plainSummary: LocalizedText;
  classificationReason: LocalizedText;
  noticeReadSummary: LocalizedText;
  documentWarnings: LocalizedText[];
  eligibility: EligibilityResult;
  application: DlsaApplication;
  extractedFacts: ExtractedFact[];
  missingDetails: MissingDetail[];
  checklist: ChecklistItem[];
  whatHappensNext: NextStepItem[];
  cautions: LocalizedText[];
}
