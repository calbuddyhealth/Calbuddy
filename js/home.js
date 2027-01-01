// ARI XP / Home v3.10.0 — independent chat entry and shared body feedback.
let ariChatHistory = [];
let ariResetTimeout = null;
let ariBusy = false;
let ariConversationStarted = false;
let ariFirstReplyCompleted = false;
let ariAbortController = null;
let ariStopped = false;
let ariPresenceFocus = false;
let ariActionInFlight = false;

const ARI_COMPOSER_PROMPT = "What are you working on?";

document.addEventListener("DOMContentLoaded", async () => {
  setupAriPortrait();
  setupThinkingMotion();
  openRequestedHomeMenu();

  window.AriLifeHome?.setup();
  setupAriPresenceConversation();
  enterAriWelcomeMode();
  setRotatingWelcomeQuestion();
  setupAriKeyboardStability();
  setupHomeMenuKeyboardControls();

  const authorized = await setupHomeAuth();
  if (!authorized) return;
  try {
    const session = await window.calbuddySupabase?.auth?.getSession();
    if (session?.data?.session?.user?.id) void window.AriLifeHome?.activate(session.data.session.user.id);
  } catch { /* The UI remains usable if organism persistence is unavailable. */ }
  await refreshHomeDashboard();

  const savedPending = window.CalBuddy?.getPendingAction?.();
  if (savedPending) {
    if (typeof window.CalBuddy?.reconcilePendingActionWithLedger === "function") {
      const reconciled = await window.CalBuddy.reconcilePendingActionWithLedger(savedPending);
      if (reconciled) showPendingAction(reconciled);
      else hidePendingAction();
    } else {
      showPendingAction(savedPending);
    }
  }

  setInterval(refreshHomeDashboard, 60000);
});

window.addEventListener("focus", refreshHomeDashboard);
window.addEventListener("pageshow", () => setTimeout(refreshHomeDashboard, 300));

window.addEventListener("calbuddy:dashboardUpdated", (event) => {
  renderDashboard(event.detail);
});

window.addEventListener("calbuddy:pendingAction", (event) => {
  showPendingAction(event.detail.action);
});

window.addEventListener("calbuddy:pendingActionCleared", () => {
  hidePendingAction();
});

window.addEventListener("calbuddy:mood", (event) => {
  updateAriAvatarMood(event.detail?.mood || "idle");
});

// The browser interpolates the moving layers at display cadence. Timers only
// choose poses. No per-frame canvas work or network requests during a turn.
let thinkingMotion;
function setupThinkingMotion() {
  const stage = document.getElementById("ariThinkingBackdrop");
  if (!stage || thinkingMotion) return;
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  let active = false, reveal, blink, release, glance;
  function nextBlink() {
    blink = setTimeout(() => {
      stage.classList.add("eyes-shut");
      release = setTimeout(() => stage.classList.remove("eyes-shut"), 105 + Math.random()*55);
      nextBlink();
    }, 2300 + Math.random()*3600);
  }
  function shiftGaze() {
    stage.classList.toggle("looking-up");
    glance = setTimeout(shiftGaze, 2400 + Math.random()*3100);
  }
  function sync() {
    [reveal, blink, release, glance].forEach(id => clearTimeout(id));
    stage.classList.remove("in-view", "eyes-shut", "looking-up");
    if (!active || document.hidden) return;
    // A fast answer should never flash a portrait or wait on an animation.
    reveal = setTimeout(() => {
      stage.classList.add("in-view");
      if (reduced?.matches) return;
      nextBlink();
      glance = setTimeout(shiftGaze, 850);
    }, 220);
  }
  document.addEventListener("visibilitychange", sync);
  reduced?.addEventListener?.("change", sync);
  thinkingMotion = {
    start() { if (!active) { active = true; sync(); } },
    stop() { if (active) { active = false; sync(); } }
  };
}

// Names retained for home-resilience and latency-repair integrations.
function startAriThinkingSequence() {
  showAriReaction("thinking");
  const backdrop = document.getElementById("ariThinkingBackdrop");
  backdrop?.classList.add("is-active");
  thinkingMotion?.start();
  window.AriLifeHome?.setMode("thinking");
}
function finishAriThinkingSequence() {
  if (document.getElementById("ariApp")?.dataset.reaction === "thinking") showAriReaction("idle");
  const backdrop = document.getElementById("ariThinkingBackdrop");
  backdrop?.classList.remove("is-active", "is-settling");
  thinkingMotion?.stop();
  window.AriLifeHome?.setMode("idle");
}

function setupAriPresenceConversation() {
  const shell = document.getElementById("ariConversationShell");

  if (!shell) return;

  shell.addEventListener("click", (event) => {
    const target = event.target;
    const isInteractive = target?.closest?.(
      "button, a, input, textarea, .ari-message, .pending-action-bar"
    );

    if (isInteractive) return;

    const app = document.getElementById("ariApp");
    if (!app?.classList.contains("conversation-mode")) return;

    setAriPresenceFocus(!ariPresenceFocus);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;

    if (ariPresenceFocus) {
      setAriPresenceFocus(false);
    }
  });
}

function setAriPresenceFocus(isActive) {
  const app = document.getElementById("ariApp");
  const thread = document.getElementById("ariMessages");
  const hint = document.getElementById("ariPresenceHint");

  ariPresenceFocus = Boolean(isActive);

  app?.classList.toggle("ari-presence-focus", ariPresenceFocus);
  thread?.setAttribute("aria-hidden", String(ariPresenceFocus));
  hint?.setAttribute("aria-hidden", String(!ariPresenceFocus));
}

function setRotatingWelcomeQuestion() {
  const input = document.getElementById("ariInput");
  const question = document.getElementById("ariWelcomeQuestion");

  if (!input) return;

  input.placeholder = ARI_COMPOSER_PROMPT;

  if (question) question.textContent = "";
}

function enterAriWelcomeMode() {
  document.getElementById("ariApp")?.classList.remove("conversation-mode");
  document.getElementById("ariApp")?.classList.add("welcome-mode");

  ariConversationStarted = false;
  ariFirstReplyCompleted = false;

  setAriHero("heroOpen");
}

function enterAriConversationMode() {
  const app = document.getElementById("ariApp");
  if (!app || app.classList.contains("conversation-mode")) return;

  app.classList.remove("welcome-mode");
  app.classList.add("conversation-mode");
}

function setAriHero() { /* The living body does not swap images. */ }
function setAriPose() { /* Legacy callers no longer control a PNG pose. */ }
function updateAriAvatarMood(mood = "idle") {
  const app = document.getElementById("ariApp");
  if (!app?.classList.contains("conversation-mode")) return;
  const thinking = ["thinking", "coach", "logging"].includes(mood);
  app.classList.toggle("ari-thinking-mode", thinking);
  if (thinking) window.AriLifeHome?.setMode("thinking");
  else if (!app.classList.contains("ari-system-thinking")) window.AriLifeHome?.setMode("idle");
}
function interruptAri() {
  ariBusy = true;
  clearTimeout(ariResetTimeout);
}

function resetAriAfterDelay(delay = 120000) {
  clearTimeout(ariResetTimeout);

  ariResetTimeout = setTimeout(() => {
    ariBusy = false;
    setAriHero("heroOpen");
  }, delay);
}

let ariReactionTimer;
function showAriReaction(reaction, duration = 0) {
  const app = document.getElementById("ariApp");
  if (!app) return;
  clearTimeout(ariReactionTimer);
  app.dataset.reaction = reaction;
  if (duration) ariReactionTimer = setTimeout(() => showAriReaction("idle"), duration);
}

function setupAriPortrait() {
  const app = document.getElementById("ariApp");
  const portrait = document.getElementById("ariPortrait");
  if (!app || !portrait) return;
  const lids = portrait.querySelector(".ari-lids img");
  const ready = () => { if (lids.naturalWidth) app.classList.add("blink-ready"); };
  if (lids.complete) ready();
  else lids.addEventListener("load", ready, {once:true});
  portrait.addEventListener("click", () => {
    if (app.dataset.reaction === "thinking") return;
    showAriReaction("hello", 1200);
    const status = document.getElementById("ariGesture");
    if (status) status.textContent = "Ari greets you.";
  });
}

function applyAriAfterResponseEmotion() {
  ariBusy = false;
  showAriReaction("reply", 1700);
}

function toggleMenu() {
  const menu = document.getElementById("sideMenu");
  if (!menu) return;

  setHomeMenuState(!menu.classList.contains("open"));
}

function setHomeMenuState(isOpen, moveFocus = true) {
  const menu = document.getElementById("sideMenu");
  const overlay = document.getElementById("menuOverlay");
  const toggle = document.querySelector(".ari-menu-toggle");
  const closeButton = menu?.querySelector(".ari-close-menu");

  menu?.classList.toggle("open", isOpen);
  overlay?.classList.toggle("show", isOpen);
  toggle?.classList.toggle("open", isOpen);
  document.body.classList.toggle("ari-menu-open", isOpen);

  menu?.setAttribute("aria-hidden", String(!isOpen));
  overlay?.setAttribute("aria-hidden", String(!isOpen));
  toggle?.setAttribute("aria-expanded", String(isOpen));

  if (!moveFocus) return;

  requestAnimationFrame(() => {
    if (isOpen) {
      closeButton?.focus();
    } else {
      toggle?.focus();
    }
  });
}

function setupHomeMenuKeyboardControls() {
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;

    const menu = document.getElementById("sideMenu");
    if (!menu?.classList.contains("open")) return;

    event.preventDefault();
    setHomeMenuState(false);
  });
}

function openRequestedHomeMenu() {
  const params =
    new URLSearchParams(
      window.location.search
    );

  if (params.get("menu") !== "open") {
    return;
  }

  setHomeMenuState(true, false);

  window.history.replaceState(
    {},
    "",
    "home.html"
  );
}

async function setupHomeAuth() {
  if (typeof requireAuth === "function") {
    return Boolean(await requireAuth());
  }

  if (!window.calbuddySupabase) return false;

  const { data } = await window.calbuddySupabase.auth.getSession();

  if (!data?.session) {
    window.location.replace("signin.html");
    return false;
  }

  return true;
}

async function refreshHomeDashboard() {
  if (!window.CalBuddy) return;

  try {
    const context = await CalBuddy.refreshDashboard();
    renderDashboard(context);
  } catch (error) {
    console.log("Home dashboard refresh skipped:", error.message);
  }
}

function renderDashboard(context = {}) {
  const goal = Number(context.dailyGoal || 2100);
  const consumed = Number(context.caloriesConsumed || 0);
  const burned = Number(context.caloriesBurned || 0);

  const netConsumed = Math.max(consumed - burned, 0);
  const caloriesLeft = Math.max(goal - netConsumed, 0);

  const percentLeft = goal
    ? Math.max(0, Math.min(caloriesLeft / goal, 1))
    : 1;

  const percentUsed = goal
    ? Math.max(0, Math.min(netConsumed / goal, 1))
    : 0;

  setText("caloriesLeftText", caloriesLeft.toLocaleString());
  setText("dailyGoalText", goal.toLocaleString());
  setText("caloriesConsumedText", netConsumed.toLocaleString());

  const navFill = document.getElementById("navMeterFill");

  if (navFill) {
    navFill.style.strokeDasharray = "100";
    navFill.style.strokeDashoffset = String(100 - percentLeft * 100);

    navFill.classList.remove("nav-meter-yellow", "nav-meter-red");

    if (percentUsed >= 1) {
      navFill.classList.add("nav-meter-red");
    } else if (percentUsed >= 0.75) {
      navFill.classList.add("nav-meter-yellow");
    }
  }
}

function setText(id, value) {
  const element = document.getElementById(id);
  if (element) element.textContent = value;
}

function autoResizeAriInput() {
  const input = document.getElementById("ariInput");
  if (!input) return;

  input.style.height = "auto";
  input.style.height = `${Math.min(input.scrollHeight, 144)}px`;
}

function handleAriEnter(event) {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    sendAriMessage();
  }
}

function renderSafeAriMessageText(container, value = "") {
  if (!container) return;

  container.textContent = "";
  const lines = String(value ?? "").replace(/\r\n?/g, "\n").split("\n");

  lines.forEach((line, lineIndex) => {
    if (lineIndex > 0) container.appendChild(document.createElement("br"));
    appendSafeAriInlineText(container, line);
  });
}

function appendSafeAriInlineText(container, line = "") {
  const value = String(line ?? "");
  const pattern = /\*\*([^*\n]+)\*\*/g;
  let cursor = 0;
  let match = null;

  while ((match = pattern.exec(value))) {
    if (match.index > cursor) {
      container.appendChild(document.createTextNode(value.slice(cursor, match.index)));
    }

    const strong = document.createElement("strong");
    strong.textContent = match[1];
    container.appendChild(strong);
    cursor = match.index + match[0].length;
  }

  if (cursor < value.length) {
    container.appendChild(document.createTextNode(value.slice(cursor)));
  }
}

function addAriMessage(text, sender = "ari") {
  const messages = document.getElementById("ariMessages");
  if (!messages) return null;

  const div = document.createElement("div");

  div.className =
    `ari-message ${sender === "user" ? "ari-user" : "ari-ai"}`;
  div.classList.add("is-arriving");

  const label = document.createElement("span");
  label.className = "ari-message-label";
  label.textContent = sender === "user" ? "You" : "Ari";

  const body = document.createElement("p");
  renderSafeAriMessageText(body, text);

  div.appendChild(label);
  div.appendChild(body);
  messages.appendChild(div);

  div.addEventListener(
    "animationend",
    () => div.classList.remove("is-arriving"),
    { once: true }
  );

  /*
    Wait until conversation mode has rendered before scrolling.
    Two animation frames allow display/layout changes to settle.
  */
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      div.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "nearest"
      });
    });
  });

  return div;
}

function setAriComposerThinking(isThinking) {
  const input = document.getElementById("ariInput");
  const button = document.getElementById("ariSendBtn");
  const shell = document.querySelector(".ari-input-shell");
  const app = document.getElementById("ariApp");
  const status = document.getElementById("ariThinkingStatus");

  if (!input || !button) return;

  shell?.classList.toggle("thinking", isThinking);
  app?.classList.toggle("ari-system-thinking", isThinking);
  app?.classList.toggle("ari-thinking-mode", isThinking);
  status?.classList.toggle("is-active", isThinking);
  status?.setAttribute("aria-hidden", String(!isThinking));

  if (isThinking) {
    startAriThinkingSequence();
  } else {
    finishAriThinkingSequence();
  }

  if (isThinking) {
    input.disabled = true;
    input.placeholder = "Ari is thinking...";
    button.setAttribute("aria-label", "Stop Ari");
    button.textContent = "STOP";
    button.classList.add("ari-stop-btn");
    button.onclick = stopAriThinking;
  } else {
    input.disabled = false;
    setRotatingWelcomeQuestion();
    button.setAttribute("aria-label", "Send message to Ari");
    button.textContent = "SEND";
    button.classList.remove("ari-stop-btn");
    button.onclick = sendAriMessage;
  }
}

function stopAriThinking() {
  ariStopped = true;

  if (ariAbortController) {
    ariAbortController.abort();
  }

  ariBusy = false;
  setAriPose("idleOpen");
  setAriComposerThinking(false);
}

function setAriTypingMode(isTyping) {
  const app = document.getElementById("ariApp");
  if (!app) return;

  app.classList.toggle("ari-keyboard-mode", isTyping);
}

function setupAriKeyboardStability() {
  const input = document.getElementById("ariInput");
  if (!input) return;

  // Switch before the mobile viewport shrinks. Blur can precede Send,
  // so keep the same thread mounted when the keyboard closes.
  input.addEventListener("focus", () => {
    enterAriConversationMode();
    if (ariPresenceFocus) setAriPresenceFocus(false);
    setAriTypingMode(true);
  });
  input.addEventListener("blur", () => setAriTypingMode(false));
}

async function sendAriMessage() {
  const input = document.getElementById("ariInput");

  if (!input) return;

  const message = input.value.trim();
  if (!message) return;

  ariConversationStarted = true;
  ariBusy = false;

  setAriPresenceFocus(false);

  setAriPose("idleOpen");

  /*
    Reveal the conversation layout before inserting
    or scrolling to any messages.
  */
  enterAriConversationMode();

  input.value = "";
  autoResizeAriInput();

  addAriMessage(message, "user");

  ariStopped = false;
  ariAbortController = new AbortController();

  setAriComposerThinking(true);

  ariChatHistory.push({
    role: "user",
    content: message
  });

  ariChatHistory = ariChatHistory.slice(-10);

  try {
    const response = await CalBuddy.askAri({
      message,
      history: ariChatHistory,
      debugTiming: true
    });

    if (ariStopped) return;

    finishAriThinkingSequence();

    const reply =
      response.reply ||
      "Hmm. I had trouble answering that. Try again.";

    addAriMessage(reply, "ari");

    ariChatHistory.push({
      role: "assistant",
      content: reply
    });

    ariChatHistory = ariChatHistory.slice(-10);

    ariFirstReplyCompleted = true;
    applyAriAfterResponseEmotion(message, reply);

    if (response.pendingAction) {
      showPendingAction(response.pendingAction);
    }

    await refreshHomeDashboard();
  } catch (error) {
    if (ariStopped) return;

    finishAriThinkingSequence();
    setAriPose("idleOpen");

    addAriMessage(
      error.message || "Something glitched. Try again in a second.",
      "ari"
    );

    ariFirstReplyCompleted = true;

    resetAriAfterDelay();
  } finally {
    ariAbortController = null;

    if (!ariStopped) {
      setAriComposerThinking(false);
    }
  }
}

function showPendingAction(action) {
  const bar = document.getElementById("pendingActionBar");
  const text = document.getElementById("pendingActionText");

  if (!bar || !text || !action) return;

  text.textContent = action.confirmation_text || "Want me to log that?";
  bar.classList.add("show");
}

function hidePendingAction() {
  document.getElementById("pendingActionBar")?.classList.remove("show");
}

function rememberAriActionOutcome(message, reply) {
  ariChatHistory.push({ role: "user", content: message }, { role: "assistant", content: reply });
  ariChatHistory = ariChatHistory.slice(-10);
  // Buttons are real conversation events. They do not pass through askAri's
  // server writer, so retain their outcomes using the existing history writer.
  Promise.resolve().then(() => CalBuddy.saveConversationTurn?.({ message, reply })).catch((error) => {
    console.warn("Ari action outcome history could not be saved:", error?.message || error);
  });
}

function setAriActionBusy(busy) {
  ariActionInFlight = busy;
  const bar = document.getElementById("pendingActionBar");
  bar?.setAttribute("aria-busy", String(busy));
  for (const button of bar?.querySelectorAll("button") || []) button.disabled = busy;
}

async function confirmAriAction() {
  if (ariActionInFlight) return;
  const pending = CalBuddy.getPendingAction?.();
  const message = `Confirm pending action: ${pending?.confirmation_text || "the current proposal"}`;
  setAriActionBusy(true);
  try {
    const result = await CalBuddy.confirmPendingAction();
    const succeeded = result?.success === true && result?.result?.success !== false;
    const reply = succeeded
      ? result?.reply || result?.result?.reply || "Saved."
      : result?.message || result?.result?.message || result?.result?.reply || result?.reply || "I couldn't confirm that change was saved.";
    addAriMessage(reply, "ari");
    rememberAriActionOutcome(message, reply);
    if (succeeded) showAriReaction("saved", 1800);
    const remaining = CalBuddy.getPendingAction?.();
    if (remaining) showPendingAction(remaining);
    else hidePendingAction();
    try {
      await refreshHomeDashboard();
    } catch (error) {
      console.warn("Dashboard refresh after Ari action failed:", error?.message || error);
    }
  } catch (error) {
    const reply = error?.message || "I couldn't confirm that change was saved.";
    addAriMessage(reply, "ari");
    rememberAriActionOutcome(message, reply);
    const remaining = CalBuddy.getPendingAction?.();
    if (remaining) showPendingAction(remaining);
    else hidePendingAction();
  } finally {
    setAriActionBusy(false);
    setAriPose("idleOpen");
    resetAriAfterDelay();
  }
}

function cancelAriAction() {
  if (ariActionInFlight) return;
  const pending = CalBuddy.getPendingAction?.();
  const result = CalBuddy.cancelPendingAction();
  const reply = result?.reply || "Cancelled. That pending change was not saved.";
  addAriMessage(reply, "ari");
  rememberAriActionOutcome(`Cancel pending action: ${pending?.confirmation_text || "the current proposal"}`, reply);
  setAriPose("idleOpen");
  hidePendingAction();
  resetAriAfterDelay();
}
