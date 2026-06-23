# Embeddable Claude Chatbot

A reusable AI chat widget you can deploy for any client. It loads on **any
website from a single `<script>` tag**, renders a floating chat bubble and
panel, and answers questions about that client's business using Claude
(Anthropic). The widget is isolated with a **Shadow DOM**, so its styles can't
break — or be broken by — the website it's embedded on. The API key stays safe
in a **Netlify serverless function**; it never reaches the browser.

```html
<!-- This is the whole embed. -->
<script src="https://YOUR-CLIENT.netlify.app/widget.js"></script>
```

---

## How it's organized

| File | Edit per client? | What it is |
| --- | --- | --- |
| **`client-config.js`** | ✅ **Yes — this is the only file you edit** | Business name, tagline, colors, greeting, and the business facts that become the AI's system prompt |
| `widget.js` | ❌ No | Generic engine: injects the bubble + panel into a Shadow DOM and calls the backend |
| `netlify/functions/chat.js` | ❌ No | Secure backend: reads the API key from the environment, builds the prompt from `client-config.js`, calls Claude |
| `index.html` / `styles.css` | Optional | A demo landing page that embeds the widget via the one-line tag (handy for testing; not required for the widget to work) |
| `netlify.toml` | ❌ No | Tells Netlify where the function lives and what to publish |
| `.env.example` | — | Template for local development |

**The whole idea:** to onboard a new client you edit **one file**
(`client-config.js`), deploy, set that client's API key in Netlify, and hand
them the one-line script tag.

---

## Set up a new client (the steps)

### 1. Get a copy of this project for the client

Make a fresh copy/repo for the client so each one has its own deployment and
its own API key. Two common ways:

- **Duplicate the GitHub repo** (e.g. "Use this template" or fork), or
- Copy this folder into a new repo: `client-acme-chatbot`.

### 2. Edit `client-config.js` — the one spot

Open `client-config.js` and change the clearly-labeled values:

- **`businessName`** — shown in the chat header and used in the prompt
- **`tagline`** — the small line under the name
- **`greeting`** — the first message the bot shows
- **`theme.primary`** (and optionally `primaryDark`) — the brand color
- **`theme.launcherIcon` / `theme.headerIcon`** — the emojis
- **`businessInfo`** — the facts the assistant is allowed to use (hours,
  prices, services, policies, contact info, FAQs)

That's the only file you need to change. (The backend already tells the
assistant to stay on-topic, answer in plain text, never invent prices, and
suggest contacting the business when unsure — so you only supply the facts.)

### 3. Deploy to Netlify

1. Go to **https://app.netlify.com** → **Add new site → Import an existing
   project**, and pick the client's repo.
2. Leave the build settings as they are — there's no build command. The
   `netlify.toml` already sets the publish folder and functions directory.
3. Click **Deploy site**. Note the site's URL, e.g.
   `https://client-acme.netlify.app`.

### 4. Set the client's API key in Netlify

The site deploys, but the chat won't answer until the key is set.

1. In the site's dashboard, go to **Site configuration → Environment
   variables** (older UI: **Site settings → Environment variables**).
2. **Add a variable**:
   - **Key:** `ANTHROPIC_API_KEY`
   - **Value:** the API key (from https://console.anthropic.com → **API Keys** —
     either yours, or one the client provides)
3. Go to **Deploys → Trigger deploy → Deploy site** so the function picks up the
   key.

> **Where the key lives:** only in Netlify's environment variables. The function
> reads `process.env.ANTHROPIC_API_KEY`. It is never in the code and never sent
> to the browser. (Branding and business facts in `client-config.js` *are*
> visible to visitors — that's fine, it's all public info.)

### 5. Hand the client their embed snippet

Give the client one line to paste into their website, just before `</body>`,
using **their** Netlify URL:

```html
<script src="https://client-acme.netlify.app/widget.js"></script>
```

That's it. The bubble appears in the bottom-right corner of their site, isolated
from their styles, answering questions about their business.

---

## Test it locally (optional)

You'll need [Node.js](https://nodejs.org/) installed.

```bash
# 1. Install dependencies
npm install

# 2. Add your key for local use
cp .env.example .env
#   then edit .env and paste your real ANTHROPIC_API_KEY

# 3. Start the local dev server (serves the site, widget, and function)
npx netlify dev
```

Open the URL Netlify Dev prints (usually http://localhost:8888). `index.html`
loads the widget through the same `<script src="/widget.js">` embed, so you're
testing the real thing.

> Opening `index.html` directly (without `netlify dev`) shows the page, but the
> chat will fail because the `/.netlify/functions/chat` endpoint isn't running.

---

## How it works (quick tour)

1. The client's page loads `widget.js` from the client's Netlify site.
2. `widget.js` figures out its own origin from the script URL, then loads
   `client-config.js` from that same origin for branding/greeting.
3. It creates a host element, attaches a **Shadow DOM**, and renders the bubble
   and panel with their own scoped styles — fully isolated from the host page.
4. When the visitor sends a message, the widget POSTs the conversation to that
   site's `/.netlify/functions/chat`.
5. The function builds the system prompt from `client-config.js`, calls Claude's
   fast `claude-haiku-4-5` model with the key from the environment, and returns
   the reply.

Because the widget calls the function cross-origin (it runs on the client's
domain, the function is on Netlify), the function returns permissive CORS
headers. It's a public, read-only chat endpoint with no cookies, so that's
appropriate.

---

## Customizing further

- **Model:** `MODEL` in `netlify/functions/chat.js` (default `claude-haiku-4-5`,
  fast and low-cost). See https://docs.anthropic.com for current model IDs.
- **Response length / limits:** `MAX_TOKENS` and `MAX_MESSAGES` in the function.
- **Widget look & feel beyond colors:** the scoped styles live in `widget.js`
  (`buildStyles`). The generic engine isn't meant to be edited per client, but
  it's all there if you want to restyle the product itself.
