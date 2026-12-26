export type LangCode = "hi" | "en" | "bn" | "gu" | "kn" | "ml" | "mr" | "or" | "pa" | "ta" | "te";

export interface Language {
  code: LangCode;
  /** Sarvam's language code. */
  api: string;
  english: string;
  name: string;
  /** One voice for the app and the pages. It must be one that both speech models have. */
  narrator: string;
  /** True until a fluent speaker has checked the text and voices. */
  beta: boolean;
}

export const LANGUAGES: Language[] = [
  { code: "hi", api: "hi-IN", english: "Hindi", name: "हिन्दी", narrator: "roopa_hi_conversational", beta: false },
  { code: "en", api: "en-IN", english: "English", name: "English", narrator: "shabana_en_edtech", beta: false },
  { code: "bn", api: "bn-IN", english: "Bengali", name: "বাংলা", narrator: "roopa_bn_conversational", beta: true },
  { code: "mr", api: "mr-IN", english: "Marathi", name: "मराठी", narrator: "neha_mr_narration", beta: true },
  { code: "te", api: "te-IN", english: "Telugu", name: "తెలుగు", narrator: "kavitha_te_narration", beta: true },
  { code: "ta", api: "ta-IN", english: "Tamil", name: "தமிழ்", narrator: "gokul_ta_narration", beta: true },
  { code: "gu", api: "gu-IN", english: "Gujarati", name: "ગુજરાતી", narrator: "pooja_gu_conversational", beta: true },
  { code: "kn", api: "kn-IN", english: "Kannada", name: "ಕನ್ನಡ", narrator: "chaitra_kn_conversation", beta: true },
  { code: "or", api: "od-IN", english: "Odia", name: "ଓଡ଼ିଆ", narrator: "roopa_hi_conversational", beta: true },
  { code: "ml", api: "ml-IN", english: "Malayalam", name: "മലയാളം", narrator: "chaitra_kn_conversation", beta: true },
  { code: "pa", api: "pa-IN", english: "Punjabi", name: "ਪੰਜਾਬੀ", narrator: "harpreet_pa_narration", beta: true },
];

/** Bhulakkad keeps one voice in every language. */
export const BHULAKKAD_VOICE = "kunal_hi_kids";

export function findLanguage(code: unknown): Language | undefined {
  return LANGUAGES.find((l) => l.code === code);
}

// How each name can come out in Latin letters, whoever says it.
const HEARD_AS: Record<LangCode, RegExp> = {
  hi: /\bhind[iy]/,
  en: /\b[aeio]+n+g+[lr]?[aei]*(?:s|z|j|l)/,
  bn: /\bb[ae]?[ao]?n?gg?[ao]*l/,
  mr: /\bmar[ae]*t+h?[iy]/,
  te: /\bt[ae]+l[aeiou]*g/,
  ta: /\bt[ha]*[ae]*m[iy]+[lzr]/,
  gu: /\bg[ou]+j[aeu]*r/,
  kn: /\b[kc]+[ae]+n+[ae]*d/,
  or: /\b(?:od|or)[iy]+[ay]*/,
  ml: /\bmal[ae]*y[ae]*l/,
  pa: /\b[pf][aou]+n?j[ae]*b/,
};

/** Finds the language someone named; failing that, the one they were speaking. */
export function matchLanguage(latinTranscript: string, detected?: string | null): Language | undefined {
  const heard = latinTranscript.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const named = LANGUAGES.filter((l) => HEARD_AS[l.code].test(heard));
  if (named.length === 1) return named[0];
  return heard.trim() ? LANGUAGES.find((l) => l.api === detected) : undefined;
}

const SCRIPTS: [RegExp, LangCode[]][] = [
  [/\p{Script=Latin}/gu, ["en"]],
  [/\p{Script=Devanagari}/gu, ["hi", "mr"]],
  [/\p{Script=Bengali}/gu, ["bn"]],
  [/\p{Script=Telugu}/gu, ["te"]],
  [/\p{Script=Tamil}/gu, ["ta"]],
  [/\p{Script=Gujarati}/gu, ["gu"]],
  [/\p{Script=Kannada}/gu, ["kn"]],
  [/\p{Script=Oriya}/gu, ["or"]],
  [/\p{Script=Malayalam}/gu, ["ml"]],
  [/\p{Script=Gurmukhi}/gu, ["pa"]],
];

/** The language of printed text, from the script most of it is in. Undefined when there is none we can read out. */
export function languageOfText(text: string, chosen: Language): Language | undefined {
  const [count, codes] = SCRIPTS.map(([script, codes]) => [text.match(script)?.length ?? 0, codes] as const).sort((a, b) => b[0] - a[0])[0];
  if (count === 0) return undefined;
  // Hindi and Marathi share a script, so the language already chosen decides.
  return codes.includes(chosen.code) ? chosen : findLanguage(codes[0]);
}
