export type UiStrings = {
  chooseFile: string;
  dropBook: string;
  orPaste: string;
  paste: string;
  pasteHint: string;
  voiceLabel: string;
  speedLabel: string;
  moreOptions: string;
  needPassage: string;
  readPassage: string;
  reading: string;
  stop: string;
  play: string;
  pause: string;
  downloadWav: string;
  downloadMp3: string;
  trySample: string;
  sampleLabel: string;
  sampleHeard: string;
  clear: string;
  undo: string;
  chapterLabel: string;
  duration: string;
  words: string;
  pages: string;
  modelNote: string;
  noText: string;
  scanned: string;
  unsupported: string;
  modelFailed: string;
  readFailed: string;
  encodeFailed: string;
  genericError: string;
  progressLabel: string;
  mp3Paid: string;
  chooseBook: string;
  addPassage: string;
  read: string;
  opening: string;
  readyToPlay: string;
  voiceRead: string;
  chapters: string;
  skip: string;
  menu: string;
  close: string;
  send: string;
  sending: string;
  sent: string;
  sendFailed: string;
  emailLabel: string;
  messageLabel: string;
  nameLabel: string;
  monthly: string;
  yearly: string;
  currentPlan: string;
  notNow: string;
  waitCompare: string;
  limitTitle: string;
  resultOffer: string;
  freeLimit: string;
  paidLimit: string;
  subscribe: string;
  cancelAnytime: string;
};

const en: UiStrings = {
  chooseFile: "Choose file",
  dropBook: "Drop your book here, or choose a file",
  orPaste: "Or paste a passage",
  paste: "Paste",
  pasteHint: "Paste the passage you want read",
  voiceLabel: "Voice",
  speedLabel: "Speed",
  moreOptions: "More options",
  needPassage: "Add a passage",
  readPassage: "Read this passage",
  reading: "Reading this passage",
  stop: "Stop",
  play: "Play",
  pause: "Pause",
  downloadWav: "Download WAV",
  downloadMp3: "Download MP3",
  trySample: "Try this sample",
  sampleLabel: "Sample",
  sampleHeard: "What you heard",
  clear: "Clear",
  undo: "Undo",
  chapterLabel: "Chapter",
  duration: "Duration",
  words: "Words",
  pages: "Pages",
  modelNote: "First listen downloads the English voice once, about 92 MB, then later visits reuse it.",
  noText: "This file has no selectable text. Paste the passage, or use a text-layer PDF or EPUB.",
  scanned: "This PDF looks scanned. Paste the passage, or use a text-layer PDF or EPUB.",
  unsupported: "Use an EPUB, a text-layer PDF, or a plain text file.",
  modelFailed: "The English voice could not load. Check your connection and try again.",
  readFailed: "This passage could not be read. Try a shorter passage or another voice.",
  encodeFailed: "The audio could not be encoded. The WAV is still ready to download.",
  genericError: "Something went wrong. The file is still here. Try again.",
  progressLabel: "Reading progress",
  mp3Paid: "MP3 is included with a paid plan. WAV is ready now.",
  chooseBook: "Choose your book",
  addPassage: "Add a passage",
  read: "Read",
  opening: "Opening",
  readyToPlay: "Ready to play",
  voiceRead: "Voice",
  chapters: "Chapters",
  skip: "Skip to content",
  menu: "Menu",
  close: "Close",
  send: "Send",
  sending: "Sending",
  sent: "Message stored. We will reply by email.",
  sendFailed: "The message could not be stored. Try again.",
  emailLabel: "Email",
  messageLabel: "Message",
  nameLabel: "Name",
  monthly: "Monthly",
  yearly: "Yearly",
  currentPlan: "Current plan",
  notNow: "Not now",
  waitCompare: "Free reads run on this device. A paid plan keeps the same reader with a longer monthly allowance.",
  limitTitle: "This file is over the free limit",
  resultOffer: "Keep the next book",
  freeLimit: "Free",
  paidLimit: "Paid",
  subscribe: "Start with Studio",
  cancelAnytime: "Cancel anytime.",
};

export function uiStringsFor(language: string | undefined): UiStrings {
  void language;
  return en;
}
