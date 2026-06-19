/* ===========================================================================
   Paws & Relax — chat widget
   Talks to the Netlify function at /.netlify/functions/chat, which keeps the
   Anthropic API key safely on the server. This file never sees the key.
   ========================================================================= */

(function () {
  "use strict";

  const toggleBtn = document.getElementById("chat-toggle");
  const panel = document.getElementById("chat-panel");
  const closeBtn = document.getElementById("chat-close");
  const messagesEl = document.getElementById("chat-messages");
  const form = document.getElementById("chat-form");
  const input = document.getElementById("chat-input");
  const sendBtn = document.getElementById("chat-send");

  const ENDPOINT = "/.netlify/functions/chat";
  const GREETING =
    "Hi there! 🐾 I'm the Paws & Relax helper. Ask me about our services, " +
    "prices, hours, or how to book a visit.";

  // Conversation history sent to the backend on each turn.
  // Roles are "user" / "assistant" to match the Anthropic Messages API.
  const history = [];

  let isWaiting = false;
  let greeted = false;

  /* ----- Panel open / close ----------------------------------------------- */

  function openPanel() {
    panel.hidden = false;
    toggleBtn.setAttribute("aria-expanded", "true");
    if (!greeted) {
      addMessage("bot", GREETING);
      greeted = true;
    }
    // Let the panel render before focusing the input.
    window.setTimeout(() => input.focus(), 50);
  }

  function closePanel() {
    panel.hidden = true;
    toggleBtn.setAttribute("aria-expanded", "false");
    toggleBtn.focus();
  }

  toggleBtn.addEventListener("click", () => {
    if (panel.hidden) {
      openPanel();
    } else {
      closePanel();
    }
  });

  closeBtn.addEventListener("click", closePanel);

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !panel.hidden) {
      closePanel();
    }
  });

  /* ----- Rendering helpers ------------------------------------------------ */

  function scrollToBottom() {
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function addMessage(role, text) {
    const el = document.createElement("div");
    el.className =
      "msg " +
      (role === "user" ? "msg-user" : role === "error" ? "msg-error" : "msg-bot");
    el.textContent = text;
    messagesEl.appendChild(el);
    scrollToBottom();
    return el;
  }

  function showTyping() {
    const el = document.createElement("div");
    el.className = "typing";
    el.id = "typing-indicator";
    el.innerHTML = "<span></span><span></span><span></span>";
    messagesEl.appendChild(el);
    scrollToBottom();
  }

  function hideTyping() {
    const el = document.getElementById("typing-indicator");
    if (el) el.remove();
  }

  function setWaiting(waiting) {
    isWaiting = waiting;
    sendBtn.disabled = waiting;
    input.disabled = waiting;
  }

  /* ----- Sending a message ------------------------------------------------ */

  async function sendMessage(text) {
    addMessage("user", text);
    history.push({ role: "user", content: text });

    setWaiting(true);
    showTyping();

    try {
      const res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history }),
      });

      hideTyping();

      if (!res.ok) {
        throw new Error("Request failed with status " + res.status);
      }

      const data = await res.json();
      const reply = (data && data.reply ? data.reply : "").trim();

      if (!reply) {
        throw new Error("Empty reply");
      }

      addMessage("bot", reply);
      history.push({ role: "assistant", content: reply });
    } catch (err) {
      hideTyping();
      addMessage(
        "error",
        "Sorry — I'm having trouble responding right now. Please try again in a " +
          "moment, or call us at (555) 123-4567."
      );
      // Drop the failed user turn so a retry doesn't send a broken history.
      if (history[history.length - 1] && history[history.length - 1].role === "user") {
        history.pop();
      }
    } finally {
      setWaiting(false);
      // Re-focus the input if the panel is still open.
      if (!panel.hidden) input.focus();
    }
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (isWaiting) return;

    const text = input.value.trim();
    if (!text) return;

    input.value = "";
    sendMessage(text);
  });
})();
