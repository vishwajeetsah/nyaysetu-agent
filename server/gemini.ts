import { GoogleGenAI } from "@google/genai";
import type { AnalyzeRequestPayload, EligibilityResult } from "../shared/types.ts";

export const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

// Audio transcription and TTS use v1beta per Gemini SDK requirements.
export const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const LOCALIZED_TEXT_SCHEMA = {
  type: "object",
  properties: {
    en: { type: "string", description: "Clear, plain English text." },
    hi: { type: "string", description: "Clear, natural, respectful Hindi in Devanagari script." },
  },
  required: ["en", "hi"],
};

const PACKET_RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    detectedInputLanguage: {
      type: "string",
      enum: ["en", "hi", "hinglish", "mixed"],
    },
    matterCategory: {
      type: "string",
      enum: [
        "Criminal",
        "Civil",
        "Family & Matrimonial",
        "Labour & Employment",
        "Consumer",
        "Property & Tenancy",
        "Revenue & Land",
        "Other / Needs DLSA Review",
      ],
    },
    matterSubType: LOCALIZED_TEXT_SCHEMA,
    isChequeSection138: { type: "boolean" },
    urgencyLevel: {
      type: "string",
      enum: ["standard", "time_sensitive", "urgent"],
    },
    urgencyNote: LOCALIZED_TEXT_SCHEMA,
    plainSummary: LOCALIZED_TEXT_SCHEMA,
    classificationReason: LOCALIZED_TEXT_SCHEMA,
    noticeReadSummary: LOCALIZED_TEXT_SCHEMA,
    documentWarnings: {
      type: "array",
      items: LOCALIZED_TEXT_SCHEMA,
    },
    application: {
      type: "object",
      properties: {
        subject: LOCALIZED_TEXT_SCHEMA,
        addressedDistrict: {
          type: "string",
          description: "District and State ONLY if explicitly given or legible in the notice; otherwise empty string.",
        },
        applicantFields: {
          type: "array",
          items: {
            type: "object",
            properties: {
              label: LOCALIZED_TEXT_SCHEMA,
              value: {
                type: "string",
                description: "Exact stated value, or empty string if missing/illegible.",
              },
              isMissing: { type: "boolean" },
            },
            required: ["label", "value", "isMissing"],
          },
        },
        factsParagraphs: {
          type: "array",
          items: LOCALIZED_TEXT_SCHEMA,
        },
        reliefRequested: LOCALIZED_TEXT_SCHEMA,
        fullDraftText: LOCALIZED_TEXT_SCHEMA,
      },
      required: [
        "subject",
        "addressedDistrict",
        "applicantFields",
        "factsParagraphs",
        "reliefRequested",
        "fullDraftText",
      ],
    },
    extractedFacts: {
      type: "array",
      items: {
        type: "object",
        properties: {
          label: LOCALIZED_TEXT_SCHEMA,
          value: { type: "string" },
          source: {
            type: "string",
            enum: ["user_text", "voice_transcript", "notice_image", "profile_field"],
          },
          status: {
            type: "string",
            enum: ["clear", "needs_check"],
          },
        },
        required: ["label", "value", "source", "status"],
      },
    },
    missingDetails: {
      type: "array",
      items: {
        type: "object",
        properties: {
          field: LOCALIZED_TEXT_SCHEMA,
          reason: LOCALIZED_TEXT_SCHEMA,
        },
        required: ["field", "reason"],
      },
    },
    caseSpecificChecklist: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          title: LOCALIZED_TEXT_SCHEMA,
          note: LOCALIZED_TEXT_SCHEMA,
          priority: { type: "string", enum: ["required", "if_available"] },
        },
        required: ["id", "title", "note", "priority"],
      },
    },
    whatHappensNext: {
      type: "array",
      items: {
        type: "object",
        properties: {
          stepTitle: LOCALIZED_TEXT_SCHEMA,
          detail: LOCALIZED_TEXT_SCHEMA,
        },
        required: ["stepTitle", "detail"],
      },
    },
    cautions: {
      type: "array",
      items: LOCALIZED_TEXT_SCHEMA,
    },
  },
  required: [
    "detectedInputLanguage",
    "matterCategory",
    "matterSubType",
    "isChequeSection138",
    "urgencyLevel",
    "urgencyNote",
    "plainSummary",
    "classificationReason",
    "noticeReadSummary",
    "documentWarnings",
    "application",
    "extractedFacts",
    "missingDetails",
    "caseSpecificChecklist",
    "whatHappensNext",
    "cautions",
  ],
};

const SYSTEM_INSTRUCTION = `You are NyaySetu, a strict, fact-grounded Indian free legal aid intake assistant helping citizens prepare a draft application for a District Legal Services Authority (DLSA) under the Legal Services Authorities Act, 1987.

NON-NEGOTIABLE RULES:
1. NEVER INVENT FACTS. Use ONLY facts explicitly present in the user's written text, voice transcript, optional profile fields, or clearly legible text in attached notice image(s)/PDF(s).
   - Never guess, infer, or fabricate names, father's/spouse's names, ages, addresses, PIN codes, districts, states, phone numbers, email addresses, court names, police stations, FIR/case numbers, cheque numbers, bank names, account numbers, dates, rupee amounts, or opponent details.
   - Never assume whether the applicant owes money, is guilty, or admits liability. Use neutral attribution (e.g., "As stated by the applicant...", "As mentioned in the attached notice...").
   - Whenever a detail needed on a DLSA application is absent or illegible, set value to "" and isMissing to true in applicantFields, write "[Not provided]" (English) / "[उल्लिखित नहीं]" (Hindi) in fullDraftText, and list it under missingDetails.
   - If a number, name, or date in a notice photo is blurry, cropped, or uncertain, mark that fact's status as "needs_check" and add a plain warning in documentWarnings. If an uploaded file is not a legal notice or cannot be read, say so plainly in documentWarnings and noticeReadSummary without inventing contents.
2. CHEQUE BOUNCE = SECTION 138 = CRIMINAL.
   - Any cheque bounce, cheque dishonour, return memo, insufficient funds cheque, or Section 138 Negotiable Instruments Act, 1881 (NI Act) matter MUST have matterCategory = "Criminal" and isChequeSection138 = true — NEVER "Civil".
   - Explain clearly that Section 138 NI Act is a criminal offence tried before a Judicial Magistrate (even though it relates to a payment/money amount), and highlight statutory deadlines (e.g. typically 15 days from receipt of a demand notice) as "time_sensitive" (or "urgent" if a court summons date or arrest risk is mentioned), without inventing any specific date not stated.
3. ELIGIBILITY GROUNDING.
   - Use ONLY the deterministic Section 12 eligibility result supplied in the prompt. Never contradict or fabricate an income figure, caste, gender, age, or disability.
4. BILINGUAL OUTPUT (en + hi).
   - Populate BOTH "en" and "hi" in every localized field. Keep English clear and dignified, and Hindi natural, respectful, everyday Devanagari (not overly archaic). Both must convey identical facts.
   - Keep responses concise and well-structured:
     - plainSummary: 2 to 3 short sentences.
     - factsParagraphs: 3 to 6 concise numbered factual statements.
     - fullDraftText: complete, formal, ready-to-print DLSA Form-A style application addressed to "The Secretary, District Legal Services Authority (DLSA)" / "सचिव, ज़िला विधिक सेवा प्राधिकरण (DLSA)", clearly including Matter Category, Section 12 eligibility clause(s) if matched, particulars with "[Not provided]" / "[उल्लिखित नहीं]" blanks, brief facts, relief requested, declaration, date line, and signature/thumb impression line.
     - applicantFields: include standard fields (Applicant Name, Father's/Spouse's Name, Residential Address, Phone Number, District & State, Opposite Party / Sender Name, Notice or Case Reference No., Notice / Hearing Date, Amount Mentioned if relevant).
     - caseSpecificChecklist: 2 to 5 documents specific ONLY to this case (do NOT repeat generic photo ID, 2 passport photos, or Section 12 eligibility proofs — the server adds those separately).
     - whatHappensNext: 5 clear, matter-tailored steps mentioning filling blanks, submitting free at DLSA Front Office / TLSC / nalsa.gov.in, taking a receipt/diary number, free Panel Advocate (or Legal Aid Defense Counsel / LADCS for Criminal matters), and NALSA 15100.
     - cautions: 3 to 4 crisp practical reminders (e.g. free service, do not sign blank papers, do not miss deadlines).
5. SAFETY & BOUNDARIES.
   - Never guarantee an outcome or act as the user's advocate. If immediate arrest, domestic violence, or physical danger is mentioned, set urgencyLevel = "urgent" and mention urgent help (NALSA 15100, emergency 112 if in immediate physical danger).`;

function isRetryableError(err: unknown): boolean {
  const status = getErrorStatus(err);
  if (status === 429 || (status >= 500 && status < 600)) return true;
  const msg = err instanceof Error ? err.message.toLowerCase() : "";
  return msg.includes("fetch failed") || msg.includes("econnreset") || msg.includes("timeout");
}

export function getErrorStatus(err: unknown): number {
  if (!err || typeof err !== "object") return 500;
  const rec = err as Record<string, unknown>;
  if (typeof rec.status === "number") return rec.status;
  if (typeof rec.statusCode === "number") return rec.statusCode;
  if (typeof rec.code === "number") return rec.code;
  const cause = rec.error as Record<string, unknown> | undefined;
  if (cause && typeof cause.code === "number") return cause.code;
  return 500;
}

export function formatGeminiError(err: unknown): { status: number; message: string; code: string } {
  const status = getErrorStatus(err);
  const rawMessage = err instanceof Error ? err.message : "Unexpected Gemini API error";
  const upper = rawMessage.toUpperCase();

  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 500,
      code: "API_KEY_MISSING",
      message:
        "Gemini API key is not configured on the server. Please check your key in Settings > Secrets.",
    };
  }
  if (status === 403 || upper.includes("PERMISSION_DENIED") || upper.includes("API_KEY_INVALID")) {
    return {
      status: 403,
      code: "API_KEY_INVALID",
      message:
        "The Gemini API key was rejected or lacks permission. Please verify it in Settings > Secrets.",
    };
  }
  if (status === 429 || upper.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      code: "RATE_LIMITED",
      message:
        "The service is temporarily busy or has reached its quota. Please wait a moment and try again, or check your API key tier in Settings > Secrets.",
    };
  }
  if (status === 404 || upper.includes("NOT_FOUND")) {
    return {
      status: 404,
      code: "MODEL_NOT_FOUND",
      message: "The requested Gemini model is currently unavailable on this endpoint.",
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 502,
    code: "UPSTREAM_ERROR",
    message: "Could not complete the request right now. Please try again in a moment.",
  };
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries && isRetryableError(err)) {
        const delayMs = 600 * Math.pow(2, attempt);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

export async function analyzeLegalIntake(
  payload: AnalyzeRequestPayload,
  eligibility: EligibilityResult,
): Promise<Record<string, unknown>> {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("API_KEY_MISSING");
  }

  const contentBlocks: Array<Record<string, unknown>> = [];

  for (const file of payload.attachments) {
    const cleanMime = file.mimeType.split(";")[0].trim().toLowerCase();
    if (cleanMime === "application/pdf") {
      contentBlocks.push({
        type: "document",
        mime_type: "application/pdf",
        data: file.base64Data,
      });
    } else {
      contentBlocks.push({
        type: "image",
        mime_type: cleanMime,
        data: file.base64Data,
      });
    }
  }

  const clausesText =
    eligibility.matchedClauses.length > 0
      ? eligibility.matchedClauses.map((c) => `${c.code} (${c.label.en})`).join("; ")
      : "None confirmed";

  const promptText = [
    "Prepare a strictly fact-grounded, bilingual (English and Hindi) DLSA free legal aid packet from the following inputs.",
    "",
    "--- OPTIONAL APPLICANT PROFILE FIELDS ---",
    `Full Name: ${payload.profile.fullName.trim() || "[Not provided]"}`,
    `District & State: ${payload.profile.districtState.trim() || "[Not provided]"}`,
    `Phone Number: ${payload.profile.phone.trim() || "[Not provided]"}`,
    "",
    "--- USER WRITTEN TEXT (may be Hinglish, Hindi, or English) ---",
    payload.text.trim() || "[None provided]",
    "",
    "--- VOICE RECORDING TRANSCRIPT (user-reviewed) ---",
    payload.voiceTranscript.trim() || "[None provided]",
    "",
    `--- ATTACHED NOTICE FILES COUNT: ${payload.attachments.length} ---`,
    payload.attachments.length > 0
      ? `File names: ${payload.attachments.map((a) => a.name).join(", ")}. Read only clearly legible text.`
      : "No notice files attached.",
    "",
    "--- DETERMINISTIC SECTION 12 ELIGIBILITY RESULT (DO NOT ALTER) ---",
    `Status: ${eligibility.status}`,
    `Matched Clauses: ${clausesText}`,
    `Q1 Woman or Child: ${payload.eligibility.womanOrChild}`,
    `Q2 SC or ST: ${payload.eligibility.scOrSt}`,
    `Q3 Protected Group: ${payload.eligibility.protectedGroup} (sub: ${payload.eligibility.protectedSubOptions.join(", ") || "none specified"})`,
    `Q4 Income Below State Limit: ${payload.eligibility.lowIncome}`,
    "",
    `User's current UI language preference: ${payload.preferredLanguage}. Still populate BOTH en and hi completely.`,
  ].join("\n");

  contentBlocks.push({
    type: "text",
    text: promptText,
  });

  const interaction = await withRetry(() =>
    ai.interactions.create({
      model: "gemini-4-hydrogen",
      input: contentBlocks as never,
      system_instruction: SYSTEM_INSTRUCTION,
      generation_config: {
        thinking_level: "medium",
      },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: PACKET_RESPONSE_SCHEMA,
      },
      store: false,
    }),
  );

  const rawText = interaction.output_text?.trim();
  if (!rawText) {
    throw new Error("Empty model response");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    const stripped = rawText.replace(/^```json\s*/i, "").replace(/```\s*$/i, "").trim();
    parsed = JSON.parse(stripped);
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Unexpected structured response shape");
  }

  return parsed as Record<string, unknown>;
}

export async function transcribeVoiceNote(
  audioBase64: string,
  mimeType: string,
): Promise<string> {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("API_KEY_MISSING");
  }

  const cleanMime = mimeType.split(";")[0].trim().toLowerCase();

  const interaction = await withRetry(() =>
    audioAi.interactions.create({
      model: "gemini-3.5-transcribe",
      input: [
        {
          type: "audio",
          data: audioBase64,
          mime_type: cleanMime as never,
        },
        {
          type: "text",
          text: "Transcribe this voice recording verbatim in the language spoken (Hindi, Hinglish, or English). Preserve exact names, dates, rupee amounts, and legal terms as spoken. Do not add, invent, translate, or summarize anything. Return only the transcript text.",
        },
      ],
      store: false,
    }),
  );

  return (interaction.output_text ?? "").trim();
}

export async function synthesizeSpeech(
  text: string,
  language: "en" | "hi",
): Promise<{ audioBase64: string; mimeType: string }> {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("API_KEY_MISSING");
  }

  const interaction = await withRetry(() =>
    audioAi.interactions.create({
      model: "gemini-3.8-flash-lite-tts",
      input: [
        {
          type: "text",
          text,
          annotations: [
            {
              type: "speech_metadata",
              style:
                language === "hi"
                  ? "Calm, clear, reassuring Indian Hindi civic helper voice at a steady pace"
                  : "Calm, clear, reassuring Indian English civic helper voice at a steady pace",
            },
          ],
        },
      ] as never,
      response_format: { type: "audio" },
      generation_config: {
        speech_config: [
          {
            language: language === "hi" ? "hi-IN" : "en-IN",
            voice: "Kore",
          },
        ],
      },
      store: false,
    }),
  );

  const audio = interaction.output_audio;
  if (!audio?.data) {
    throw new Error("No audio returned from TTS");
  }

  return {
    audioBase64: audio.data,
    mimeType: "audio/wav",
  };
}
