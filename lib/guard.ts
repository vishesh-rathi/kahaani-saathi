import "server-only";
import { describe } from "./sarvam";
import { findLanguage, type Language } from "./languages";
import { overLimit } from "./limit";

export class BadRequest extends Error {}

/** Browsers always say where a POST came from, so one without that is not our page. */
function isOurPage(request: Request): boolean {
  const origin = request.headers.get("origin");
  const site = request.headers.get("sec-fetch-site");
  return origin !== null && URL.canParse(origin) && new URL(origin).host === request.headers.get("host") && (site === null || site === "same-origin");
}

/** Wraps a route with the same-site check, the usage limit and error handling. `cost` is in units: a spoken line is 1. */
export function guarded(cost: number, handler: (request: Request) => Promise<Response>) {
  return async (request: Request): Promise<Response> => {
    if (!isOurPage(request)) return Response.json({ error: "forbidden" }, { status: 403 });
    const wait = await overLimit(request, cost);
    if (wait) return Response.json({ error: "too_many_requests" }, { status: 429, headers: { "Retry-After": String(wait) } });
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
