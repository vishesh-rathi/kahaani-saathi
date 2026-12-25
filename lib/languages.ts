export type LangCode = "hi" | "bn" | "gu" | "kn" | "ml" | "mr" | "or" | "pa" | "ta" | "te";

export interface Language {
  code: LangCode;
  /** Sarvam's language code. */
  api: string;
  english: string;
  name: string;
  narrator: string;
  /** True until a fluent speaker has checked the text and voices. */
  beta: boolean;
}

export const LANGUAGES: Language[] = [
  { code: "hi", api: "hi-IN", english: "Hindi", name: "हिन्दी", narrator: "roopa_hi_narration", beta: false },
  { code: "bn", api: "bn-IN", english: "Bengali", name: "বাংলা", narrator: "roopa_bn_conversational", beta: true },
  { code: "mr", api: "mr-IN", english: "Marathi", name: "मराठी", narrator: "mrunal_mr_narration", beta: true },
  { code: "te", api: "te-IN", english: "Telugu", name: "తెలుగు", narrator: "kavitha_te_narration", beta: true },
  { code: "ta", api: "ta-IN", english: "Tamil", name: "தமிழ்", narrator: "gokul_ta_narration", beta: true },
  { code: "gu", api: "gu-IN", english: "Gujarati", name: "ગુજરાતી", narrator: "pooja_gu_conversational", beta: true },
  { code: "kn", api: "kn-IN", english: "Kannada", name: "ಕನ್ನಡ", narrator: "suchitra_kn_narration", beta: true },
  { code: "or", api: "od-IN", english: "Odia", name: "ଓଡ଼ିଆ", narrator: "ipsita_or_customer", beta: true },
  { code: "ml", api: "ml-IN", english: "Malayalam", name: "മലയാളം", narrator: "sreejith_ml_customer", beta: true },
  { code: "pa", api: "pa-IN", english: "Punjabi", name: "ਪੰਜਾਬੀ", narrator: "harpreet_pa_narration", beta: true },
];

/** Bhulakkad keeps one voice in every language. */
export const BHULAKKAD_VOICE = "kunal_hi_kids";

export function findLanguage(code: unknown): Language | undefined {
  return LANGUAGES.find((l) => l.code === code);
}
