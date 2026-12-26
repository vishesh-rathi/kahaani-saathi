import "server-only";
import { createHmac } from "node:crypto";

// Usage limits that hold across every copy of the server, because the counts
// live in Redis. Each request costs units, roughly by what it costs on Sarvam.

interface Limit {
  name: string;
  /** Units allowed in the window. */
  max: number;
  /** Seconds. */
  window: number;
}

const MINUTE = 60;
const DAY = 24 * 60 * MINUTE;

// Many families can share one address on Indian mobile networks, so the limits
// per visitor are roomy. The one for everybody is what protects the credits.
const PER_VISITOR: Limit[] = [
  { name: "minute", max: 180, window: MINUTE },
  { name: "day", max: 4000, window: DAY },
];
const EVERYBODY: Limit = { name: "all", max: 10_000, window: DAY };

/** Checks every limit and only then counts, in one step, so requests at the same moment cannot slip past. */
const SCRIPT = `
local cost = tonumber(ARGV[1])
for i = 1, #KEYS / 2 do
  local a = 2 + (i - 1) * 3
  local used = tonumber(redis.call('GET', KEYS[i * 2 - 1]) or '0')
  local before = tonumber(redis.call('GET', KEYS[i * 2]) or '0')
  if used + before * tonumber(ARGV[a + 2]) + cost > tonumber(ARGV[a]) then return i end
end
for i = 1, #KEYS / 2 do
  redis.call('INCRBY', KEYS[i * 2 - 1], cost)
  redis.call('EXPIRE', KEYS[i * 2 - 1], tonumber(ARGV[3 + (i - 1) * 3]) * 2)
end
return 0`;

interface Counter {
  max: number;
  window: number;
  now: string;
  before: string;
  /** How much of the previous window still counts, so nobody gets a double allowance at the turn. */
  carry: number;
  left: number;
}

function counters(limits: { limit: Limit; who: string }[], seconds: number): Counter[] {
  return limits.map(({ limit: { name, max, window }, who }) => {
    const bucket = Math.floor(seconds / window);
    const passed = seconds - bucket * window;
    const key = (b: number) => `limit:${name}:${who}:${b}`;
    return { max, window, now: key(bucket), before: key(bucket - 1), carry: 1 - passed / window, left: Math.ceil(window - passed) };
  });
}

const redis = () => {
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url, token } : undefined;
};

async function countInRedis(store: { url: string; token: string }, all: Counter[], cost: number): Promise<number> {
  const response = await fetch(store.url, {
    method: "POST",
    headers: { Authorization: `Bearer ${store.token}`, "Content-Type": "application/json" },
    body: JSON.stringify(["EVAL", SCRIPT, all.length * 2, ...all.flatMap((c) => [c.now, c.before]), cost, ...all.flatMap((c) => [c.max, c.window, c.carry.toFixed(4)])]),
    cache: "no-store",
    signal: AbortSignal.timeout(1500),
  });
  const { result } = (await response.json()) as { result?: unknown };
  if (!response.ok || typeof result !== "number") throw new Error(`Redis answered ${response.status}`);
  return result;
}

// Used without Redis, or while it cannot be reached: each server copy counts alone.
const memory = new Map<string, { count: number; until: number }>();

function countInMemory(all: Counter[], cost: number, seconds: number): number {
  if (memory.size > 5000) for (const [key, entry] of memory) if (entry.until < seconds) memory.delete(key);
  const read = (key: string) => memory.get(key)?.count ?? 0;
  const blocked = all.findIndex((c) => read(c.now) + read(c.before) * c.carry + cost > c.max);
  if (blocked >= 0) return blocked + 1;
  for (const c of all) memory.set(c.now, { count: read(c.now) + cost, until: seconds + c.window * 2 });
  return 0;
}

/** Addresses are scrambled before they are stored, so the counts cannot be traced back to a person. */
function visitor(request: Request): string {
  const address = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  // One home often has a whole IPv6 block, so only the network half counts.
  const network = address.includes(":") ? address.split(":").slice(0, 4).join(":") : address;
  return createHmac("sha256", redis()?.token ?? "local").update(network).digest("hex").slice(0, 24);
}

/** Counts a request. Returns the seconds to wait if it is over a limit, or 0 if it may go ahead. */
export async function overLimit(request: Request, cost: number): Promise<number> {
  const seconds = Date.now() / 1000;
  const who = visitor(request);
  const all = counters([...PER_VISITOR.map((limit) => ({ limit, who })), { limit: EVERYBODY, who: "everybody" }], seconds);
  const store = redis();
  let blocked: number;
  try {
    blocked = store ? await countInRedis(store, all, cost) : countInMemory(all, cost, seconds);
  } catch (error) {
    console.error("Shared usage limit is down, counting on this server only:", error instanceof Error ? error.message : "unknown error");
    blocked = countInMemory(all, cost, seconds);
  }
  return blocked ? all[blocked - 1].left : 0;
}
