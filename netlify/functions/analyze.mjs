// Football analysis: Gemini searches the web.
//  mode "meta"   -> confirms the fixture (competition, date, venue) for two teams.
//  mode "fields" -> fills a chunk of the framework fields.
// The Gemini key stays on the server (Netlify variable GEMINI_API_KEY).

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json" } });

const clean = (v, max = 600) => {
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

const parseObject = (raw) => {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  try { return JSON.parse(start >= 0 && end > start ? raw.slice(start, end + 1) : "{}"); }
  catch { return {}; }
};

export default async (req) => {
  if (req.method !== "POST") return json({ error: { message: "Method not allowed" } }, 405);
  const key = process.env.GEMINI_API_KEY;
  if (!key) return json({ error: { message: "GEMINI_API_KEY is not set on the server. Add it in Netlify, then redeploy." } }, 500);
  const denied = guard(req);
  if (denied) return json({ error: { message: denied } }, 403);

  let body;
  try { body = await req.json(); } catch { return json({ error: { message: "Invalid request" } }, 400); }
  const teamA = clean(body.teamA, 80);
  const teamB = clean(body.teamB, 80);
  const league = clean(body.league, 120);
  const date = clean(body.date, 20);
  const mode = body.mode === "meta" ? "meta" : "fields";
  if (!teamA || !teamB) return json({ error: { message: "Choose both teams first." } }, 400);

  const keys = (Array.isArray(body.keys) ? body.keys : [])
    .map((k) => String(k).replace(/[^a-z0-9_]/g, "")).filter(Boolean).slice(0, 80);
  if (mode === "fields" && !keys.length) return json({ error: { message: "No fields requested." } }, 400);

  const model = String(process.env.GEMINI_MODEL || "gemini-2.5-flash").trim();
  const context = `Match: ${teamA} (home) vs ${teamB} (away).` +
    (league ? ` Competition: ${league}.` : "") +
    (date ? ` Match date: ${date}.` : "");

  const prompt = mode === "meta"
    ? `You are a careful football researcher. ${context}
Search the web for the scheduled fixture between these two teams${date ? ` on ${date}` : " (the next one)"}.
Find the competition, the exact date (YYYY-MM-DD) and the stadium/venue where it is played.
Return ONLY one JSON object (no markdown) with the keys "matchFound" (true only if a reliable source confirms this exact fixture), "competition", "date" and "venue".
Never guess. If no source confirms the fixture, set "matchFound" to false and leave the other values as empty strings.`
    : `You are a careful football analyst. ${context}
Search the web for current information from several sources (official club sites, league tables, BBC Sport, ESPN, Sky Sports, Transfermarkt, FBref, Sofascore, Flashscore, recent news): league position, points, goal difference, recent form, injuries, suspensions, expected lineups, managers, travel, fixture congestion, statistics such as goals, xG and shots, and tactics.
Return ONLY one JSON object (no markdown) with exactly these keys: ${keys.join(", ")}.
Rules:
- Each value is plain text, at most 3 short sentences, with dates and numbers where known.
- Write exactly "No reliable data" when a search result does not confirm the value. Never invent lineups, injuries, xG, odds or statistics.
- Keys ending in _a describe ${teamA}; keys ending in _b describe ${teamB}; other keys describe the match.
- Give verdict fields as a short, reasoned view, not a guarantee.`;

  const payload = {
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    tools: [{ google_search: {} }],
    generationConfig: { maxOutputTokens: mode === "meta" ? 2000 : 8000, temperature: 0.3 },
  };

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 25000);
  let data;
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify(payload),
      signal: ctrl.signal,
    });
    const text = await res.text();
    if (!res.ok) return json({ error: { message: `Warlord AI could not finish (Gemini error ${res.status}). Try again in a moment.` } }, 502);
    data = JSON.parse(text);
  } catch (e) {
    return json({ error: { message: e?.name === "AbortError" ? "The web search took too long. Press Refresh Auto-Fill to try again." : "Could not reach Gemini from the server." } }, 502);
  } finally {
    clearTimeout(timer);
  }

  const cand = data?.candidates?.[0];
  const raw = (cand?.content?.parts || []).map((p) => p.text || "").join("");
  const parsed = parseObject(raw);
  const sources = (cand?.groundingMetadata?.groundingChunks || [])
    .map((c) => c.web).filter((w) => w?.uri).slice(0, 12).map((w) => ({ title: w.title || w.uri, url: w.uri }));

  if (!Object.keys(parsed).length) {
    return json({ error: { message: "Warlord AI's answer could not be read. Press Refresh Auto-Fill to try again." } }, 502);
  }
  if (mode === "meta") {
    return json({
      matchFound: parsed.matchFound === true,
      competition: clean(parsed.competition, 120),
      date: clean(parsed.date, 20),
      venue: clean(parsed.venue, 120),
      sources,
    });
  }

  const fields = {};
  for (const k of keys) fields[k] = clean(parsed[k]) || "No reliable data";
  return json({ fields, sources });
};

export const config = { path: "/api/analyze" };
