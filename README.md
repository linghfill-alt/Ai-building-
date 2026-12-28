# Warlord Football Analysis

Warlord AI calls Google Gemini through a Netlify function, so the API key stays on the server.

## One-time setup (on Netlify)
1. Put this folder in a GitHub repository, then in Netlify choose **Add new site → Import an existing project** and pick the repo.
   Build command and publish folder are read from `netlify.toml`.
2. In the site, go to **Site configuration → Environment variables** and add:
   - Key: `GEMINI_API_KEY`
   - Value: your Gemini key from Google AI Studio (https://aistudio.google.com/apikey)
3. Trigger a deploy (**Deploys → Trigger deploy**).
4. Open the site, go to Settings → Warlord AI, and press **Test Connection**.

## Run locally
```bash
npm install
npm run dev
```
Local chat needs the function too: run `npx netlify dev` instead of `npm run dev`, with `GEMINI_API_KEY` set in your shell.

## Files
- `src/App.tsx` — the app (main editable file)
- `src/index.css` — styles
- `netlify/functions/gemini.mjs` — server-side Gemini proxy (holds the key)
- `netlify.toml` — build and function settings
