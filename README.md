# Kahaani Saathi

A parent or grandparent who cannot read tells a memory aloud. It becomes a book their child learns to read from, and the same adult checks the reading by ear.

**Status:** early build for a Sarvam AI hackathon. So far there is one button that asks Bulbul to speak a Hindi greeting. Telling a story, reading it, and Bhulakkad the forgetful elephant come next.

## Run it

You need Node 22 or later and a [Sarvam API key](https://indus.sarvam.ai/key-management).

```bash
npm install
cp .env.example .env.local   # then add your key to .env.local
npm run dev
```

Open http://localhost:3000 and press the button.

## Sarvam products

| Product | Used for | State |
|---|---|---|
| Bulbul v4 Flash | Speaking to the storyteller | Called in code, not yet run with a live key |
| Saaras v4 | Transcribing the storyteller | Planned |
| Sarvam 105B | Follow-up questions and pages | Planned |

## What gets sent to Sarvam

At this stage, only the fixed greeting text. Once story recording is added, the storyteller's recordings and the text made from them, including any names they say, will be sent to Sarvam. The child is never recorded: see [the decision](docs/adr/0001-the-app-never-listens-to-the-child.md).

Project terms are in [GLOSSARY.md](GLOSSARY.md).
