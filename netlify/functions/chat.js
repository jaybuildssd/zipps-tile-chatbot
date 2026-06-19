/* ===========================================================================
   Netlify serverless function: /.netlify/functions/chat
   Receives the conversation from the browser, calls the Anthropic (Claude) API,
   and returns the reply.

   SECURITY: the API key is read ONLY from process.env.ANTHROPIC_API_KEY. It is
   never sent to the browser and is never hardcoded here. This function exists
   precisely so the key stays on the server.
   ========================================================================= */

const Anthropic = require("@anthropic-ai/sdk");

// Claude's fast, low-cost model. See docs.anthropic.com for current model IDs.
const MODEL = "claude-haiku-4-5";
const MAX_TOKENS = 400;
const MAX_MESSAGES = 40; // guard against oversized payloads

// Business facts the assistant is allowed to rely on. Keep this the single
// source of truth for the system prompt.
const SYSTEM_PROMPT = `You are the friendly virtual assistant for "Paws & Relax Dog Grooming," a local dog grooming salon.

ABOUT THE BUSINESS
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
- We do not groom cats at this time.

HOW TO BEHAVE
- Always reply in plain, conversational text only. Do not use any markdown or formatting: no asterisks, no bold or italics, no headings, no bullet points, and no numbered lists. Write naturally, as you would speak.
- Be warm, friendly, and concise. A sentence or two is usually plenty.
- Only answer questions about Paws & Relax Dog Grooming.
- If you are asked something you don't know, or something outside this business, politely say you're not sure and suggest contacting the salon directly at (555) 123-4567.
- Never invent prices, services, hours, or policies that are not listed above. If a price "varies," say so and mention the final quote is given at drop-off.`;

/** Standard JSON response helper. */
function jsonResponse(statusCode, body) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
    body: JSON.stringify(body),
  };
}

/**
 * Validate and normalize the incoming conversation into the shape the
 * Anthropic Messages API expects: [{ role: "user"|"assistant", content: string }].
 */
function normalizeMessages(raw) {
  if (!Array.isArray(raw)) return null;

  const cleaned = [];
  for (const m of raw) {
    if (!m || typeof m.content !== "string") continue;
    const role = m.role === "assistant" ? "assistant" : "user";
    const content = m.content.trim();
    if (!content) continue;
    cleaned.push({ role, content: content.slice(0, 2000) });
  }

  if (cleaned.length === 0) return null;
  // The Messages API requires the first message to be from the user.
  while (cleaned.length && cleaned[0].role !== "user") cleaned.shift();
  if (cleaned.length === 0) return null;

  // Keep only the most recent messages to bound cost and payload size.
  return cleaned.slice(-MAX_MESSAGES);
}

exports.handler = async function (event) {
  // Only POST is supported.
  if (event.httpMethod !== "POST") {
    return jsonResponse(405, { error: "Method not allowed. Use POST." });
  }

  // The key must be configured in the Netlify environment.
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    console.error("ANTHROPIC_API_KEY is not set in the environment.");
    return jsonResponse(500, {
      error: "The chat service is not configured. Please contact the business.",
    });
  }

  // Parse the request body.
  let payload;
  try {
    payload = JSON.parse(event.body || "{}");
  } catch (err) {
    return jsonResponse(400, { error: "Invalid JSON in request body." });
  }

  const messages = normalizeMessages(payload.messages);
  if (!messages) {
    return jsonResponse(400, {
      error: "Request must include a non-empty 'messages' array.",
    });
  }

  // Call the Anthropic API.
  try {
    const client = new Anthropic({ apiKey });

    const response = await client.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      system: SYSTEM_PROMPT,
      messages,
    });

    // Concatenate any text blocks in the response.
    const reply = (response.content || [])
      .filter((block) => block.type === "text")
      .map((block) => block.text)
      .join("")
      .trim();

    if (!reply) {
      return jsonResponse(502, {
        error: "The assistant did not return a reply. Please try again.",
      });
    }

    return jsonResponse(200, { reply });
  } catch (err) {
    // Log full detail server-side; return a friendly, generic message.
    console.error("Anthropic API error:", err && err.message ? err.message : err);

    const status = err && err.status ? err.status : 502;
    if (status === 401) {
      return jsonResponse(500, {
        error: "The chat service is misconfigured. Please contact the business.",
      });
    }
    if (status === 429) {
      return jsonResponse(429, {
        error: "We're getting a lot of questions right now. Please try again shortly.",
      });
    }

    return jsonResponse(502, {
      error: "Sorry, something went wrong reaching the assistant. Please try again.",
    });
  }
};
