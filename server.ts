import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { buildBaseChecklist, evaluateSection12 } from "./shared/eligibility.ts";
import type {
  AnalyzeRequestPayload,
  EligibilityAnswer,
  LegalAidPacket,
  ProtectedGroupSubOption,
} from "./shared/types.ts";
import {
  analyzeLegalIntake,
  formatGeminiError,
  synthesizeSpeech,
  transcribeVoiceNote,
} from "./server/gemini.ts";
import { applyDomainGuardrails } from "./server/guardrails.ts";
import { generatePacketPdfBuffer } from "./server/pdf.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_NOTICE_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

const ALLOWED_AUDIO_MIMES = new Set([
  "audio/webm",
  "audio/mp4",
  "audio/m4a",
  "audio/x-m4a",
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/x-wav",
  "audio/ogg",
  "audio/aac",
  "audio/flac",
]);

const VALID_ANSWERS = new Set(["yes", "no", "unsure"]);
const VALID_SUB_OPTIONS = new Set<ProtectedGroupSubOption>([
  "disability",
  "custody",
  "workman",
  "trafficking",
  "disaster",
]);

function estimateBase64Bytes(base64: string): number {
  return Math.floor((base64.length * 3) / 4);
}

function sanitizeAnswer(val: unknown): EligibilityAnswer {
  return typeof val === "string" && VALID_ANSWERS.has(val) ? (val as EligibilityAnswer) : null;
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.disable("x-powered-by");
  app.use(express.json({ limit: "20mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.post("/api/transcribe", async (req, res) => {
    try {
      const body = (req.body && typeof req.body === "object" ? req.body : {}) as Record<
        string,
        unknown
      >;
      const audioBase64 = typeof body.audioBase64 === "string" ? body.audioBase64.trim() : "";
      const rawMime = typeof body.mimeType === "string" ? body.mimeType.trim() : "";
      const cleanMime = rawMime.split(";")[0].toLowerCase();

      if (!audioBase64 || !cleanMime) {
        res.status(400).json({ error: "Please provide a valid audio recording." });
        return;
      }
      if (!ALLOWED_AUDIO_MIMES.has(cleanMime)) {
        res.status(400).json({ error: "Unsupported audio format. Please record or upload MP3, WAV, M4A, OGG, or WebM." });
        return;
      }
      if (estimateBase64Bytes(audioBase64) > 10 * 1024 * 1024) {
        res.status(400).json({ error: "Audio recording is too large. Please keep recordings under 10 MB." });
        return;
      }

      const transcript = await transcribeVoiceNote(audioBase64, cleanMime);
      res.json({ transcript });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  app.post("/api/analyze", async (req, res) => {
    try {
      const body = (req.body && typeof req.body === "object" ? req.body : {}) as Record<
        string,
        unknown
      >;
      const text = typeof body.text === "string" ? body.text.slice(0, 8000).trim() : "";
      const voiceTranscript =
        typeof body.voiceTranscript === "string" ? body.voiceTranscript.slice(0, 8000).trim() : "";
      const preferredLanguage = body.preferredLanguage === "hi" ? "hi" : "en";

      const rawProfile = (body.profile && typeof body.profile === "object" ? body.profile : {}) as Record<
        string,
        unknown
      >;
      const profile = {
        fullName: typeof rawProfile.fullName === "string" ? rawProfile.fullName.slice(0, 120).trim() : "",
        districtState:
          typeof rawProfile.districtState === "string" ? rawProfile.districtState.slice(0, 120).trim() : "",
        phone: typeof rawProfile.phone === "string" ? rawProfile.phone.slice(0, 30).trim() : "",
      };

      const rawElig = (body.eligibility && typeof body.eligibility === "object"
        ? body.eligibility
        : {}) as Record<string, unknown>;
      const protectedSubOptions = Array.isArray(rawElig.protectedSubOptions)
        ? rawElig.protectedSubOptions.filter(
            (s): s is ProtectedGroupSubOption =>
              typeof s === "string" && VALID_SUB_OPTIONS.has(s as ProtectedGroupSubOption),
          )
        : [];

      const eligibilityResponses = {
        womanOrChild: sanitizeAnswer(rawElig.womanOrChild),
        scOrSt: sanitizeAnswer(rawElig.scOrSt),
        protectedGroup: sanitizeAnswer(rawElig.protectedGroup),
        protectedSubOptions,
        lowIncome: sanitizeAnswer(rawElig.lowIncome),
      };

      if (
        !eligibilityResponses.womanOrChild ||
        !eligibilityResponses.scOrSt ||
        !eligibilityResponses.protectedGroup ||
        !eligibilityResponses.lowIncome
      ) {
        res.status(400).json({ error: "Please answer all 4 Section 12 eligibility questions." });
        return;
      }

      const rawAttachments = Array.isArray(body.attachments) ? body.attachments : [];
      if (rawAttachments.length > 3) {
        res.status(400).json({ error: "You can attach up to 3 notice photos or PDF pages." });
        return;
      }

      const attachments: AnalyzeRequestPayload["attachments"] = [];
      for (const item of rawAttachments) {
        if (!item || typeof item !== "object") continue;
        const rec = item as Record<string, unknown>;
        const name = typeof rec.name === "string" ? rec.name.slice(0, 160).trim() : "notice";
        const mimeType = typeof rec.mimeType === "string" ? rec.mimeType.split(";")[0].trim().toLowerCase() : "";
        const base64Data = typeof rec.base64Data === "string" ? rec.base64Data.trim() : "";
        if (!base64Data || !ALLOWED_NOTICE_MIMES.has(mimeType)) {
          res.status(400).json({ error: "Only JPG, PNG, WebP images and PDF files are supported." });
          return;
        }
        if (estimateBase64Bytes(base64Data) > 6 * 1024 * 1024) {
          res.status(400).json({ error: `File "${name}" exceeds the 6 MB limit.` });
          return;
        }
        attachments.push({ name, mimeType, base64Data });
      }

      if (!text && !voiceTranscript && attachments.length === 0) {
        res.status(400).json({
          error: "Please write your matter, record a voice note, or attach a photo of your notice.",
        });
        return;
      }

      const payload: AnalyzeRequestPayload = {
        text,
        voiceTranscript,
        preferredLanguage,
        profile,
        eligibility: eligibilityResponses,
        attachments,
      };

      const eligibilityResult = evaluateSection12(eligibilityResponses);
      const baseChecklist = buildBaseChecklist(eligibilityResponses);

      const rawModelOutput = await analyzeLegalIntake(payload, eligibilityResult);
      const packet = applyDomainGuardrails({
        rawModelOutput,
        combinedUserInput: `${text}\n${voiceTranscript}`,
        eligibility: eligibilityResult,
        baseChecklist,
        hasAttachments: attachments.length > 0,
        providedDistrict: profile.districtState,
      });

      res.json({ packet });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  app.post("/api/tts", async (req, res) => {
    try {
      const body = (req.body && typeof req.body === "object" ? req.body : {}) as Record<
        string,
        unknown
      >;
      const text = typeof body.text === "string" ? body.text.trim() : "";
      const language = body.language === "hi" ? "hi" : "en";

      if (!text) {
        res.status(400).json({ error: "No text provided to read aloud." });
        return;
      }
      const trimmed = text.slice(0, 1400);
      const result = await synthesizeSpeech(trimmed, language);
      res.json(result);
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  app.post("/api/pdf", async (req, res) => {
    try {
      const body = (req.body && typeof req.body === "object" ? req.body : {}) as Record<
        string,
        unknown
      >;
      const language = body.language === "hi" ? "hi" : "en";
      const packet = body.packet as LegalAidPacket | undefined;

      if (
        !packet ||
        typeof packet !== "object" ||
        !packet.application ||
        typeof packet.application !== "object" ||
        !packet.eligibility ||
        typeof packet.eligibility !== "object" ||
        !Array.isArray(packet.checklist) ||
        !Array.isArray(packet.whatHappensNext)
      ) {
        res.status(400).json({ error: "Invalid application packet for PDF generation." });
        return;
      }

      const checkedIds = Array.isArray(body.checkedIds)
        ? body.checkedIds
            .filter((id): id is string => typeof id === "string" && id.length <= 120)
            .slice(0, 100)
        : [];

      const customDraft =
        typeof body.customDraft === "string" && body.customDraft.trim().length > 0
          ? body.customDraft.slice(0, 25000)
          : undefined;

      const pdfBuffer = await generatePacketPdfBuffer({
        packet,
        language,
        checkedIds,
        customDraft,
      });

      const filename =
        language === "hi" ? "nyaysetu-dlsa-aavedan.pdf" : "nyaysetu-dlsa-application.pdf";
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      res.setHeader("Content-Length", String(pdfBuffer.length));
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.send(pdfBuffer);
    } catch (err) {
      console.error("PDF generation failed:", err);
      res.status(500).json({ error: "Could not generate the PDF right now. Please try again." });
    }
  });

  app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err && typeof err === "object" && (err as Record<string, unknown>).type === "entity.too.large") {
      res.status(413).json({ error: "Uploaded files are too large. Please keep them under 18 MB total." });
      return;
    }
    next(err);
  });

  const distDir = path.resolve(__dirname, "dist");
  const distIndex = path.join(distDir, "index.html");
  const isProduction =
    process.env.NODE_ENV === "production" ||
    (process.env.npm_lifecycle_event === "start" && fs.existsSync(distIndex));

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(distIndex);
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`NyaySetu server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start NyaySetu server:", err);
  process.exit(1);
});
