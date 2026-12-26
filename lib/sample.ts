import type { LangCode } from "./languages";
import type { Book } from "./types";

// An invented example story. Its audio is saved in public/audio/<id>, so it works if Sarvam cannot be reached.
function example(id: string, lang: LangCode, pages: string[], newLines: string[]): Book {
  return {
    id,
    lang,
    createdAt: 0,
    sample: true,
    recordings: 0,
    approved: true,
    lastForgotten: [],
    pages: pages.map((text, i) => ({ id: `p${i}`, text, answer: 0 })),
    newLines,
  };
}

export const SAMPLES: Book[] = [
  example(
    "sample",
    "hi",
    [
      "हमारे घर के पास आम का पेड़ था।",
      "मैं और रमेश रोज़ वहाँ जाते थे।",
      "एक दिन मैं पेड़ पर चढ़ गई।",
      "रमेश नीचे टोकरी लेकर खड़ा था।",
      "तभी माली काका आ गए।",
      "रमेश डरकर भाग गया।",
      "मैं पेड़ पर ही बैठी रही।",
      "काका हँसे और मुझे नीचे उतारा।",
      "फिर उन्होंने हमें मीठे आम दिए।",
    ],
    ["रमेश पेड़ पर चढ़ गया।", "काका और रमेश हँसे।", "रमेश के पास मीठे आम थे।", "मैं टोकरी लेकर घर गई।"],
  ),
  example(
    "sample-en",
    "en",
    [
      "There was a mango tree near our house.",
      "Ramesh and I went there every day.",
      "One day I climbed the tree.",
      "Ramesh stood below with a basket.",
      "Then the gardener came.",
      "Ramesh ran away in fear.",
      "I stayed up in the tree.",
      "The gardener laughed and helped me down.",
      "Then he gave us sweet mangoes.",
    ],
    ["Ramesh climbed the mango tree.", "The gardener and Ramesh laughed.", "Ramesh stayed near our house.", "I ran there with a basket."],
  ),
];

/** The example in the chosen language, or the Hindi one. */
export const sampleFor = (lang: LangCode): Book => SAMPLES.find((s) => s.lang === lang) ?? SAMPLES[0];
