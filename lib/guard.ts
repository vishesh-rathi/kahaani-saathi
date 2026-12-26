import "server-only";
import { describe } from "./sarvam";
import { findLanguage, type Language } from "./languages";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const PER_VISITOR_PER_MINUTE = 60;
const PER_INSTANCE_PER_DAY = 4000;

// Counts live in memory, so each server instance keeps its own. This slows down
// abuse of the public link; the hard limit is the credit balance on the key.
const visitors = new Map<string, { count: number; resets: number }>();
let today = { count: 0, resets: 0 };

function overLimit(request: Request): boolean {
  const now = Date.now();
  if (now > today.resets) today = { count: 0, resets: now + DAY };
  if (visitors.size > 5000) for (const [k, v] of visitors) if (now > v.resets) visitors.delete(k);

  const who = request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  let visitor = visitors.get(who);
  if (!visitor || now > visitor.resets) visitors.set(who, (visitor = { count: 0, resets: now + MINUTE }));
  return ++visitor.count > PER_VISITOR_PER_MINUTE || ++today.count > PER_INSTANCE_PER_DAY;
}

export class BadRequest extends Error {}

/** Wraps a route with the same-site check, the usage limit and error handling. */
export function guarded(handler: (request: Request) => Promise<Response>) {
  return async (request: Request): Promise<Response> => {
    const site = request.headers.get("sec-fetch-site");
    if (site && site !== "same-origin") return Response.json({ error: "forbidden" }, { status: 403 });
    if (overLimit(request)) return Response.json({ error: "too_many_requests" }, { status: 429 });
    try {
      return await handler(request);
    } catch (error) {
      if (error instanceof BadRequest) return Response.json({ error: error.message }, { status: 400 });
      console.error(new URL(request.url).pathname, describe(error));
      return Response.json({ error: "unavailable" }, { status: 502 });
    }
  };
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") throw new BadRequest("bad_json");
  return body as Record<string, unknown>;
}

export function needLanguage(code: unknown): Language {
  const lang = findLanguage(code);
  if (!lang) throw new BadRequest("bad_language");
  return lang;
}

export function needTexts(value: unknown, maxItems: number, maxLength: number): string[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > maxItems) throw new BadRequest("bad_text");
  return value.map((v) => needText(v, maxLength));
}

export function needText(value: unknown, maxLength: number): string {
  if (typeof value !== "string" || !value.trim() || value.length > maxLength) throw new BadRequest("bad_text");
  return value.trim();
}

export function needAudio(value: unknown): Blob {
  if (!(value instanceof Blob) || value.size === 0 || value.size > 4_000_000) throw new BadRequest("bad_audio");
  return value;
}

export function needImage(value: unknown): Blob {
  if (!(value instanceof Blob) || value.type !== "image/jpeg" || value.size === 0 || value.size > 4_000_000) throw new BadRequest("bad_image");
  return value;
}
