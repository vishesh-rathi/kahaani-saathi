import type { Book } from "./types";

/** An invented example story. Its audio is saved in public/audio/sample, so it works if Sarvam cannot be reached. */
export const SAMPLE: Book = {
  id: "sample",
  lang: "hi",
  createdAt: 0,
  sample: true,
  recordings: 0,
  approved: true,
  lastForgotten: [],
  pages: [
    "हमारे घर के पास आम का पेड़ था।",
    "मैं और रमेश रोज़ वहाँ जाते थे।",
    "एक दिन मैं पेड़ पर चढ़ गई।",
    "रमेश नीचे टोकरी लेकर खड़ा था।",
    "तभी माली काका आ गए।",
    "रमेश डरकर भाग गया।",
    "मैं पेड़ पर ही बैठी रही।",
    "काका हँसे और मुझे नीचे उतारा।",
    "फिर उन्होंने हमें मीठे आम दिए।",
  ].map((text, i) => ({ id: `p${i}`, text, answer: 0 })),
  newLines: ["रमेश पेड़ पर चढ़ गया।", "काका और रमेश हँसे।", "रमेश के पास मीठे आम थे।", "मैं टोकरी लेकर घर गई।"],
};
