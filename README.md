# Jumbo Reads

A parent or grandparent who cannot read tells a childhood memory aloud. It becomes a book their child learns to read from, the same adult checks the reading by ear, and a forgetful elephant brings the child back to the book the next day.

A working MVP for a Sarvam AI hackathon, track "Read More Books".

## Two ways to get something to read

- **Photograph a schoolbook page.** The app reads the page, leaves out exercises and word meanings, and cuts the rest into short pages to practise. The photo becomes the book's cover, so it can be found without reading.
- **Tell a story.** A family memory becomes a book, as described below.

Both are practised the same way.

## How it works

0. **Choose a language.** The storyteller taps once and says its name. The schoolbook can be in another language: the app reads an English page in English while still guiding a Hindi-speaking parent in Hindi. The app asks them to confirm in that language.
1. **Tell.** The storyteller picks a picture, then talks. The app asks follow-up questions about what they just said.
2. **Approve.** The answers become short pages in the storyteller's own words. They hear each page and keep it, hear it again or change it.
3. **Read.** The child reads a page aloud, then taps to hear it. The adult listens to both and decides: next, or read again.
4. **New lines.** A few new sentences made from the book's own words, so the child cannot just recite from memory.
5. **Today's reading.** One button, about six pages a day. A page comes back the next day if the child stumbled, and after 3, 7 and then 14 days if they read it well. Any word can be tapped to hear it, and words that needed help are practised on their own first.
6. **Jumbo.** The next day, Jumbo, a small and forgetful elephant, retells the story and forgets two pages. The child finds each page and reads it to him.
7. **Quick check.** Whenever the adult wants, the child reads up to five lines without help. The adult hears each one and says "read well" or "try tomorrow". There are no marks: what was hard comes back the next day.

The app learns what was hard only from the buttons people press (read again, or tapping a word), never by listening to the child. See [`lib/practice.ts`](lib/practice.ts).

Every screen speaks, so the adult never has to read. A ready-made sample story (invented, in Hindi and English) works even if Sarvam cannot be reached.

## Sarvam products

| Product | Used for |
|---|---|
| Saaras v4 | Recognising the spoken language choice, and transcribing the storyteller word for word |
| Document AI | Reading the photo of a schoolbook page |
| Sarvam 105B | Follow-up questions, pages and new lines |
| Bulbul | Every voice in the app, including Jumbo's |
| Sarvam Prism | Finding the exercises on a schoolbook page, and throwing out new lines that make no sense or have mistakes |

## Keeping the story true

The AI may only delete words and cut sentences. Code checks that every page uses the storyteller's words, in the order they said them, and has not dropped a "not". Pages that fail are retried once; if that fails too, the transcript is cut up without AI. See [`lib/words.ts`](lib/words.ts).

For schoolbook pages, no language model writes or corrects anything. The text comes from Document AI, and Prism only decides which parts to leave out. Document AI can still misread a word, so keep the book itself at hand.

## Run it

You need Node 22 or later and a [Sarvam API key](https://indus.sarvam.ai/key-management).

```bash
npm install
cp .env.example .env.local   # then add your key to .env.local
npm run dev
```

Open http://localhost:3000. Phones only allow the microphone over HTTPS, so use a deployed link there.

To deploy on Vercel, import the repo and add `SARVAM_API_KEY` as an environment variable.

**Usage limit.** A public link spends your Sarvam credits, so every request counts towards a limit per visitor (per minute and per day) and one for everybody (per day). To share the counts between all server copies, add an Upstash Redis database from the Vercel Marketplace, connect it to the project and deploy again. The app finds it by the `KV_REST_API_URL` and `KV_REST_API_TOKEN` variables Vercel adds. If Redis cannot be reached, each copy counts alone until it is back. See [`lib/limit.ts`](lib/limit.ts).

## Languages

Hindi and English, plus Bengali, Marathi, Telugu, Tamil, Gujarati, Kannada, Odia, Malayalam and Punjabi in **beta**: their text was machine-translated and has not been checked by fluent speakers. These are the languages Bulbul can speak.

## Privacy

- The storyteller's recordings, including the spoken language choice, and text made from them are sent to Sarvam. That includes any names they say.
- Photos of schoolbook pages are sent to Sarvam. They are made smaller first, which also removes details such as where they were taken. Only a small copy is kept, on the device, as the cover.
- The child is never recorded. The microphone is off while they read: see [the decision](docs/adr/0001-the-app-never-listens-to-the-child.md).
- The usage limit stores a scrambled form of the visitor's network address for up to two days, and nothing else about them.
- Books and recordings are kept in the browser on that device. There is no account or database, and deleting a book deletes its recordings from the device.
- To move to a new phone, the family saves one file and sends it to themselves. It holds their books, their own recordings and the child's progress, and it is not encrypted, so it should only go to people they trust.

## Known limits

- Photo reading has been tried on made-up pages, not yet on a real schoolbook. It keeps the first 30 short pages of a photo.
- The app does not measure reading. The adult is the judge.
- Clearing browser data deletes the books, unless the family has saved a backup file. The app asks the browser to protect them and can be put on the home screen, which stops iPhones from clearing them after a week without a visit. On an iPhone, the home-screen app starts empty, so a backup has to be opened there.
- Without a Redis store (see [Run it](#run-it)), each server copy counts usage alone, which slows abuse but does not cap spending.
- There are no notifications: Jumbo is waiting when the app is opened.

Project terms are in [GLOSSARY.md](GLOSSARY.md).
