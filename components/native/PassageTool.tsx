"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Dropzone, Field, Fields, PrimaryAction, ToolFrame } from "@/components/Layout";
import {
  extractPassage,
  formatDuration,
  passageFromText,
  pcmToMp3,
  pcmToWavBlob,
  speakPassage,
  type Passage,
  type SpeechResult,
} from "@/lib/reader-engine";
import type { UiStrings } from "@/lib/ui-strings";
import { VOICES, voiceById, type VoiceId } from "@/lib/voices";

export const SAMPLE_PASSAGE =
  "The door opened onto a quiet street. She closed the book and listened. Hello.";
export const SAMPLE_NAME = "Sample passage";

type Phase = "idle" | "ready" | "working" | "result" | "error";

type Hearing = {
  speech: SpeechResult;
  voice: VoiceId;
  speed: number;
  heard: string;
  url: string;
  chapterId: string;
  preview: boolean;
};

function errorMessage(error: unknown, ui: UiStrings): string {
  const code = error && typeof error === "object" && "code" in error ? String((error as { code?: string }).code) : "";
  if (code === "no_text") return ui.noText;
  if (code === "scanned_pdf") return ui.scanned;
  if (code === "unsupported" || code === "bad_file") return ui.unsupported;
  if (code === "model_failed") return ui.modelFailed;
  if (code === "read_failed" || code === "silent") return ui.readFailed;
  if (code === "encode_failed" || code === "encode") return ui.encodeFailed;
  if (error instanceof Error && /fetch|network|failed to fetch|onnx/i.test(error.message)) return ui.modelFailed;
  return ui.genericError;
}

function words(text: string, limit: number): string {
  const parts = text.trim().split(/\s+/).filter(Boolean);
  return parts.slice(0, limit).join(" ");
}

export function PassageTool({ ui }: { ui: UiStrings }) {
  const inputId = useId();
  const passageId = useId();
  const voiceId = useId();
  const speedId = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const stopRef = useRef(false);
  const [passage, setPassage] = useState<Passage | null>(null);
  const [paste, setPaste] = useState("");
  const [fileName, setFileName] = useState("");
  const [over, setOver] = useState(false);
  const [voice, setVoice] = useState<VoiceId>("af_heart");
  const [speed, setSpeed] = useState(1);
  const [chapterId, setChapterId] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [hearing, setHearing] = useState<Hearing | null>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [mp3Url, setMp3Url] = useState("");
  const [mp3Busy, setMp3Busy] = useState(false);

  const chapters = passage?.chapters ?? [];
  const selected = chapters.find((chapter) => chapter.id === chapterId) ?? chapters[0] ?? null;
  const readyText = (selected?.text?.trim() || paste.trim());
  const ready = readyText.length > 0 && phase !== "working";

  useEffect(() => {
    return () => {
      if (hearing?.url) URL.revokeObjectURL(hearing.url);
      if (mp3Url) URL.revokeObjectURL(mp3Url);
    };
  }, [hearing?.url, mp3Url]);

  function rememberPassage(next: Passage, sourceName = "") {
    setPassage(next);
    setChapterId(next.chapters[0]?.id ?? "");
    setPaste(next.text);
    setFileName(sourceName);
    setError("");
    setHearing(null);
    setMp3Url("");
    setPhase("ready");
  }

  async function takeFile(file: File | null) {
    if (!file) return;
    setFileName(file.name);
    setStatus(ui.opening);
    setPhase("working");
    setProgress(0.08);
    setError("");
    try {
      const next = await extractPassage(file, (ratio, label) => {
        setProgress(Math.min(0.4, ratio * 0.4));
        setStatus(label || ui.opening);
      });
      rememberPassage(next, file.name);
      setStatus("");
    } catch (caught) {
      setPhase("error");
      setError(errorMessage(caught, ui));
      setStatus("");
    }
  }

  function onPaste(value: string) {
    setPaste(value);
    setFileName("");
    setError("");
    const trimmed = value.trim();
    if (!trimmed) {
      setPassage(null);
      setChapterId("");
      setPhase("idle");
      return;
    }
    try {
      rememberPassage(passageFromText(trimmed, SAMPLE_NAME));
    } catch {
      setPassage(null);
      setPhase("idle");
    }
  }

  async function readNow(preview: boolean) {
    const text = preview ? words(readyText, 80) : readyText;
    if (!text) {
      document.getElementById(passageId)?.focus();
      setError(ui.needPassage);
      setPhase("idle");
      return;
    }
    stopRef.current = false;
    setError("");
    setPhase("working");
    setProgress(0.05);
    setStatus(ui.opening);
    setHearing(null);
    setMp3Url("");
    setPlaying(false);
    try {
      const speech = await speakPassage(text, voice, (ratio, label) => {
        if (stopRef.current) return;
        setProgress(Math.max(0.05, Math.min(0.98, ratio)));
        setStatus(label || ui.reading);
      }, speed);
      if (stopRef.current) {
        setPhase(readyText ? "ready" : "idle");
        setStatus("");
        return;
      }
      const url = URL.createObjectURL(pcmToWavBlob(speech.pcm, speech.sampleRate));
      setHearing({
        speech,
        voice,
        speed,
        heard: text,
        url,
        chapterId: selected?.id ?? "passage",
        preview,
      });
      setPhase("result");
      setProgress(1);
      setStatus(ui.readyToPlay);
      setCurrent(0);
    } catch (caught) {
      if (stopRef.current) {
        setPhase(readyText ? "ready" : "idle");
        setStatus("");
        return;
      }
      setPhase("error");
      setError(errorMessage(caught, ui));
      setStatus("");
    }
  }

  function stopWork() {
    stopRef.current = true;
    audioRef.current?.pause();
    setPlaying(false);
    setPhase(readyText ? "ready" : "idle");
    setStatus("");
  }

  function togglePlay() {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      void audio.play();
      setPlaying(true);
    } else {
      audio.pause();
      setPlaying(false);
    }
  }

  async function makeMp3() {
    if (!hearing) return;
    setMp3Busy(true);
    setError("");
    try {
      const blob = await pcmToMp3(hearing.speech.pcm, hearing.speech.sampleRate);
      setMp3Url(URL.createObjectURL(blob));
    } catch (caught) {
      setError(errorMessage(caught, ui));
    } finally {
      setMp3Busy(false);
    }
  }

  const duration = hearing?.speech.duration ?? 0;
  const meta = useMemo(() => {
    if (!passage) return "";
    const chapter = selected ? selected.title : passage.name;
    return `${chapter} · ${passage.wordCount} ${ui.words} · ${passage.pageCount} ${ui.pages}`;
  }, [passage, selected, ui.pages, ui.words]);

  const frameState = phase === "working" ? "working" : phase === "result" ? "success" : phase === "error" ? "error" : "idle";
  const downloadName = (fileName || SAMPLE_NAME).replace(/\.[a-z0-9]+$/i, "");

  return (
    <div
      className="am-tool"
      data-tool="passage-read"
      data-capability="passage-read"
      data-operation="read"
      data-state={phase === "result" ? "result" : phase}
    >
      <ToolFrame
        id="tool"
        label={ui.readPassage}
        state={frameState}
        error={phase === "error" ? "read_failed" : undefined}
        optionsLabel={ui.moreOptions}
        options={
          <Fields>
            <Field label={ui.speedLabel} htmlFor={speedId} value={`${speed.toFixed(1)}×`}>
              <input
                id={speedId}
                data-tool-input="speed"
                type="range"
                min={0.7}
                max={1.5}
                step={0.1}
                value={speed}
                aria-valuetext={`${speed.toFixed(1)} times`}
                onChange={(event) => setSpeed(Number(event.target.value))}
              />
            </Field>
            <button
              type="button"
              className="am-quiet"
              data-tool-action="preview"
              aria-disabled={!ready}
              onClick={() => {
                if (!ready) {
                  document.getElementById(passageId)?.focus();
                  setError(ui.needPassage);
                  return;
                }
                void readNow(true);
              }}
            >
              {ui.opening}
            </button>
          </Fields>
        }
      >
        <Dropzone
          className="am-drop"
          over={over}
          choose={ui.chooseFile}
          file={
            <input
              ref={fileRef}
              id={inputId}
              data-tool-input="book"
              data-primary-upload=""
              type="file"
              accept=".epub,.pdf,.txt,application/epub+zip,application/pdf,text/plain"
              onChange={(event) => void takeFile(event.target.files?.[0] ?? null)}
            />
          }
        >
          <div
            className="am-drop-face"
            onDragOver={(event) => {
              event.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(event) => {
              event.preventDefault();
              setOver(false);
              void takeFile(event.dataTransfer.files?.[0] ?? null);
            }}
          >
            <span className="am-book" aria-hidden="true" />
            <p>{ui.dropBook}</p>
            {fileName ? <p className="am-file">{fileName}</p> : null}
          </div>
        </Dropzone>
        <p className="am-or">{ui.orPaste}</p>
        <Field label={ui.paste} htmlFor={passageId}>
          <textarea
            id={passageId}
            data-tool-input="passage"
            value={paste}
            rows={4}
            placeholder={ui.pasteHint}
            onChange={(event) => onPaste(event.target.value)}
          />
        </Field>
        {chapters.length > 1 ? (
          <div className="am-chapters" role="tablist" aria-label={ui.chapters}>
            {chapters.map((chapter) => (
              <button
                key={chapter.id}
                type="button"
                role="tab"
                aria-selected={chapter.id === (selected?.id ?? "")}
                data-chapter={chapter.id}
                onClick={() => {
                  setChapterId(chapter.id);
                  setPaste(chapter.text);
                  setHearing(null);
                  setPhase("ready");
                }}
              >
                {chapter.title}
              </button>
            ))}
          </div>
        ) : null}
        <Fields>
          <Field label={ui.voiceLabel} htmlFor={voiceId}>
            <select
              id={voiceId}
              data-tool-input="voice"
              value={voice}
              onChange={(event) => setVoice(event.target.value as VoiceId)}
            >
              {VOICES.map((item) => (
                <option key={item.id} value={item.id}>{item.label}</option>
              ))}
            </select>
            <div className="am-voices" role="radiogroup" aria-label={ui.voiceLabel}>
              {VOICES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={voice === item.id}
                  data-voice={item.id}
                  onClick={() => setVoice(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </Field>
        </Fields>
        <PrimaryAction
          type="button"
          data-tool-action="primary"
          aria-disabled={!ready}
          aria-busy={phase === "working"}
          hint={ui.needPassage}
          onClick={() => {
            if (!ready) {
              document.getElementById(passageId)?.focus();
              setError(ui.needPassage);
              return;
            }
            void readNow(false);
          }}
        >
          {phase === "working" ? ui.reading : ready ? ui.readPassage : ui.needPassage}
        </PrimaryAction>
        {phase === "working" ? (
          <div className="am-working">
            <div
              className="am-progress"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress * 100)}
              aria-label={status || ui.progressLabel}
            >
              <span style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
            <p className="am-status" role="status">{status || ui.reading}</p>
            <button type="button" className="am-stop" onClick={stopWork}>{ui.stop}</button>
          </div>
        ) : null}
        {error ? <p className="am-error" role="alert">{error}</p> : null}
        {meta && phase !== "working" ? <p className="am-meta">{meta}</p> : null}
        {hearing ? (
          <div className="am-player" data-result="audio" data-tool-output="audio">
            <p className="am-voice">{voiceById(hearing.voice).label}</p>
            <p className="am-heard">{hearing.heard}</p>
            <button
              type="button"
              className="am-play"
              aria-pressed={playing}
              aria-label={playing ? ui.pause : ui.play}
              onClick={togglePlay}
            >
              {playing ? ui.pause : ui.play}
            </button>
            <div className="am-bar">
              <span style={{ width: duration ? `${Math.min(100, (current / duration) * 100)}%` : "0%" }} />
              <label className="am-seek">
                <span className="ss-sr">{ui.duration}</span>
                <input
                  type="range"
                  min={0}
                  max={Math.max(duration, 0.1)}
                  step={0.1}
                  value={Math.min(current, duration || 0)}
                  aria-valuetext={formatDuration(current)}
                  onChange={(event) => {
                    const next = Number(event.target.value);
                    setCurrent(next);
                    if (audioRef.current) audioRef.current.currentTime = next;
                  }}
                />
              </label>
            </div>
            <span className="am-time">{formatDuration(current)} / {formatDuration(duration)}</span>
            <audio
              ref={audioRef}
              src={hearing.url}
              preload="metadata"
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onTimeUpdate={(event) => setCurrent(event.currentTarget.currentTime)}
              onEnded={() => setPlaying(false)}
            />
            <div className="am-downloads">
              <a href={hearing.url} download={`${downloadName}.wav`}>{ui.downloadWav}</a>
              {mp3Url ? (
                <a href={mp3Url} download={`${downloadName}.mp3`}>{ui.downloadMp3}</a>
              ) : (
                <button type="button" className="am-quiet" onClick={() => void makeMp3()} aria-busy={mp3Busy}>
                  {mp3Busy ? ui.reading : ui.downloadMp3}
                </button>
              )}
            </div>
            <p className="am-note">{hearing.preview ? ui.modelNote : ui.readyToPlay}</p>
          </div>
        ) : null}
      </ToolFrame>
      <div className="am-sample" data-shipsite-sample="" data-product-demo="public-sample">
        <p>{ui.sampleLabel}</p>
        <p>{SAMPLE_PASSAGE}</p>
        <button type="button" data-demo-sample="" onClick={() => onPaste(SAMPLE_PASSAGE)}>
          {ui.trySample}
        </button>
      </div>
    </div>
  );
}
