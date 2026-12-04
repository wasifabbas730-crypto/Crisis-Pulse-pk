"use client";

import React, { useRef, useState } from "react";
import {
  Camera,
  Loader2,
  Mic,
  MicOff,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { SamplePrompt } from "@/types/crisis";

interface IntakePanelProps {
  samplePrompts: SamplePrompt[];
  isRunning: boolean;
  onSubmitReport: (payload: {
    text: string;
    imageBase64?: string;
    imageMimeType?: string;
  }) => void;
}

interface SpeechRecognitionEventLike {
  results: {
    [index: number]: {
      [index: number]: { transcript: string };
    };
    length: number;
  };
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function generateSamplePhotoBase64(
  kind: "flooded_street" | "downed_line" | "heat_shelter"
): string {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 360;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  if (kind === "flooded_street") {
    ctx.fillStyle = "#cbd5e1";
    ctx.fillRect(0, 0, 640, 180);
    ctx.fillStyle = "#3b82f6";
    ctx.fillRect(0, 180, 640, 180);
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(40, 110, 180, 90);
    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 22px sans-serif";
    ctx.fillText("MONSOON FLOODING - 3 FT WATER", 24, 42);
    ctx.font = "16px sans-serif";
    ctx.fillText("Nursery Flyover, Shahrah-e-Faisal, Karachi", 24, 72);
  } else if (kind === "downed_line") {
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(0, 0, 640, 360);
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(60, 40);
    ctx.lineTo(320, 290);
    ctx.stroke();
    ctx.fillStyle = "#fef08a";
    ctx.font = "bold 22px sans-serif";
    ctx.fillText("DOWNED 11KV LINE + SPARKING", 24, 46);
    ctx.font = "16px sans-serif";
    ctx.fillText("Liberty Roundabout, Gulberg III, Lahore", 24, 76);
  } else {
    ctx.fillStyle = "#fef3c7";
    ctx.fillRect(0, 0, 640, 360);
    ctx.fillStyle = "#dc2626";
    ctx.font = "bold 22px sans-serif";
    ctx.fillText("INDOOR TEMP: 42°C - AC FAILED", 24, 52);
    ctx.fillStyle = "#78350f";
    ctx.font = "16px sans-serif";
    ctx.fillText("Jinnah Ave, Blue Area, Islamabad · 4 seniors inside", 24, 84);
  }

  const dataUrl = canvas.toDataURL("image/png");
  return dataUrl.split(",")[1] || "";
}

export default function IntakePanel({
  samplePrompts,
  isRunning,
  onSubmitReport,
}: IntakePanelProps) {
  const [text, setText] = useState("");
  const [imageBase64, setImageBase64] = useState<string | undefined>();
  const [imageMimeType, setImageMimeType] = useState<string | undefined>();
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | undefined>();
  const [isListening, setIsListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const [meta, base64] = result.split(",");
      const mimeMatch = meta?.match(/data:(.*?);base64/);
      setImageBase64(base64);
      setImageMimeType(mimeMatch?.[1] || file.type || "image/jpeg");
      setImagePreviewUrl(result);
    };
    reader.readAsDataURL(file);
  };

  const handleSampleClick = (sample: SamplePrompt) => {
    setText(sample.text);
    if (sample.samplePhotoType) {
      const b64 = generateSamplePhotoBase64(sample.samplePhotoType);
      if (b64) {
        setImageBase64(b64);
        setImageMimeType("image/png");
        setImagePreviewUrl(`data:image/png;base64,${b64}`);
      }
    } else {
      clearImage();
    }
  };

  const clearImage = () => {
    setImageBase64(undefined);
    setImageMimeType(undefined);
    setImagePreviewUrl(undefined);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const toggleVoice = () => {
    setVoiceNotice(null);
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceNotice(
        "Voice-to-text requires Chrome or Edge. You can type or click a sample scenario below."
      );
      return;
    }

    const recognition = new SpeechRec();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || "";
      if (transcript) {
        setText((prev) => (prev ? `${prev.trim()} ${transcript}` : transcript));
      }
    };
    recognition.onerror = () => {
      setIsListening(false);
      setVoiceNotice("Could not access microphone — check browser mic permission.");
    };
    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    setIsListening(true);
    recognition.start();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || isRunning) return;
    onSubmitReport({ text: text.trim(), imageBase64, imageMimeType });
  };

  return (
    <section className="rounded-xl border border-civic-border bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-civic-ink">
            1. Report Situation or Paste Message
          </h2>
          <p className="text-xs text-civic-muted">
            Drop messy text, speak into mic, or attach a street photo.
          </p>
        </div>
      </div>

      {/* Quick 1-click Scenarios */}
      <div className="mb-3">
        <div className="mb-1.5 flex items-center gap-1 text-[11px] font-medium text-civic-muted">
          <Sparkles className="h-3 w-3 text-civic-cobalt" />
          <span>Try a realistic 1-click scenario:</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {samplePrompts.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => handleSampleClick(sample)}
              className="rounded-lg border border-civic-border bg-civic-canvas px-2.5 py-1.5 text-left text-xs transition-colors hover:border-civic-cobalt/50 hover:bg-blue-50/50"
            >
              <span className="font-medium text-civic-ink">{sample.label}</span>
              <span className="ml-1.5 rounded bg-white px-1.5 py-0.5 text-[10px] font-medium text-civic-cobalt">
                {sample.badge}
              </span>
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={4}
          placeholder="Example: Water rising near Nursery Flyover Shahrah-e-Faisal! Elderly father needs insulin cold pack and clean water..."
          className="w-full resize-none rounded-lg border border-civic-border bg-civic-canvas/50 p-3 text-sm text-civic-ink placeholder:text-slate-400 focus:border-civic-cobalt focus:bg-white focus:outline-none focus:ring-2 focus:ring-civic-cobalt/15"
        />

        {/* Photo preview if attached */}
        {imagePreviewUrl && (
          <div className="relative overflow-hidden rounded-lg border border-civic-border bg-slate-50">
            <img
              src={imagePreviewUrl}
              alt="Attached crisis report preview"
              className="h-28 w-full object-cover"
            />
            <button
              type="button"
              onClick={clearImage}
              className="absolute right-2 top-2 rounded-full bg-slate-900/75 p-1 text-white hover:bg-slate-900"
              aria-label="Remove attached photo"
            >
              <X className="h-3.5 w-3.5" />
            </button>
            <div className="bg-white/95 px-2.5 py-1 text-[11px] font-medium text-civic-muted">
              Photo attached — Gemini Vision will inspect this image
            </div>
          </div>
        )}

        {voiceNotice && (
          <p className="rounded-md bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800">
            {voiceNotice}
          </p>
        )}

        {/* Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleVoice}
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                isListening
                  ? "animate-pulse border-red-300 bg-red-50 text-red-700"
                  : "border-civic-border bg-white text-civic-ink hover:bg-slate-50"
              }`}
            >
              {isListening ? (
                <>
                  <MicOff className="h-3.5 w-3.5" />
                  <span>Stop Mic</span>
                </>
              ) : (
                <>
                  <Mic className="h-3.5 w-3.5 text-civic-cobalt" />
                  <span>Voice Report</span>
                </>
              )}
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 rounded-lg border border-civic-border bg-white px-2.5 py-1.5 text-xs font-medium text-civic-ink transition-colors hover:bg-slate-50"
            >
              <Camera className="h-3.5 w-3.5 text-civic-cobalt" />
              <span>{imagePreviewUrl ? "Change Photo" : "Add Photo"}</span>
            </button>
          </div>

          <button
            type="submit"
            disabled={!text.trim() || isRunning}
            className="flex items-center gap-2 rounded-lg bg-civic-cobalt px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isRunning ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Agent Dispatching...</span>
              </>
            ) : (
              <>
                <Send className="h-3.5 w-3.5" />
                <span>Run Dispatch Agent</span>
              </>
            )}
          </button>
        </div>
      </form>
    </section>
  );
}
