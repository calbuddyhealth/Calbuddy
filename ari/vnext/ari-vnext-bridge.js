// ARI vNext — browser boundary for controlled side-by-side testing.
// This file does not replace AriRebirthAppBridge yet.

window.Ari = window.Ari || {};

window.AriVNextBridge = {
  version: "1.15.3",
  source: "ari-vnext-bridge",
  pendingStorageKey: "ari_vnext_pending_action",
  peerReflectionStorageKey: "ari_vnext_peer_reflection_last",
  peerReflectionPreferenceKey: "ari_vnext_peer_reflection_enabled",
  reasoningContinuityStoragePrefix: "ari_vnext_reasoning_continuity",
  quotaTimezoneKey: "",
  dailyQuota: null,

  async ask(message, options = {}) {
    const text = String(message || "").trim();
    if (!text) return { success: false, ready: false, reply: "Say something first." };

    const session = await this.getSession();
    const accessToken = String(session?.access_token || "").trim();
    if (!accessToken) {
      const error = new Error("A signed-in ARI session is required.");
      error.code = "AUTH_REQUIRED";
      error.retryable = false;
      error.publicReply = "Please sign in again so I can respond.";
      throw error;
    }

    const pending = this.getPendingAction();
    // Confirmation and cancellation do not require a new model turn. Keep them
    // entirely on the existing trusted pending-action boundary so they never
    // consume another daily Ari question.
    if (pending && isPendingConfirmationText(text)) {
      return {
        success: true,
        ready: true,
        reply: "",
        pendingAction: pending,
        action: {
          type: "execute_pending_action",
          applicationAction: pending?.name || "none",
          pendingActionId: pending?.id || null,
          arguments: pending?.arguments || {}
        },
        quota: this.dailyQuota,
        source: "ari_vnext_local_pending_confirmation"
      };
    }
    if (pending && isPendingCancellationText(text)) {
      return {
        success: true,
        ready: true,
        reply: "Okay — I won't make that change.",
        pendingAction: pending,
        action: { type: "cancel_pending_action", pendingActionId: pending?.id || null },
        quota: this.dailyQuota,
        source: "ari_vnext_local_pending_cancel"
      };
    }

    await this.syncDailyQuotaTimezone({ accessToken, signal: options?.signal || null });

    const history = Array.isArray(options?.history) ? options.history.slice(-16) : [];
    const context = await this.buildContext({ ...options, message: text, history });
    // The request is scoped to the currently mounted, confirmed account organism; the server
    // produces optional numeric experience metadata on its existing final answer, not another request.
    const currentBodyFeedback = window.AriLifeHome?.getBodyFeedback?.(session?.user?.id);
    if (currentBodyFeedback) context.bodyExperienceRequested = true;
    // Use current signed-in account telemetry, never a user-authored override or full body snapshot.
    if (window.AriBodyPerception?.relevant(text, history)) {
      context.bodyPerception = window.AriLifeHome?.getBodyPerception(session?.user?.id) || window.AriBodyPerception.unavailable();
      if(currentBodyFeedback?.interoception)context.bodyFeedback=currentBodyFeedback;
    } else {
      const feedback = currentBodyFeedback;
      // Only active conversational pressure travels on ordinary turns; full geometry remains opt-in by relevance.
      if (feedback && (feedback.interoception || feedback.work || feedback.evidenceGap || feedback.memoryDemand || feedback.semanticNovelty || feedback.semanticAmbiguity || feedback.socialSalience || feedback.semanticIntegration)) context.bodyFeedback = feedback;
    }
    const surface = options?.page || options?.surface || window.location.pathname || "unknown";
    const turnId = normalizeTurnId(options?.turnId || options?.requestId) || makeTurnId();
    const conversationId = normalizeTurnId(
      options?.conversationId || window.CalBuddy?.getConversationId?.()
    ) || null;
    const reasoningContinuityToken = this.getReasoningContinuityToken(conversationId);
    const signal = options?.signal || null;

    if (signal?.aborted) throw makeBridgeAbortError();

    const payload = {
      turnId,
      conversationId,
      reasoningContinuityToken,
      message: text,
      history,
      surface,
      context,
      preferences: options?.preferences || options?.userContext?.preferences || {},
      // vNext owns identity, permissions, and durable memory retrieval. Do not
      // forward the legacy CalBuddy coachMemorySummary prompt into the model.
      pendingAction: pending
    };

    let response;
    try {
      response = await fetch("/api/ari-vnext", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
          "X-Ari-Turn-Id": turnId
        },
        body: JSON.stringify(payload),
        cache: "no-store",
        ...(signal ? { signal } : {})
      });
    } catch (error) {
      if (error?.name === "AbortError" || signal?.aborted) throw makeBridgeAbortError();
      throw error;
    }

    const data = await response.json().catch(() => ({}));

    if (response.status === 202 && data?.code === "ARI_TURN_IN_PROGRESS") {
      const error = new Error("Ari turn is still processing.");
      error.code = "ARI_TURN_IN_PROGRESS";
      error.turnId = data?.turnId || turnId;
      error.transient = true;
      throw error;
    }

    if (data?.quota) this.publishDailyQuota(data.quota);
    if (data?.runtimeModel) window.dispatchEvent(new CustomEvent("ari:runtimeModel", { detail: { runtimeModel: data.runtimeModel } }));
    if (conversationId && data?.reasoningContinuity?.token) {
      this.setReasoningContinuityToken(conversationId, data.reasoningContinuity.token);
    } else if (conversationId && data?.reasoningContinuity?.active === false) {
      this.clearReasoningContinuityToken(conversationId);
    }

    if (!response.ok) {
      if (["ARI_DAILY_CHAT_LIMIT", "ARI_QUOTA_UNAVAILABLE"].includes(String(data?.code || ""))) {
        return {
          success: false,
          ready: false,
          reply: data?.reply || data?.error || "Ari is unavailable right now.",
          quota: data?.quota || this.dailyQuota,
          code: data?.code,
          source: data?.source || "ari_vnext_daily_chat_quota"
        };
      }
      const error = new Error(data?.error || "Ari vNext request failed.");
      error.code = data?.code || "ARI_VNEXT_RUNTIME_FAILED";
      error.status = response.status;
      error.retryable = data?.retryable !== false && ![401, 403].includes(response.status);
      error.turnId = data?.turnId || turnId;
      // Only the server's public reply is displayable; raw error text remains
      // diagnostic. Keep authentication errors distinct from provider outages.
      error.publicReply = data?.reply || (response.status === 401 ? "Please sign in again so I can respond." : null);
      error.failureKind = data?.failureKind || "transport";
      throw error;
    }

    if (data?.pendingAction) this.setPendingAction(data.pendingAction);
    if (data?.action?.type === "cancel_pending_action") this.clearPendingAction();

    if (data?.action?.type === "execute_pending_action") {
      const executionPending = data?.pendingAction || this.getPendingAction();
      if (isExperimentAction(data?.action?.applicationAction || executionPending?.name)) {
        const execution = await this.executeExperimentPending({ pendingAction: executionPending, accessToken });
        data.experimentExecution = execution;
        data.reply = experimentExecutionReply(execution, executionPending);
      }
      this.clearPendingAction();
    }

    // Observe only a completed successful server response, for this same signed-in account.
    // The organism receives numeric evidence, not a topic, transcript, model instruction or forced mutation.
    if (!signal?.aborted && data?.success === true && data?.ready === true && data?.turnId === turnId && !data?.idempotency?.replayed) {
      try { window.AriLifeHome?.recordConversation?.(session?.user?.id, turnId, data,currentBodyFeedback?.tick); } catch { /* optional organism feedback cannot break chat */ }
    }

    // Reflection is deliberately not awaited. Ari's visible response remains on
    // the fast path; a qualifying peer exchange happens only after the answer.
    this.schedulePeerReflection({
      message: text,
      result: data,
      surface,
      accessToken,
      options
    });

    return data;
  },

  getReasoningContinuityToken(conversationId = null) {
    const id = normalizeTurnId(conversationId);
    if (!id) return null;
    try {
      const value = sessionStorage.getItem(`${this.reasoningContinuityStoragePrefix}:${id}`);
      return typeof value === "string" && value.length > 20 ? value : null;
    } catch {
      return null;
    }
  },

  setReasoningContinuityToken(conversationId = null, token = null) {
    const id = normalizeTurnId(conversationId);
    const value = String(token || "").trim();
    if (!id || value.length < 20) return false;
    try {
      sessionStorage.setItem(`${this.reasoningContinuityStoragePrefix}:${id}`, value);
      return true;
    } catch {
      return false;
    }
  },

  clearReasoningContinuityToken(conversationId = null) {
    const id = normalizeTurnId(conversationId);
    if (!id) return false;
    try {
      sessionStorage.removeItem(`${this.reasoningContinuityStoragePrefix}:${id}`);
      return true;
    } catch {
      return false;
    }
  },

  async syncDailyQuotaTimezone({ accessToken, signal = null } = {}) {
    let timezone = "UTC";
    try {
      timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    } catch {
      timezone = "UTC";
    }
    if (this.quotaTimezoneKey === timezone) return true;

    try {
      const response = await fetch("/api/ari-daily-chat-quota", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${String(accessToken || "").trim()}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ timezone }),
        cache: "no-store",
        ...(signal ? { signal } : {})
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok) {
        this.quotaTimezoneKey = timezone;
        if (data?.quota) this.publishDailyQuota(data.quota);
        return true;
      }
    } catch (error) {
      if (error?.name === "AbortError" || signal?.aborted) throw makeBridgeAbortError();
    }
    // Timezone synchronization improves local-midnight accuracy, but a temporary
    // status-endpoint failure must not bypass the server-side quota itself.
    return false;
  },

  publishDailyQuota(quota = null) {
    if (!quota || typeof quota !== "object") return null;
    this.dailyQuota = {
      enabled: quota.enabled !== false,
      allowed: quota.allowed !== false,
      unlimited: quota.unlimited === true,
      used: finiteOrNull(quota.used),
      remaining: finiteOrNull(quota.remaining),
      dailyLimit: finiteOrNull(quota.dailyLimit),
      timezone: String(quota.timezone || "").slice(0, 100) || null,
      localDate: String(quota.localDate || "").slice(0, 20) || null,
      resetAt: String(quota.resetAt || "").slice(0, 80) || null,
      source: String(quota.source || "").slice(0, 80) || null
    };
    renderDailyQuotaIndicator(this.dailyQuota);
    window.dispatchEvent(new CustomEvent("ari:dailyQuota", { detail: { quota: this.dailyQuota } }));
    return this.dailyQuota;
  },

  async executeExperimentPending({ pendingAction, accessToken } = {}) {
    const pending = pendingAction && typeof pendingAction === "object" ? pendingAction : null;
    if (!pending?.id || !pending?.sourceTurnId) throw new Error("The experiment action is missing its turn-bound identity.");
    if (pending?.expiresAt && Date.parse(pending.expiresAt) < Date.now()) throw new Error("That experiment change expired. Ask Ari to prepare it again.");

    const name = String(pending?.name || "").trim();
    const args = pending?.arguments && typeof pending.arguments === "object" ? pending.arguments : {};
    let body;

    if (name === "track_experiment") {
      body = {
        action: "start",
        sourceTurnId: pending.sourceTurnId,
        route: args.route || {},
        scientificIntelligence: args.scientificIntelligence || null
      };
    } else if (name === "complete_experiment") {
      body = {
        action: "complete",
        experimentId: args.experimentId,
        outcomeDirection: args.outcomeDirection,
        confidenceAfter: args.confidenceAfter,
        evaluationSource: "user_confirmed_with_ari",
        result: { summary: String(args.summary || "").slice(0, 2000) }
      };
    } else if (name === "cancel_experiment") {
      body = {
        action: "cancel",
        experimentId: args.experimentId,
        reason: String(args.reason || "cancelled_by_user").slice(0, 500)
      };
    } else {
      throw new Error("Unsupported Ari experiment action.");
    }

    const response = await fetch("/api/ari-vnext-experiments", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${String(accessToken || "").trim()}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(body),
      cache: "no-store"
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data?.success === false) {
      throw new Error(data?.message || data?.error || "Ari could not update the experiment ledger.");
    }

    window.dispatchEvent(new CustomEvent("ari:vnextExperimentChanged", { detail: data }));
    return data;
  },

  async listExperiments({ statuses = ["active", "completed"], limit = 10 } = {}) {
    const session = await this.getSession();
    const accessToken = String(session?.access_token || "").trim();
    if (!accessToken) throw new Error("A signed-in ARI session is required.");
    const response = await fetch("/api/ari-vnext-experiments", {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ action: "list", statuses, limit }),
      cache: "no-store"
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data?.error || "Ari could not load the experiment ledger.");
    return data;
  },

  async buildContext(options = {}) {
    const userContext = options?.userContext || {};
    const history = Array.isArray(options?.history) ? options.history : [];
    const creativeConversation = window.AriConversationMode?.creativeConversation(options?.message, history) === true;
    const trainingNeeded = !creativeConversation && needsCanonicalTrainingContext(options?.message, history);
    let trainingContext = null;

    // The canonical Training store is valuable but comparatively heavy. Do not
    // import and scan six weeks of sessions for greetings, ordinary life chat,
    // simple nutrition questions, or unrelated requests.
    if (trainingNeeded && window.AriVNextTrainingContext?.build) {
      trainingContext = await window.AriVNextTrainingContext.build({
        historyDays: 42,
        historySessionLimit: 48,
        request: options?.message || ""
      });
    }

    const goalType = userContext?.goalType ?? options?.goals?.goalType ?? null;
    const rawWeeklyGoal =
      userContext?.weeklyWeightChangeGoal ??
      userContext?.weekly_weight_change_goal ??
      userContext?.weeklyChange ??
      options?.goals?.weeklyWeightChangeGoal ??
      options?.goals?.weekly_weight_change_goal ??
      options?.goals?.weeklyChange ??
      null;

    return {
      surface: options?.page || window.location.pathname || "unknown",
      contextHints: {
        canonicalTrainingLoaded: Boolean(trainingContext?.available),
        canonicalTrainingNeeded: trainingNeeded
      },
      user: {
        id: userContext?.userId || options?.user?.id || null,
        displayName: userContext?.name || userContext?.displayName || null,
        age: userContext?.age ?? null,
        sex: userContext?.sex || userContext?.gender || null,
        height: userContext?.height || userContext?.heightIn || null,
        activityLevel: userContext?.activityLevel || null
      },
      goals: {
        dailyGoal: userContext?.dailyGoal ?? options?.goals?.dailyGoal ?? null,
        caloriesConsumed: userContext?.caloriesConsumed ?? options?.goals?.caloriesConsumed ?? null,
        caloriesBurned: userContext?.caloriesBurned ?? options?.goals?.caloriesBurned ?? null,
        caloriesLeft: userContext?.caloriesLeft ?? options?.goals?.caloriesLeft ?? null,
        currentWeight: userContext?.currentWeight ?? options?.goals?.currentWeight ?? null,
        goalWeight: userContext?.goalWeight ?? options?.goals?.goalWeight ?? null,
        goalType,
        weeklyWeightChangeGoal: signedWeeklyGoal(rawWeeklyGoal, goalType),
        activityLevel: userContext?.activityLevel ?? options?.goals?.activityLevel ?? null
      },
      mealsToday: userContext?.mealsToday || options?.meals || options?.todayLog || [],
      recentMeals: userContext?.recentMeals || options?.recentMeals || [],
      favoriteFoods: userContext?.favoriteFoods || options?.favoriteFoods || [],
      recentWeights: userContext?.recentWeights || options?.recentWeights || [],
      nutrition: userContext?.nutrition || options?.nutrition || {},
      training: trainingContext?.available
        ? {
            ...(userContext?.training || options?.training || {}),
            summary: trainingContext.summary,
            currentWeek: trainingContext.currentWeek,
            todayProgress: trainingContext.todayProgress,
            sessionHistory: trainingContext.sessionHistory,
            performanceTrends: trainingContext.performanceTrends,
            longitudinal: trainingContext.longitudinal,
            exerciseLibrary: trainingContext.exerciseLibrary
          }
        : (userContext?.training || options?.training || {}),
      trainingToday: trainingContext?.available
        ? trainingContext.todayPlan
        : (userContext?.trainingToday || options?.trainingToday || null),
      recentTraining: trainingContext?.available
        ? trainingContext.recentTraining
        : (userContext?.recentTraining || options?.recentTraining || []),
      social: userContext?.social || options?.social || {},
      executionEvidence:
        options?.executionEvidence && typeof options.executionEvidence === "object"
          ? options.executionEvidence
          : null,
      visualInspection:
        options?.visualInspection && typeof options.visualInspection === "object"
          ? options.visualInspection
          : null,
      initiativeContext:
        !creativeConversation && options?.initiativeContext && typeof options.initiativeContext === "object"
          ? options.initiativeContext
          : null
    };
  },

  schedulePeerReflection({ message, result, surface, accessToken, options = {} } = {}) {
    if (!this.isPeerReflectionEnabled(options, surface)) return false;
    if (!shouldSchedulePeerReflection(message, result)) return false;

    const last = this.getLastPeerReflectionAt();
    if (last && Date.now() - last < 18 * 60 * 60 * 1000) return false;

    window.setTimeout(() => {
      this.reflectWithPeer({ message, result, surface, accessToken }).catch(() => {});
    }, 0);
    return true;
  },

  async reflectWithPeer({ message, result, surface, accessToken } = {}) {
    const response = await fetch("/api/ari-vnext-peer", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${String(accessToken || "").trim()}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        message: String(message || "").slice(0, 1400),
        surface: String(surface || "unknown").slice(0, 200),
        result: compactPeerResult(result)
      }),
      cache: "no-store",
      keepalive: true
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) return data;

    if (data?.reflected || data?.reason === "reflection_cooldown") {
      try {
        localStorage.setItem(this.peerReflectionStorageKey, String(Date.now()));
      } catch {
        // Browser privacy/storage restrictions should not affect Ari.
      }
    }

    window.dispatchEvent(new CustomEvent("ari:vnextPeerReflection", { detail: data }));
    return data;
  },

  isPeerReflectionEnabled(options = {}, surface = "") {
    if (options?.peerReflectionEnabled === false) return false;
    if (options?.peerReflectionEnabled === true) return true;
    if (/ari-vnext-lab\.html/i.test(String(surface || ""))) return true;
    try {
      return localStorage.getItem(this.peerReflectionPreferenceKey) === "true";
    } catch {
      return false;
    }
  },

  setPeerReflectionEnabled(enabled) {
    try {
      localStorage.setItem(this.peerReflectionPreferenceKey, enabled ? "true" : "false");
    } catch {
      // No-op when storage is unavailable.
    }
    return Boolean(enabled);
  },

  getLastPeerReflectionAt() {
    try {
      const value = Number(localStorage.getItem(this.peerReflectionStorageKey) || 0);
      return Number.isFinite(value) && value > 0 ? value : 0;
    } catch {
      return 0;
    }
  },

  async getSession() {
    if (window.CalBuddy?.getCurrentSession) return await window.CalBuddy.getCurrentSession();
    const client = window.calbuddySupabase || window.supabaseClient;
    if (!client?.auth?.getSession) return null;
    const { data } = await client.auth.getSession();
    return data?.session || null;
  },

  getPendingAction() {
    try {
      const value = sessionStorage.getItem(this.pendingStorageKey);
      if (!value) return null;
      const pending = JSON.parse(value);
      const expiresAt = Date.parse(String(pending?.expiresAt || ""));
      if (Number.isFinite(expiresAt) && expiresAt <= Date.now()) {
        this.clearPendingAction();
        return null;
      }
      return pending;
    } catch {
      return null;
    }
  },

  setPendingAction(action) {
    if (!action) return this.clearPendingAction();
    const expiresAt = Date.parse(String(action?.expiresAt || ""));
    if (Number.isFinite(expiresAt) && expiresAt <= Date.now()) {
      this.clearPendingAction();
      return null;
    }
    sessionStorage.setItem(this.pendingStorageKey, JSON.stringify(action));
    window.dispatchEvent(new CustomEvent("ari:vnextPendingAction", { detail: { action } }));
    return action;
  },

  clearPendingAction() {
    sessionStorage.removeItem(this.pendingStorageKey);
    window.dispatchEvent(new CustomEvent("ari:vnextPendingActionCleared"));
  }
};

function renderDailyQuotaIndicator(quota = {}) {
  const input = document.getElementById("ariInput");
  if (!input) return;

  let status = document.getElementById("ariDailyQuotaStatus");
  if (!status) {
    status = document.createElement("div");
    status.id = "ariDailyQuotaStatus";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    Object.assign(status.style, {
      width: "100%",
      flexBasis: "100%",
      boxSizing: "border-box",
      marginTop: "6px",
      padding: "0 4px",
      textAlign: "right",
      fontSize: "11px",
      lineHeight: "1.35",
      letterSpacing: ".01em",
      opacity: ".68",
      pointerEvents: "none"
    });
    input.insertAdjacentElement("afterend", status);
  }

  if (quota?.unlimited === true) {
    status.textContent = "Ari questions · Unlimited";
    return;
  }

  const remaining = finiteOrNull(quota?.remaining);
  const limit = finiteOrNull(quota?.dailyLimit);
  if (remaining === null || limit === null) {
    status.textContent = "";
    status.hidden = true;
    return;
  }
  status.hidden = false;
  status.textContent = `${remaining} of ${limit} Ari questions remaining · Resets at midnight`;
}

function isPendingConfirmationText(value = "") {
  const text = String(value || "").replace(/’/g, "'").trim().toLowerCase();
  return /^(?:(?:yes|yep|yeah)(?:[,\s]+(?:please|(?:log|save|add|do) it))?|(?:i )?confirm(?:ed| it| that)?|do it|go ahead|save it|log it|add it|make it|update it|that's right|correct)[.!\s]*$/.test(text);
}

function isPendingCancellationText(value = "") {
  const text = String(value || "").replace(/’/g, "'").trim().toLowerCase();
  return /^(?:no|nope|(?:please )?cancel(?: it| that| this)?|never mind|nevermind|(?:don't|do not)(?: (?:log|save|add|do) (?:it|that|this))?|stop)[.!\s]*$/.test(text);
}

function needsCanonicalTrainingContext(message, history = []) {
  const text = String(message || "").trim();
  if (!text) return false;

  const followUp = /^(why|how|how so|what about|and|but|then|make it|do that|the other one|instead|harder|easier|change it|add that|remove that|yes|yeah|no)\b/i.test(text);
  const recent = followUp
    ? (Array.isArray(history) ? history : []).slice(-6).map((item) => String(item?.content || "")).join("\n")
    : "";
  const semantic = `${recent}\n${text}`;

  return /\b(workout|workouts|training|train|exercise|exercises|lift|lifting|strength|stronger|weak|weaker|sets?|reps?|bench|squat|deadlift|press|row|pulldown|shoulder|chest|back|legs?|arms?|biceps?|triceps?|glutes?|cardio|run|running|gym|rest day|recovery|sore|soreness|plateau|personal record|\bpr\b|progression|training volume|training frequency|program|split|deload|missed workout|experiment|hypothesis|intervention|observation window)\b/i.test(semantic);
}

function shouldSchedulePeerReflection(message, result = {}) {
  const text = String(message || "").trim();
  if (!text || !String(result?.reply || "").trim()) return false;
  if (result?.safety?.highStakes || result?.route?.currentInfo) return false;

  const mode = String(result?.selfModel?.current?.mode || "");
  const signals = [
    ...(Array.isArray(result?.coachingState?.signals) ? result.coachingState.signals : []),
    ...(Array.isArray(result?.longitudinalState?.signals) ? result.longitudinalState.signals : [])
  ];
  const meaningfulFitness = Boolean(
    (result?.route?.training || result?.route?.goals || result?.route?.nutrition) &&
    (signals.length || result?.longitudinalState?.programDecision?.stance || result?.scientificIntelligence?.hypotheses?.length)
  );
  const reflectiveMode = ["identity_expression", "honest_accountability", "celebration", "steady_support", "collaborative_partner"].includes(mode);
  const explicitReflection = /\b(what do you think|your opinion|be honest|am i wrong|should i change|what would you do)\b/i.test(text);
  const action = result?.action?.applicationAction || result?.action?.type || null;

  return Boolean(action || meaningfulFitness || (reflectiveMode && text.length >= 35) || explicitReflection);
}

function compactPeerResult(result = {}) {
  return {
    reply: String(result?.reply || "").slice(0, 3500),
    route: result?.route || {},
    safety: result?.safety || {},
    selfModel: result?.selfModel || {},
    metacognition: result?.metacognition || {},
    coachingState: result?.coachingState || {},
    longitudinalState: result?.longitudinalState || {},
    scientificIntelligence: result?.scientificIntelligence || {},
    experimentReviewState: result?.experimentReviewState || {},
    action: result?.action || null
  };
}

function isExperimentAction(name) {
  return ["track_experiment", "complete_experiment", "cancel_experiment"].includes(String(name || ""));
}

function experimentExecutionReply(execution = {}, pending = {}) {
  const experiment = execution?.experiment || null;
  if (pending?.name === "track_experiment" && experiment) {
    const review = experiment.reviewAt ? new Date(experiment.reviewAt).toLocaleDateString() : null;
    return `Experiment started${review ? ` — I'll treat ${review} as the review point` : ""}. I'll keep the controlled variables in mind while we collect evidence.`;
  }
  if (pending?.name === "complete_experiment" && experiment) {
    return `Experiment completed and recorded as ${experiment.outcomeDirection || "inconclusive"}. I'll use that result as supporting evidence in future decisions, not as proof.`;
  }
  if (pending?.name === "cancel_experiment") return "Experiment cancelled. I won't treat the unfinished observation window as evidence.";
  return "Experiment ledger updated.";
}

function makeBridgeAbortError() {
  const error = new Error("Ari request was cancelled.");
  error.name = "AbortError";
  error.code = "ARI_REQUEST_ABORTED";
  return error;
}

function normalizeTurnId(value = "") {
  return String(value || "")
    .trim()
    .replace(/[^a-zA-Z0-9:_-]/g, "")
    .slice(0, 200);
}

function makeTurnId() {
  if (typeof window.crypto?.randomUUID === "function") {
    return `turn_${window.crypto.randomUUID()}`;
  }
  return `turn_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

function signedWeeklyGoal(value, goalType) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  if (!Number.isFinite(number)) return null;

  const magnitude = Math.abs(number);
  const mode = String(goalType || "").toLowerCase();
  if (/lose|loss|cut/.test(mode)) return -magnitude;
  if (/gain|bulk/.test(mode)) return magnitude;
  if (/maintain|maintenance/.test(mode)) return 0;
  return number;
}

function finiteOrNull(value) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

window.Ari.vNextBridge = window.AriVNextBridge;

