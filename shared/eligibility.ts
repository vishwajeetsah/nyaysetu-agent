import type {
  ChecklistItem,
  EligibilityResponses,
  EligibilityResult,
  MatchedClause,
  ProtectedGroupSubOption,
} from "./types.ts";

const SUB_OPTION_CLAUSES: Record<ProtectedGroupSubOption, MatchedClause> = {
  trafficking: {
    code: "Section 12(b)",
    label: {
      en: "Victim of human trafficking or begar (forced labour)",
      hi: "मानव तस्करी या बेगार (जबरन श्रम) से पीड़ित",
    },
  },
  disability: {
    code: "Section 12(d)",
    label: {
      en: "Person with disability",
      hi: "दिव्यांग व्यक्ति",
    },
  },
  disaster: {
    code: "Section 12(e)",
    label: {
      en: "Victim of mass disaster, caste/ethnic violence, flood, drought, earthquake, or industrial disaster",
      hi: "सामूहिक आपदा, जातीय हिंसा, बाढ़, सूखा, भूकंप या औद्योगिक आपदा से पीड़ित",
    },
  },
  workman: {
    code: "Section 12(f)",
    label: {
      en: "Industrial workman",
      hi: "औद्योगिक श्रमिक",
    },
  },
  custody: {
    code: "Section 12(g)",
    label: {
      en: "Person in custody (including protective home, juvenile home, or psychiatric facility)",
      hi: "हिरासत में व्यक्ति (संरक्षण गृह, किशोर गृह या मानसिक स्वास्थ्य केंद्र सहित)",
    },
  },
};

export function evaluateSection12(responses: EligibilityResponses): EligibilityResult {
  const matchedClauses: MatchedClause[] = [];

  if (responses.scOrSt === "yes") {
    matchedClauses.push({
      code: "Section 12(a)",
      label: {
        en: "Member of a Scheduled Caste (SC) or Scheduled Tribe (ST)",
        hi: "अनुसूचित जाति (SC) या अनुसूचित जनजाति (ST) के सदस्य",
      },
    });
  }

  if (responses.womanOrChild === "yes") {
    matchedClauses.push({
      code: "Section 12(c)",
      label: {
        en: "Woman or child (no income limit)",
        hi: "महिला या बच्चा (कोई आय सीमा नहीं)",
      },
    });
  }

  if (responses.protectedGroup === "yes") {
    if (responses.protectedSubOptions.length > 0) {
      for (const option of responses.protectedSubOptions) {
        const clause = SUB_OPTION_CLAUSES[option];
        if (clause) {
          matchedClauses.push(clause);
        }
      }
    } else {
      matchedClauses.push({
        code: "Section 12(b), (d)–(g)",
        label: {
          en: "Protected category (disability, custody, industrial workman, trafficking, or disaster/violence victim)",
          hi: "संरक्षित श्रेणी (दिव्यांगता, हिरासत, औद्योगिक श्रमिक, तस्करी या आपदा/हिंसा पीड़ित)",
        },
      });
    }
  }

  if (responses.lowIncome === "yes") {
    matchedClauses.push({
      code: "Section 12(h)",
      label: {
        en: "Annual income below the applicable state/court threshold",
        hi: "वार्षिक आय राज्य/न्यायालय की निर्धारित सीमा से कम",
      },
    });
  }

  const answers = [
    responses.womanOrChild,
    responses.scOrSt,
    responses.protectedGroup,
    responses.lowIncome,
  ];
  const unsureCount = answers.filter((a) => a === "unsure").length;

  if (matchedClauses.length > 0) {
    const clauseCodes = matchedClauses.map((c) => c.code).join(", ");
    return {
      status: "likely_eligible",
      headline: {
        en: "Likely eligible for free legal aid",
        hi: "निःशुल्क विधिक सहायता के लिए संभावित रूप से पात्र",
      },
      explanation: {
        en: `Based on your answers, you appear to qualify under ${clauseCodes} of the Legal Services Authorities Act, 1987. Final verification is done by the DLSA Front Office.`,
        hi: `आपके उत्तरों के अनुसार आप विधिक सेवा प्राधिकरण अधिनियम, 1987 की ${clauseCodes} के अंतर्गत पात्र प्रतीत होते हैं। अंतिम पुष्टि DLSA फ्रंट ऑफिस द्वारा की जाएगी।`,
      },
      matchedClauses,
      unsureCount,
    };
  }

  if (unsureCount > 0) {
    return {
      status: "verify_with_dlsa",
      headline: {
        en: "Verify eligibility at your DLSA or on 15100",
        hi: "अपने DLSA या 15100 पर पात्रता की पुष्टि करें",
      },
      explanation: {
        en: "Because income limits and state schemes vary, call NALSA 15100 or show this draft at the DLSA Front Office. You can still submit this application for verification.",
        hi: "चूंकि आय सीमा और राज्य योजनाएं अलग-अलग होती हैं, इसलिए नालसा 15100 पर कॉल करें या यह मसौदा DLSA फ्रंट ऑफिस में दिखाएं। आप पुष्टि के लिए यह आवेदन अभी भी जमा कर सकते हैं।",
      },
      matchedClauses: [],
      unsureCount,
    };
  }

  return {
    status: "may_not_qualify",
    headline: {
      en: "May not qualify under standard Section 12",
      hi: "सामान्य धारा 12 के अंतर्गत पात्र न हों",
    },
    explanation: {
      en: "None of the four standard Section 12 grounds were selected. Some states also assist senior citizens, transgender persons, or offer higher income limits—call NALSA 15100 to confirm before paying a private fee.",
      hi: "चार सामान्य धारा 12 आधारों में से कोई नहीं चुना गया। कुछ राज्य वरिष्ठ नागरिकों, ट्रांसजेंडर व्यक्तियों या उच्च आय सीमा वालों को भी सहायता देते हैं—निजी शुल्क देने से पहले नालसा 15100 पर पुष्टि कर लें।",
    },
    matchedClauses: [],
    unsureCount: 0,
  };
}

export function buildBaseChecklist(responses: EligibilityResponses): ChecklistItem[] {
  const items: ChecklistItem[] = [
    {
      id: "base-id-proof",
      section: "identity",
      title: {
        en: "Government photo ID & address proof (photocopy)",
        hi: "सरकारी फोटो पहचान पत्र व पता प्रमाण (फोटोकॉपी)",
      },
      note: {
        en: "Aadhaar card, Voter ID, Ration Card, PAN, or Driving Licence. Carry the original only to show if asked.",
        hi: "आधार कार्ड, मतदाता पहचान पत्र, राशन कार्ड, पैन या ड्राइविंग लाइसेंस। केवल दिखाने के लिए मूल प्रति साथ रखें।",
      },
      priority: "required",
    },
    {
      id: "base-photos",
      section: "identity",
      title: {
        en: "Two recent passport-size photographs",
        hi: "दो हालिया पासपोर्ट साइज फोटो",
      },
      note: {
        en: "Used on the official DLSA/Form-A record at the Front Office.",
        hi: "फ्रंट ऑफिस में आधिकारिक DLSA/फॉर्म-A रिकॉर्ड के लिए आवश्यक।",
      },
      priority: "required",
    },
  ];

  if (responses.scOrSt === "yes") {
    items.push({
      id: "elig-scst",
      section: "eligibility",
      title: {
        en: "SC / ST caste certificate (copy)",
        hi: "अनुसूचित जाति / जनजाति प्रमाण पत्र (प्रति)",
      },
      note: {
        en: "Supports eligibility under Section 12(a). If unavailable immediately, ask the DLSA Front Office about a temporary affidavit.",
        hi: "धारा 12(a) के अंतर्गत पात्रता हेतु। तुरंत उपलब्ध न होने पर DLSA फ्रंट ऑफिस से शपथ पत्र के बारे में पूछें।",
      },
      priority: "required",
    });
  }

  if (responses.womanOrChild === "yes") {
    items.push({
      id: "elig-woman-child",
      section: "eligibility",
      title: {
        en: "ID showing status as woman or child (birth/school record if under 18)",
        hi: "महिला या नाबालिग होने का प्रमाण (18 से कम होने पर जन्म/स्कूल रिकॉर्ड)",
      },
      note: {
        en: "Your photo ID usually suffices for Section 12(c); no income certificate is required.",
        hi: "धारा 12(c) के लिए सामान्यतः आपका पहचान पत्र पर्याप्त है; आय प्रमाण पत्र आवश्यक नहीं है।",
      },
      priority: "if_available",
    });
  }

  if (responses.protectedGroup === "yes") {
    const subs = responses.protectedSubOptions;
    if (subs.includes("disability")) {
      items.push({
        id: "elig-disability",
        section: "eligibility",
        title: {
          en: "Disability certificate / UDID card (copy)",
          hi: "दिव्यांगता प्रमाण पत्र / UDID कार्ड (प्रति)",
        },
        note: {
          en: "Supports Section 12(d) eligibility.",
          hi: "धारा 12(d) की पात्रता के लिए।",
        },
        priority: "required",
      });
    }
    if (subs.includes("workman")) {
      items.push({
        id: "elig-workman",
        section: "eligibility",
        title: {
          en: "Proof of employment as industrial workman",
          hi: "औद्योगिक श्रमिक के रूप में कार्य का प्रमाण",
        },
        note: {
          en: "Employee ID, ESIC/PF slip, wage slip, or appointment letter if available (Section 12(f)).",
          hi: "कर्मचारी आईडी, ESIC/PF पर्ची, वेतन पर्ची या नियुक्ति पत्र, यदि उपलब्ध हो (धारा 12(f))।",
        },
        priority: "if_available",
      });
    }
    if (subs.includes("custody")) {
      items.push({
        id: "elig-custody",
        section: "eligibility",
        title: {
          en: "Custody / remand / FIR details (if with family)",
          hi: "हिरासत / रिमांड / FIR विवरण (यदि परिवार के पास हो)",
        },
        note: {
          en: "Jail Legal Aid Clinic or DLSA can assist directly even without copies (Section 12(g)).",
          hi: "जेल लीगल एड क्लिनिक या DLSA प्रतियों के बिना भी सीधे सहायता कर सकते हैं (धारा 12(g))।",
        },
        priority: "if_available",
      });
    }
    if (subs.includes("trafficking") || subs.includes("disaster") || subs.length === 0) {
      items.push({
        id: "elig-protected-general",
        section: "eligibility",
        title: {
          en: "Supporting record for protected category (if available)",
          hi: "संरक्षित श्रेणी से संबंधित सहायक दस्तावेज़ (यदि उपलब्ध हो)",
        },
        note: {
          en: "Any official relief memo, FIR/complaint copy, certificate, or short self-declaration.",
          hi: "कोई सरकारी राहत पत्र, FIR/शिकायत की प्रति, प्रमाण पत्र या संक्षिप्त स्व-घोषणा।",
        },
        priority: "if_available",
      });
    }
  }

  if (responses.lowIncome === "yes" || (responses.lowIncome === "unsure" && responses.womanOrChild !== "yes" && responses.scOrSt !== "yes" && responses.protectedGroup !== "yes")) {
    items.push({
      id: "elig-income",
      section: "eligibility",
      title: {
        en: "Income certificate, BPL card, or income affidavit",
        hi: "आय प्रमाण पत्र, BPL कार्ड या आय शपथ पत्र",
      },
      note: {
        en: "Many DLSAs accept a self-attested income affidavit on filing (Section 12(h)). Confirm with the Front Office.",
        hi: "कई DLSA आवेदन के समय स्व-प्रमाणित आय शपथ पत्र स्वीकार करते हैं (धारा 12(h))। फ्रंट ऑफिस में पुष्टि करें।",
      },
      priority: responses.lowIncome === "yes" ? "required" : "if_available",
    });
  }

  return items;
}
