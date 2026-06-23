/* ===========================================================================
   Embeddable chat widget — GENERIC ENGINE (do not edit per client).

   A client embeds this with a single tag:
     <script src="https://THEIR-SITE.netlify.app/widget.js"></script>

   On load it:
     1. Finds its own origin from the <script> src.
     2. Loads client-config.js from that same origin (branding + greeting).
     3. Renders a chat bubble + panel inside a Shadow DOM, so the widget's
        styles can't break — or be broken by — the host website.
     4. Sends messages to that site's secure Netlify function, which holds the
        API key and calls Claude.

   Per-client changes live in client-config.js — not here.
   ========================================================================= */

(function () {
  "use strict";

  // Don't initialize twice if the tag is included more than once.
  if (window.__CHATBOT_WIDGET_LOADED__) return;
  window.__CHATBOT_WIDGET_LOADED__ = true;

  // ----- Work out where this script is served from -------------------------
  // currentScript is reliable while the script is first executing.
  var thisScript =
    document.currentScript ||
    document.querySelector('script[src*="widget.js"]');

  var BASE;
  try {
    BASE = new URL(thisScript.src).origin;
  } catch (e) {
    BASE = window.location.origin;
  }

  var CONFIG_URL = BASE + "/client-config.js";
  var CHAT_ENDPOINT = BASE + "/.netlify/functions/chat";

  // ----- Load the client config, then start --------------------------------
  function loadConfig(done) {
    if (window.__CHATBOT_CONFIG__) {
      done(window.__CHATBOT_CONFIG__);
      return;
    }
    var s = document.createElement("script");
    s.src = CONFIG_URL;
    s.onload = function () {
      done(window.__CHATBOT_CONFIG__ || null);
    };
    s.onerror = function () {
      done(null);
    };
    document.head.appendChild(s);
  }

  function whenBodyReady(fn) {
    if (document.body) {
      fn();
    } else {
      document.addEventListener("DOMContentLoaded", fn);
    }
  }

  // ----- Small color helper: darken a hex color by a fraction (0..1) -------
  function darken(hex, amount) {
    try {
      var c = String(hex).replace("#", "");
      if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
      var num = parseInt(c, 16);
      var r = Math.max(0, Math.round(((num >> 16) & 255) * (1 - amount)));
      var g = Math.max(0, Math.round(((num >> 8) & 255) * (1 - amount)));
      var b = Math.max(0, Math.round((num & 255) * (1 - amount)));
      return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
    } catch (e) {
      return hex;
    }
  }

  // ----- Build the widget --------------------------------------------------
  function init(rawConfig) {
    var config = rawConfig || {};
    var theme = config.theme || {};

    var primary = theme.primary || "#2f8f83";
    var primaryDark = theme.primaryDark || darken(primary, 0.2);
    var launcherIcon = theme.launcherIcon || "💬";
    var headerIcon = theme.headerIcon || "💬";
    var businessName = config.businessName || "Chat";
    var tagline = config.tagline || "Ask us anything";
    var greeting =
      config.greeting || "Hi! 👋 How can I help you today?";

    // Conversation history sent to the backend each turn.
    var history = [];
    var isWaiting = false;
    var greeted = false;

    // ----- Host element + Shadow DOM (full style isolation) ----------------
    var host = document.createElement("div");
    host.setAttribute("data-chatbot-widget", "");
    // Keep the host itself out of the host page's layout/flow concerns.
    host.style.all = "initial";
    host.style.position = "fixed";
    host.style.zIndex = "2147483000"; // above almost anything
    host.style.bottom = "0";
    host.style.right = "0";
    document.body.appendChild(host);

    var root = host.attachShadow({ mode: "open" });

    var style = document.createElement("style");
    style.textContent = buildStyles(primary, primaryDark);
    root.appendChild(style);

    var ui = document.createElement("div");
    ui.className = "cb-root";
    ui.innerHTML = buildMarkup({
      launcherIcon: launcherIcon,
      headerIcon: headerIcon,
      businessName: businessName,
      tagline: tagline,
    });
    root.appendChild(ui);

    // ----- Element refs (scoped to the shadow root) ------------------------
    var launcher = root.querySelector(".cb-launcher");
    var panel = root.querySelector(".cb-panel");
    var closeBtn = root.querySelector(".cb-close");
    var messagesEl = root.querySelector(".cb-messages");
    var form = root.querySelector(".cb-form");
    var input = root.querySelector(".cb-input");
    var sendBtn = root.querySelector(".cb-send");

    // ----- Open / close ----------------------------------------------------
    function openPanel() {
      panel.hidden = false;
      launcher.setAttribute("aria-expanded", "true");
      if (!greeted) {
        addMessage("bot", greeting);
        greeted = true;
      }
      setTimeout(function () {
        input.focus();
      }, 50);
    }

    function closePanel() {
      panel.hidden = true;
      launcher.setAttribute("aria-expanded", "false");
      launcher.focus();
    }

    launcher.addEventListener("click", function () {
      if (panel.hidden) openPanel();
      else closePanel();
    });
    closeBtn.addEventListener("click", closePanel);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !panel.hidden) closePanel();
    });

    // ----- Rendering helpers ----------------------------------------------
    function scrollToBottom() {
      messagesEl.scrollTop = messagesEl.scrollHeight;
    }

    function addMessage(role, text) {
      var el = document.createElement("div");
      el.className =
        "cb-msg " +
        (role === "user"
          ? "cb-msg-user"
          : role === "error"
          ? "cb-msg-error"
          : "cb-msg-bot");
      el.textContent = text;
      messagesEl.appendChild(el);
      scrollToBottom();
    }

    function showTyping() {
      var el = document.createElement("div");
      el.className = "cb-typing";
      el.setAttribute("data-typing", "");
      el.innerHTML = "<span></span><span></span><span></span>";
      messagesEl.appendChild(el);
      scrollToBottom();
    }

    function hideTyping() {
      var el = root.querySelector("[data-typing]");
      if (el) el.remove();
    }

    function setWaiting(waiting) {
      isWaiting = waiting;
      sendBtn.disabled = waiting;
      input.disabled = waiting;
    }

    // ----- Send a message --------------------------------------------------
    function sendMessage(text) {
      addMessage("user", text);
      history.push({ role: "user", content: text });

      setWaiting(true);
      showTyping();

      fetch(CHAT_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history }),
      })
        .then(function (res) {
          if (!res.ok) throw new Error("Request failed: " + res.status);
          return res.json();
        })
        .then(function (data) {
          hideTyping();
          var reply = (data && data.reply ? data.reply : "").trim();
          if (!reply) throw new Error("Empty reply");
          addMessage("bot", reply);
          history.push({ role: "assistant", content: reply });
        })
        .catch(function () {
          hideTyping();
          addMessage(
            "error",
            "Sorry — I'm having trouble responding right now. Please try " +
              "again in a moment."
          );
          // Drop the failed user turn so a retry sends a clean history.
          if (
            history.length &&
            history[history.length - 1].role === "user"
          ) {
            history.pop();
          }
        })
        .then(function () {
          setWaiting(false);
          if (!panel.hidden) input.focus();
        });
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (isWaiting) return;
      var text = input.value.trim();
      if (!text) return;
      input.value = "";
      sendMessage(text);
    });
  }

  // ----- Markup (lives inside the shadow root) -----------------------------
  function buildMarkup(o) {
    return [
      '<button class="cb-launcher" aria-label="Open chat" aria-expanded="false">',
      '  <span class="cb-launcher-icon" aria-hidden="true">' +
        o.launcherIcon +
        "</span>",
      "</button>",
      '<section class="cb-panel" role="dialog" aria-label="Chat with ' +
        escapeAttr(o.businessName) +
        '" hidden>',
      '  <header class="cb-header">',
      '    <div class="cb-header-text">',
      '      <span class="cb-avatar" aria-hidden="true">' +
        o.headerIcon +
        "</span>",
      "      <div>",
      '        <p class="cb-title">' + escapeHtml(o.businessName) + "</p>",
      '        <p class="cb-subtitle">' + escapeHtml(o.tagline) + "</p>",
      "      </div>",
      "    </div>",
      '    <button class="cb-close" aria-label="Close chat">×</button>',
      "  </header>",
      '  <div class="cb-messages" aria-live="polite"></div>',
      '  <form class="cb-form" autocomplete="off">',
      '    <input class="cb-input" type="text" placeholder="Type your message…" aria-label="Type your message" maxlength="500" required />',
      '    <button class="cb-send" type="submit" aria-label="Send message">➤</button>',
      "  </form>",
      "</section>",
    ].join("\n");
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }
  function escapeAttr(s) {
    return escapeHtml(s).replace(/"/g, "&quot;");
  }

  // ----- Styles (scoped to the shadow root) --------------------------------
  function buildStyles(primary, primaryDark) {
    return (
      ":host { all: initial; }\n" +
      ".cb-root, .cb-root * { box-sizing: border-box; }\n" +
      ".cb-root {\n" +
      "  --cb-primary: " +
      primary +
      ";\n  --cb-primary-dark: " +
      primaryDark +
      ";\n" +
      "  --cb-surface: #ffffff;\n" +
      "  --cb-bg: #f7f7f8;\n" +
      "  --cb-ink: #23201d;\n" +
      "  --cb-ink-soft: #6b6258;\n" +
      "  --cb-line: #e6e2da;\n" +
      "  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;\n" +
      "  font-size: 16px;\n  line-height: 1.5;\n  color: var(--cb-ink);\n" +
      "}\n" +
      /* Launcher */
      ".cb-launcher {\n" +
      "  position: fixed; bottom: 24px; right: 24px;\n" +
      "  width: 60px; height: 60px; border-radius: 50%; border: none;\n" +
      "  background: var(--cb-primary); color: #fff; cursor: pointer;\n" +
      "  box-shadow: 0 8px 24px rgba(0,0,0,0.22);\n" +
      "  display: flex; align-items: center; justify-content: center;\n" +
      "  transition: transform .18s ease, background .18s ease;\n" +
      "}\n" +
      ".cb-launcher:hover { background: var(--cb-primary-dark); transform: scale(1.05); }\n" +
      ".cb-launcher-icon { font-size: 1.6rem; line-height: 1; }\n" +
      /* Panel */
      ".cb-panel {\n" +
      "  position: fixed; bottom: 96px; right: 24px;\n" +
      "  width: 370px; max-width: calc(100vw - 32px);\n" +
      "  height: 540px; max-height: calc(100vh - 130px);\n" +
      "  background: var(--cb-surface); border: 1px solid var(--cb-line);\n" +
      "  border-radius: 18px; overflow: hidden;\n" +
      "  box-shadow: 0 18px 50px rgba(0,0,0,0.25);\n" +
      "  display: flex; flex-direction: column;\n" +
      "  animation: cb-pop .18s ease;\n" +
      "}\n" +
      ".cb-panel[hidden] { display: none; }\n" +
      "@keyframes cb-pop { from { opacity: 0; transform: translateY(12px) scale(.98);} to { opacity:1; transform: translateY(0) scale(1);} }\n" +
      /* Header */
      ".cb-header {\n" +
      "  display: flex; align-items: center; justify-content: space-between;\n" +
      "  padding: 14px 16px; background: var(--cb-primary); color: #fff;\n" +
      "}\n" +
      ".cb-header-text { display: flex; align-items: center; gap: 11px; }\n" +
      ".cb-avatar {\n" +
      "  width: 38px; height: 38px; border-radius: 50%;\n" +
      "  background: rgba(255,255,255,.2);\n" +
      "  display: flex; align-items: center; justify-content: center; font-size: 1.2rem;\n" +
      "}\n" +
      ".cb-title { margin: 0; font-weight: 700; font-size: 1.02rem; }\n" +
      ".cb-subtitle { margin: 0; font-size: .8rem; opacity: .85; }\n" +
      ".cb-close { background: transparent; border: none; color: #fff; font-size: 1.6rem; line-height: 1; cursor: pointer; padding: 0 4px; opacity: .9; }\n" +
      ".cb-close:hover { opacity: 1; }\n" +
      /* Messages */
      ".cb-messages { flex: 1; overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 10px; background: var(--cb-bg); }\n" +
      ".cb-msg { max-width: 82%; padding: 10px 13px; border-radius: 15px; font-size: .94rem; white-space: pre-wrap; word-wrap: break-word; }\n" +
      ".cb-msg-bot { align-self: flex-start; background: var(--cb-surface); border: 1px solid var(--cb-line); border-bottom-left-radius: 4px; color: var(--cb-ink); }\n" +
      ".cb-msg-user { align-self: flex-end; background: var(--cb-primary); color: #fff; border-bottom-right-radius: 4px; }\n" +
      ".cb-msg-error { align-self: flex-start; background: #fdecec; border: 1px solid #f3c0c0; color: #9b2c2c; border-bottom-left-radius: 4px; }\n" +
      /* Typing */
      ".cb-typing { align-self: flex-start; display: flex; gap: 4px; padding: 13px 15px; background: var(--cb-surface); border: 1px solid var(--cb-line); border-radius: 15px; border-bottom-left-radius: 4px; }\n" +
      ".cb-typing span { width: 7px; height: 7px; border-radius: 50%; background: var(--cb-ink-soft); opacity: .5; animation: cb-bounce 1.2s infinite ease-in-out; }\n" +
      ".cb-typing span:nth-child(2) { animation-delay: .18s; }\n" +
      ".cb-typing span:nth-child(3) { animation-delay: .36s; }\n" +
      "@keyframes cb-bounce { 0%,60%,100% { transform: translateY(0); opacity:.4; } 30% { transform: translateY(-5px); opacity:.9; } }\n" +
      /* Form */
      ".cb-form { display: flex; gap: 8px; padding: 11px; border-top: 1px solid var(--cb-line); background: var(--cb-surface); }\n" +
      ".cb-input { flex: 1; border: 1px solid var(--cb-line); border-radius: 999px; padding: 10px 15px; font-size: .94rem; font-family: inherit; outline: none; background: var(--cb-bg); color: var(--cb-ink); }\n" +
      ".cb-input:focus { border-color: var(--cb-primary); box-shadow: 0 0 0 3px rgba(0,0,0,0.06); }\n" +
      ".cb-send { flex-shrink: 0; width: 44px; height: 44px; border-radius: 50%; border: none; background: var(--cb-primary); color: #fff; font-size: 1.05rem; cursor: pointer; transition: background .15s ease; }\n" +
      ".cb-send:hover { background: var(--cb-primary-dark); }\n" +
      ".cb-send:disabled { opacity: .55; cursor: not-allowed; }\n" +
      /* Small screens */
      "@media (max-width: 480px) {\n" +
      "  .cb-launcher { bottom: 16px; right: 16px; }\n" +
      "  .cb-panel { bottom: 84px; right: 16px; height: min(72vh, calc(100vh - 110px)); }\n" +
      "}\n"
    );
  }

  // ----- Go ----------------------------------------------------------------
  whenBodyReady(function () {
    loadConfig(function (config) {
      if (!config) {
        // Config failed to load — render with safe defaults rather than nothing.
        console.error(
          "[chatbot-widget] Could not load client-config.js from " +
            CONFIG_URL +
            ". Falling back to defaults."
        );
      }
      init(config);
    });
  });
})();
