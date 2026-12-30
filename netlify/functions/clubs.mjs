// Lists the clubs in a league for the current season, using Gemini with web search.
// The Gemini key stays on the server (Netlify variable GEMINI_API_KEY).

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json" } });

const clean = (v, max = 120) => {
  const text = typeof v === "string" ? v
    : Array.isArray(v) ? v.join(" ")
    : v && typeof v === "object" ? JSON.stringify(v)
    : String(v ?? "");
  return text.replace(/\s+/g, " ").trim().slice(0, max);
};

// Only your own site may call this function, and each visitor has an hourly limit.
// Netlify sets URL to your site's address.
const HOURLY_LIMIT = 120;
const hits = new Map();
const guard = (req) => {
  const site = process.env.URL;
  if (site) {
    const origin = req.headers.get("origin");
    if (!origin || origin !== new URL(site).origin) return "Requests must come from the Warlord website.";
  }
  const ip = req.headers.get("x-nf-client-connection-ip") || req.headers.get("x-forwarded-for") || "unknown";
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 3600000);
  if (recent.length >= HOURLY_LIMIT) return "Too many requests for now. Try again in an hour.";
  recent.push(now);
  hits.set(ip, recent);
  return "";
};

export default async (req) => {
  if (req.method !== "POST") return json({ error: { message: "Method not allowed" } }, 405);
  const key = process.env.GEMINI_API_KEY;
  if (!key) return json({ error: { message: "GEMINI_API_KEY is not set on the server." } }, 500);
  const denied = guard(req);
  if (denied) return json({ error: { message: denied } }, 403);

  let body;
  try { body = await req.json(); } catch { return json({ error: { message: "Invalid request" } }, 400); }
  const league = clean(body.league);
  if (!league) return json({ error: { message: "Choose a league first." } }, 400);

  const model = String(process.env.GEMINI_MODEL || "gemini-2.5-flash").trim();
  const prompt = `Search the web for the official table or fixtures of the ${league} for the current season.
List every club that is in this league right now (not relegated or promoted clubs from earlier seasons).
Use the common English club name as people write it.
Return ONLY a JSON array of plain strings (no markdown), for example ["Club One", "Club Two"].`;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 25000);
  let data;
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        tools: [{ google_search: {} }],
        generationConfig: { maxOutputTokens: 4000, temperature: 0.2 },
      }),
      signal: ctrl.signal,
    });
    const text = await res.text();
    if (!res.ok) return json({ error: { message: `Could not load the clubs (Gemini error ${res.status}). Try again.` } }, 502);
    data = JSON.parse(text);
  } catch (e) {
    return json({ error: { message: e?.name === "AbortError" ? "Loading the clubs took too long. Try again." : "Could not reach Gemini from the server." } }, 502);
  } finally {
    clearTimeout(timer);
  }

  const raw = (data?.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("");
  const start = raw.indexOf("[");
  const end = raw.lastIndexOf("]");
  let list = [];
  try { list = JSON.parse(start >= 0 && end > start ? raw.slice(start, end + 1) : "[]"); } catch { list = []; }
  const clubs = [...new Set((Array.isArray(list) ? list : []).map((c) => clean(c, 60)).filter(Boolean))].slice(0, 60);
  if (!clubs.length) return json({ error: { message: "No clubs came back for this league. Try again, or type the club name." } }, 502);
  return json({ clubs });
};

export const config = { path: "/api/clubs" };
