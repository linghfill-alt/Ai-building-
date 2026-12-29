// Server-side Gemini proxy for Warlord AI.
// The API key is read from the Netlify environment variable GEMINI_API_KEY,
// so it never reaches the browser.

const MODEL_RE = /^[a-zA-Z0-9.\-]{1,64}$/;

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json" } });

export default async (req) => {
  const key = process.env.GEMINI_API_KEY;

  // Status check used by the website on load.
  if (req.method === "GET") return json({ configured: !!key });

  if (req.method !== "POST") return json({ error: { message: "Method not allowed" } }, 405);
  if (!key) {
    return json({ error: { message: "GEMINI_API_KEY is not set on the server. Add it in Netlify → Environment variables, then redeploy." } }, 500);
  }

  let body;
  try { body = await req.json(); }
  catch { return json({ error: { message: "Invalid request body" } }, 400); }

  const model = String(body.model || "gemini-2.5-flash").trim();
  if (!MODEL_RE.test(model)) return json({ error: { message: "Invalid model name" } }, 400);

  const payload = {
    contents: Array.isArray(body.contents) ? body.contents : [],
    ...(body.systemInstruction ? { systemInstruction: body.systemInstruction } : {}),
    ...(body.search ? { tools: [{ google_search: {} }] } : {}),
  };

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 50000);
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify(payload),
        signal: ctrl.signal,
      }
    );
    const text = await res.text();
    return new Response(text, { status: res.status, headers: { "Content-Type": "application/json" } });
  } catch (e) {
    const msg = e?.name === "AbortError" ? "Gemini took too long to answer" : "Could not reach Gemini from the server";
    return json({ error: { message: msg } }, 502);
  } finally {
    clearTimeout(timer);
  }
};

export const config = { path: "/api/gemini" };
