import type {
  ChecklistItem,
  EligibilityResult,
  FactSource,
  FactStatus,
  LegalAidPacket,
  LocalizedText,
  MatterCategory,
  NextStepItem,
  UrgencyLevel,
} from "../shared/types.ts";

export const MATTER_CATEGORY_LABELS: Record<MatterCategory, LocalizedText> = {
  Criminal: { en: "Criminal", hi: "आपराधिक (Criminal)" },
  Civil: { en: "Civil", hi: "दीवानी (Civil)" },
  "Family & Matrimonial": { en: "Family & Matrimonial", hi: "पारिवारिक एवं वैवाहिक" },
  "Labour & Employment": { en: "Labour & Employment", hi: "श्रम एवं रोजगार" },
  Consumer: { en: "Consumer", hi: "उपभोक्ता" },
  "Property & Tenancy": { en: "Property & Tenancy", hi: "संपत्ति एवं किरायेदारी" },
  "Revenue & Land": { en: "Revenue & Land", hi: "राजस्व एवं भूमि" },
  "Other / Needs DLSA Review": { en: "Other / Needs DLSA Review", hi: "अन्य / DLSA समीक्षा आवश्यक" },
};

const CHEQUE_138_REGEX =
  /\b(cheque\s*(?:bounce|bounced|bouncing|dishonour(?:ed)?|dishonor(?:ed)?|return(?:ed)?|wapas|vapas|case|notice|138)|check\s*bounce|bounce(?:d)?\s*(?:cheque|check|notice)|dishonour(?:ed)?\s*(?:of\s*)?(?:a\s*)?cheque|dishonor(?:ed)?\s*(?:of\s*)?(?:a\s*)?check|sec(?:tion)?\.?\s*138|u\/s\s*138|s\.\s*138|138\s*(?:of\s*(?:the\s*)?)?n\.?\s*i\.?\s*act|negotiable\s+instruments\s+act|return\s+memo|insufficient\s+funds)\b|चेक\s*(बाउंस|अनादरण|अनादरित|वापस|रिटर्न|नोटिस)|बाउंस\s*चेक|धारा\s*138|परक्राम्य\s*लिखत/i;

function cleanText(value: unknown, fallback = ""): string {
  if (typeof value !== "string") return fallback;
  return value.trim();
}

function cleanLocalized(value: unknown, fallbackEn = "", fallbackHi = ""): LocalizedText {
  const obj = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const en = cleanText(obj.en, fallbackEn);
  const hi = cleanText(obj.hi, fallbackHi || en);
  return { en, hi };
}

function isValidCategory(value: unknown): value is MatterCategory {
  return typeof value === "string" && value in MATTER_CATEGORY_LABELS;
}

export function applyDomainGuardrails(params: {
  rawModelOutput: Record<string, unknown>;
  combinedUserInput: string;
  eligibility: EligibilityResult;
  baseChecklist: ChecklistItem[];
  hasAttachments: boolean;
  providedDistrict: string;
}): LegalAidPacket {
  const { rawModelOutput, combinedUserInput, eligibility, baseChecklist, hasAttachments, providedDistrict } =
    params;

  const rawApp = (rawModelOutput.application && typeof rawModelOutput.application === "object"
    ? rawModelOutput.application
    : {}) as Record<string, unknown>;

  const matterSubType = cleanLocalized(
    rawModelOutput.matterSubType,
    "General Legal Matter",
    "सामान्य विधिक मामला",
  );
  const plainSummary = cleanLocalized(rawModelOutput.plainSummary);
  const classificationReason = cleanLocalized(rawModelOutput.classificationReason);
  const noticeReadSummary = cleanLocalized(rawModelOutput.noticeReadSummary);
  const fullDraftText = cleanLocalized(rawApp.fullDraftText);

  const inspectionCorpus = [
    combinedUserInput,
    matterSubType.en,
    matterSubType.hi,
    plainSummary.en,
    plainSummary.hi,
    noticeReadSummary.en,
    noticeReadSummary.hi,
    fullDraftText.en,
  ].join("\n");

  const isChequeSection138 =
    rawModelOutput.isChequeSection138 === true || CHEQUE_138_REGEX.test(inspectionCorpus);

  let matterCategory: MatterCategory = isValidCategory(rawModelOutput.matterCategory)
    ? rawModelOutput.matterCategory
    : "Other / Needs DLSA Review";

  let urgencyLevel: UrgencyLevel =
    rawModelOutput.urgencyLevel === "urgent" ||
    rawModelOutput.urgencyLevel === "time_sensitive" ||
    rawModelOutput.urgencyLevel === "standard"
      ? rawModelOutput.urgencyLevel
      : "standard";

  let urgencyNote = cleanLocalized(rawModelOutput.urgencyNote);

  if (isChequeSection138) {
    // Hard statutory rule: Cheque dishonour under Section 138 NI Act is a Criminal matter.
    matterCategory = "Criminal";
    if (!/138/i.test(matterSubType.en)) {
      matterSubType.en = "Cheque Dishonour — Section 138, Negotiable Instruments Act, 1881";
    }
    if (!/138/.test(matterSubType.hi)) {
      matterSubType.hi = "चेक अनादरण — धारा 138, परक्राम्य लिखत अधिनियम, 1881";
    }
    if (!/criminal/i.test(classificationReason.en) || !/138/.test(classificationReason.en)) {
      classificationReason.en =
        "Cheque dishonour under Section 138 of the Negotiable Instruments Act, 1881 is classified as a Criminal matter (not a civil dispute), heard by a Judicial Magistrate First Class or Metropolitan Magistrate, even though it involves a payment amount.";
    }
    if (!/आपराधिक/.test(classificationReason.hi) || !/138/.test(classificationReason.hi)) {
      classificationReason.hi =
        "परक्राम्य लिखत अधिनियम, 1881 की धारा 138 के अंतर्गत चेक अनादरण (बाउंस) एक आपराधिक (Criminal) मामला है, दीवानी नहीं—भले ही इसमें धनराशि जुड़ी हो। इसकी सुनवाई न्यायिक मजिस्ट्रेट के समक्ष होती है।";
    }
    if (urgencyLevel === "standard") {
      urgencyLevel = "time_sensitive";
    }
    if (!urgencyNote.en) {
      urgencyNote = {
        en: "Cheque bounce notices under Section 138 carry strict statutory deadlines (typically 15 days from receipt of a valid demand notice to respond or pay, and 30 days from notice of dishonour for sending a demand notice). Keep the postal envelope showing the receipt date and approach the DLSA Front Office promptly.",
        hi: "धारा 138 चेक बाउंस नोटिस में सख्त कानूनी समय-सीमा होती है (वैध मांग नोटिस मिलने से सामान्यतः 15 दिन के भीतर उत्तर या भुगतान, तथा चेक वापसी की सूचना से 30 दिन में नोटिस)। प्राप्ति की तारीख वाला डाक लिफाफा सुरक्षित रखें और शीघ्र DLSA फ्रंट ऑफिस जाएं।",
      };
    }
  }

  const documentWarnings: LocalizedText[] = Array.isArray(rawModelOutput.documentWarnings)
    ? rawModelOutput.documentWarnings
        .map((w) => cleanLocalized(w))
        .filter((w) => w.en.length > 0 || w.hi.length > 0)
    : [];

  const applicantFields = Array.isArray(rawApp.applicantFields)
    ? rawApp.applicantFields
        .map((item) => {
          const rec = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
          const val = cleanText(rec.value);
          const looksMissing =
            rec.isMissing === true ||
            !val ||
            /^\[(not provided|not stated|to be filled|उल्लिखित नहीं|नहीं बताया गया)/i.test(val);
          return {
            label: cleanLocalized(rec.label),
            value: looksMissing ? "" : val,
            isMissing: looksMissing,
          };
        })
        .filter((f) => f.label.en.length > 0 || f.label.hi.length > 0)
    : [];

  const factsParagraphs = Array.isArray(rawApp.factsParagraphs)
    ? rawApp.factsParagraphs
        .map((p) => cleanLocalized(p))
        .filter((p) => p.en.length > 0 || p.hi.length > 0)
    : [];

  const extractedFacts = Array.isArray(rawModelOutput.extractedFacts)
    ? rawModelOutput.extractedFacts
        .map((item) => {
          const rec = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
          const source: FactSource =
            rec.source === "user_text" ||
            rec.source === "voice_transcript" ||
            rec.source === "notice_image" ||
            rec.source === "profile_field"
              ? rec.source
              : "user_text";
          const status: FactStatus = rec.status === "needs_check" ? "needs_check" : "clear";
          return {
            label: cleanLocalized(rec.label),
            value: cleanText(rec.value),
            source,
            status,
          };
        })
        .filter((f) => f.value.length > 0 && (f.label.en.length > 0 || f.label.hi.length > 0))
    : [];

  const missingDetails = Array.isArray(rawModelOutput.missingDetails)
    ? rawModelOutput.missingDetails
        .map((item) => {
          const rec = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
          return {
            field: cleanLocalized(rec.field),
            reason: cleanLocalized(rec.reason),
          };
        })
        .filter((m) => m.field.en.length > 0 || m.field.hi.length > 0)
    : [];

  const caseChecklistRaw: ChecklistItem[] = Array.isArray(rawModelOutput.caseSpecificChecklist)
    ? rawModelOutput.caseSpecificChecklist
        .map((item, idx) => {
          const rec = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
          return {
            id: `case-${cleanText(rec.id, String(idx + 1))}`,
            section: "case" as const,
            title: cleanLocalized(rec.title),
            note: cleanLocalized(rec.note),
            priority: rec.priority === "required" ? ("required" as const) : ("if_available" as const),
          };
        })
        .filter((c) => c.title.en.length > 0 || c.title.hi.length > 0)
    : [];

  const checklist: ChecklistItem[] = [...baseChecklist];

  if (hasAttachments || isChequeSection138) {
    const alreadyHasNotice = caseChecklistRaw.some((c) =>
      /notice|summons|नोटिस|समन/i.test(`${c.title.en} ${c.title.hi}`),
    );
    if (!alreadyHasNotice) {
      checklist.push({
        id: "case-notice-copy",
        section: "case",
        title: {
          en: "Copy of the legal notice or summons received",
          hi: "प्राप्त विधिक नोटिस या समन की प्रति",
        },
        note: {
          en: "Bring all pages along with the original envelope or speed-post slip if you still have it.",
          hi: "यदि उपलब्ध हो तो सभी पृष्ठों के साथ मूल लिफाफा या स्पीड-पोस्ट पर्ची लाएं।",
        },
        priority: "required",
      });
    }
  }

  if (isChequeSection138) {
    const alreadyHasMemo = caseChecklistRaw.some((c) =>
      /return memo|cheque|रिटर्न मेमो|चेक/i.test(`${c.title.en} ${c.title.hi}`),
    );
    if (!alreadyHasMemo) {
      checklist.push({
        id: "case-138-memo",
        section: "case",
        title: {
          en: "Cheque copy and bank return memo (if available)",
          hi: "चेक की प्रति और बैंक रिटर्न मेमो (यदि उपलब्ध हो)",
        },
        note: {
          en: "Also bring the postal envelope showing receipt date, and any payment receipts or written messages.",
          hi: "प्राप्ति की तारीख वाला डाक लिफाफा, और यदि कोई भुगतान रसीद या लिखित संदेश हों तो वे भी लाएं।",
        },
        priority: "if_available",
      });
    }
  }

  checklist.push(...caseChecklistRaw);

  const whatHappensNext: NextStepItem[] = Array.isArray(rawModelOutput.whatHappensNext)
    ? rawModelOutput.whatHappensNext
        .map((item) => {
          const rec = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
          return {
            stepTitle: cleanLocalized(rec.stepTitle),
            detail: cleanLocalized(rec.detail),
          };
        })
        .filter((s) => s.stepTitle.en.length > 0 && s.detail.en.length > 0)
    : [];

  if (whatHappensNext.length === 0) {
    whatHappensNext.push(
      {
        stepTitle: {
          en: "Fill blank brackets and sign",
          hi: "खाली स्थान भरें और हस्ताक्षर करें",
        },
        detail: {
          en: "Review every line carefully. Write only accurate details in the [Not provided] fields, print or copy onto plain paper, and add your signature or thumb impression.",
          hi: "हर पंक्ति ध्यान से पढ़ें। [उल्लिखित नहीं] वाले स्थानों में केवल सही जानकारी भरें, सादे कागज़ पर प्रिंट या लिखें, और हस्ताक्षर या अंगूठे का निशान लगाएं।",
        },
      },
      {
        stepTitle: {
          en: "Submit at the DLSA Front Office",
          hi: "DLSA फ्रंट ऑफिस में जमा करें",
        },
        detail: {
          en: "Visit the District Legal Services Authority (DLSA) Front Office inside your District Court complex, your Taluka Legal Services Committee (TLSC), or apply online at nalsa.gov.in. Submitting is completely free.",
          hi: "अपने ज़िला न्यायालय परिसर के ज़िला विधिक सेवा प्राधिकरण (DLSA) फ्रंट ऑफिस या तालुका विधिक सेवा समिति (TLSC) में जाएं, या nalsa.gov.in पर ऑनलाइन आवेदन करें। आवेदन पूरी तरह निःशुल्क है।",
        },
      },
      {
        stepTitle: {
          en: "Collect your receipt slip",
          hi: "प्राप्ति रसीद (डायरी नंबर) लें",
        },
        detail: {
          en: "Ask the Front Office clerk or Para-Legal Volunteer (PLV) for an acknowledgement slip with your application or diary number for follow-up.",
          hi: "फॉलो-अप के लिए फ्रंट ऑफिस कर्मचारी या पैरा-लीगल वालंटियर (PLV) से अपने आवेदन या डायरी नंबर वाली प्राप्ति रसीद अवश्य लें।",
        },
      },
      {
        stepTitle: {
          en: "Free advocate assignment",
          hi: "निःशुल्क अधिवक्ता की नियुक्ति",
        },
        detail:
          matterCategory === "Criminal"
            ? {
                en: "After eligibility verification, the DLSA assigns a free Panel Advocate or Legal Aid Defense Counsel (LADCS) for criminal matters at no cost to you.",
                hi: "पात्रता जांच के बाद DLSA आपराधिक मामलों के लिए निःशुल्क पैनल अधिवक्ता या लीगल एड डिफेंस काउंसिल (LADCS) नियुक्त करता है।",
              }
            : {
                en: "After eligibility verification, the DLSA assigns a free Panel Advocate to advise you, draft replies, or represent you before the authority or court.",
                hi: "पात्रता जांच के बाद DLSA आपको सलाह देने, उत्तर तैयार करने या न्यायालय में पैरवी के लिए निःशुल्क पैनल अधिवक्ता नियुक्त करता है।",
              },
      },
      {
        stepTitle: {
          en: "Follow up or call NALSA 15100",
          hi: "फॉलो-अप करें या नालसा 15100 पर कॉल करें",
        },
        detail: {
          en: "If you face any difficulty, delay, or cannot locate your nearest DLSA office, call the toll-free NALSA helpline at 15100 anytime.",
          hi: "यदि कोई कठिनाई या देरी हो, या निकटतम DLSA कार्यालय न मिले, तो कभी भी टोल-फ्री नालसा हेल्पलाइन 15100 पर कॉल करें।",
        },
      },
    );
  }

  const cautions: LocalizedText[] = Array.isArray(rawModelOutput.cautions)
    ? rawModelOutput.cautions
        .map((c) => cleanLocalized(c))
        .filter((c) => c.en.length > 0 || c.hi.length > 0)
    : [];

  if (!cautions.some((c) => /free|fee|bribe|निःशुल्क|शुल्क/i.test(`${c.en} ${c.hi}`))) {
    cautions.unshift({
      en: "DLSA legal aid applications and assigned advocates are free. Do not pay any agent, bribe, or application fee.",
      hi: "DLSA विधिक सहायता आवेदन और नियुक्त अधिवक्ता निःशुल्क होते हैं। किसी एजेंट को शुल्क या रिश्वत न दें।",
    });
  }

  const addressedDistrict = cleanText(rawApp.addressedDistrict) || providedDistrict.trim();

  const clauseSummary =
    eligibility.matchedClauses.length > 0
      ? eligibility.matchedClauses.map((c) => c.code).join(", ")
      : "Section 12 (to be verified by DLSA)";

  const fallbackDraftEn = [
    "To,",
    "The Secretary,",
    "District Legal Services Authority (DLSA),",
    addressedDistrict || "[District, State — not provided]",
    "",
    `Subject: ${cleanText(cleanLocalized(rawApp.subject).en, `Application for Free Legal Aid (${matterCategory})`)}`,
    "",
    "Respected Sir/Madam,",
    "",
    `I respectfully request free legal aid under the Legal Services Authorities Act, 1987 (${clauseSummary}).`,
    "",
    ...applicantFields.map(
      (f) => `${f.label.en}: ${f.isMissing ? "[Not provided]" : f.value}`,
    ),
    "",
    "Brief Facts (as stated by applicant):",
    ...factsParagraphs.map((p, i) => `${i + 1}. ${p.en}`),
    "",
    cleanText(
      cleanLocalized(rawApp.reliefRequested).en,
      "I request appointment of a free legal aid advocate and guidance on the above matter.",
    ),
    "",
    "Declaration: I verify that the facts stated above are true to the best of my knowledge.",
    "",
    "Date: [Date of submission]",
    "Signature / Thumb Impression: ________________________",
    "Name: [Applicant's Full Name — not provided]",
  ].join("\n");

  const fallbackDraftHi = [
    "सेवा में,",
    "सचिव,",
    "ज़िला विधिक सेवा प्राधिकरण (DLSA),",
    addressedDistrict || "[ज़िला, राज्य — उल्लिखित नहीं]",
    "",
    `विषय: ${cleanText(cleanLocalized(rawApp.subject).hi, `निःशुल्क विधिक सहायता हेतु आवेदन (${MATTER_CATEGORY_LABELS[matterCategory].hi})`)}`,
    "",
    "महोदय/महोदया,",
    "",
    `मैं विधिक सेवा प्राधिकरण अधिनियम, 1987 (${clauseSummary}) के अंतर्गत निःशुल्क विधिक सहायता के लिए सादर निवेदन करता/करती हूँ।`,
    "",
    ...applicantFields.map(
      (f) => `${f.label.hi}: ${f.isMissing ? "[उल्लिखित नहीं]" : f.value}`,
    ),
    "",
    "संक्षिप्त तथ्य (आवेदक द्वारा बताए गए):",
    ...factsParagraphs.map((p, i) => `${i + 1}. ${p.hi}`),
    "",
    cleanText(
      cleanLocalized(rawApp.reliefRequested).hi,
      "कृपया उपरोक्त मामले में उचित सलाह व पैरवी हेतु निःशुल्क विधिक सहायता अधिवक्ता नियुक्त करने की कृपा करें।",
    ),
    "",
    "घोषणा: मैं सत्यापित करता/करती हूँ कि ऊपर लिखे तथ्य मेरी जानकारी के अनुसार सत्य हैं।",
    "",
    "दिनांक: [जमा करने की तारीख]",
    "हस्ताक्षर / अंगूठे का निशान: ________________________",
    "नाम: [आवेदक का पूरा नाम — उल्लिखित नहीं]",
  ].join("\n");

  let finalDraftEn = fullDraftText.en || fallbackDraftEn;
  let finalDraftHi = fullDraftText.hi || fallbackDraftHi;

  if (isChequeSection138) {
    finalDraftEn = finalDraftEn.replace(
      /((?:Matter Category|Nature of (?:Case|Matter|Dispute))\s*:\s*)Civil\b/gi,
      "$1Criminal (Section 138, NI Act, 1881)",
    );
    finalDraftHi = finalDraftHi.replace(
      /((?:मामले की श्रेणी|मामले की प्रकृति)\s*:\s*)दीवानी(\s*\(Civil\))?/g,
      "$1आपराधिक (Criminal — धारा 138, परक्राम्य लिखत अधिनियम, 1881)",
    );
  }

  const detectedLang =
    rawModelOutput.detectedInputLanguage === "hi" ||
    rawModelOutput.detectedInputLanguage === "hinglish" ||
    rawModelOutput.detectedInputLanguage === "mixed" ||
    rawModelOutput.detectedInputLanguage === "en"
      ? rawModelOutput.detectedInputLanguage
      : "mixed";

  return {
    generatedAt: new Date().toISOString(),
    detectedInputLanguage: detectedLang,
    matterCategory,
    matterCategoryLabel: MATTER_CATEGORY_LABELS[matterCategory],
    matterSubType,
    isChequeSection138,
    urgencyLevel,
    urgencyNote,
    plainSummary: {
      en: plainSummary.en || "Draft prepared from the information you shared.",
      hi: plainSummary.hi || "आपके द्वारा दी गई जानकारी के आधार पर मसौदा तैयार किया गया है।",
    },
    classificationReason: {
      en:
        classificationReason.en ||
        `Classified as ${matterCategory} based on the stated facts. The DLSA Front Office will confirm the exact forum.`,
      hi:
        classificationReason.hi ||
        `बताए गए तथ्यों के आधार पर इसे ${MATTER_CATEGORY_LABELS[matterCategory].hi} श्रेणी में रखा गया है। अंतिम पुष्टि DLSA फ्रंट ऑफिस करेगा।`,
    },
    noticeReadSummary,
    documentWarnings,
    eligibility,
    application: {
      subject: cleanLocalized(
        rawApp.subject,
        `Application for Free Legal Aid — ${matterSubType.en}`,
        `निःशुल्क विधिक सहायता हेतु आवेदन — ${matterSubType.hi}`,
      ),
      addressedDistrict,
      applicantFields,
      factsParagraphs,
      reliefRequested: cleanLocalized(
        rawApp.reliefRequested,
        "I request appointment of a free legal aid panel advocate to advise and assist me in this matter.",
        "मैं इस मामले में सलाह व सहायता के लिए निःशुल्क विधिक सहायता पैनल अधिवक्ता की नियुक्ति का अनुरोध करता/करती हूँ।",
      ),
      fullDraftText: {
        en: finalDraftEn,
        hi: finalDraftHi,
      },
    },
    extractedFacts,
    missingDetails,
    checklist,
    whatHappensNext,
    cautions,
  };
}
