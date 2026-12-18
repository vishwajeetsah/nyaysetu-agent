import {
  ArrowRight,
  Camera,
  ChevronDown,
  ChevronUp,
  FileText,
  Mic,
  Square,
  Upload,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ApplicantProfile, NoticeAttachment } from "../../shared/types";
import type { UiCopy } from "../data/translations";
import {
  formatDuration,
  formatFileSize,
  prepareNoticeFile,
  readBlobAsBase64,
} from "../utils/media";

interface IntakeStepProps {
  copy: UiCopy;
  text: string;
  onChangeText: (value: string) => void;
  voiceTranscript: string;
  onChangeVoiceTranscript: (value: string) => void;
  attachments: NoticeAttachment[];
  onChangeAttachments: (next: NoticeAttachment[]) => void;
  profile: ApplicantProfile;
  onChangeProfile: (next: ApplicantProfile) => void;
  showReloadAttachmentHint: boolean;
  onContinue: () => void;
}

const ACCEPTED_NOTICE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

function pickRecorderMimeType(): string {
  if (typeof MediaRecorder === "undefined") return "";
  const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return "";
}

export function IntakeStep({
  copy,
  text,
  onChangeText,
  voiceTranscript,
  onChangeVoiceTranscript,
  attachments,
  onChangeAttachments,
  profile,
  onChangeProfile,
  showReloadAttachmentHint,
  onContinue,
}: IntakeStepProps) {
  const [isSampleActive, setIsSampleActive] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [audioLevels, setAudioLevels] = useState<number[]>([0.2, 0.3, 0.25, 0.35, 0.2, 0.28, 0.22]);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isProcessingFile, setIsProcessingFile] = useState(false);
  const [showOptional, setShowOptional] = useState(
    Boolean(profile.fullName || profile.districtState || profile.phone),
  );
  const [validationError, setValidationError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
      if (audioCtxRef.current) void audioCtxRef.current.close().catch(() => {});
    };
  }, []);

  useEffect(() => {
    return () => {
      if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
    };
  }, [audioPreviewUrl]);

  const stopMeter = () => {
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  const transcribeBlob = async (blob: Blob, mimeType: string) => {
    setVoiceError(null);
    setValidationError(null);
    setIsTranscribing(true);
    try {
      const audioBase64 = await readBlobAsBase64(blob);
      const res = await fetch("/api/transcribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audioBase64,
          mimeType: mimeType || blob.type || "audio/webm",
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        transcript?: string;
        error?: string;
      };
      if (!res.ok) {
        setVoiceError(data.error || copy.errors.generic);
        return;
      }
      const nextTranscript = (data.transcript || "").trim();
      if (!nextTranscript) {
        setVoiceError(copy.errors.transcribeEmpty);
        return;
      }
      onChangeVoiceTranscript(
        voiceTranscript.trim() ? `${voiceTranscript.trim()}\n${nextTranscript}` : nextTranscript,
      );
    } catch {
      setVoiceError(copy.errors.network);
    } finally {
      setIsTranscribing(false);
    }
  };

  const startRecording = async () => {
    setVoiceError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setVoiceError(copy.intake.micUnsupported);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = pickRecorderMimeType();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        const finalMime = recorder.mimeType || mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: finalMime });
        chunksRef.current = [];
        stopMeter();
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        setIsRecording(false);
        if (blob.size > 0) {
          if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
          setAudioPreviewUrl(URL.createObjectURL(blob));
          void transcribeBlob(blob, finalMime);
        }
      };

      // Live level bar sampling (compositor-only transform: scaleY)
      try {
        const ctx = new AudioContext();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          analyser.getByteFrequencyData(data);
          const bars = [1, 3, 5, 7, 9, 11, 13].map((idx) => {
            const v = (data[idx] || 0) / 255;
            return Math.max(0.18, Math.min(1, v * 1.4));
          });
          setAudioLevels(bars);
          rafRef.current = window.requestAnimationFrame(tick);
        };
        rafRef.current = window.requestAnimationFrame(tick);
      } catch {
        // Level meter is decorative feedback; recording proceeds without it.
      }

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setRecordSeconds(0);
      setIsRecording(true);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => {
          if (s >= 179) {
            recorder.stop();
            return 180;
          }
          return s + 1;
        });
      }, 1000);
    } catch {
      stopMeter();
      setVoiceError(copy.intake.micDenied);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
  };

  const handleAudioUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    if (audioInputRef.current) audioInputRef.current.value = "";
    if (file.size > 10 * 1024 * 1024) {
      setVoiceError(copy.intake.fileSizeError);
      return;
    }
    if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
    setAudioPreviewUrl(URL.createObjectURL(file));
    await transcribeBlob(file, file.type || "audio/mpeg");
  };

  const handleNoticeFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setFileError(null);
    setValidationError(null);

    const remaining = 3 - attachments.length;
    if (remaining <= 0) {
      setFileError(copy.intake.maxFilesError);
      return;
    }

    const picked = Array.from(files).slice(0, remaining);
    if (files.length > remaining) {
      setFileError(copy.intake.maxFilesError);
    }

    setIsProcessingFile(true);
    try {
      const added: NoticeAttachment[] = [];
      for (const file of picked) {
        if (!ACCEPTED_NOTICE_TYPES.has(file.type)) {
          setFileError(copy.intake.fileTypeError);
          continue;
        }
        if (file.size > 12 * 1024 * 1024) {
          setFileError(copy.intake.fileSizeError);
          continue;
        }
        const prepared = await prepareNoticeFile(file);
        if (prepared.sizeBytes > 6 * 1024 * 1024) {
          setFileError(copy.intake.fileSizeError);
          continue;
        }
        added.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          name: file.name || "notice.jpg",
          mimeType: prepared.mimeType,
          sizeBytes: prepared.sizeBytes,
          base64Data: prepared.base64Data,
          previewUrl: prepared.previewUrl,
        });
      }
      if (added.length > 0) {
        onChangeAttachments([...attachments, ...added]);
      }
    } catch {
      setFileError(copy.intake.fileTypeError);
    } finally {
      setIsProcessingFile(false);
      if (cameraInputRef.current) cameraInputRef.current.value = "";
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleContinueClick = () => {
    if (isRecording) {
      stopRecording();
      return;
    }
    if (!text.trim() && !voiceTranscript.trim() && attachments.length === 0) {
      setValidationError(copy.intake.emptyError);
      return;
    }
    setValidationError(null);
    onContinue();
  };

  const hasContent = Boolean(text.trim() || voiceTranscript.trim() || attachments.length > 0);

  return (
    <section
      aria-labelledby="intake-heading"
      className="bg-paper border border-rule rounded-2xl p-5 sm:p-8"
    >
      <h2 id="intake-heading" className="text-2xl sm:text-[28px] font-semibold text-espresso">
        {copy.intake.heading}
      </h2>
      <p className="text-sm sm:text-base text-umber mt-2 leading-relaxed max-w-2xl">
        {copy.intake.intro}
      </p>

      {/* Text input */}
      <div className="mt-6">
        <div className="flex items-baseline justify-between gap-4">
          <label htmlFor="matter-text" className="text-sm font-semibold text-espresso">
            {copy.intake.textLabel}
          </label>
          {text.trim().length > 0 && (
            <button
              type="button"
              onClick={() => {
                onChangeText("");
                setIsSampleActive(false);
              }}
              className="text-xs font-medium text-cocoa hover:text-espresso underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0"
            >
              {copy.intake.clearText}
            </button>
          )}
        </div>
        <textarea
          id="matter-text"
          rows={5}
          value={text}
          onChange={(e) => {
            onChangeText(e.target.value);
            if (isSampleActive) setIsSampleActive(false);
            if (validationError) setValidationError(null);
          }}
          placeholder={copy.intake.textPlaceholder}
          className="mt-2 w-full rounded-xl bg-ivory border border-rule px-4 py-3 text-base text-espresso placeholder:text-cocoa/70 leading-relaxed resize-y min-h-[132px] focus:border-gold focus:bg-paper transition-colors"
        />
        <p className="text-xs text-cocoa mt-1.5">
          {isSampleActive ? copy.intake.sampleNote : copy.intake.textHint}
        </p>

        {/* Editable example starters */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs text-cocoa mr-1">{copy.intake.trySampleLabel}:</span>
          {copy.samples.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => {
                onChangeText(sample.text);
                setIsSampleActive(true);
                setValidationError(null);
              }}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-parchment text-umber text-xs font-medium hover:bg-parchment-deep hover:text-espresso transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {sample.label}
            </button>
          ))}
        </div>
      </div>

      {/* Voice intake */}
      <div className="mt-7 pt-7 border-t border-rule-soft">
        <p className="text-sm font-semibold text-espresso">{copy.intake.voiceLabel}</p>
        <p className="text-xs text-cocoa mt-1">{copy.intake.voiceHint}</p>

        <div className="mt-3 flex flex-wrap items-center gap-3">
          {!isRecording ? (
            <button
              type="button"
              onClick={startRecording}
              disabled={isTranscribing}
              className="min-h-[44px] px-4 py-2.5 rounded-lg bg-parchment text-espresso font-medium text-sm inline-flex items-center justify-center gap-2 hover:bg-parchment-deep disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Mic className="w-4 h-4 text-walnut shrink-0" aria-hidden="true" />
              <span>{copy.intake.startRecording}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={stopRecording}
              className="min-h-[44px] px-4 py-2.5 rounded-lg bg-garnet text-ivory font-semibold text-sm inline-flex items-center justify-center gap-2 hover:opacity-95 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
            >
              <Square className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
              <span>{copy.intake.stopRecording}</span>
              <span className="tabular-nums ml-1">{formatDuration(recordSeconds)}</span>
            </button>
          )}

          {isRecording && (
            <div className="flex items-center gap-1 h-6 px-1" aria-label={copy.intake.recording}>
              {audioLevels.map((lvl, i) => {
                const scaleClass =
                  lvl > 0.8
                    ? "scale-y-100"
                    : lvl > 0.6
                      ? "scale-y-75"
                      : lvl > 0.4
                        ? "scale-y-50"
                        : lvl > 0.25
                          ? "scale-y-[0.35]"
                          : "scale-y-[0.2]";
                return (
                  <span
                    key={i}
                    className={`w-1 h-6 rounded-sm bg-gold transition-transform duration-100 ${scaleClass}`}
                  />
                );
              })}
            </div>
          )}

          {!isRecording && (
            <>
              <input
                ref={audioInputRef}
                type="file"
                accept="audio/*"
                className="sr-only"
                onChange={(e) => void handleAudioUpload(e.target.files)}
              />
              <button
                type="button"
                disabled={isTranscribing}
                onClick={() => audioInputRef.current?.click()}
                className="min-h-[44px] px-4 py-2.5 rounded-lg border border-rule text-umber font-medium text-sm inline-flex items-center justify-center gap-2 hover:border-walnut hover:text-espresso disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{copy.intake.uploadAudio}</span>
              </button>
            </>
          )}
        </div>

        {isTranscribing && (
          <div className="mt-3" role="status" aria-live="polite">
            <p className="text-xs font-medium text-gold-ink">{copy.intake.transcribing}</p>
            <div className="mt-1.5 h-0.5 w-full bg-parchment overflow-hidden">
              <div className="h-full w-full bg-gold nyay-progress-bar" />
            </div>
          </div>
        )}

        {voiceError && (
          <p role="alert" className="mt-3 text-xs font-medium text-garnet bg-garnet-bg px-3 py-2.5 rounded-lg">
            {voiceError}
          </p>
        )}

        {audioPreviewUrl && !isRecording && (
          <div className="mt-3">
            <audio controls src={audioPreviewUrl} className="w-full h-10" />
          </div>
        )}

        {voiceTranscript.length > 0 && (
          <div className="mt-4">
            <div className="flex items-baseline justify-between gap-4">
              <label htmlFor="voice-transcript" className="text-xs font-semibold text-espresso">
                {copy.intake.transcriptLabel}
              </label>
              <button
                type="button"
                onClick={() => {
                  onChangeVoiceTranscript("");
                  if (audioPreviewUrl) {
                    URL.revokeObjectURL(audioPreviewUrl);
                    setAudioPreviewUrl(null);
                  }
                }}
                className="text-xs text-cocoa hover:text-espresso underline underline-offset-4 cursor-pointer"
              >
                {copy.intake.clearTranscript}
              </button>
            </div>
            <textarea
              id="voice-transcript"
              rows={3}
              value={voiceTranscript}
              onChange={(e) => onChangeVoiceTranscript(e.target.value)}
              className="mt-1.5 w-full rounded-xl bg-parchment/70 px-3.5 py-2.5 text-sm text-espresso leading-relaxed resize-y focus:bg-ivory"
            />
            <p className="text-xs text-cocoa mt-1">{copy.intake.transcriptHint}</p>
          </div>
        )}
      </div>

      {/* Notice photo / PDF upload */}
      <div className="mt-7 pt-7 border-t border-rule-soft">
        <p className="text-sm font-semibold text-espresso">{copy.intake.noticeLabel}</p>
        <p className="text-xs text-cocoa mt-1">{copy.intake.noticeHint}</p>

        {showReloadAttachmentHint && attachments.length === 0 && (
          <p className="mt-2 text-xs text-ochre bg-ochre-bg px-3 py-2 rounded-lg">
            {copy.packet.attachmentReloadNote}
          </p>
        )}

        <input
          ref={cameraInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          capture="environment"
          className="sr-only"
          onChange={(e) => void handleNoticeFiles(e.target.files)}
        />
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          multiple
          className="sr-only"
          onChange={(e) => void handleNoticeFiles(e.target.files)}
        />

        <div className="mt-3 flex flex-wrap gap-3">
          <button
            type="button"
            disabled={attachments.length >= 3 || isProcessingFile}
            onClick={() => cameraInputRef.current?.click()}
            className="min-h-[44px] px-4 py-2.5 rounded-lg bg-parchment text-espresso font-medium text-sm inline-flex items-center justify-center gap-2 hover:bg-parchment-deep disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Camera className="w-4 h-4 text-walnut shrink-0" aria-hidden="true" />
            <span>{copy.intake.takePhoto}</span>
          </button>
          <button
            type="button"
            disabled={attachments.length >= 3 || isProcessingFile}
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[44px] px-4 py-2.5 rounded-lg border border-rule text-umber font-medium text-sm inline-flex items-center justify-center gap-2 hover:border-walnut hover:text-espresso disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{copy.intake.uploadNotice}</span>
          </button>
        </div>

        {isProcessingFile && (
          <p className="mt-2 text-xs text-gold-ink">{copy.intake.processingFile}</p>
        )}

        {fileError && (
          <p role="alert" className="mt-3 text-xs font-medium text-garnet bg-garnet-bg px-3 py-2.5 rounded-lg">
            {fileError}
          </p>
        )}

        {attachments.length > 0 && (
          <ul className="mt-4 divide-y divide-rule-soft">
            {attachments.map((file) => (
              <li key={file.id} className="py-3 flex items-center gap-3">
                {file.previewUrl ? (
                  <img
                    src={file.previewUrl}
                    alt={file.name}
                    className="w-12 h-14 object-cover rounded-md bg-parchment shrink-0"
                  />
                ) : (
                  <div className="w-12 h-14 rounded-md bg-parchment flex items-center justify-center text-walnut shrink-0">
                    <FileText className="w-5 h-5" aria-hidden="true" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-espresso truncate">{file.name}</p>
                  <p className="text-xs text-cocoa tabular-nums">
                    {file.mimeType === "application/pdf" ? "PDF" : "Image"} · {formatFileSize(file.sizeBytes)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onChangeAttachments(attachments.filter((a) => a.id !== file.id))}
                  aria-label={`${copy.intake.removeFile}: ${file.name}`}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-cocoa hover:text-espresso hover:bg-parchment transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Optional name & district */}
      <div className="mt-7 pt-6 border-t border-rule-soft">
        <button
          type="button"
          onClick={() => setShowOptional((prev) => !prev)}
          aria-expanded={showOptional}
          className="w-full min-h-[44px] flex items-center justify-between gap-4 text-left text-sm font-semibold text-espresso hover:text-walnut cursor-pointer"
        >
          <span>{copy.intake.optionalToggle}</span>
          {showOptional ? (
            <ChevronUp className="w-4 h-4 text-cocoa shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-4 h-4 text-cocoa shrink-0" aria-hidden="true" />
          )}
        </button>

        {showOptional && (
          <div className="mt-3">
            <p className="text-xs text-cocoa mb-4">{copy.intake.optionalHint}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="applicant-name" className="block text-xs font-medium text-umber">
                  {copy.intake.nameLabel}
                </label>
                <input
                  id="applicant-name"
                  type="text"
                  value={profile.fullName}
                  onChange={(e) => onChangeProfile({ ...profile, fullName: e.target.value })}
                  placeholder={copy.intake.namePlaceholder}
                  className="mt-1.5 w-full min-h-[44px] rounded-lg bg-ivory border border-rule px-3.5 py-2 text-sm text-espresso placeholder:text-cocoa/70 focus:border-gold focus:bg-paper"
                />
              </div>
              <div>
                <label htmlFor="applicant-district" className="block text-xs font-medium text-umber">
                  {copy.intake.districtLabel}
                </label>
                <input
                  id="applicant-district"
                  type="text"
                  value={profile.districtState}
                  onChange={(e) => onChangeProfile({ ...profile, districtState: e.target.value })}
                  placeholder={copy.intake.districtPlaceholder}
                  className="mt-1.5 w-full min-h-[44px] rounded-lg bg-ivory border border-rule px-3.5 py-2 text-sm text-espresso placeholder:text-cocoa/70 focus:border-gold focus:bg-paper"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="applicant-phone" className="block text-xs font-medium text-umber">
                  {copy.intake.phoneLabel}
                </label>
                <input
                  id="applicant-phone"
                  type="tel"
                  value={profile.phone}
                  onChange={(e) => onChangeProfile({ ...profile, phone: e.target.value })}
                  placeholder={copy.intake.phonePlaceholder}
                  className="mt-1.5 w-full sm:max-w-xs min-h-[44px] rounded-lg bg-ivory border border-rule px-3.5 py-2 text-sm text-espresso tabular-nums placeholder:text-cocoa/70 focus:border-gold focus:bg-paper"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Action */}
      {validationError && (
        <p role="alert" className="mt-5 text-sm font-medium text-garnet bg-garnet-bg px-4 py-3 rounded-lg">
          {validationError}
        </p>
      )}

      <div className="mt-7 pt-6 border-t border-rule flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <p className="text-xs text-cocoa max-w-md leading-relaxed">{copy.intake.privacyLine}</p>
        <button
          type="button"
          onClick={handleContinueClick}
          disabled={isTranscribing || isProcessingFile}
          className={`w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl font-semibold text-sm inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-60 ${
            hasContent
              ? "bg-walnut text-ivory hover:bg-walnut-hover"
              : "bg-walnut/85 text-ivory hover:bg-walnut"
          }`}
        >
          <span>{copy.intake.continueBtn}</span>
          <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
