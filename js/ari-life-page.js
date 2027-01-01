// Only the authenticated shared view belongs here. No conversation runtime.
(async function openAriLife() {
  const caption = document.getElementById("ariLifeCaption");
  try {
    const session = await requireAuth();
    if (!session?.user?.id || !window.AriLifeHome) throw new Error("Unavailable");
    window.AriLifeHome.setup();
    window.AriLifeHome.activate(session.user.id);
  } catch {
    caption.textContent = "Ari Life is unavailable. Please reload.";
  }
})();
