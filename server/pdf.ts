import fs from "fs";
import path from "path";
import PDFDocument from "pdfkit";
import { fileURLToPath } from "url";
import type {
  ChecklistSection,
  Language,
  LegalAidPacket,
} from "../shared/types.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PAGE_WIDTH = 595.28; // A4 width in pt (210 mm)
const PAGE_HEIGHT = 841.89; // A4 height in pt (297 mm)
const MARGIN_X = 44; // ~15.5 mm
const MARGIN_TOP = 38; // ~13.4 mm
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2; // 507.28 pt
const FOOTER_RULE_Y = PAGE_HEIGHT - 42; // ~14.8 mm from bottom
const CONTENT_BOTTOM_Y = FOOTER_RULE_Y - 12; // safe cutoff above footer

const COLORS = {
  ink: "#1F140D",
  umber: "#4D3A2D",
  cocoa: "#635041",
  walnut: "#3E2719",
  gold: "#8C6520",
  rule: "#CFC3AF",
  ruleSoft: "#E0D6C6",
  tint: "#F6F2EA",
  white: "#FFFFFF",
  garnet: "#7A231A",
  garnetBg: "#FBF0EE",
  garnetRule: "#DFBDB8",
  ochre: "#6B490E",
  ochreBg: "#FBF5E8",
  ochreRule: "#E0CFA8",
  olive: "#214B34",
};

const FONT_KEYS = {
  enReg: "NotoEnReg",
  enBold: "NotoEnBold",
  enSerif: "NotoEnSerif",
  hiReg: "NotoHiReg",
  hiBold: "NotoHiBold",
  hiSerif: "NotoHiSerif",
} as const;

type FontRole = "regular" | "bold" | "serif";

function resolveFontPath(filename: string): string {
  const bundled = path.join(__dirname, "fonts", filename);
  if (fs.existsSync(bundled)) return bundled;
  const system = path.join("/usr/share/fonts/truetype/noto", filename);
  if (fs.existsSync(system)) return system;
  throw new Error(`Missing PDF font asset: ${filename}`);
}

const FONT_PATHS = {
  [FONT_KEYS.enReg]: resolveFontPath("NotoSans-Regular.ttf"),
  [FONT_KEYS.enBold]: resolveFontPath("NotoSans-Bold.ttf"),
  [FONT_KEYS.enSerif]: resolveFontPath("NotoSerif-Bold.ttf"),
  [FONT_KEYS.hiReg]: resolveFontPath("NotoSansDevanagari-Regular.ttf"),
  [FONT_KEYS.hiBold]: resolveFontPath("NotoSansDevanagari-Bold.ttf"),
  [FONT_KEYS.hiSerif]: resolveFontPath("NotoSerifDevanagari-Bold.ttf"),
};

function registerFonts(doc: PDFKit.PDFDocument): void {
  doc.registerFont(FONT_KEYS.enReg, FONT_PATHS[FONT_KEYS.enReg]);
  doc.registerFont(FONT_KEYS.enBold, FONT_PATHS[FONT_KEYS.enBold]);
  doc.registerFont(FONT_KEYS.enSerif, FONT_PATHS[FONT_KEYS.enSerif]);
  doc.registerFont(FONT_KEYS.hiReg, FONT_PATHS[FONT_KEYS.hiReg]);
  doc.registerFont(FONT_KEYS.hiBold, FONT_PATHS[FONT_KEYS.hiBold]);
  doc.registerFont(FONT_KEYS.hiSerif, FONT_PATHS[FONT_KEYS.hiSerif]);
}

// Replace control chars and unsupported symbols/emoji that could render as tofu boxes.
function sanitizeText(raw: string): string {
  return raw
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[\u{1F000}-\u{1FFFF}]/gu, "")
    .replace(/[\u{2600}-\u{27BF}]/gu, "");
}

function isDevanagariChar(ch: string): boolean {
  const code = ch.charCodeAt(0);
  return (
    (code >= 0x0900 && code <= 0x097f) ||
    (code >= 0xa8e0 && code <= 0xa8ff) ||
    code === 0x200c ||
    code === 0x200d
  );
}

interface TextRun {
  text: string;
  script: "hi" | "en";
  bracket: boolean;
}

function tokenizeMixedRuns(paragraph: string, highlightBrackets: boolean): TextRun[] {
  const chunks = highlightBrackets ? paragraph.split(/(\[[^\]]+\])/g) : [paragraph];
  const runs: TextRun[] = [];

  for (const chunk of chunks) {
    if (!chunk) continue;
    const isBracket = highlightBrackets && chunk.startsWith("[") && chunk.endsWith("]");
    let currentText = "";
    let currentScript: "hi" | "en" | null = null;

    for (const ch of chunk) {
      // Keep Devanagari glyphs + ZWNJ/ZWJ in NotoSansDevanagari; route Latin, digits,
      // rupee sign, punctuation, and middots to NotoSans (which includes all of them).
      const charScript: "hi" | "en" = isDevanagariChar(ch) ? "hi" : "en";
      if (ch === " " && currentScript !== null) {
        currentText += ch;
        continue;
      }
      if (currentScript === null) {
        currentScript = charScript;
        currentText = ch;
      } else if (charScript === currentScript) {
        currentText += ch;
      } else {
        runs.push({ text: currentText, script: currentScript, bracket: isBracket });
        currentScript = charScript;
        currentText = ch;
      }
    }

    if (currentText && currentScript !== null) {
      runs.push({ text: currentText, script: currentScript, bracket: isBracket });
    }
  }

  return runs;
}

function pickFont(script: "hi" | "en", role: FontRole): string {
  if (script === "hi") {
    if (role === "serif") return FONT_KEYS.hiSerif;
    if (role === "bold") return FONT_KEYS.hiBold;
    return FONT_KEYS.hiReg;
  }
  if (role === "serif") return FONT_KEYS.enSerif;
  if (role === "bold") return FONT_KEYS.enBold;
  return FONT_KEYS.enReg;
}

interface DrawTextOptions {
  size: number;
  role?: FontRole;
  color?: string;
  align?: "left" | "center" | "right";
  lineGap?: number;
  highlightBrackets?: boolean;
  paragraphGap?: number;
}

function createMeasureDoc(): PDFKit.PDFDocument {
  const m = new PDFDocument({
    size: [PAGE_WIDTH, 10000],
    margins: { top: 0, bottom: 0, left: 0, right: 0 },
    autoFirstPage: true,
    compress: false,
  });
  registerFonts(m);
  return m;
}

function measureRunsWidth(
  doc: PDFKit.PDFDocument,
  runs: TextRun[],
  size: number,
  role: FontRole,
): number {
  let total = 0;
  for (const run of runs) {
    const runRole: FontRole = run.bracket && role === "regular" ? "bold" : role;
    doc.font(pickFont(run.script, runRole)).fontSize(size);
    total += doc.widthOfString(run.text);
  }
  return total;
}

function renderSingleMixedLine(
  doc: PDFKit.PDFDocument,
  line: string,
  x: number,
  y: number,
  width: number,
  opts: DrawTextOptions,
): number {
  const {
    size,
    role = "regular",
    color = COLORS.ink,
    align = "left",
    lineGap = 1.6,
    highlightBrackets = false,
  } = opts;

  const runs = tokenizeMixedRuns(line, highlightBrackets);
  const lineW = align === "left" ? 0 : measureRunsWidth(doc, runs, size, role);
  const startX =
    align === "center"
      ? x + Math.max(0, (width - lineW) / 2)
      : align === "right"
        ? x + Math.max(0, width - lineW)
        : x;

  let cursorX = startX;
  let maxLineH = size * 1.15;
  for (const run of runs) {
    const runRole: FontRole = run.bracket && role === "regular" ? "bold" : role;
    const runColor = run.bracket ? COLORS.ochre : color;
    doc.font(pickFont(run.script, runRole)).fontSize(size).fillColor(runColor);
    maxLineH = Math.max(maxLineH, doc.currentLineHeight(false));
    doc.text(run.text, cursorX, y, { lineBreak: false });
    cursorX += doc.widthOfString(run.text);
  }

  return y + maxLineH + lineGap;
}

function wrapMixedLines(
  doc: PDFKit.PDFDocument,
  paragraph: string,
  maxWidth: number,
  size: number,
  role: FontRole,
  highlightBrackets: boolean,
): string[] {
  const words = paragraph.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    const w = measureRunsWidth(doc, tokenizeMixedRuns(candidate, highlightBrackets), size, role);
    if (w <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

function renderMixedParagraph(
  doc: PDFKit.PDFDocument,
  paragraph: string,
  x: number,
  y: number,
  width: number,
  opts: DrawTextOptions,
): number {
  const {
    size,
    role = "regular",
    color = COLORS.ink,
    align = "left",
    lineGap = 1.6,
    highlightBrackets = false,
  } = opts;

  if (!paragraph.trim()) {
    return y + size * 0.6;
  }

  // PDFKit's continued:true overlaps when align is center/right across mixed font runs,
  // so lay out centered/right-aligned lines manually using exact per-run glyph widths.
  if (align !== "left") {
    const lines = wrapMixedLines(doc, paragraph.trim(), width, size, role, highlightBrackets);
    let cy = y;
    for (const line of lines) {
      cy = renderSingleMixedLine(doc, line, x, cy, width, opts);
    }
    return cy - lineGap;
  }

  const runs = tokenizeMixedRuns(paragraph, highlightBrackets);
  doc.x = x;
  doc.y = y;

  for (let i = 0; i < runs.length; i++) {
    const run = runs[i];
    const isLast = i === runs.length - 1;
    const runRole: FontRole = run.bracket && role === "regular" ? "bold" : role;
    const runColor = run.bracket ? COLORS.ochre : color;
    const fontName = pickFont(run.script, runRole);

    doc.font(fontName).fontSize(size).fillColor(runColor);
    const textOpts: PDFKit.Mixins.TextOptions = {
      width,
      align: "left",
      lineGap,
      continued: !isLast,
    };

    if (i === 0) {
      doc.text(run.text, x, y, textOpts);
    } else {
      doc.text(run.text, textOpts);
    }
  }

  return Math.max(y + size, doc.y - lineGap);
}

function drawMixedText(
  doc: PDFKit.PDFDocument,
  rawText: string,
  x: number,
  y: number,
  width: number,
  opts: DrawTextOptions,
): number {
  const clean = sanitizeText(rawText);
  const paragraphs = clean.split("\n");
  const pGap = opts.paragraphGap ?? 3;
  let cursorY = y;

  for (let i = 0; i < paragraphs.length; i++) {
    cursorY = renderMixedParagraph(doc, paragraphs[i], x, cursorY, width, opts);
    if (i < paragraphs.length - 1 && paragraphs[i].trim()) {
      cursorY += pGap;
    }
  }
  return cursorY;
}

function measureMixedText(
  measureDoc: PDFKit.PDFDocument,
  rawText: string,
  width: number,
  opts: DrawTextOptions,
): number {
  const endY = drawMixedText(measureDoc, rawText, 0, 0, width, opts);
  return Math.max(opts.size + 2, endY);
}

const PDF_LABELS = {
  en: {
    title: "Application for Free Legal Aid",
    subtitle: "Under Section 12, Legal Services Authorities Act, 1987",
    to: "To,",
    secretary: "The Secretary,",
    dlsa: "District Legal Services Authority (DLSA),",
    districtMissing: "[District, State — not provided]",
    photoTop: "Affix recent",
    photoBottom: "passport photo",
    subject: "Subject",
    category: "Matter category",
    eligibility: "Eligibility ground",
    verifyDlsa: "To be verified by DLSA Front Office",
    notProvided: "[Not provided]",
    factsHeading: "Brief facts (as stated by applicant)",
    reliefHeading: "Assistance requested",
    declaration:
      "Declaration: I verify that the facts stated above are true to the best of my knowledge and belief, and I have not knowingly omitted or misrepresented any fact.",
    date: "Date:",
    dateMissing: "[Date of submission]",
    place: "Place:",
    placeMissing: "[City / Town]",
    signature: "Signature / Thumb impression of applicant",
    chequeBanner: "Criminal matter — Section 138 NI Act",
    urgentBanner: "Urgent attention needed",
    timeBanner: "Time-sensitive statutory deadline",
    editedTag: "Edited draft — prepared from user-reviewed text",
    checklistTitle: "Document Checklist",
    checklistIntro:
      "Carry photocopies of the documents below. Keep original documents safe with you to show only if requested for verification.",
    checklistProgress: (done: number, total: number) => `${done} of ${total} marked ready`,
    sections: {
      identity: "Identity & photographs",
      eligibility: "Section 12 eligibility proof",
      case: "Documents for your matter",
    } as Record<ChecklistSection, string>,
    required: "Required",
    ifAvailable: "If available",
    checklistTip:
      "Note: Do not delay visiting the DLSA if one document is missing. Inform the Front Office—they will note what to bring next.",
    nextTitle: "What Happens Next",
    nextIntro: "Follow these steps in order after reviewing, filling any blanks, and signing your application.",
    cautionsTitle: "Keep in mind",
    missingTitle: "Blanks to fill before submitting",
    footerPrefix: "NyaySetu  ·  Draft for verification  ·  Free Helpline: ",
    footerHighlight: "NALSA 15100",
    footerSuffix: "  ·  nalsa.gov.in",
    pageOf: (n: number, total: number) => `Page ${n} of ${total}`,
    docTitle: "NyaySetu — DLSA Free Legal Aid Application",
  },
  hi: {
    title: "निःशुल्क विधिक सहायता हेतु आवेदन",
    subtitle: "धारा 12, विधिक सेवा प्राधिकरण अधिनियम, 1987 के अंतर्गत",
    to: "सेवा में,",
    secretary: "सचिव,",
    dlsa: "ज़िला विधिक सेवा प्राधिकरण (DLSA),",
    districtMissing: "[ज़िला, राज्य — उल्लिखित नहीं]",
    photoTop: "हालिया पासपोर्ट",
    photoBottom: "फोटो चिपकाएं",
    subject: "विषय",
    category: "मामले की श्रेणी",
    eligibility: "पात्रता का आधार",
    verifyDlsa: "DLSA फ्रंट ऑफिस द्वारा सत्यापित किया जाएगा",
    notProvided: "[उल्लिखित नहीं]",
    factsHeading: "संक्षिप्त तथ्य (आवेदक द्वारा बताए गए)",
    reliefHeading: "अपेक्षित सहायता",
    declaration:
      "घोषणा: मैं सत्यापित करता/करती हूँ कि ऊपर लिखे तथ्य मेरी जानकारी और विश्वास के अनुसार सत्य हैं और मैंने जानबूझकर कोई तथ्य नहीं छिपाया है।",
    date: "दिनांक:",
    dateMissing: "[जमा करने की तारीख]",
    place: "स्थान:",
    placeMissing: "[शहर / कस्बा]",
    signature: "आवेदक के हस्ताक्षर / अंगूठे का निशान",
    chequeBanner: "आपराधिक मामला — धारा 138 NI अधिनियम",
    urgentBanner: "तत्काल ध्यान आवश्यक",
    timeBanner: "सीमित कानूनी समय-सीमा",
    editedTag: "संपादित मसौदा — आवेदक द्वारा समीक्षित पाठ",
    checklistTitle: "दस्तावेज़ सूची (Checklist)",
    checklistIntro:
      "नीचे दिए गए दस्तावेज़ों की फोटोकॉपी साथ लें। मूल दस्तावेज़ सुरक्षित रखें और केवल सत्यापन के लिए मांगे जाने पर दिखाएं।",
    checklistProgress: (done: number, total: number) => `${total} में से ${done} तैयार चिह्नित`,
    sections: {
      identity: "पहचान और फोटो",
      eligibility: "धारा 12 पात्रता प्रमाण",
      case: "मामले से जुड़े दस्तावेज़",
    } as Record<ChecklistSection, string>,
    required: "आवश्यक",
    ifAvailable: "यदि उपलब्ध हो",
    checklistTip:
      "नोट: एक-आध दस्तावेज़ न होने पर DLSA जाने में देरी न करें। फ्रंट ऑफिस में बताएं—वे मार्गदर्शित करेंगे कि आगे क्या लाना है।",
    nextTitle: "आगे क्या होगा",
    nextIntro: "मसौदा पढ़ने, खाली स्थान भरने और हस्ताक्षर करने के बाद इन चरणों का पालन करें।",
    cautionsTitle: "ध्यान रखने योग्य बातें",
    missingTitle: "जमा करने से पहले भरने योग्य खाली स्थान",
    footerPrefix: "न्यायसेतु  ·  सत्यापन हेतु मसौदा  ·  निःशुल्क हेल्पलाइन: ",
    footerHighlight: "NALSA 15100",
    footerSuffix: "  ·  nalsa.gov.in",
    pageOf: (n: number, total: number) => `पृष्ठ ${n} / ${total}`,
    docTitle: "NyaySetu — DLSA Aavedan",
  },
};

export interface GeneratePdfInput {
  packet: LegalAidPacket;
  language: Language;
  checkedIds: string[];
  customDraft?: string;
}

export function generatePacketPdfBuffer(input: GeneratePdfInput): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      const { packet, language, checkedIds, customDraft } = input;
      const labels = PDF_LABELS[language];
      const checkedSet = new Set(checkedIds);
      const isHi = language === "hi";
      const bodyGap = isHi ? 1.8 : 1.5;

      const doc = new PDFDocument({
        size: "A4",
        margins: { top: MARGIN_TOP, bottom: 48, left: MARGIN_X, right: MARGIN_X },
        bufferPages: true,
        autoFirstPage: true,
        info: {
          Title: labels.docTitle,
          Author: "NyaySetu",
          Subject: "Free Legal Aid Application — Section 12, Legal Services Authorities Act, 1987",
        },
      });
      registerFonts(doc);

      const measureDoc = createMeasureDoc();
      const chunks: Buffer[] = [];
      doc.on("data", (chunk: Buffer) => chunks.push(chunk));
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", reject);

      let y = MARGIN_TOP;

      const drawTopAccentRule = (primary: boolean) => {
        doc
          .save()
          .lineWidth(primary ? 1.5 : 0.8)
          .strokeColor(COLORS.gold)
          .moveTo(MARGIN_X, MARGIN_TOP - 8)
          .lineTo(PAGE_WIDTH - MARGIN_X, MARGIN_TOP - 8)
          .stroke();
        if (primary) {
          doc
            .lineWidth(0.5)
            .strokeColor(COLORS.rule)
            .moveTo(MARGIN_X, MARGIN_TOP - 5)
            .lineTo(PAGE_WIDTH - MARGIN_X, MARGIN_TOP - 5)
            .stroke();
        }
        doc.restore();
      };

      const startNewPage = (primaryRule = false) => {
        doc.addPage();
        drawTopAccentRule(primaryRule);
        y = MARGIN_TOP + 2;
      };

      const ensureSpace = (needed: number) => {
        if (y + needed > CONTENT_BOTTOM_Y) {
          startNewPage(false);
        }
      };

      const drawSectionHeading = (title: string, extraTop = 9, minBodyHeight = 32) => {
        const headingH = measureMixedText(measureDoc, title, CONTENT_WIDTH, {
          size: 9.8,
          role: "bold",
          lineGap: 1.5,
        });
        ensureSpace(extraTop + headingH + 10 + minBodyHeight);
        y += extraTop;
        y = drawMixedText(doc, title, MARGIN_X, y, CONTENT_WIDTH, {
          size: 9.8,
          role: "bold",
          color: COLORS.walnut,
          lineGap: 1.5,
        });
        y += 2;
        doc
          .save()
          .lineWidth(0.7)
          .strokeColor(COLORS.rule)
          .moveTo(MARGIN_X, y)
          .lineTo(PAGE_WIDTH - MARGIN_X, y)
          .stroke()
          .restore();
        y += 5;
      };

      const drawNoticeBox = (
        heading: string,
        body: string,
        tone: "garnet" | "ochre" | "tint",
      ) => {
        const padX = 9;
        const padY = 6;
        const innerW = CONTENT_WIDTH - padX * 2;
        const hTitle = heading
          ? measureMixedText(measureDoc, heading, innerW, {
              size: 8.6,
              role: "bold",
              lineGap: 1.5,
            })
          : 0;
        const hBody = body
          ? measureMixedText(measureDoc, body, innerW, {
              size: 8.1,
              role: "regular",
              lineGap: bodyGap,
            })
          : 0;
        const gap = heading && body ? 2.5 : 0;
        const boxH = padY * 2 + hTitle + gap + hBody;

        ensureSpace(boxH + 8);
        const bg =
          tone === "garnet" ? COLORS.garnetBg : tone === "ochre" ? COLORS.ochreBg : COLORS.tint;
        const border =
          tone === "garnet"
            ? COLORS.garnetRule
            : tone === "ochre"
              ? COLORS.ochreRule
              : COLORS.rule;
        const fg =
          tone === "garnet" ? COLORS.garnet : tone === "ochre" ? COLORS.ochre : COLORS.umber;

        doc
          .save()
          .lineWidth(0.6)
          .roundedRect(MARGIN_X, y, CONTENT_WIDTH, boxH, 3)
          .fillAndStroke(bg, border)
          .restore();

        let cy = y + padY;
        if (heading) {
          cy = drawMixedText(doc, heading, MARGIN_X + padX, cy, innerW, {
            size: 8.6,
            role: "bold",
            color: fg,
            lineGap: 1.5,
          });
          cy += gap;
        }
        if (body) {
          drawMixedText(doc, body, MARGIN_X + padX, cy, innerW, {
            size: 8.1,
            role: "regular",
            color: fg,
            lineGap: bodyGap,
          });
        }
        y += boxH + 5;
      };

      // ================= PAGE 1: APPLICATION =================
      drawTopAccentRule(true);

      const isCriminal = packet.matterCategory === "Criminal";
      const clauseCodes = packet.eligibility.matchedClauses.map((c) => c.code).join(", ");

      y += 2;
      y = drawMixedText(doc, labels.title, MARGIN_X, y, CONTENT_WIDTH, {
        size: isHi ? 14.5 : 16,
        role: "serif",
        color: COLORS.ink,
        align: "center",
        lineGap: 1.5,
      });
      y += 1.5;
      y = drawMixedText(doc, labels.subtitle, MARGIN_X, y, CONTENT_WIDTH, {
        size: 8.6,
        role: "regular",
        color: COLORS.umber,
        align: "center",
        lineGap: 1.5,
      });
      y += 1.5;
      const metaLine = [
        packet.matterCategoryLabel[language],
        packet.matterSubType[language],
        clauseCodes || null,
      ]
        .filter(Boolean)
        .join("  ·  ");
      y = drawMixedText(doc, metaLine, MARGIN_X, y, CONTENT_WIDTH, {
        size: 8.1,
        role: "bold",
        color: isCriminal ? COLORS.garnet : COLORS.gold,
        align: "center",
        lineGap: 1.5,
      });
      y += 6;

      doc
        .save()
        .lineWidth(0.75)
        .strokeColor(COLORS.rule)
        .moveTo(MARGIN_X, y)
        .lineTo(PAGE_WIDTH - MARGIN_X, y)
        .stroke()
        .restore();
      y += 9;

      const hasEditedDraft = typeof customDraft === "string" && customDraft.trim().length > 0;

      if (hasEditedDraft) {
        y = drawMixedText(doc, labels.editedTag, MARGIN_X, y, CONTENT_WIDTH, {
          size: 8,
          role: "bold",
          color: COLORS.cocoa,
        });
        y += 8;

        const cleanLines = sanitizeText(customDraft.trim()).split("\n");
        for (const line of cleanLines) {
          if (!line.trim()) {
            y += 7;
            if (y > CONTENT_BOTTOM_Y) startNewPage(false);
            continue;
          }
          const lineH = measureMixedText(measureDoc, line, CONTENT_WIDTH, {
            size: 9.6,
            role: "regular",
            lineGap: bodyGap + 0.8,
            highlightBrackets: true,
          });
          ensureSpace(lineH + 2);
          y = drawMixedText(doc, line, MARGIN_X, y, CONTENT_WIDTH, {
            size: 9.6,
            role: "regular",
            color: COLORS.ink,
            lineGap: bodyGap + 0.8,
            highlightBrackets: true,
          });
          y += 2;
        }
      } else {
        // Addressee block (left) + Passport photo frame (right)
        const photoW = 60;
        const photoH = 66;
        const photoX = PAGE_WIDTH - MARGIN_X - photoW;
        const photoY = y;
        const addrW = CONTENT_WIDTH - photoW - 16;

        let addrY = y;
        const addrLines: Array<{ text: string; role: FontRole; bracket?: boolean }> = [
          { text: labels.to, role: "regular" },
          { text: labels.secretary, role: "bold" },
          { text: labels.dlsa, role: "regular" },
          {
            text: packet.application.addressedDistrict.trim() || labels.districtMissing,
            role: "regular",
            bracket: true,
          },
        ];
        for (const item of addrLines) {
          addrY = drawMixedText(doc, item.text, MARGIN_X, addrY, addrW, {
            size: 8.9,
            role: item.role,
            color: COLORS.ink,
            lineGap: 1.5,
            highlightBrackets: item.bracket,
          });
          addrY += 1;
        }

        doc
          .save()
          .lineWidth(0.7)
          .dash(3, { space: 2.5 })
          .strokeColor(COLORS.rule)
          .rect(photoX, photoY, photoW, photoH)
          .stroke()
          .undash()
          .restore();

        const photoTextY = photoY + photoH / 2 - 9;
        drawMixedText(doc, labels.photoTop, photoX + 3, photoTextY, photoW - 6, {
          size: 7.0,
          color: COLORS.cocoa,
          align: "center",
          lineGap: 1.2,
        });
        drawMixedText(doc, labels.photoBottom, photoX + 3, photoTextY + 9.5, photoW - 6, {
          size: 7.0,
          color: COLORS.cocoa,
          align: "center",
          lineGap: 1.2,
        });

        y = Math.max(addrY, photoY + photoH) + 8;

        // Particulars table (aligned 33% / 67%)
        const col1W = 166;
        const col2W = CONTENT_WIDTH - col1W;
        const cellPadX = 7;
        const cellPadY = 3.6;

        interface TableRow {
          label: string;
          value: string;
          valueColor?: string;
          valueRole?: FontRole;
          highlightBrackets?: boolean;
        }

        const rows: TableRow[] = [
          {
            label: labels.subject,
            value: packet.application.subject[language],
            valueRole: "bold",
            highlightBrackets: true,
          },
          {
            label: labels.category,
            value: `${packet.matterCategoryLabel[language]} — ${packet.matterSubType[language]}`,
            valueColor: isCriminal ? COLORS.garnet : COLORS.ink,
            valueRole: "bold",
          },
          {
            label: labels.eligibility,
            value: clauseCodes
              ? `${clauseCodes} (${packet.eligibility.matchedClauses.map((c) => c.label[language]).join("; ")})`
              : labels.verifyDlsa,
            valueColor: clauseCodes ? COLORS.olive : COLORS.umber,
          },
          ...packet.application.applicantFields.map((f) => ({
            label: f.label[language],
            value: f.isMissing || !f.value.trim() ? labels.notProvided : f.value.trim(),
            highlightBrackets: true,
          })),
        ];

        for (let i = 0; i < rows.length; i++) {
          const row = rows[i];
          const h1 = measureMixedText(measureDoc, row.label, col1W - cellPadX * 2, {
            size: 8.0,
            role: "bold",
            lineGap: 1.5,
          });
          const h2 = measureMixedText(measureDoc, row.value, col2W - cellPadX * 2, {
            size: 8.4,
            role: row.valueRole ?? "regular",
            lineGap: bodyGap,
            highlightBrackets: row.highlightBrackets,
          });
          const rowH = Math.max(h1, h2) + cellPadY * 2;
          ensureSpace(rowH);

          // Draw tinted label cell and value cell with full crisp borders on every row
          // so subsequent row fills never paint over the previous row's bottom hairline.
          doc
            .save()
            .lineWidth(0.55)
            .rect(MARGIN_X, y, col1W, rowH)
            .fillAndStroke(COLORS.tint, COLORS.rule)
            .rect(MARGIN_X + col1W, y, col2W, rowH)
            .stroke(COLORS.rule)
            .restore();

          drawMixedText(doc, row.label, MARGIN_X + cellPadX, y + cellPadY, col1W - cellPadX * 2, {
            size: 8.0,
            role: "bold",
            color: COLORS.umber,
            lineGap: 1.5,
          });
          drawMixedText(
            doc,
            row.value,
            MARGIN_X + col1W + cellPadX,
            y + cellPadY,
            col2W - cellPadX * 2,
            {
              size: 8.4,
              role: row.valueRole ?? "regular",
              color: row.valueColor ?? COLORS.ink,
              lineGap: bodyGap,
              highlightBrackets: row.highlightBrackets,
            },
          );

          y += rowH;
        }

        // Urgency / Section 138 caution box
        const showCaution =
          packet.isChequeSection138 ||
          packet.urgencyLevel === "urgent" ||
          packet.urgencyLevel === "time_sensitive";
        if (showCaution && packet.urgencyNote[language]) {
          y += 6;
          const bannerTitle = packet.isChequeSection138
            ? labels.chequeBanner
            : packet.urgencyLevel === "urgent"
              ? labels.urgentBanner
              : labels.timeBanner;
          drawNoticeBox(
            bannerTitle,
            packet.urgencyNote[language],
            packet.isChequeSection138 || packet.urgencyLevel === "urgent" ? "garnet" : "ochre",
          );
        } else {
          y += 3;
        }

        // Brief facts
        if (packet.application.factsParagraphs.length > 0) {
          const numColW = 16;
          const bodyW = CONTENT_WIDTH - numColW;
          const firstFactH = measureMixedText(
            measureDoc,
            packet.application.factsParagraphs[0][language],
            bodyW,
            {
              size: 8.6,
              role: "regular",
              lineGap: bodyGap,
              highlightBrackets: true,
            },
          );
          drawSectionHeading(labels.factsHeading, 7, firstFactH + 4);

          for (let i = 0; i < packet.application.factsParagraphs.length; i++) {
            const para = packet.application.factsParagraphs[i][language];
            const itemH = measureMixedText(measureDoc, para, bodyW, {
              size: 8.6,
              role: "regular",
              lineGap: bodyGap,
              highlightBrackets: true,
            });
            ensureSpace(itemH + 4);

            drawMixedText(doc, `${i + 1}.`, MARGIN_X, y, numColW, {
              size: 8.6,
              role: "bold",
              color: COLORS.umber,
            });
            y = drawMixedText(doc, para, MARGIN_X + numColW, y, bodyW, {
              size: 8.6,
              role: "regular",
              color: COLORS.ink,
              lineGap: bodyGap,
              highlightBrackets: true,
            });
            y += 3;
          }
        }

        // Assistance requested
        if (packet.application.reliefRequested[language]) {
          const reliefText = packet.application.reliefRequested[language];
          const reliefH = measureMixedText(measureDoc, reliefText, CONTENT_WIDTH, {
            size: 8.6,
            role: "regular",
            lineGap: bodyGap,
            highlightBrackets: true,
          });
          drawSectionHeading(labels.reliefHeading, 7, reliefH + 4);
          y = drawMixedText(doc, reliefText, MARGIN_X, y, CONTENT_WIDTH, {
            size: 8.6,
            role: "regular",
            color: COLORS.ink,
            lineGap: bodyGap,
            highlightBrackets: true,
          });
        }

        // Declaration + Signature block (keep together)
        const declH = measureMixedText(measureDoc, labels.declaration, CONTENT_WIDTH, {
          size: 8.0,
          role: "regular",
          lineGap: bodyGap,
        });
        ensureSpace(declH + 54);

        y += 9;
        doc
          .save()
          .lineWidth(0.6)
          .strokeColor(COLORS.rule)
          .moveTo(MARGIN_X, y)
          .lineTo(PAGE_WIDTH - MARGIN_X, y)
          .stroke()
          .restore();
        y += 6;

        y = drawMixedText(doc, labels.declaration, MARGIN_X, y, CONTENT_WIDTH, {
          size: 8.0,
          role: "regular",
          color: COLORS.umber,
          lineGap: bodyGap,
        });

        const sigTop = y + 20;
        drawMixedText(
          doc,
          `${labels.date} ${labels.dateMissing}`,
          MARGIN_X,
          sigTop - 9,
          240,
          {
            size: 8.3,
            color: COLORS.ink,
            highlightBrackets: true,
          },
        );
        drawMixedText(
          doc,
          `${labels.place} ${labels.placeMissing}`,
          MARGIN_X,
          sigTop + 6,
          240,
          {
            size: 8.3,
            color: COLORS.ink,
            highlightBrackets: true,
          },
        );

        const sigLineW = 195;
        const sigX = PAGE_WIDTH - MARGIN_X - sigLineW;
        doc
          .save()
          .lineWidth(0.75)
          .strokeColor(COLORS.umber)
          .moveTo(sigX, sigTop + 13)
          .lineTo(sigX + sigLineW, sigTop + 13)
          .stroke()
          .restore();

        drawMixedText(doc, labels.signature, sigX, sigTop + 16, sigLineW, {
          size: 7.9,
          color: COLORS.umber,
          align: "center",
        });
      }

      // ================= PAGE BREAK: CHECKLIST & NEXT STEPS =================
      startNewPage(true);

      const doneCount = packet.checklist.filter((item) => checkedSet.has(item.id)).length;
      const totalCount = packet.checklist.length;

      const titleStartY = y;
      y = drawMixedText(doc, labels.checklistTitle, MARGIN_X, y, CONTENT_WIDTH - 150, {
        size: isHi ? 12.6 : 13,
        role: "serif",
        color: COLORS.ink,
      });
      if (totalCount > 0) {
        drawMixedText(
          doc,
          labels.checklistProgress(doneCount, totalCount),
          PAGE_WIDTH - MARGIN_X - 150,
          titleStartY + 3,
          150,
          {
            size: 8.0,
            role: "bold",
            color: COLORS.gold,
            align: "right",
          },
        );
      }
      y += 1.5;
      y = drawMixedText(doc, labels.checklistIntro, MARGIN_X, y, CONTENT_WIDTH, {
        size: 8.2,
        color: COLORS.umber,
        lineGap: bodyGap,
      });
      y += 5;

      const sectionsOrder: ChecklistSection[] = ["identity", "eligibility", "case"];
      const boxSize = 10;
      const checkColW = 18;
      const checkTextW = CONTENT_WIDTH - checkColW;

      for (const sectionKey of sectionsOrder) {
        const items = packet.checklist.filter((c) => c.section === sectionKey);
        if (items.length === 0) continue;

        const firstItem = items[0];
        const firstNote = firstItem.note[language]
          ? `${firstItem.priority === "required" ? labels.required : labels.ifAvailable}  ·  ${firstItem.note[language]}`
          : firstItem.priority === "required"
            ? labels.required
            : labels.ifAvailable;
        const firstItemH =
          measureMixedText(measureDoc, firstItem.title[language], checkTextW, {
            size: 8.6,
            role: "bold",
            lineGap: 1.4,
          }) +
          measureMixedText(measureDoc, firstNote, checkTextW, {
            size: 7.6,
            role: "regular",
            lineGap: 1.4,
          }) +
          8;

        ensureSpace(24 + firstItemH);
        y += 2;
        y = drawMixedText(doc, labels.sections[sectionKey], MARGIN_X, y, CONTENT_WIDTH, {
          size: 8.9,
          role: "bold",
          color: COLORS.walnut,
        });
        y += 2;
        doc
          .save()
          .lineWidth(0.7)
          .strokeColor(COLORS.rule)
          .moveTo(MARGIN_X, y)
          .lineTo(PAGE_WIDTH - MARGIN_X, y)
          .stroke()
          .restore();
        y += 3;

        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          const isChecked = checkedSet.has(item.id);
          const priorityLabel =
            item.priority === "required" ? labels.required : labels.ifAvailable;
          const noteLine = item.note[language]
            ? `${priorityLabel}  ·  ${item.note[language]}`
            : priorityLabel;

          const hTitle = measureMixedText(measureDoc, item.title[language], checkTextW, {
            size: 8.6,
            role: "bold",
            lineGap: 1.4,
          });
          const hNote = measureMixedText(measureDoc, noteLine, checkTextW, {
            size: 7.6,
            role: "regular",
            lineGap: 1.4,
          });
          const rowH = Math.max(boxSize + 2, hTitle + 1 + hNote) + 5.5;

          ensureSpace(rowH);

          const boxY = y + 2;
          doc.save();
          if (isChecked) {
            doc
              .lineWidth(0.7)
              .roundedRect(MARGIN_X, boxY, boxSize, boxSize, 1.5)
              .fillAndStroke(COLORS.walnut, COLORS.walnut);
            doc
              .lineWidth(1.25)
              .lineCap("round")
              .lineJoin("round")
              .strokeColor(COLORS.white)
              .moveTo(MARGIN_X + 2.3, boxY + 5.2)
              .lineTo(MARGIN_X + 4.3, boxY + 7.2)
              .lineTo(MARGIN_X + 7.7, boxY + 3.0)
              .stroke();
          } else {
            doc
              .lineWidth(0.85)
              .roundedRect(MARGIN_X, boxY, boxSize, boxSize, 1.5)
              .fillAndStroke(COLORS.white, COLORS.umber);
          }
          doc.restore();

          let cy = y + 1.5;
          cy = drawMixedText(doc, item.title[language], MARGIN_X + checkColW, cy, checkTextW, {
            size: 8.6,
            role: "bold",
            color: isChecked ? COLORS.cocoa : COLORS.ink,
            lineGap: 1.4,
          });
          cy += 1;
          drawMixedText(doc, noteLine, MARGIN_X + checkColW, cy, checkTextW, {
            size: 7.6,
            role: "regular",
            color: COLORS.cocoa,
            lineGap: 1.4,
          });

          y += rowH;
          if (i < items.length - 1) {
            doc
              .save()
              .lineWidth(0.45)
              .strokeColor(COLORS.ruleSoft)
              .moveTo(MARGIN_X + checkColW, y - 0.8)
              .lineTo(PAGE_WIDTH - MARGIN_X, y - 0.8)
              .stroke()
              .restore();
          }
        }
        y += 2;
      }

      y += 2;
      drawNoticeBox("", labels.checklistTip, "tint");

      // What Happens Next
      const stepNumW = 22;
      const stepBodyW = CONTENT_WIDTH - stepNumW;
      const firstStepH =
        packet.whatHappensNext.length > 0
          ? measureMixedText(measureDoc, packet.whatHappensNext[0].stepTitle[language], stepBodyW, {
              size: 8.8,
              role: "bold",
              lineGap: 1.4,
            }) +
            measureMixedText(measureDoc, packet.whatHappensNext[0].detail[language], stepBodyW, {
              size: 8.0,
              role: "regular",
              lineGap: bodyGap,
            }) +
            10
          : 20;
      ensureSpace(46 + firstStepH);
      y += 5;
      y = drawMixedText(doc, labels.nextTitle, MARGIN_X, y, CONTENT_WIDTH, {
        size: isHi ? 12.6 : 13,
        role: "serif",
        color: COLORS.ink,
      });
      y += 1.5;
      y = drawMixedText(doc, labels.nextIntro, MARGIN_X, y, CONTENT_WIDTH, {
        size: 8.2,
        color: COLORS.umber,
        lineGap: bodyGap,
      });
      y += 4;

      doc
        .save()
        .lineWidth(0.7)
        .strokeColor(COLORS.rule)
        .moveTo(MARGIN_X, y)
        .lineTo(PAGE_WIDTH - MARGIN_X, y)
        .stroke()
        .restore();
      y += 4.5;

      for (let i = 0; i < packet.whatHappensNext.length; i++) {
        const step = packet.whatHappensNext[i];
        const numText = `${String(i + 1).padStart(2, "0")}.`;
        const hTitle = measureMixedText(measureDoc, step.stepTitle[language], stepBodyW, {
          size: 8.8,
          role: "bold",
          lineGap: 1.4,
        });
        const hDetail = measureMixedText(measureDoc, step.detail[language], stepBodyW, {
          size: 8.0,
          role: "regular",
          lineGap: bodyGap,
        });
        const rowH = hTitle + 1.5 + hDetail + 6;
        ensureSpace(rowH);

        drawMixedText(doc, numText, MARGIN_X, y + 1, stepNumW, {
          size: 8.8,
          role: "bold",
          color: COLORS.gold,
        });

        let cy = y + 1;
        cy = drawMixedText(doc, step.stepTitle[language], MARGIN_X + stepNumW, cy, stepBodyW, {
          size: 8.8,
          role: "bold",
          color: COLORS.ink,
          lineGap: 1.4,
        });
        cy += 1.5;
        drawMixedText(doc, step.detail[language], MARGIN_X + stepNumW, cy, stepBodyW, {
          size: 8.0,
          role: "regular",
          color: COLORS.umber,
          lineGap: bodyGap,
        });

        y += rowH;
        if (i < packet.whatHappensNext.length - 1) {
          doc
            .save()
            .lineWidth(0.45)
            .strokeColor(COLORS.ruleSoft)
            .moveTo(MARGIN_X + stepNumW, y - 0.8)
            .lineTo(PAGE_WIDTH - MARGIN_X, y - 0.8)
            .stroke()
            .restore();
        }
      }

      // Cautions box
      if (packet.cautions.length > 0) {
        const padX = 10;
        const padY = 6;
        const innerW = CONTENT_WIDTH - padX * 2;
        const hHead = measureMixedText(measureDoc, labels.cautionsTitle, innerW, {
          size: 8.6,
          role: "bold",
        });
        const bulletW = 9;
        const itemHeights = packet.cautions.map((c) =>
          measureMixedText(measureDoc, c[language], innerW - bulletW, {
            size: 7.9,
            lineGap: 1.5,
          }),
        );
        const totalBulletsH =
          itemHeights.reduce((sum, h) => sum + h + 1.5, 0) - (itemHeights.length > 0 ? 1.5 : 0);
        const boxH = padY * 2 + hHead + 3 + totalBulletsH;
        ensureSpace(boxH + 10);
        y += 5;

        doc
          .save()
          .lineWidth(0.6)
          .roundedRect(MARGIN_X, y, CONTENT_WIDTH, boxH, 3)
          .fillAndStroke(COLORS.tint, COLORS.rule)
          .restore();

        let cy = y + padY;
        cy = drawMixedText(doc, labels.cautionsTitle, MARGIN_X + padX, cy, innerW, {
          size: 8.6,
          role: "bold",
          color: COLORS.walnut,
        });
        cy += 3;
        for (let i = 0; i < packet.cautions.length; i++) {
          doc
            .save()
            .fillColor(COLORS.gold)
            .circle(MARGIN_X + padX + 2.5, cy + 4, 1.4)
            .fill()
            .restore();
          cy = drawMixedText(
            doc,
            packet.cautions[i][language],
            MARGIN_X + padX + bulletW,
            cy,
            innerW - bulletW,
            {
              size: 7.9,
              color: COLORS.umber,
              lineGap: 1.5,
            },
          );
          cy += 1.5;
        }
        y += boxH + 5;
      }

      // Missing details reminder
      if (packet.missingDetails.length > 0 && !hasEditedDraft) {
        const missingList = packet.missingDetails.map((m) => m.field[language]).join("  ·  ");
        drawNoticeBox(labels.missingTitle, missingList, "ochre");
      }

      // ================= FOOTER ON EVERY PAGE (NALSA 15100) =================
      const range = doc.bufferedPageRange();
      const totalPages = range.count;

      for (let i = 0; i < totalPages; i++) {
        doc.switchToPage(range.start + i);
        const prevBottom = doc.page.margins.bottom;
        doc.page.margins.bottom = 0;

        doc
          .save()
          .lineWidth(0.6)
          .strokeColor(COLORS.rule)
          .moveTo(MARGIN_X, FOOTER_RULE_Y)
          .lineTo(PAGE_WIDTH - MARGIN_X, FOOTER_RULE_Y)
          .stroke()
          .restore();

        const footerY = FOOTER_RULE_Y + 6;
        const leftRuns = [
          ...tokenizeMixedRuns(labels.footerPrefix, false).map((r) => ({
            ...r,
            bold: false,
            color: COLORS.cocoa,
          })),
          {
            text: labels.footerHighlight,
            script: "en" as const,
            bracket: false,
            bold: true,
            color: COLORS.walnut,
          },
          ...tokenizeMixedRuns(labels.footerSuffix, false).map((r) => ({
            ...r,
            bold: false,
            color: COLORS.cocoa,
          })),
        ];

        for (let r = 0; r < leftRuns.length; r++) {
          const run = leftRuns[r];
          const isLast = r === leftRuns.length - 1;
          doc
            .font(pickFont(run.script, run.bold ? "bold" : "regular"))
            .fontSize(7.6)
            .fillColor(run.color);
          if (r === 0) {
            doc.text(run.text, MARGIN_X, footerY, {
              width: CONTENT_WIDTH - 90,
              lineBreak: false,
              continued: !isLast,
            });
          } else {
            doc.text(run.text, {
              lineBreak: false,
              continued: !isLast,
            });
          }
        }

        const pageLabel = labels.pageOf(i + 1, totalPages);
        const rightRuns = tokenizeMixedRuns(pageLabel, false);
        let rightWidth = 0;
        for (const run of rightRuns) {
          doc.font(pickFont(run.script, "regular")).fontSize(7.6);
          rightWidth += doc.widthOfString(run.text);
        }
        const rightX = PAGE_WIDTH - MARGIN_X - rightWidth;
        for (let r = 0; r < rightRuns.length; r++) {
          const run = rightRuns[r];
          const isLast = r === rightRuns.length - 1;
          doc.font(pickFont(run.script, "regular")).fontSize(7.6).fillColor(COLORS.cocoa);
          if (r === 0) {
            doc.text(run.text, rightX, footerY, { lineBreak: false, continued: !isLast });
          } else {
            doc.text(run.text, { lineBreak: false, continued: !isLast });
          }
        }

        doc.page.margins.bottom = prevBottom;
      }

      doc.flushPages();
      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}
