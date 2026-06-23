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
  businessName: "Paws & Relax",

  // Small line under the business name in the chat header.
  tagline: "Ask us anything",

  // The first message the assistant shows when the chat is opened.
  greeting:
    "Hi there! 🐾 I'm the Paws & Relax helper. Ask me about our services, " +
    "prices, hours, or how to book a visit.",

  theme: {
    // Main brand color (header, chat bubble, buttons, user messages).
    primary: "#2f8f83",
    // A darker shade of the brand color for hover states.
    // Tip: leave this out and the widget will darken `primary` automatically.
    primaryDark: "#246d63",
    // Emoji shown on the floating launcher button.
    launcherIcon: "💬",
    // Emoji shown in the chat header avatar.
    headerIcon: "🐾",
  },

  /* ====== BUSINESS INFO — becomes the AI's system prompt (server-side) ====
     Write the facts the assistant is allowed to use. Be specific. The backend
     also tells the assistant to stay on-topic, never invent prices/policies,
     and to suggest contacting the business when it isn't sure — so you only
     need to supply the facts below. */

  businessInfo: `ABOUT THE BUSINESS
- Name: Paws & Relax Dog Grooming
- Location: 142 Oak Street, San Diego
- Hours: Open Tuesday–Saturday, 8am–5pm. Closed Sunday and Monday.

SERVICES & PRICES (prices vary by dog size and coat; a final quote is given at drop-off)
- Bath & brush: from $40
- Full groom (bath, haircut, nails, ears): from $70
- Nail trim: $15

BOOKING
- By appointment only. Customers can call (555) 123-4567 or book online.
- Walk-ins are accepted for nail trims only, subject to availability.

POLICIES
- 24-hour cancellation notice required.
- Dogs must be up to date on vaccinations.
- All breeds and sizes welcome.

FREQUENTLY ASKED
- A full groom usually takes 2–3 hours.
- We do not sedate dogs — gentle handling only.
- We do not groom cats at this time.`,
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
