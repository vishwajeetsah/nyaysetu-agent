import type { Language, LegalAidPacket } from "../../shared/types";

export function buildSpeechSummary(packet: LegalAidPacket, lang: Language): string {
  const parts: string[] = [];
  parts.push(`${packet.matterCategoryLabel[lang]}. ${packet.matterSubType[lang]}.`);
  parts.push(packet.eligibility.headline[lang] + ".");
  parts.push(packet.plainSummary[lang]);
  if (packet.urgencyLevel !== "standard" && packet.urgencyNote[lang]) {
    parts.push(packet.urgencyNote[lang]);
  }
  const nextHeading = lang === "hi" ? "आगे क्या करें:" : "What happens next:";
  parts.push(nextHeading);
  packet.whatHappensNext.slice(0, 5).forEach((step, idx) => {
    parts.push(`${idx + 1}. ${step.stepTitle[lang]}. ${step.detail[lang]}`);
  });
  return parts.join(" ").slice(0, 1380);
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to execCommand fallback for restricted iframes.
  }
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.className = "sr-only fixed opacity-0 pointer-events-none";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function getPdfFilename(lang: Language): string {
  return lang === "hi" ? "nyaysetu-dlsa-aavedan.pdf" : "nyaysetu-dlsa-application.pdf";
}

export async function downloadPacketPdf(params: {
  packet: LegalAidPacket;
  language: Language;
  checkedIds: string[];
  customDraft?: string;
}): Promise<{ ok: true } | { ok: false; error?: string }> {
  const res = await fetch("/api/pdf", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });

  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    return { ok: false, error: data.error };
  }

  const contentType = res.headers.get("content-type") || "";
  if (!contentType.includes("application/pdf")) {
    return { ok: false };
  }

  const blob = await res.blob();
  const pdfBlob = new Blob([blob], { type: "application/pdf" });
  const url = URL.createObjectURL(pdfBlob);
  const link = document.createElement("a");
  link.href = url;
  link.download = getPdfFilename(params.language);
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
  return { ok: true };
}
