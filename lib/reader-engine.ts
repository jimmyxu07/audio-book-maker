/**
 * On-device passage reader.
 * PDF text via pdfjs, EPUB spine via JSZip, speech via Kokoro-82M q8 (loaded only after the visitor starts),
 * MP3 via lamejs. Nothing here uploads a file.
 */

export const MODEL_ID = "onnx-community/Kokoro-82M-v1.0-ONNX";
export const MODEL_DTYPE = "q8" as const;
export const MODEL_BYTES = 92_400_000;
export const SAMPLE_RATE = 24000;

export type VoiceId = "af_heart" | "af_bella" | "am_adam" | "am_michael";

export type SourceKind = "epub" | "pdf" | "text";

export type Chapter = {
  id: string;
  title: string;
  text: string;
};

export type Passage = {
  kind: SourceKind;
  name: string;
  text: string;
  pageCount: number;
  wordCount: number;
  chapters: Chapter[];
};

export type SpeechResult = {
  pcm: Float32Array;
  sampleRate: number;
  duration: number;
};

export type ProgressFn = (ratio: number, label: string) => void;

const PDF_MAGIC = "%PDF";
const ZIP_MAGIC = [0x50, 0x4b, 0x03, 0x04];

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function firstWords(text: string, limit: number): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  return words.slice(0, limit).join(" ");
}

function decodeXml(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => {
      const code = Number(n);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    });
}

function htmlToText(html: string): string {
  const stripped = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h[1-6]|li|tr|blockquote)>/gi, "\n")
    .replace(/<[^>]+>/g, " ");
  return decodeXml(stripped)
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

function looksLikePdf(bytes: Uint8Array): boolean {
  const head = new TextDecoder().decode(bytes.slice(0, 5));
  return head.startsWith(PDF_MAGIC);
}

function looksLikeZip(bytes: Uint8Array): boolean {
  return ZIP_MAGIC.every((byte, index) => bytes[index] === byte);
}

export async function extractPdf(file: File, onProgress?: ProgressFn): Promise<Passage> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!looksLikePdf(bytes)) {
    throw Object.assign(new Error("not_pdf"), { code: "bad_file" });
  }
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.min.mjs",
    import.meta.url,
  ).toString();
  const doc = await pdfjs.getDocument({ data: bytes, useSystemFonts: true }).promise;
  const pages: string[] = [];
  for (let i = 1; i <= doc.numPages; i += 1) {
    onProgress?.(i / doc.numPages, `Reading page ${i} of ${doc.numPages}`);
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const line = content.items
      .map((item) => ("str" in item ? item.str : ""))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    if (line) pages.push(line);
  }
  const text = pages.join("\n\n").trim();
  if (!text) {
    throw Object.assign(new Error("no_text_layer"), { code: "no_text" });
  }
  const chapters = pages.map((pageText, index) => ({
    id: `page-${index + 1}`,
    title: `Page ${index + 1}`,
    text: pageText,
  }));
  return {
    kind: "pdf",
    name: file.name,
    text,
    pageCount: doc.numPages,
    wordCount: countWords(text),
    chapters,
  };
}

export async function extractEpub(file: File, onProgress?: ProgressFn): Promise<Passage> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!looksLikeZip(bytes)) {
    throw Object.assign(new Error("not_epub"), { code: "bad_file" });
  }
  const { default: JSZip } = await import("jszip");
  const zip = await JSZip.loadAsync(bytes);
  const container = await zip.file("META-INF/container.xml")?.async("string");
  if (!container) {
    throw Object.assign(new Error("not_epub"), { code: "bad_file" });
  }
  const rootMatch = container.match(/full-path="([^"]+)"/i);
  const opfPath = rootMatch?.[1];
  if (!opfPath) throw Object.assign(new Error("not_epub"), { code: "bad_file" });
  const opf = await zip.file(opfPath)?.async("string");
  if (!opf) throw Object.assign(new Error("not_epub"), { code: "bad_file" });
  const base = opfPath.includes("/") ? opfPath.slice(0, opfPath.lastIndexOf("/") + 1) : "";
  const manifest = new Map<string, string>();
  for (const match of opf.matchAll(/<item\b([^>]*)\/?>/gi)) {
    const attrs = match[1];
    const id = attrs.match(/\bid="([^"]+)"/i)?.[1];
    const href = attrs.match(/\bhref="([^"]+)"/i)?.[1];
    if (id && href) manifest.set(id, decodeURIComponent(href));
  }
  const titles = new Map<string, string>();
  for (const match of opf.matchAll(/<item\b([^>]*)\/?>/gi)) {
    const attrs = match[1];
    const id = attrs.match(/\bid="([^"]+)"/i)?.[1];
    const title = attrs.match(/\b(?:title|label)="([^"]+)"/i)?.[1];
    if (id && title) titles.set(id, decodeXml(title));
  }
  const spine = [...opf.matchAll(/<itemref\b[^>]*idref="([^"]+)"/gi)].map((match) => match[1]);
  const chapters: Chapter[] = [];
  for (let i = 0; i < spine.length; i += 1) {
    onProgress?.((i + 1) / Math.max(spine.length, 1), `Opening chapter ${i + 1} of ${spine.length}`);
    const href = manifest.get(spine[i]);
    if (!href) continue;
    const path = `${base}${href}`.replace(/^\.\//, "");
    const html = await zip.file(path)?.async("string");
    if (!html) continue;
    const text = htmlToText(html);
    if (text.length <= 40) continue;
    const heading = html.match(/<h[1-2][^>]*>([\s\S]*?)<\/h[1-2]>/i);
    const title = titles.get(spine[i]) || (heading ? htmlToText(heading[1]).slice(0, 80) : "") || `Chapter ${chapters.length + 1}`;
    chapters.push({ id: spine[i] || `chapter-${i + 1}`, title, text });
  }
  const text = chapters.map((chapter) => chapter.text).join("\n\n").trim();
  if (!text) throw Object.assign(new Error("empty_epub"), { code: "no_text" });
  return {
    kind: "epub",
    name: file.name,
    text,
    pageCount: chapters.length,
    wordCount: countWords(text),
    chapters,
  };
}

export async function passageFromFile(file: File, onProgress?: ProgressFn): Promise<Passage> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".pdf") || file.type === "application/pdf") return extractPdf(file, onProgress);
  if (name.endsWith(".epub") || file.type === "application/epub+zip") return extractEpub(file, onProgress);
  if (name.endsWith(".txt") || file.type.startsWith("text/")) {
    const text = (await file.text()).trim();
    if (!text) throw Object.assign(new Error("empty"), { code: "no_text" });
    return passageFromText(text, file.name);
  }
  const head = new Uint8Array(await file.slice(0, 5).arrayBuffer());
  if (looksLikePdf(head)) return extractPdf(file, onProgress);
  if (looksLikeZip(head)) return extractEpub(file, onProgress);
  throw Object.assign(new Error("unsupported"), { code: "bad_file" });
}

export async function extractPassage(source: File | string, onProgress?: ProgressFn): Promise<Passage> {
  if (typeof source === "string") return passageFromText(source);
  return passageFromFile(source, onProgress);
}

export function passageFromText(text: string, name = "Pasted passage"): Passage {
  const trimmed = text.trim();
  if (!trimmed) throw Object.assign(new Error("empty"), { code: "no_text" });
  return {
    kind: "text",
    name,
    text: trimmed,
    pageCount: 1,
    wordCount: countWords(trimmed),
    chapters: [{ id: "passage", title: name, text: trimmed }],
  };
}

type KokoroInstance = {
  generate: (
    text: string,
    options: { voice: string },
  ) => Promise<{ audio: Float32Array; sampling_rate: number } | { audio: Float32Array; sampling_rate: number }[]>;
};

let modelPromise: Promise<KokoroInstance> | null = null;

export function loadVoiceModel(onProgress?: ProgressFn): Promise<KokoroInstance> {
  if (!modelPromise) {
    modelPromise = (async () => {
      onProgress?.(0.02, "Loading the English voice");
      const { KokoroTTS } = await import("kokoro-js");
      const tts = await KokoroTTS.from_pretrained(MODEL_ID, {
        dtype: MODEL_DTYPE,
        device: "wasm",
        progress_callback: (info: { status?: string; progress?: number; file?: string }) => {
          if (typeof info.progress === "number") {
            onProgress?.(Math.min(0.92, 0.05 + info.progress * 0.85), "Downloading the English voice");
          }
        },
      });
      return tts as unknown as KokoroInstance;
    })().catch((error) => {
      modelPromise = null;
      throw error;
    });
  }
  return modelPromise;
}

function chunksForSpeech(text: string): string[] {
  const sentences = text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
  const chunks: string[] = [];
  let current = "";
  for (const sentence of sentences.length ? sentences : [text]) {
    if ((current + " " + sentence).trim().length > 280) {
      if (current) chunks.push(current);
      current = sentence;
    } else {
      current = current ? `${current} ${sentence}` : sentence;
    }
  }
  if (current) chunks.push(current);
  return chunks.length ? chunks : [text.slice(0, 280)];
}

export async function speakPassage(
  text: string,
  voice: VoiceId,
  onProgress?: ProgressFn,
  speed = 1,
): Promise<SpeechResult> {
  const tts = await loadVoiceModel(onProgress);
  const pieces = chunksForSpeech(text);
  const parts: Float32Array[] = [];
  let rate = SAMPLE_RATE;
  const pace = Math.min(1.5, Math.max(0.7, speed));
  for (let i = 0; i < pieces.length; i += 1) {
    onProgress?.(0.92 + (i / pieces.length) * 0.08, `Reading ${i + 1} of ${pieces.length}`);
    const raw = await tts.generate(pieces[i], { voice, speed: pace } as { voice: string });
    const audio = Array.isArray(raw) ? raw[0] : raw;
    if (!audio?.audio?.length) continue;
    parts.push(audio.audio);
    rate = audio.sampling_rate || rate;
  }
  if (!parts.length) throw Object.assign(new Error("silent"), { code: "silent" });
  const length = parts.reduce((sum, part) => sum + part.length, 0);
  const pcm = new Float32Array(length);
  let offset = 0;
  for (const part of parts) {
    pcm.set(part, offset);
    offset += part.length;
  }
  return { pcm, sampleRate: rate, duration: pcm.length / rate };
}

export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}

export function pcmToWavBlob(pcm: Float32Array, sampleRate: number): Blob {
  return pcmToWav(pcm, sampleRate);
}

export function pcmToWav(pcm: Float32Array, sampleRate: number): Blob {
  const buffer = new ArrayBuffer(44 + pcm.length * 2);
  const view = new DataView(buffer);
  const write = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i));
  };
  write(0, "RIFF");
  view.setUint32(4, 36 + pcm.length * 2, true);
  write(8, "WAVE");
  write(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  write(36, "data");
  view.setUint32(40, pcm.length * 2, true);
  let offset = 44;
  for (let i = 0; i < pcm.length; i += 1) {
    const sample = Math.max(-1, Math.min(1, pcm[i]));
    view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
    offset += 2;
  }
  return new Blob([buffer], { type: "audio/wav" });
}

export async function pcmToMp3(pcm: Float32Array, sampleRate: number, onProgress?: ProgressFn): Promise<Blob> {
  const lame = await import("lamejs");
  const Mp3Encoder = (lame as { Mp3Encoder?: new (ch: number, rate: number, kbps: number) => { encodeBuffer: (left: Int16Array) => Int8Array; flush: () => Int8Array } }).Mp3Encoder
    ?? (lame as { default?: { Mp3Encoder: new (ch: number, rate: number, kbps: number) => { encodeBuffer: (left: Int16Array) => Int8Array; flush: () => Int8Array } } }).default?.Mp3Encoder;
  if (!Mp3Encoder) throw Object.assign(new Error("encoder_missing"), { code: "encode" });
  const encoder = new Mp3Encoder(1, sampleRate, 128);
  const samples = new Int16Array(pcm.length);
  for (let i = 0; i < pcm.length; i += 1) {
    const sample = Math.max(-1, Math.min(1, pcm[i]));
    samples[i] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
  }
  const blocks: Int8Array[] = [];
  const block = 1152;
  for (let i = 0; i < samples.length; i += block) {
    if (i % (block * 40) === 0) onProgress?.(i / samples.length, "Encoding MP3");
    const slice = samples.subarray(i, i + block);
    const encoded = encoder.encodeBuffer(slice);
    if (encoded.length) blocks.push(encoded);
  }
  const tail = encoder.flush();
  if (tail.length) blocks.push(tail);
  return new Blob(blocks.map((part) => new Uint8Array(part)), { type: "audio/mpeg" });
}

export function peakDb(pcm: Float32Array): number {
  let peak = 0;
  for (let i = 0; i < pcm.length; i += 1) peak = Math.max(peak, Math.abs(pcm[i]));
  if (peak <= 0) return -Infinity;
  return 20 * Math.log10(peak);
}
