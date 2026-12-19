// =====================================================
// ARI XP
// File: ari/runtime/ari-runtime-controller.js
// Version: 1.7.3
// Purpose:
//   Make Ari vNext the single semantic/action authority on Home + Nutrition.
//   Legacy CalBuddy/Rebirth remains a read-only emergency response fallback.
//
// Contract:
//   - vNext is the default runtime.
//   - The runtime controller owns the ordered vNext dependency boot sequence.
//   - Legacy fallback can answer read-only but cannot interpret or execute app mutations.
//   - A vNext transport/runtime failure never crosses into a second write authority.
//   - Existing trusted CalBuddy action execution remains authoritative.
//   - Typed and button confirmations share the same trusted action boundary.
//   - Successful vNext confirmations clear both vNext and legacy pending mirrors.
//   - vNext experiment actions keep their authenticated ledger lifecycle.
//   - vNext manual activity logs use the shared Training activity writer.
//   - Initiative checks are deterministic and do not spend an LLM call.
//   - ask() accepts both legacy object input and message/options input without
//     ever stringifying the request object into "[object Object]".
//   - The canonical CalBuddy user context is passed to the vNext bridge under
//     userContext so personalization is not silently discarded.
//   - Narrow greetings skip heavy browser-side profile/nutrition hydration.
//   - Expired vNext-linked legacy actions can never execute as a fallback.
//   - window.Ari.Runtime is canonical and window.AriRuntime is a compatibility
//     alias for Home/iOS callers during the cutover.
//   - Abort and in-progress transport states never fall through to Rebirth.
// =====================================================

(() => {
  "use strict";

  window.Ari = window.Ari || {};
  window.CalBuddy = window.CalBuddy || {};

  const VERSION = "1.7.3";
  const MODE_KEY = "ari_runtime_mode_v1";
  const DEFAULT_MODE = "vnext";
  const ALLOWED_MODES = new Set(["vnext", "rebirth"]);
  const VNEXT_SCRIPTS = [
    "ari/vnext/ari-conversation-mode.js?v=1.1.0",
    "ari/vnext/ari-vnext-training-context.js?v=1.3.0",
    "ari/vnext/ari-vnext-action-adapter.js?v=1.7.0",
    "ari/vnext/ari-vnext-activity-adapter.js?v=1.1.0",
    "ari/vnext/ari-vnext-bridge.js?v=1.15.3",
    "ari/vnext/ari-vnext-context-guard.js?v=1.2.5",
    "ari/vnext/ari-vnext-initiative.js?v=1.2.1"
  ];

  const legacy = {
    askAri: typeof CalBuddy.askAri === "function" ? CalBuddy.askAri.bind(CalBuddy) : null
  };

  // CalBuddy's pre-cutover pending-action executor remains the trusted
  // application write boundary. It is not a semantic fallback and it never
  // interprets user intent; vNext only delegates an already-prepared exact
  // local owner-control action to it after explicit confirmation.
  const trustedCalBuddyActions = {
    confirm:
      typeof CalBuddy.confirmPendingAction === "function"
        ? CalBuddy.confirmPendingAction.bind(CalBuddy)
        : null,
    cancel:
      typeof CalBuddy.cancelPendingAction === "function"
        ? CalBuddy.cancelPendingAction.bind(CalBuddy)
        : null
  };

  const LOCAL_OWNER_CONTROL_ACTIONS = new Set([
    "enable_visual_live_owner_session"
  ]);

  let dependencyPromise = null;
  let initiativeCheckPromise = null;
  let activeInitiative = null;
  let stagedInitiativeContext = null;

  function clean(value = "") {
    return String(value || "").trim();
  }

  function versionAtLeast(actual = "", required = "") {
    const normalize = (value) => String(value || "")
      .split(".")
      .map((part) => Number.parseInt(part, 10) || 0);
    const left = normalize(actual);
    const right = normalize(required);
    const length = Math.max(left.length, right.length);
    for (let index = 0; index < length; index += 1) {
      const a = left[index] || 0;
      const b = right[index] || 0;
      if (a > b) return true;
      if (a < b) return false;
    }
    return true;
  }

  function makeAbortError() {
    const error = new Error("Ari request was cancelled.");
    error.name = "AbortError";
    error.code = "ARI_REQUEST_ABORTED";
    return error;
  }

  function throwIfAborted(signal = null) {
    if (signal?.aborted) throw makeAbortError();
  }

  function awaitWithSignal(promise, signal = null) {
    if (!signal) return promise;
    if (signal.aborted) return Promise.reject(makeAbortError());
    return new Promise((resolve, reject) => {
      const onAbort = () => reject(makeAbortError());
      signal.addEventListener("abort", onAbort, { once: true });
      promise.then(
        (value) => {
          signal.removeEventListener("abort", onAbort);
          resolve(value);
        },
        (error) => {
          signal.removeEventListener("abort", onAbort);
          reject(error);
        }
      );
    });
  }

  function normalizeAskRequest(messageOrInput = "", options = {}) {
    const objectInput =
      messageOrInput &&
      typeof messageOrInput === "object" &&
      !Array.isArray(messageOrInput)
        ? messageOrInput
        : null;

    const input = objectInput
      ? { ...objectInput, ...(options && typeof options === "object" ? options : {}) }
      : {
          ...(options && typeof options === "object" ? options : {}),
          message: messageOrInput
        };

    const message = clean(input?.message);
    const history = Array.isArray(input?.history) ? input.history : [];

    return {
      input: {
        ...input,
        message,
        history
      },
      message,
      history
    };
  }

  function isCasualConversation(message = "") {
    const text = clean(message);
    if (!text || text.length > 140) return false;
    return /^(?:(?:hey|hi|hello|yo)(?:\s+ari)?|(?:hey|hi|hello|yo)\s+there|what(?:'s| is)\s+up(?:\s+ari)?|sup(?:\s+ari)?|good\s+(?:morning|afternoon|evening)(?:\s+ari)?|how\s+are\s+you(?:\s+doing)?(?:\s+ari)?|thanks(?:\s+ari)?|thank\s+you(?:\s+ari)?)[!.?\s]*$/i.test(text);
  }

  function safeMode(value) {
    const normalized = clean(value).toLowerCase();
    return ALLOWED_MODES.has(normalized) ? normalized : DEFAULT_MODE;
  }

  function getMode() {
    try {
      return safeMode(localStorage.getItem(MODE_KEY) || DEFAULT_MODE);
    } catch {
      return DEFAULT_MODE;
    }
  }

  function setMode(mode) {
    const next = safeMode(mode);
    try {
      localStorage.setItem(MODE_KEY, next);
    } catch {
      // Storage restrictions must not prevent runtime selection.
    }
    window.dispatchEvent(
      new CustomEvent("ari:runtimeChanged", { detail: { mode: next, version: VERSION } })
    );
    return next;
  }

  function dependencyBase(src = "") {
    return String(src || "").split("?")[0];
  }

  function contextGuardReady() {
    const ready = window.AriVNextContextGuard?.ready === true;
    if (!ready) return false;
    const version = clean(window.AriVNextContextGuard?.version);
    return !version || versionAtLeast(version, "1.2.5");
  }

  function dependencyReady(src = "") {
    const base = dependencyBase(src);
    if (base.endsWith("ari-conversation-mode.js")) return typeof window.AriConversationMode?.creativeConversation === "function";
    if (base.endsWith("ari-vnext-training-context.js")) return Boolean(window.AriVNextTrainingContext);
    if (base.endsWith("ari-vnext-action-adapter.js")) {
      return Boolean(window.AriVNextActionAdapter && versionAtLeast(window.AriVNextActionAdapter?.version, "1.7.0"));
    }
    if (base.endsWith("ari-vnext-activity-adapter.js")) return Boolean(window.AriVNextActivityAdapter);
    if (base.endsWith("ari-vnext-bridge.js")) {
      return typeof window.AriVNextBridge?.ask === "function" &&
        versionAtLeast(window.AriVNextBridge?.version, "1.15.3");
    }
    if (base.endsWith("ari-vnext-context-guard.js")) return contextGuardReady();
    if (base.endsWith("ari-vnext-initiative.js")) {
      return Boolean(
        window.AriVNextInitiative &&
        versionAtLeast(window.AriVNextInitiative?.version, "1.2.1") &&
        window.AriVNextOperationRegistry?.ready === true &&
        versionAtLeast(window.AriVNextOperationRegistry?.version, "1.9.0")
      );
    }
    return true;
  }

  async function waitForDependency(src, timeoutMs = 5000) {
    if (dependencyReady(src)) return true;
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      await new Promise((resolve) => window.setTimeout(resolve, 25));
      if (dependencyReady(src)) return true;
    }
    throw new Error(`Ari vNext dependency did not initialize: ${dependencyBase(src)}`);
  }

  function loadScript(src) {
    if (dependencyReady(src)) return Promise.resolve(true);

    const exact = [...document.scripts].find((script) => {
      const current = String(script.getAttribute("src") || "");
      return current === src || current.endsWith(`/${src}`) || current.includes(src);
    });
    if (exact) return Promise.resolve(true);

    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = src;
      script.async = false;
      script.dataset.ariRuntimeDependency = "vnext";
      script.addEventListener("load", () => resolve(true), { once: true });
      script.addEventListener(
        "error",
        () => reject(new Error(`Could not load ${dependencyBase(src)}.`)),
        { once: true }
      );
      document.head.appendChild(script);
    });
  }

  function vNextReady() {
    return Boolean(
      typeof window.AriVNextBridge?.ask === "function" &&
      versionAtLeast(window.AriVNextBridge?.version, "1.15.3") &&
      window.AriVNextActionAdapter &&
      versionAtLeast(window.AriVNextActionAdapter?.version, "1.7.0") &&
      window.AriVNextActivityAdapter &&
      contextGuardReady() &&
      window.AriVNextInitiative &&
      versionAtLeast(window.AriVNextInitiative?.version, "1.2.1") &&
      window.AriVNextOperationRegistry?.ready === true &&
      versionAtLeast(window.AriVNextOperationRegistry?.version, "1.9.0")
    );
  }

  async function ensureVNext(signal = null) {
    throwIfAborted(signal);
    if (vNextReady()) return true;

    if (!dependencyPromise) {
      dependencyPromise = (async () => {
        for (const src of VNEXT_SCRIPTS) {
          await loadScript(src);
          await waitForDependency(src);
        }

        if (!vNextReady()) {
          throw new Error("Ari vNext brain stack did not initialize completely.");
        }
        return true;
      })();

      dependencyPromise.catch(() => {
        dependencyPromise = null;
      });
    }

    const ready = await awaitWithSignal(dependencyPromise, signal);
    throwIfAborted(signal);
    return ready;
  }

  async function getUserContext() {
    try {
      if (typeof CalBuddy.getUserContext === "function") {
        return (await CalBuddy.getUserContext()) || {};
      }
    } catch (error) {
      console.warn("Ari vNext user context unavailable:", error?.message || error);
    }
    return {};
  }

  function localOwnerControlPending() {
    const pending = CalBuddy.getPendingAction?.() || null;
    const type = clean(pending?.action_type || pending?.type);
    if (!pending || !LOCAL_OWNER_CONTROL_ACTIONS.has(type)) return null;
    if (pending?.vnext_action_id || pending?.vnext_pending_action) return null;
    return pending;
  }

  function isAffirmative(message = "") {
    if (typeof CalBuddy.isYes === "function") return CalBuddy.isYes(message);
    return /^(?:yes|y|yeah|yep|confirm|do it|go ahead|enable it)[.!\s]*$/i.test(clean(message));
  }

  function isNegative(message = "") {
    if (typeof CalBuddy.isNo === "function") return CalBuddy.isNo(message);
    return /^(?:no|n|nope|cancel|never mind|nevermind|stop)[.!\s]*$/i.test(clean(message));
  }

  async function runOwnerVisualPreflight({ message = "", input = {}, signal = null } = {}) {
    const localPending = localOwnerControlPending();

    if (localPending && isAffirmative(message)) {
      if (!trustedCalBuddyActions.confirm) {
        return {
          success: false,
          ready: false,
          code: "LOCAL_OWNER_CONFIRMATION_UNAVAILABLE",
          reply: "The Live Owner confirmation handler is unavailable. Nothing changed."
        };
      }
      const result = await trustedCalBuddyActions.confirm();
      return {
        ...(result || {}),
        source: "ari_vnext_local_owner_control_confirmation"
      };
    }

    if (localPending && isNegative(message)) {
      const result = trustedCalBuddyActions.cancel
        ? trustedCalBuddyActions.cancel()
        : (CalBuddy.clearPendingAction?.(), { success: true, reply: "Cancelled." });
      return {
        ...(result || {}),
        source: "ari_vnext_local_owner_control_cancel"
      };
    }

    const isEnable =
      typeof CalBuddy.isLiveOwnerEnableCommand === "function" &&
      CalBuddy.isLiveOwnerEnableCommand(message);
    const isDisable =
      typeof CalBuddy.isLiveOwnerDisableCommand === "function" &&
      CalBuddy.isLiveOwnerDisableCommand(message);
    const isVisual =
      typeof CalBuddy.isVisualInspectionCommand === "function" &&
      CalBuddy.isVisualInspectionCommand(message);

    if (!isEnable && !isDisable && !isVisual) return null;
    if (!legacy.askAri) {
      return {
        success: false,
        ready: false,
        code: "OWNER_VISUAL_HANDLER_UNAVAILABLE",
        reply: "ARI's visual owner-control handler is unavailable in this build."
      };
    }

    const userContext =
      input?.userContext ||
      input?.context ||
      await getUserContext();

    throwIfAborted(signal);

    if (isVisual) {
      await ensureVNext(signal);
      throwIfAborted(signal);
    }

    if (userContext?.ownerMode !== true) {
      return {
        success: false,
        ready: true,
        code: "OWNER_ACCESS_DENIED",
        reply: "Live Owner and Visual App Inspector controls require verified Owner Mode."
      };
    }

    let result = await legacy.askAri({
      ...input,
      message,
      userContext,
      readOnlyFallback: false
    });

    throwIfAborted(signal);

    if (isVisual && result?.pendingAction?.id) {
      result = await normalizePendingAction(result);
    }

    return result
      ? {
          ...result,
          source:
            result?.source ||
            (isVisual
              ? "ari_vnext_owner_visual_preflight"
              : "ari_vnext_live_owner_control_preflight")
        }
      : null;
  }

  function isExperimentAction(name = "") {
    return ["track_experiment", "complete_experiment", "cancel_experiment"].includes(
      clean(name)
    );
  }

  function experimentConfirmationText(pending = {}) {
    if (pending?.name === "track_experiment") return "Start tracking this experiment?";
    if (pending?.name === "complete_experiment") return "Save this experiment result?";
    if (pending?.name === "cancel_experiment") return "Cancel this experiment?";
    return "Confirm this Ari change?";
  }

  function clearMatchingPendingAction(pending = {}) {
    if (!pending?.id) return;
    if (window.AriVNextBridge?.getPendingAction?.()?.id === pending.id) {
      window.AriVNextBridge.clearPendingAction();
    }
    if (CalBuddy.getPendingAction?.()?.vnext_action_id === pending.id) {
      CalBuddy.clearPendingAction?.();
    }
  }

  async function normalizePendingAction(result = {}) {
    const pending = result?.pendingAction;
    if (!pending?.id || !pending?.name) return result;

    if (isExperimentAction(pending.name)) {
      return {
        ...result,
        pendingAction: {
          ...pending,
          confirmation_text: experimentConfirmationText(pending)
        }
      };
    }

    let mapped;
    try {
      mapped = await window.AriVNextActionAdapter.createCalBuddyPendingAction(pending);
    } catch (error) {
      mapped = { success: false, code: "mapping_failed", message: error?.message || "I couldn't prepare its confirmation. Please try again." };
    }
    if (mapped?.alreadyCompleted === true && mapped?.action) {
      clearMatchingPendingAction(pending);
      return {
        ...result,
        pendingAction: null,
        vnextPendingAction: pending,
        action: null,
        actionMapping: {
          success: true,
          alreadyCompleted: true,
          resolution: mapped?.resolution || null
        }
      };
    }

    if (!mapped?.success || !mapped?.action) {
      console.warn(
        "Ari vNext action mapping blocked:",
        mapped?.code || mapped?.message || "unknown mapping error"
      );
      clearMatchingPendingAction(pending);
      return {
        ...result,
        pendingAction: null,
        action: null,
        reply: `That change was not saved. ${mapped?.message || "I couldn't prepare its confirmation. Please try again."}`,
        actionMapping: {
          success: false,
          code: mapped?.code || "mapping_failed",
          message: mapped?.message || "That change could not be prepared safely."
        }
      };
    }

    return {
      ...result,
      reply: clean(mapped.action?.confirmation_text) || result?.reply || "Confirm this change?",
      pendingAction: mapped.action,
      vnextPendingAction: pending,
      actionMapping: {
        success: true,
        resolution: mapped?.resolution || null
      }
    };
  }

  async function markInitiativeEngaged() {
    const initiative = activeInitiative;
    if (!initiative?.id || !window.AriVNextInitiative?.engage) return;
    activeInitiative = null;
    try {
      await window.AriVNextInitiative.engage(initiative);
    } catch {
      // Engagement bookkeeping must never block the user's reply.
    }
  }

  async function executeTypedConfirmation(result = {}) {
    const actionType = clean(result?.action?.type);
    const pending = result?.vnextPendingAction || result?.pendingAction || null;

    if (actionType === "cancel_pending_action") {
      window.AriVNextBridge?.clearPendingAction?.();
      CalBuddy.clearPendingAction?.();
      return { ...result, pendingAction: null };
    }

    if (actionType !== "execute_pending_action" || !pending?.id) return result;

    if (isExperimentAction(pending.name)) {
      const response = await executeExperimentAction(pending);
      window.AriVNextBridge?.clearPendingAction?.();
      return {
        ...result,
        reply: response?.reply || result.reply,
        pendingAction: null,
        execution: response
      };
    }

    const originalPending = result?.vnextPendingAction || window.AriVNextBridge?.getPendingAction?.() || pending;
    if (!originalPending?.id) return result;

    let execution;
    try {
      execution = await window.AriVNextActionAdapter.executeConfirmed({
        vnextPendingAction: originalPending,
        currentTurnId: result?.turn?.turnId || result?.turnId || null
      });
    } catch (error) {
      execution = { success: false, message: error?.message || "That change could not be completed." };
    }

    if (!execution?.success) {
      window.AriVNextBridge?.setPendingAction?.(originalPending);
      return {
        ...result,
        pendingAction: CalBuddy.getPendingAction?.() || result.pendingAction,
        execution,
        reply: execution?.message || execution?.result?.message || execution?.result?.reply || "That change could not be completed."
      };
    }

    clearMatchingPendingAction(originalPending);
    return {
      ...result,
      pendingAction: null,
      execution,
      reply: execution?.result?.reply || "Saved."
    };
  }

  async function executeExperimentAction(pending = {}) {
    const name = clean(pending?.name);
    const args = pending?.arguments && typeof pending.arguments === "object" ? pending.arguments : {};
    const map = {
      track_experiment: { path: "/api/ari-vnext-experiments", body: { action: "start", hypothesisId: args.hypothesisId } },
      complete_experiment: {
        path: "/api/ari-vnext-experiments",
        body: {
          action: "complete",
          experimentId: args.experimentId,
          outcomeDirection: args.outcomeDirection,
          summary: args.summary,
          confidenceAfter: args.confidenceAfter
        }
      },
      cancel_experiment: { path: "/api/ari-vnext-experiments", body: { action: "cancel", experimentId: args.experimentId, reason: args.reason } }
    };
    const request = map[name];
    if (!request) return { success: false, message: "Unsupported Ari experiment action." };

    const session = await window.CalBuddy?.getCurrentSession?.();
    const token = session?.access_token || null;
    const response = await fetch(request.path, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: JSON.stringify(request.body)
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || payload?.success === false) {
      return { success: false, message: payload?.error || "The Ari experiment could not be updated." };
    }
    return { success: true, reply: payload?.reply || "Experiment updated." };
  }

  function shouldPropagateTransportError(error) {
    return Boolean(
      error?.name === "AbortError" ||
      error?.code === "ARI_REQUEST_ABORTED" ||
      error?.code === "ARI_TURN_IN_PROGRESS"
    );
  }

  async function runReadOnlyLegacyFallback(input = {}, error = null) {
    if (!legacy.askAri) throw error || new Error("Ari read-only fallback is unavailable.");

    const result = await legacy.askAri({
      ...input,
      readOnlyFallback: true
    });

    const rawReply = clean(result?.reply || result?.text || result?.message);
    const unsafeClaim =
      Boolean(result?.pendingAction || result?.action) ||
      (Array.isArray(result?.actions) && result.actions.length > 0) ||
      /\b(?:i(?:'ve| have)?\s+(?:logged|saved|added|recorded|updated|created|deleted|removed)|(?:it|that)\s+(?:is|'s)\s+(?:logged|saved|added|recorded|updated|created|deleted|removed)|done[.!]?$)\b/i.test(rawReply);

    return {
      ...(result || {}),
      reply: unsafeClaim
        ? "I couldn't prepare that app change through the primary Ari runtime. Nothing was saved. Try again."
        : rawReply || "I couldn't complete that request through the primary Ari runtime. Try again.",
      pendingAction: null,
      action: null,
      actions: [],
      memoryCandidate: null,
      developerIntent: null,
      readOnlyFallback: true
    };
  }

  async function ask(messageOrInput = "", options = {}) {
    const request = normalizeAskRequest(messageOrInput, options);
    const { input, message } = request;
    const signal = input?.signal || null;

    if (!message) {
      return { success: false, ready: false, reply: "Say something first." };
    }

    throwIfAborted(signal);

    const mode = getMode();
    if (mode !== "vnext") {
      return await runReadOnlyLegacyFallback(input);
    }

    try {
      const ownerVisualPreflight = await runOwnerVisualPreflight({
        message,
        input,
        signal
      });
      if (ownerVisualPreflight) return ownerVisualPreflight;

      await ensureVNext(signal);
      throwIfAborted(signal);
      // Engagement telemetry is optional; it cannot hold a conversation open.
      void markInitiativeEngaged();
      throwIfAborted(signal);

      const creativeConversation = window.AriConversationMode?.creativeConversation(message, input?.history) === true;
      const casualConversation = creativeConversation || isCasualConversation(message);
      const userContext =
        input?.userContext ||
        input?.context ||
        (casualConversation ? {} : await getUserContext());

      throwIfAborted(signal);

      const initiativeContext = creativeConversation ? null : stagedInitiativeContext;
      if (creativeConversation) stagedInitiativeContext = null;
      let result = await window.AriVNextBridge.ask(message, {
        ...input,
        userContext,
        casualConversation,
        initiativeContext,
        signal
      });
      if (initiativeContext) stagedInitiativeContext = null;
      throwIfAborted(signal);
      result = await normalizePendingAction(result);
      result = await executeTypedConfirmation(result);
      return result;
    } catch (error) {
      if (shouldPropagateTransportError(error)) throw error;
      console.error("Ari vNext runtime failed:", error);
      return {
        success: false,
        ready: false,
        retryable: error?.retryable !== false,
        code: error?.code || "ARI_VNEXT_RUNTIME_FAILED",
        failureKind: error?.failureKind || "runtime",
        status: error?.status || null,
        turnId: error?.turnId || input?.turnId || null,
        reply: error?.publicReply || "I couldn't finish that response. Please try again.",
        pendingAction: null,
        action: null,
        source: "ari_vnext_runtime_failure"
      };
    }
  }

  async function confirmPendingAction() {
    const localPending = localOwnerControlPending();
    if (localPending && trustedCalBuddyActions.confirm) {
      const result = await trustedCalBuddyActions.confirm();
      return {
        ...(result || {}),
        source: "ari_vnext_local_owner_control_confirmation"
      };
    }

    if (getMode() !== "vnext") {
      return {
        success: false,
        readOnlyFallback: true,
        reply: "App changes are available only through the primary Ari runtime. Ask Ari to prepare the change again."
      };
    }

    await ensureVNext();

    const bridgePending = window.AriVNextBridge?.getPendingAction?.() || null;
    const storedPending = CalBuddy.getPendingAction?.() || null;
    const restoredVNext =
      storedPending?.vnext_pending_action &&
      typeof storedPending.vnext_pending_action === "object"
        ? storedPending.vnext_pending_action
        : null;
    const pending = bridgePending?.id ? bridgePending : restoredVNext;

    if (!pending?.id) {
      if (storedPending) CalBuddy.clearPendingAction?.();
      return {
        success: false,
        expired: true,
        reply: storedPending
          ? "That older pending change is no longer executable. Ask Ari to prepare it again."
          : "There is no pending Ari change to confirm."
      };
    }

    const expiresAt = Date.parse(String(pending?.expiresAt || ""));
    if (Number.isFinite(expiresAt) && expiresAt <= Date.now()) {
      window.AriVNextBridge?.clearPendingAction?.();
      CalBuddy.clearPendingAction?.();
      return {
        success: false,
        expired: true,
        reply: "That pending change expired. Ask Ari to prepare it again."
      };
    }

    if (!bridgePending?.id) {
      window.AriVNextBridge?.setPendingAction?.(pending);
    }

    if (isExperimentAction(pending.name)) {
      const response = await executeExperimentAction(pending);
      if (response?.success) {
        window.AriVNextBridge?.clearPendingAction?.();
        CalBuddy.clearPendingAction?.();
      }
      return response;
    }

    const execution = await window.AriVNextActionAdapter.executeConfirmed({
      vnextPendingAction: pending,
      currentTurnId: null
    });
    if (execution?.success) {
      clearMatchingPendingAction(pending);
    }
    return execution;
  }

  function cancelPendingAction() {
    const localPending = localOwnerControlPending();
    if (localPending && trustedCalBuddyActions.cancel) {
      const result = trustedCalBuddyActions.cancel();
      return {
        ...(result || {}),
        source: "ari_vnext_local_owner_control_cancel"
      };
    }

    window.AriVNextBridge?.clearPendingAction?.();
    CalBuddy.clearPendingAction?.();
    return { success: true, cancelled: true, reply: "Cancelled. That pending change was not saved." };
  }

  async function checkInitiative(options = {}) {
    if (getMode() !== "vnext") return null;
    try {
      await ensureVNext();
      if (!window.AriVNextInitiative?.check) return null;
      if (initiativeCheckPromise) return await initiativeCheckPromise;
      initiativeCheckPromise = window.AriVNextInitiative.check(options);
      const result = await initiativeCheckPromise;
      activeInitiative = result?.initiative || null;
      return result;
    } catch (error) {
      console.warn("Ari vNext initiative check failed:", error?.message || error);
      return null;
    } finally {
      initiativeCheckPromise = null;
    }
  }

  CalBuddy.askAri = ask;
  CalBuddy.confirmPendingAction = confirmPendingAction;
  CalBuddy.cancelPendingAction = cancelPendingAction;
  CalBuddy.setAriRuntimeMode = setMode;
  CalBuddy.getAriRuntimeMode = getMode;
  CalBuddy.checkAriInitiative = checkInitiative;

  function stageInitiativeContext(initiative = null) {
    if (!initiative || typeof initiative !== "object") {
      stagedInitiativeContext = null;
      return false;
    }
    stagedInitiativeContext = {
      id: clean(initiative.id || initiative.initiativeKey),
      initiativeKey: clean(initiative.initiativeKey),
      reasonId: clean(initiative.reasonId),
      action: clean(initiative.action),
      domain: clean(initiative.domain),
      context: clean(initiative.context),
      followUpPrompt: clean(initiative.followUpPrompt),
      reviewPacket:
        initiative.reviewPacket && typeof initiative.reviewPacket === "object"
          ? initiative.reviewPacket
          : null,
      source: "explicit_ari_signal_engagement"
    };
    return true;
  }

  const runtimeApi = Object.freeze({
    version: VERSION,
    ask,
    ensureVNext,
    checkInitiative,
    stageInitiativeContext,
    getMode,
    setMode
  });

  window.Ari.Runtime = runtimeApi;
  window.AriRuntime = runtimeApi;
  window.dispatchEvent(
    new CustomEvent("ari:runtimeReady", {
      detail: { version: VERSION, runtime: "vnext", source: "ari-runtime-controller" }
    })
  );
})();

