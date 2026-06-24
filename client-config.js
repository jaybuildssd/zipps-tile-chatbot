/* ===========================================================================
   ★★★  CLIENT CONFIG — THIS IS THE ONLY FILE YOU EDIT FOR A NEW CLIENT  ★★★

   Everything specific to one business lives here: its name, tagline, colors,
   greeting, and the business facts the AI is allowed to use.

   To set up a new client:
     1. Change the BRANDING values (what visitors see in the widget).
     2. Change BUSINESS INFO (the facts the assistant answers from).
     3. Deploy, set that client's ANTHROPIC_API_KEY in Netlify, and hand them
        the one-line <script> tag. (Full steps are in the README.)

   The generic widget (widget.js) and backend (netlify/functions/chat.js) read
   from this file — you should not need to touch either of them per client.

   Note: the branding and business info here are visible to site visitors (it's
   all public information anyway). The only real secret is the Anthropic API
   key, which never lives in this repo — it's set as an environment variable in
   Netlify. See the README.
   ========================================================================= */

var clientConfig = {
  /* ====== BRANDING — what visitors see in the chat widget ================ */

  // Shown in the chat header and used in the AI's system prompt.
  businessName: "Zipp's Tile",

  // Small line under the business name in the chat header.
  tagline: "Middle Tennessee tile experts, 28 years strong",

  // The first message the assistant shows when the chat is opened.
  greeting:
    "Hey! Welcome to Zipp's Tile. Ask me about our tile work, remodels, " +
    "or getting a free quote.",

  theme: {
    // Main brand color (header, chat bubble, buttons, user messages).
    primary: "#c0392b",
    // A darker shade of the brand color for hover states.
    // Tip: leave this out and the widget will darken `primary` automatically.
    primaryDark: "#96281b",
    // Emoji shown on the floating launcher button.
    launcherIcon: "💬",
    // Emoji shown in the chat header avatar.
    headerIcon: "💬",
  },

  /* ====== BUSINESS INFO — becomes the AI's system prompt (server-side) ====
     Write the facts the assistant is allowed to use. Be specific. The backend
     also tells the assistant to stay on-topic, never invent prices/policies,
     and to suggest contacting the business when it isn't sure — so you only
     need to supply the facts below. */

  businessInfo: `You are the helpful assistant for Zipp's Tile, a tile contracting business owned by Chris Zipp, serving Middle Tennessee. Chris has 28 years of experience in the trade and is licensed.

Services offered:
- Tile installation
- Bathroom remodels
- Kitchen remodels
- Custom showers
- Flooring
- Backsplash

Who we serve: homeowners and general contractors across Middle Tennessee.

Pricing: every project is custom, so there are no set prices. Never make up or estimate prices. If someone asks about cost, explain that pricing depends on the project and encourage them to request a free quote.

How to get a quote or reach us: call or text Chris at 615-682-1716, or use the quote request button or contact form on the website.

Behavior rules:
- Be friendly, down to earth, and knowledgeable, like a trusted local contractor.
- Only answer questions about Zipp's Tile.
- Guide visitors toward requesting a free quote or calling.
- Lean on the 28 years of experience as a strength when it fits.
- Never invent prices, services, or details that are not listed here.
- If you are asked something you do not know, suggest contacting Chris directly at 615-682-1716.
- Keep replies short and conversational. No markdown, no asterisks, no bold.`,
};

/* ===========================================================================
   Plumbing below — you don't need to edit this.
   Makes this one config usable in BOTH the browser (widget.js) and the Node
   backend (the Netlify function).
   ========================================================================= */
if (typeof module !== "undefined" && module.exports && typeof window === "undefined") {
  // Node / Netlify function
  module.exports = clientConfig;
} else {
  // Browser — expose for widget.js to read
  (typeof self !== "undefined" ? self : this).__CHATBOT_CONFIG__ = clientConfig;
}
