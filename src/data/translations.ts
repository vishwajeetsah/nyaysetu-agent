import type {
  ChecklistSection,
  FactSource,
  Language,
  ProtectedGroupSubOption,
} from "../../shared/types";

export interface SampleScenario {
  id: string;
  label: string;
  text: string;
}

export interface EligibilityQuestionCopy {
  key: "womanOrChild" | "scOrSt" | "protectedGroup" | "lowIncome";
  clause: string;
  question: string;
  helper: string;
}

export interface UiCopy {
  brand: string;
  nav: {
    intake: string;
    eligibility: string;
    packet: string;
    help: string;
  };
  call15100: string;
  copyNumber: string;
  copied: string;
  actLine: string;
  heroTitle: string;
  heroSubtitle: string;
  steps: {
    one: string;
    two: string;
    three: string;
  };
  intake: {
    heading: string;
    intro: string;
    textLabel: string;
    textHint: string;
    textPlaceholder: string;
    clearText: string;
    trySampleLabel: string;
    sampleNote: string;
    voiceLabel: string;
    voiceHint: string;
    startRecording: string;
    stopRecording: string;
    recording: string;
    transcribing: string;
    uploadAudio: string;
    transcriptLabel: string;
    transcriptHint: string;
    clearTranscript: string;
    micDenied: string;
    micUnsupported: string;
    noticeLabel: string;
    noticeHint: string;
    takePhoto: string;
    uploadNotice: string;
    maxFilesError: string;
    fileTypeError: string;
    fileSizeError: string;
    removeFile: string;
    processingFile: string;
    optionalToggle: string;
    optionalHint: string;
    nameLabel: string;
    namePlaceholder: string;
    districtLabel: string;
    districtPlaceholder: string;
    phoneLabel: string;
    phonePlaceholder: string;
    continueBtn: string;
    emptyError: string;
    privacyLine: string;
  };
  samples: SampleScenario[];
  eligibility: {
    heading: string;
    intro: string;
    answeredCount: (count: number) => string;
    yes: string;
    no: string;
    unsure: string;
    subOptionPrompt: string;
    subOptions: Array<{ key: ProtectedGroupSubOption; label: string }>;
    questions: EligibilityQuestionCopy[];
    backBtn: string;
    generateBtn: string;
    incompleteError: string;
    loadingStages: string[];
    loadingNote: string;
    previewLabel: string;
    matchedLabel: string;
    notApplicableNote: string;
  };
  packet: {
    tabs: {
      application: string;
      checklist: string;
      next: string;
      facts: string;
    };
    copyBtn: string;
    printBtn: string;
    downloadBtn: string;
    downloadingBtn: string;
    listenBtn: string;
    stopListenBtn: string;
    loadingAudioBtn: string;
    editDraftBtn: string;
    doneEditBtn: string;
    resetDraftBtn: string;
    editIntakeBtn: string;
    startNewBtn: string;
    confirmNew: string;
    cancel: string;
    docHeaderTitle: string;
    docHeaderSub: string;
    toLabel: string;
    secretaryLine: string;
    dlsaLine: string;
    districtMissing: string;
    subjectLabel: string;
    categoryLabel: string;
    eligibilityLabel: string;
    verifyAtDlsa: string;
    factsHeading: string;
    reliefHeading: string;
    declarationText: string;
    dateLabel: string;
    datePlaceholder: string;
    signatureLabel: string;
    notProvidedTag: string;
    editDraftHint: string;
    editedNote: string;
    checklistIntro: string;
    checklistProgress: (done: number, total: number) => string;
    checklistSections: Record<ChecklistSection, string>;
    requiredText: string;
    ifAvailableText: string;
    checklistTip: string;
    nextIntro: string;
    cautionsHeading: string;
    factsIntro: string;
    factsUsedHeading: string;
    noFactsExtracted: string;
    factSources: Record<FactSource, string>;
    factClear: string;
    factNeedsCheck: string;
    missingHeading: string;
    noMissing: string;
    classificationHeading: string;
    noticeWarningsHeading: string;
    noticeSummaryHeading: string;
    cheque138BannerTitle: string;
    urgentBannerTitle: string;
    timeSensitiveBannerTitle: string;
    draftReminderTitle: string;
    draftReminderBody: string;
    printFooter: string;
    attachmentReloadNote: string;
  };
  rail: {
    courthouseCaption: string;
    promiseHeading: string;
    promises: string[];
    nalsaTitle: string;
    nalsaSub: string;
    nalsaHours: string;
    nalsaPortal: string;
    missingSummaryTitle: string;
    allClearMissing: string;
    viewAllFacts: string;
    eligibilitySummaryTitle: string;
  };
  guide: {
    kicker: string;
    heading: string;
    intro: string;
    scalesCaption: string;
    points: Array<{ title: string; body: string }>;
  };
  footer: {
    disclaimer: string;
    rights: string;
  };
  errors: {
    generic: string;
    network: string;
    ttsFailed: string;
    pdfFailed: string;
    transcribeEmpty: string;
  };
}

export const TRANSLATIONS: Record<Language, UiCopy> = {
  en: {
    brand: "NyaySetu",
    nav: {
      intake: "Intake",
      eligibility: "Eligibility",
      packet: "Packet",
      help: "Helpline",
    },
    call15100: "Call 15100",
    copyNumber: "Copy 15100",
    copied: "Copied",
    actLine: "Legal Services Authorities Act, 1987 · Free civic drafting tool",
    heroTitle: "Claim Free Legal Aid",
    heroSubtitle:
      "Explain your matter in Hinglish, Hindi, or English—or upload a notice photo. We prepare a ready DLSA application, checklist, and next steps using only your stated facts.",
    steps: {
      one: "1. Share matter",
      two: "2. Eligibility",
      three: "3. DLSA packet",
    },
    intake: {
      heading: "Tell us what happened",
      intro:
        "Write, speak, or attach a photo of a legal notice. Leave out anything you do not know—we will leave it blank for you to fill later.",
      textLabel: "Your matter (Hinglish, Hindi, or English)",
      textHint: "Mention dates, names, or amounts only if you are sure of them.",
      textPlaceholder:
        "Example: Mere naam par ₹45,000 ka cheque bounce notice aaya hai 12 March ko, Rahul Verma ke advocate ne bheja hai...",
      clearText: "Clear",
      trySampleLabel: "Try an editable example",
      sampleNote: "Sample only—replace with your real details before applying.",
      voiceLabel: "Or speak your matter",
      voiceHint: "Record in Hindi, Hinglish, or English. Review the text after transcription.",
      startRecording: "Start voice note",
      stopRecording: "Stop recording",
      recording: "Recording",
      transcribing: "Transcribing voice note…",
      uploadAudio: "Upload audio",
      transcriptLabel: "Voice transcript (editable)",
      transcriptHint: "Check names, dates, and rupee amounts carefully.",
      clearTranscript: "Remove",
      micDenied:
        "Microphone access was blocked. Allow microphone permission in your browser settings, upload an audio file, or type above.",
      micUnsupported:
        "Voice recording is not supported in this browser. You can upload an audio file or type above.",
      noticeLabel: "Attach photo or PDF of notice (optional)",
      noticeHint: "Up to 3 pages · JPG, PNG, WebP, or PDF (max 6 MB each).",
      takePhoto: "Take photo",
      uploadNotice: "Upload file",
      maxFilesError: "You can attach up to 3 notice pages at a time.",
      fileTypeError: "Please choose a JPG, PNG, WebP image or a PDF document.",
      fileSizeError: "Each file must be under 6 MB.",
      removeFile: "Remove file",
      processingFile: "Preparing image…",
      optionalToggle: "Add your name & district (optional)",
      optionalHint:
        "If skipped, your DLSA draft leaves these cleanly marked [Not provided] for you to write in by hand.",
      nameLabel: "Full name",
      namePlaceholder: "As on your ID card",
      districtLabel: "District & State",
      districtPlaceholder: "e.g., Lucknow, Uttar Pradesh",
      phoneLabel: "Mobile number",
      phonePlaceholder: "10-digit number",
      continueBtn: "Continue to eligibility",
      emptyError: "Please write your matter, record a voice note, or attach a notice photo first.",
      privacyLine: "Drafts are never stored on our server. Your notes stay only in this browser until you clear them.",
    },
    samples: [
      {
        id: "cheque-hinglish",
        label: "Cheque bounce (Hinglish)",
        text: "Mujhe 10 March ko ₹45,000 ka cheque bounce notice mila hai. Notice Rahul Verma ke vakil ne bheja hai aur 15 din mein paise dene ko kaha hai. Maine pichle saal dukan ke saman ke liye cheque diya tha, par abhi mere paas cheque number aur bank return memo ghar par nahi hai. Mujhe free vakil chahiye reply dene ke liye.",
      },
      {
        id: "wages-hindi",
        label: "Unpaid wages (Hindi)",
        text: "मैं एक छोटी कपड़ा फैक्ट्री में सिलाई का काम करती थी। मालिक ने पिछले 3 महीने का वेतन लगभग ₹27,000 नहीं दिया है और 1 फरवरी से काम पर आने से मना कर दिया। मेरे पास कोई लिखित नियुक्ति पत्र नहीं है, सिर्फ हाज़िरी रजिस्टर की एक फोटो है।",
      },
      {
        id: "eviction-en",
        label: "Rent eviction (English)",
        text: "My landlord gave me a verbal warning and a handwritten note dated 2 March asking my family to vacate our rented room within 7 days. I have been paying ₹5,500 monthly rent via UPI, though there is no registered rent agreement.",
      },
    ],
    eligibility: {
      heading: "Section 12 eligibility check",
      intro:
        "Answer 4 quick questions under the Legal Services Authorities Act, 1987. Meeting any one ground normally qualifies you for free legal aid.",
      answeredCount: (count) => `${count} of 4 answered`,
      yes: "Yes",
      no: "No",
      unsure: "Not sure",
      subOptionPrompt: "Select any that apply (optional—helps list the exact right clause and proof):",
      subOptions: [
        { key: "disability", label: "Person with disability" },
        { key: "workman", label: "Industrial workman" },
        { key: "custody", label: "Person in custody" },
        { key: "trafficking", label: "Trafficking or begar victim" },
        { key: "disaster", label: "Disaster or caste/ethnic violence victim" },
      ],
      questions: [
        {
          key: "womanOrChild",
          clause: "Section 12(c)",
          question: "Is the applicant a woman or a child (under 18 years)?",
          helper: "Women and children qualify for free legal aid regardless of annual income.",
        },
        {
          key: "scOrSt",
          clause: "Section 12(a)",
          question: "Does the applicant belong to a Scheduled Caste (SC) or Scheduled Tribe (ST)?",
          helper: "SC and ST applicants qualify regardless of annual income.",
        },
        {
          key: "protectedGroup",
          clause: "Section 12(b), (d)–(g)",
          question:
            "Does the applicant have a disability, sit in custody, work as an industrial workman, or face trafficking or a mass disaster/violence?",
          helper: "Includes protective/juvenile homes and victims of flood, drought, earthquake, industrial disaster, or ethnic/caste violence.",
        },
        {
          key: "lowIncome",
          clause: "Section 12(h)",
          question: "Is the applicant's annual income below your state's free legal aid limit?",
          helper: "Most states set the limit between ₹1,00,000 and ₹3,00,000 per year (₹5,00,000 for Supreme Court matters). Pick “Not sure” if uncertain.",
        },
      ],
      backBtn: "Back to matter",
      generateBtn: "Prepare DLSA application",
      incompleteError: "Please answer all 4 questions before generating your application.",
      loadingStages: [
        "Reading your stated facts and any attached notice…",
        "Checking legal category and flagging unstated details…",
        "Drafting your bilingual DLSA application and checklist…",
      ],
      loadingNote: "This usually takes a few seconds. No facts are invented.",
      previewLabel: "Preliminary indication",
      matchedLabel: "Matched grounds",
      notApplicableNote: "You can still generate a draft summary and verify state-specific schemes at the DLSA Front Office.",
    },
    packet: {
      tabs: {
        application: "Application",
        checklist: "Checklist",
        next: "What happens next",
        facts: "Facts verified",
      },
      copyBtn: "Copy",
      printBtn: "Print",
      downloadBtn: "Download PDF",
      downloadingBtn: "Preparing PDF…",
      listenBtn: "Listen",
      stopListenBtn: "Stop audio",
      loadingAudioBtn: "Preparing…",
      editDraftBtn: "Edit text",
      doneEditBtn: "Done editing",
      resetDraftBtn: "Restore original",
      editIntakeBtn: "Edit intake",
      startNewBtn: "Start new",
      confirmNew: "Clear draft?",
      cancel: "Cancel",
      docHeaderTitle: "Application for Free Legal Aid",
      docHeaderSub: "Under Section 12, Legal Services Authorities Act, 1987",
      toLabel: "To,",
      secretaryLine: "The Secretary,",
      dlsaLine: "District Legal Services Authority (DLSA),",
      districtMissing: "[District, State — not provided]",
      subjectLabel: "Subject",
      categoryLabel: "Matter category",
      eligibilityLabel: "Eligibility ground",
      verifyAtDlsa: "To be verified by DLSA Front Office",
      factsHeading: "Brief facts (as stated by applicant)",
      reliefHeading: "Assistance requested",
      declarationText:
        "I verify that the facts stated above are true to the best of my knowledge and belief, and I have not omitted or misrepresented any fact knowingly.",
      dateLabel: "Date",
      datePlaceholder: "[Date of submission]",
      signatureLabel: "Signature / Thumb impression of applicant",
      notProvidedTag: "[Not provided]",
      editDraftHint: "Fill in bracketed [Not provided] blanks directly before copying or printing. Your edits stay on this device.",
      editedNote: "Edited locally — reflects your changes in this language.",
      checklistIntro: "Carry photocopies of what you have. Keep original documents safe with you to show only if requested for verification.",
      checklistProgress: (done, total) => `${done} of ${total} gathered`,
      checklistSections: {
        identity: "Identity & photographs",
        eligibility: "Section 12 eligibility proof",
        case: "Documents for your matter",
      },
      requiredText: "Required",
      ifAvailableText: "If available",
      checklistTip: "Do not delay visiting the DLSA if one paper is missing. Tell the Front Office—they can note what to bring next.",
      nextIntro: "Follow these steps in order after reviewing and signing your draft.",
      cautionsHeading: "Keep in mind",
      factsIntro: "Every detail included in your draft comes strictly from what you shared. Unstated details are left blank rather than guessed.",
      factsUsedHeading: "Stated facts used",
      noFactsExtracted: "No specific structured facts were extracted beyond your brief description.",
      factSources: {
        user_text: "Your text",
        voice_transcript: "Voice note",
        notice_image: "Notice photo/PDF",
        profile_field: "Your details",
      },
      factClear: "Clear",
      factNeedsCheck: "Please verify",
      missingHeading: "Left blank — not provided",
      noMissing: "No missing details flagged.",
      classificationHeading: "Why this category was chosen",
      noticeWarningsHeading: "Notice photo reading alerts",
      noticeSummaryHeading: "What was read from your attached notice",
      cheque138BannerTitle: "Criminal matter — Section 138 NI Act",
      urgentBannerTitle: "Urgent attention needed",
      timeSensitiveBannerTitle: "Time-sensitive statutory deadline",
      draftReminderTitle: "Draft only — review before signing",
      draftReminderBody:
        "This tool prepares a draft from your stated facts and is not legal advice. Fill all [Not provided] blanks accurately before submitting.",
      printFooter: "Prepared with NyaySetu · Draft for verification · Free NALSA Helpline: 15100 · nalsa.gov.in",
      attachmentReloadNote: "Note: For your privacy, attached notice photos are not saved across browser reloads. Re-attach if you choose to regenerate.",
    },
    rail: {
      courthouseCaption:
        "Every district court complex in India hosts a DLSA Front Office where citizens can request free legal aid in person.",
      promiseHeading: "Zero-fabrication pledge",
      promises: [
        "Never invents names, dates, cheque numbers, addresses, or rupee amounts.",
        "Marks every missing detail as [Not provided] so you stay in control.",
        "Applies statutory rules clearly, including cheque bounce (Section 138) as a Criminal matter.",
      ],
      nalsaTitle: "NALSA Helpline",
      nalsaSub: "National Legal Services Authority · Toll-free across India",
      nalsaHours: "Available 24×7 in Hindi, English & regional languages",
      nalsaPortal: "Online portal: nalsa.gov.in",
      missingSummaryTitle: "Fill before submitting",
      allClearMissing: "Review all particulars carefully before signing.",
      viewAllFacts: "Open full fact check",
      eligibilitySummaryTitle: "Section 12 status",
    },
    guide: {
      kicker: "Know your right under Article 39A",
      heading: "Free legal aid is a statutory right, not charity",
      intro:
        "Under the Legal Services Authorities Act, 1987, eligible citizens receive a trained advocate, drafting help, and representation at zero fee—from replying to a notice to appearing in court.",
      scalesCaption:
        "Prepared documents and a simple signed application are all that is needed to open a free legal aid request at your DLSA.",
      points: [
        {
          title: "01. Where to submit",
          body: "Walk into the DLSA Front Office inside your District Court complex, a Taluka Legal Services Committee (TLSC), meet a Para-Legal Volunteer (PLV), or submit online at nalsa.gov.in.",
        },
        {
          title: "02. Zero application fee",
          body: "Submitting a legal aid request, checking eligibility, and receiving a panel advocate or Legal Aid Defense Counsel (for criminal matters) is completely free. Never pay a middleman.",
        },
        {
          title: "03. Cheque bounce is Criminal",
          body: "Dishonour of a cheque under Section 138 of the Negotiable Instruments Act, 1881 is tried as a criminal offence before a Magistrate and carries strict notice timelines—act promptly.",
        },
        {
          title: "04. Need immediate help?",
          body: "Dial toll-free 15100 anytime to speak with NALSA for your nearest DLSA office, eligibility guidance, or help with an urgent summons or custody matter.",
        },
      ],
    },
    footer: {
      disclaimer:
        "NyaySetu is an informational drafting aid, not a government body, court, or law firm, and does not provide legal advice. Always verify every fact before signing.",
      rights: "Article 39A · Legal Services Authorities Act, 1987 · NALSA Helpline 15100",
    },
    errors: {
      generic: "Something went wrong. Please try again.",
      network: "Could not reach the server. Check your connection and try again.",
      ttsFailed: "Could not generate audio right now. Please try again.",
      pdfFailed: "Could not download the PDF right now. Please try again or use Print.",
      transcribeEmpty: "No clear speech was detected in that recording. Please try speaking closer to the microphone.",
    },
  },
  hi: {
    brand: "न्यायसेतु",
    nav: {
      intake: "विवरण",
      eligibility: "पात्रता",
      packet: "आवेदन",
      help: "हेल्पलाइन",
    },
    call15100: "15100 पर कॉल",
    copyNumber: "15100 कॉपी करें",
    copied: "कॉपी हुआ",
    actLine: "विधिक सेवा प्राधिकरण अधिनियम, 1987 · निःशुल्क मसौदा सहायता",
    heroTitle: "निःशुल्क विधिक सहायता का दावा करें",
    heroSubtitle:
      "अपना मामला हिंग्लिश, हिन्दी या अंग्रेज़ी में लिखें, बोलकर बताएं, या नोटिस की फोटो अपलोड करें। हम केवल आपके बताए तथ्यों से DLSA आवेदन, दस्तावेज़ सूची और आगे की प्रक्रिया तैयार करते हैं।",
    steps: {
      one: "1. मामला बताएं",
      two: "2. पात्रता जांच",
      three: "3. DLSA पैकेट",
    },
    intake: {
      heading: "बताएं कि क्या हुआ है",
      intro:
        "लिखें, बोलें, या विधिक नोटिस की फोटो लगाएं। जो जानकारी आपको नहीं पता उसे छोड़ दें—हम उसे बाद में भरने के लिए खाली छोड़ देंगे।",
      textLabel: "आपका मामला (हिंग्लिश, हिन्दी या अंग्रेज़ी)",
      textHint: "तारीख, नाम या राशि तभी लिखें जब आप पूरी तरह निश्चिंत हों।",
      textPlaceholder:
        "उदाहरण: Mere naam par ₹45,000 ka cheque bounce notice aaya hai 12 March ko, Rahul Verma ke advocate ne bheja hai...",
      clearText: "साफ़ करें",
      trySampleLabel: "संपादन योग्य उदाहरण आज़माएं",
      sampleNote: "यह केवल उदाहरण है—आवेदन से पहले अपनी वास्तविक जानकारी लिखें।",
      voiceLabel: "या बोलकर बताएं",
      voiceHint: "हिन्दी, हिंग्लिश या अंग्रेज़ी में रिकॉर्ड करें। लिखकर आने के बाद टेक्स्ट ज़रूर जांचें।",
      startRecording: "आवाज़ रिकॉर्ड करें",
      stopRecording: "रिकॉर्डिंग रोकें",
      recording: "रिकॉर्ड हो रहा है",
      transcribing: "आवाज़ को टेक्स्ट में बदला जा रहा है…",
      uploadAudio: "ऑडियो अपलोड",
      transcriptLabel: "रिकॉर्डिंग का टेक्स्ट (बदल सकते हैं)",
      transcriptHint: "नाम, तारीख और रुपये की राशि ध्यान से जांच लें।",
      clearTranscript: "हटाएं",
      micDenied:
        "माइक्रोफ़ोन की अनुमति नहीं मिली। ब्राउज़र सेटिंग में अनुमति दें, ऑडियो फ़ाइल अपलोड करें, या ऊपर लिखें।",
      micUnsupported:
        "इस ब्राउज़र में वॉइस रिकॉर्डिंग उपलब्ध नहीं है। आप ऑडियो फ़ाइल अपलोड कर सकते हैं या ऊपर लिख सकते हैं।",
      noticeLabel: "नोटिस की फोटो या PDF लगाएं (वैकल्पिक)",
      noticeHint: "अधिकतम 3 पृष्ठ · JPG, PNG, WebP या PDF (प्रत्येक 6 MB तक)।",
      takePhoto: "फोटो लें",
      uploadNotice: "फ़ाइल चुनें",
      maxFilesError: "आप एक बार में अधिकतम 3 पृष्ठ जोड़ सकते हैं।",
      fileTypeError: "कृपया JPG, PNG, WebP फोटो या PDF फ़ाइल चुनें।",
      fileSizeError: "प्रत्येक फ़ाइल 6 MB से कम होनी चाहिए।",
      removeFile: "फ़ाइल हटाएं",
      processingFile: "फोटो तैयार हो रही है…",
      optionalToggle: "अपना नाम और ज़िला जोड़ें (वैकल्पिक)",
      optionalHint:
        "यदि अभी नहीं भरते, तो आवेदन में इन स्थानों पर [उल्लिखित नहीं] लिखा रहेगा जिसे आप हाथ से भर सकते हैं।",
      nameLabel: "पूरा नाम",
      namePlaceholder: "पहचान पत्र के अनुसार",
      districtLabel: "ज़िला और राज्य",
      districtPlaceholder: "जैसे: लखनऊ, उत्तर प्रदेश",
      phoneLabel: "मोबाइल नंबर",
      phonePlaceholder: "10 अंकों का नंबर",
      continueBtn: "पात्रता जांच पर आगे बढ़ें",
      emptyError: "कृपया आगे बढ़ने से पहले मामला लिखें, आवाज़ रिकॉर्ड करें, या नोटिस की फोटो लगाएं।",
      privacyLine: "आपका मसौदा हमारे सर्वर पर सेव नहीं होता। यह जानकारी केवल आपके इसी ब्राउज़र में रहती है।",
    },
    samples: [
      {
        id: "cheque-hinglish",
        label: "चेक बाउंस (हिंग्लिश)",
        text: "Mujhe 10 March ko ₹45,000 ka cheque bounce notice mila hai. Notice Rahul Verma ke vakil ne bheja hai aur 15 din mein paise dene ko kaha hai. Maine pichle saal dukan ke saman ke liye cheque diya tha, par abhi mere paas cheque number aur bank return memo ghar par nahi hai. Mujhe free vakil chahiye reply dene ke liye.",
      },
      {
        id: "wages-hindi",
        label: "बकाया वेतन (हिन्दी)",
        text: "मैं एक छोटी कपड़ा फैक्ट्री में सिलाई का काम करती थी। मालिक ने पिछले 3 महीने का वेतन लगभग ₹27,000 नहीं दिया है और 1 फरवरी से काम पर आने से मना कर दिया। मेरे पास कोई लिखित नियुक्ति पत्र नहीं है, सिर्फ हाज़िरी रजिस्टर की एक फोटो है।",
      },
      {
        id: "eviction-en",
        label: "किराया बेदखली (अंग्रेज़ी)",
        text: "My landlord gave me a verbal warning and a handwritten note dated 2 March asking my family to vacate our rented room within 7 days. I have been paying ₹5,500 monthly rent via UPI, though there is no registered rent agreement.",
      },
    ],
    eligibility: {
      heading: "धारा 12 पात्रता जांच",
      intro:
        "विधिक सेवा प्राधिकरण अधिनियम, 1987 के तहत 4 आसान सवालों के उत्तर दें। इनमें से किसी एक आधार के पूरा होने पर आप सामान्यतः निःशुल्क विधिक सहायता के पात्र होते हैं।",
      answeredCount: (count) => `4 में से ${count} के उत्तर दिए`,
      yes: "हाँ",
      no: "नहीं",
      unsure: "पक्का नहीं",
      subOptionPrompt: "जो लागू हो चुनें (वैकल्पिक—इससे सटीक धारा और दस्तावेज़ सूची बनती है):",
      subOptions: [
        { key: "disability", label: "दिव्यांग व्यक्ति" },
        { key: "workman", label: "औद्योगिक श्रमिक" },
        { key: "custody", label: "हिरासत में व्यक्ति" },
        { key: "trafficking", label: "तस्करी या बेगार से पीड़ित" },
        { key: "disaster", label: "आपदा या जातीय हिंसा से पीड़ित" },
      ],
      questions: [
        {
          key: "womanOrChild",
          clause: "धारा 12(c)",
          question: "क्या आवेदक महिला या बच्चा (18 वर्ष से कम) है?",
          helper: "महिलाएं और बच्चे वार्षिक आय की सीमा के बिना निःशुल्क विधिक सहायता के पात्र हैं।",
        },
        {
          key: "scOrSt",
          clause: "धारा 12(a)",
          question: "क्या आवेदक अनुसूचित जाति (SC) या अनुसूचित जनजाति (ST) से संबंधित है?",
          helper: "SC और ST आवेदक वार्षिक आय की सीमा के बिना पात्र होते हैं।",
        },
        {
          key: "protectedGroup",
          clause: "धारा 12(b), (d)–(g)",
          question:
            "क्या आवेदक दिव्यांग है, हिरासत में है, औद्योगिक श्रमिक है, या तस्करी / बड़ी आपदा / जातीय हिंसा से पीड़ित है?",
          helper: "इसमें संरक्षण/किशोर गृह और बाढ़, सूखा, भूकंप, औद्योगिक दुर्घटना या जातीय हिंसा के पीड़ित शामिल हैं।",
        },
        {
          key: "lowIncome",
          clause: "धारा 12(h)",
          question: "क्या आवेदक की वार्षिक आय राज्य की निर्धारित विधिक सहायता सीमा से कम है?",
          helper: "अधिकांश राज्यों में यह सीमा ₹1,00,000 से ₹3,00,000 प्रति वर्ष है (सुप्रीम कोर्ट मामलों के लिए ₹5,00,000)। अनिश्चित हों तो “पक्का नहीं” चुनें।",
        },
      ],
      backBtn: "मामले पर वापस जाएं",
      generateBtn: "DLSA आवेदन तैयार करें",
      incompleteError: "आवेदन तैयार करने से पहले कृपया सभी 4 सवालों के उत्तर दें।",
      loadingStages: [
        "आपके बताए तथ्य और नोटिस पढ़ा जा रहा है…",
        "विधिक श्रेणी और छूटी जानकारी की जांच हो रही है…",
        "आपका द्विभाषी DLSA आवेदन और सूची तैयार हो रही है…",
      ],
      loadingNote: "इसमें कुछ सेकंड लगेंगे। कोई भी तथ्य मन से नहीं जोड़ा जाएगा।",
      previewLabel: "प्रारंभिक संकेत",
      matchedLabel: "मेल खाने वाले आधार",
      notApplicableNote: "आप फिर भी मसौदा तैयार कर सकते हैं और DLSA फ्रंट ऑफिस में राज्य की विशेष योजनाओं की पुष्टि कर सकते हैं।",
    },
    packet: {
      tabs: {
        application: "आवेदन",
        checklist: "दस्तावेज़ सूची",
        next: "आगे क्या होगा",
        facts: "तथ्य जांच",
      },
      copyBtn: "कॉपी",
      printBtn: "प्रिंट",
      downloadBtn: "PDF डाउनलोड",
      downloadingBtn: "PDF बन रहा है…",
      listenBtn: "सुनें",
      stopListenBtn: "रोकें",
      loadingAudioBtn: "तैयार हो रहा है…",
      editDraftBtn: "संपादित करें",
      doneEditBtn: "सहेजें",
      resetDraftBtn: "मूल पाठ लाएं",
      editIntakeBtn: "विवरण बदलें",
      startNewBtn: "नया आवेदन",
      confirmNew: "मसौदा हटाएं?",
      cancel: "रद्द करें",
      docHeaderTitle: "निःशुल्क विधिक सहायता हेतु आवेदन",
      docHeaderSub: "धारा 12, विधिक सेवा प्राधिकरण अधिनियम, 1987 के अंतर्गत",
      toLabel: "सेवा में,",
      secretaryLine: "सचिव,",
      dlsaLine: "ज़िला विधिक सेवा प्राधिकरण (DLSA),",
      districtMissing: "[ज़िला, राज्य — उल्लिखित नहीं]",
      subjectLabel: "विषय",
      categoryLabel: "मामले की श्रेणी",
      eligibilityLabel: "पात्रता का आधार",
      verifyAtDlsa: "DLSA फ्रंट ऑफिस द्वारा सत्यापित किया जाएगा",
      factsHeading: "संक्षिप्त तथ्य (आवेदक द्वारा बताए गए)",
      reliefHeading: "अपेक्षित सहायता",
      declarationText:
        "मैं सत्यापित करता/करती हूँ कि ऊपर लिखे तथ्य मेरी जानकारी और विश्वास के अनुसार सत्य हैं और मैंने जानबूझकर कोई तथ्य नहीं छिपाया है।",
      dateLabel: "दिनांक",
      datePlaceholder: "[जमा करने की तारीख]",
      signatureLabel: "आवेदक के हस्ताक्षर / अंगूठे का निशान",
      notProvidedTag: "[उल्लिखित नहीं]",
      editDraftHint: "कॉपी या प्रिंट करने से पहले कोष्ठक वाले [उल्लिखित नहीं] स्थान सीधे भर लें। आपके बदलाव इसी डिवाइस में रहेंगे।",
      editedNote: "स्थानीय रूप से संपादित — इस भाषा में आपके बदलाव दिख रहे हैं।",
      checklistIntro: "जो दस्तावेज़ उपलब्ध हों उनकी फोटोकॉपी साथ लें। मूल दस्तावेज़ सुरक्षित रखें और केवल सत्यापन के लिए मांगे जाने पर दिखाएं।",
      checklistProgress: (done, total) => `${total} में से ${done} तैयार`,
      checklistSections: {
        identity: "पहचान और फोटो",
        eligibility: "धारा 12 पात्रता प्रमाण",
        case: "मामले से जुड़े दस्तावेज़",
      },
      requiredText: "आवश्यक",
      ifAvailableText: "यदि उपलब्ध हो",
      checklistTip: "एक-आध कागज़ न होने पर DLSA जाने में देरी न करें। फ्रंट ऑफिस में बताएं—वे मार्गदर्शित करेंगे कि आगे क्या लाना है।",
      nextIntro: "मसौदा पढ़ने और हस्ताक्षर करने के बाद इन चरणों का पालन करें।",
      cautionsHeading: "ध्यान रखने योग्य बातें",
      factsIntro: "आपके आवेदन में लिखा हर विवरण केवल आपकी दी गई जानकारी से लिया गया है। अनकही बातों का अनुमान नहीं लगाया गया है।",
      factsUsedHeading: "उपयोग किए गए तथ्य",
      noFactsExtracted: "संक्षिप्त विवरण के अतिरिक्त कोई अलग संरचित तथ्य नहीं निकाला गया।",
      factSources: {
        user_text: "आपका लिखा पाठ",
        voice_transcript: "आवाज़ रिकॉर्डिंग",
        notice_image: "नोटिस फोटो/PDF",
        profile_field: "आपका विवरण",
      },
      factClear: "स्पष्ट",
      factNeedsCheck: "कृपया जांचें",
      missingHeading: "खाली छोड़ा गया — उल्लिखित नहीं",
      noMissing: "कोई अतिरिक्त छूटी जानकारी नहीं पाई गई।",
      classificationHeading: "यह श्रेणी क्यों चुनी गई",
      noticeWarningsHeading: "नोटिस फोटो पढ़ने संबंधी चेतावनी",
      noticeSummaryHeading: "नोटिस से पढ़ी गई जानकारी",
      cheque138BannerTitle: "आपराधिक मामला — धारा 138 NI अधिनियम",
      urgentBannerTitle: "तत्काल ध्यान आवश्यक",
      timeSensitiveBannerTitle: "सीमित कानूनी समय-सीमा",
      draftReminderTitle: "केवल मसौदा — हस्ताक्षर से पहले जांचें",
      draftReminderBody:
        "यह ऐप आपके बताए तथ्यों से मसौदा तैयार करता है और यह औपचारिक कानूनी सलाह नहीं है। जमा करने से पहले सभी [उल्लिखित नहीं] स्थान सही से भरें।",
      printFooter: "न्यायसेतु द्वारा तैयार · सत्यापन हेतु मसौदा · निःशुल्क नालसा हेल्पलाइन: 15100 · nalsa.gov.in",
      attachmentReloadNote: "नोट: आपकी गोपनीयता के लिए नोटिस की फोटो पेज रीलोड करने पर सेव नहीं रहतीं। दोबारा जनरेट करने पर कृपया फिर से जोड़ें।",
    },
    rail: {
      courthouseCaption:
        "भारत के हर ज़िला न्यायालय परिसर में DLSA फ्रंट ऑफिस है, जहाँ आप सीधे जाकर निःशुल्क विधिक सहायता का आवेदन कर सकते हैं।",
      promiseHeading: "सत्यता और पारदर्शिता का वादा",
      promises: [
        "कोई नाम, तारीख, चेक नंबर, पता या धनराशि कभी मन से नहीं जोड़ी जाती।",
        "हर अधूरी जानकारी पर [उल्लिखित नहीं] लिखा जाता है ताकि नियंत्रण आपके हाथ में रहे।",
        "चेक बाउंस (धारा 138) को स्पष्ट रूप से आपराधिक (Criminal) श्रेणी में वर्गीकृत किया जाता है।",
      ],
      nalsaTitle: "नालसा हेल्पलाइन",
      nalsaSub: "राष्ट्रीय विधिक सेवा प्राधिकरण · पूरे भारत में टोल-फ्री",
      nalsaHours: "24×7 हिन्दी, अंग्रेज़ी और क्षेत्रीय भाषाओं में उपलब्ध",
      nalsaPortal: "ऑनलाइन पोर्टल: nalsa.gov.in",
      missingSummaryTitle: "जमा करने से पहले भरें",
      allClearMissing: "हस्ताक्षर से पहले सभी विवरण ध्यान से पढ़ें।",
      viewAllFacts: "पूरी तथ्य जांच देखें",
      eligibilitySummaryTitle: "धारा 12 स्थिति",
    },
    guide: {
      kicker: "अनुच्छेद 39A के तहत आपका अधिकार",
      heading: "निःशुल्क विधिक सहायता आपका कानूनी अधिकार है, दान नहीं",
      intro:
        "विधिक सेवा प्राधिकरण अधिनियम, 1987 के तहत पात्र नागरिकों को प्रशिक्षित अधिवक्ता, मसौदा लेखन और न्यायालय में पैरवी पूरी तरह निःशुल्क मिलती है।",
      scalesCaption:
        "उपलब्ध दस्तावेज़ और एक साधारण हस्ताक्षरित आवेदन ही आपके DLSA में निःशुल्क सहायता शुरू करने के लिए पर्याप्त हैं।",
      points: [
        {
          title: "01. कहाँ जमा करें",
          body: "अपने ज़िला न्यायालय परिसर के DLSA फ्रंट ऑफिस, तालुका विधिक सेवा समिति (TLSC) जाएं, पैरा-लीगल वालंटियर (PLV) से मिलें, या nalsa.gov.in पर ऑनलाइन आवेदन करें।",
        },
        {
          title: "02. कोई आवेदन शुल्क नहीं",
          body: "आवेदन जमा करना, पात्रता जांच और पैनल अधिवक्ता या लीगल एड डिफेंस काउंसिल (आपराधिक मामलों में) मिलना पूरी तरह निःशुल्क है। किसी बिचौलिए को पैसे न दें।",
        },
        {
          title: "03. चेक बाउंस आपराधिक मामला है",
          body: "परक्राम्य लिखत अधिनियम, 1881 की धारा 138 के तहत चेक अनादरण की सुनवाई मजिस्ट्रेट के समक्ष आपराधिक मामले के रूप में होती है और इसमें सख्त समय-सीमा होती है—तुरंत कदम उठाएं।",
        },
        {
          title: "04. तुरंत मदद चाहिए?",
          body: "निकटतम DLSA कार्यालय, पात्रता या तत्काल समन/हिरासत मामले में सहायता के लिए कभी भी टोल-फ्री नंबर 15100 पर कॉल करें।",
        },
      ],
    },
    footer: {
      disclaimer:
        "न्यायसेतु केवल मसौदा तैयार करने का एक सूचनात्मक साधन है, यह कोई सरकारी संस्था, न्यायालय या लॉ फ़र्म नहीं है। हस्ताक्षर से पहले हर तथ्य स्वयं सत्यापित करें।",
      rights: "अनुच्छेद 39A · विधिक सेवा प्राधिकरण अधिनियम, 1987 · नालसा हेल्पलाइन 15100",
    },
    errors: {
      generic: "कुछ गड़बड़ हो गई। कृपया दोबारा प्रयास करें।",
      network: "सर्वर से संपर्क नहीं हो सका। इंटरनेट जांचें और फिर प्रयास करें।",
      ttsFailed: "अभी ऑडियो तैयार नहीं हो सका। कृपया कुछ देर बाद प्रयास करें।",
      pdfFailed: "अभी PDF डाउनलोड नहीं हो सकी। कृपया दोबारा प्रयास करें या प्रिंट विकल्प चुनें।",
      transcribeEmpty: "इस रिकॉर्डिंग में स्पष्ट आवाज़ नहीं मिली। कृपया माइक के पास थोड़ा स्पष्ट बोलें।",
    },
  },
};
