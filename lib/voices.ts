export type VoiceId = "af_heart" | "af_bella" | "am_adam" | "am_michael";

export type Voice = {
  id: VoiceId;
  label: string;
  gender: "female" | "male";
};

export const VOICES: Voice[] = [
  { id: "af_heart", label: "Heart", gender: "female" },
  { id: "af_bella", label: "Bella", gender: "female" },
  { id: "am_adam", label: "Adam", gender: "male" },
  { id: "am_michael", label: "Michael", gender: "male" },
];

export function voiceById(id: string): Voice {
  return VOICES.find((voice) => voice.id === id) ?? VOICES[0];
}

/** English voices only. Chinese and other languages are not offered. */
export const LANGUAGE = "en-us";

/** Free preview is the first words of the selected passage. */
export const PREVIEW_WORDS = 80;

export const MODEL_NOTE =
  "First listen downloads the English voice once, about 92 MB, then later visits reuse it.";
