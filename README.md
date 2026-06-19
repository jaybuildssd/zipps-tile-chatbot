# Paws & Relax — AI Chatbot Demo

A small, deployable demo: a clean one-page landing site for a fictional dog
grooming salon, with a floating AI chat widget. The chat is powered by Claude
(Anthropic) through a **Netlify serverless function**, so the API key stays
safely on the server and never reaches the browser.

## What's inside

| File | Purpose |
| --- | --- |
| `index.html` | The landing page (hero, services, hours, contact, chat widget markup) |
| `styles.css` | All styling, fully mobile-responsive |
| `script.js` | Chat widget behavior (open/close, send, typing indicator, errors) |
| `netlify/functions/chat.js` | Secure backend: calls the Claude API using your key |
| `netlify.toml` | Tells Netlify where the functions live and how to publish the site |
| `package.json` | Declares the `@anthropic-ai/sdk` dependency |
| `.gitignore` | Keeps `node_modules` and `.env` files out of git |
| `.env.example` | Template for local development |

The frontend posts the conversation to `/.netlify/functions/chat`. The function
adds the business "system prompt," calls Claude's fast **Haiku** model, and
returns the reply.

---

## Deploy to Netlify (the short version)

You do **not** need to run a build. Netlify serves the static files and runs the
function for you.

### 1. Put the code on GitHub

Create a new repository on GitHub and push this folder to it. (A git repo is
already initialized here with one commit, so you only need to add your remote
and push.)

```bash
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPO.git
git branch -M main
git push -u origin main
```

### 2. Create the site on Netlify

1. Go to **https://app.netlify.com/** and log in.
2. Click **Add new site → Import an existing project**.
3. Choose **GitHub** and pick the repository you just pushed.
4. Leave the build settings as they are — there's no build command. The
   `netlify.toml` already sets the publish folder and the functions directory.
5. Click **Deploy site**.

### 3. Add your API key (this is the important step)

The site will deploy, but the chat won't work until the key is set.

1. In your site's dashboard, go to **Site configuration → Environment variables**
   (older UI: **Site settings → Environment variables**).
2. Click **Add a variable → Add a single variable**.
3. Set:
   - **Key:** `ANTHROPIC_API_KEY`
   - **Value:** your Anthropic API key (get one at
     https://console.anthropic.com/ → **API Keys**)
4. Save.
5. Go to **Deploys → Trigger deploy → Deploy site** so the function picks up the
   new variable.

That's it — open your site and click the 💬 button in the bottom-right corner.

> **Where the key lives:** only in Netlify's environment variables. The function
> reads it from `process.env.ANTHROPIC_API_KEY`. It is never written into the
> code and never sent to the browser.

---

## Run it locally (optional)

You'll need [Node.js](https://nodejs.org/) installed.

```bash
# 1. Install dependencies
npm install

# 2. Add your key for local use
cp .env.example .env
#   then edit .env and paste your real ANTHROPIC_API_KEY

# 3. Start the local dev server (serves the site AND the function)
npx netlify dev
```

Netlify Dev will print a local URL (usually http://localhost:8888). Open it and
try the chat. `netlify dev` automatically loads variables from `.env`.

> Opening `index.html` directly (without `netlify dev`) will show the page, but
> the chat will fail because the `/.netlify/functions/chat` endpoint won't be
> running.

---

## Customizing it for a real business

- **Business facts:** edit `SYSTEM_PROMPT` in `netlify/functions/chat.js`.
- **Page content:** edit `index.html`.
- **Colors & fonts:** edit the variables at the top of `styles.css`.
- **Model:** the function uses `claude-haiku-4-5` (fast and low-cost). You can
  change `MODEL` in `chat.js` — see https://docs.anthropic.com for current
  model IDs.

---

## Notes

- The function caps conversation length and message size to keep costs and
  payloads sane.
- If a request fails, the widget shows a friendly message in the chat instead
  of breaking, and invites the user to call the salon.
