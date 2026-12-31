(() => {
  const $ = (s) => document.querySelector(s);
  const chatEl = $("#chat");
  const inputEl = $("#input");
  const sendBtn = $("#sendBtn");
  const sendIcon = $("#sendIcon");
  const listEl = $("#chatList");
  const titleEl = $("#title");
  const side = $("#side");
  const backdrop = $("#backdrop");
  const searchInput = $("#searchInput");
  const clearSearchBtn = $("#clearSearchBtn");
  const statusDot = $("#statusDot");
  const statusText = $("#statusText");
  const shellEl = $("#shell");
  const incogBtn = $("#incogBtn");
  const incogLabel = $("#incogLabel");
  const incogBanner = $("#incogBanner");
  const exitIncogBtn = $("#exitIncogBtn");
  const configBanner = $("#configBanner");
  const configBannerText = $("#configBannerText");
  const scrollBtn = $("#scrollBtn");
  const attachBtn = $("#attachBtn");
  const fileInput = $("#fileInput");
  const attachStrip = $("#attachStrip");
  const micBtn = $("#micBtn");
  const voiceModeBtn = $("#voiceModeBtn");
  const voiceOverlay = $("#voiceOverlay");
  const voiceOrbWrap = $("#voiceOrbWrap");
  const voiceState = $("#voiceState");
  const voiceCaption = $("#voiceCaption");
  const voiceToggleBtn = $("#voiceToggleBtn");
  const voiceSpeakerBtn = $("#voiceSpeakerBtn");
  const voiceSpkIcon = $("#voiceSpkIcon");
  const voiceSpkLbl = $("#voiceSpkLbl");
  const voiceMicIcon = $("#voiceMicIcon");
  const voiceMicLbl = $("#voiceMicLbl");
  const voiceLangSelect = $("#voiceLangSelect");
  const voiceEndBtn = $("#voiceEndBtn");
  const closeVoiceTopBtn = $("#closeVoiceTopBtn");
  const dropOverlay = $("#dropOverlay");
  const charCount = $("#charCount");
  const toastEl = $("#toast");

  // Auth & User elements
  const userCard = $("#userCard");
  const userAvatar = $("#userAvatar");
  const userName = $("#userName");
  const userEmail = $("#userEmail");
  const logoutBtn = $("#logoutBtn");
  const logoutModal = $("#logoutModal");
  const closeLogoutBtn = $("#closeLogoutBtn");
  const cancelLogoutBtn = $("#cancelLogoutBtn");
  const confirmLogoutBtn = $("#confirmLogoutBtn");
  const headerSignInBtn = $("#headerSignInBtn");
  const closeAuthBtn = $("#closeAuthBtn");
  const authOverlay = $("#authOverlay");
  const authForm = $("#authForm");
  const authNameField = $("#authNameField");
  const authName = $("#authName");
  const authEmail = $("#authEmail");
  const authPassword = $("#authPassword");
  const authError = $("#authError");
  const authSubmitBtn = $("#authSubmitBtn");
  const authSubtitle = $("#authSubtitle");
  const googleBtnMount = $("#googleBtnMount");
  const googleFallbackBtn = $("#googleFallbackBtn");
  const googleFallbackText = $("#googleFallbackText");
  const googleSetupNote = $("#googleSetupNote");

  // Settings elements
  const settingsModal = $("#settingsModal");
  const modeSwitch = $("#modeSwitch");
  const themeSwatches = $("#themeSwatches");
  const nicknameInput = $("#nicknameInput");
  const styleSelect = $("#styleSelect");
  const personalInstrInput = $("#personalInstrInput");
  const clearPersonalInstrBtn = $("#clearPersonalInstrBtn");
  const bgMotionToggle = $("#bgMotionToggle");
  const enterToSendToggle = $("#enterToSendToggle");
  const autoSpeakToggle = $("#autoSpeakToggle");

    const STARTERS = [
      { icon: "💡", title: "Explain simply", desc: "Break down complex topics clearly", prompt: "Explain how async/await works in JavaScript with a clear analogy and a short example." },
      { icon: "🛠️", title: "Write & debug code", desc: "Build features or fix tricky errors", prompt: "Write a clean responsive navbar in HTML and CSS with a mobile menu toggle." },
      { icon: "✍️", title: "Draft & polish", desc: "Emails, summaries, resumes, or essays", prompt: "Help me write a concise, professional email applying for a junior developer role." },
      { icon: "🎨", title: "Create a photo", desc: "Generate AI images from your idea", prompt: "Create a photo of a futuristic black and gold sports car under neon rain at night" },
    ];

  const STORE_CHATS = "orin_chats_v2";
  const STORE_ACTIVE = "orin_active";
  const STORE_SETTINGS = "orin_settings";

  let serverConfig = {
    hasKey: false,
    googleClientId: "",
    user: null,
  };

  let currentUser = null;
  let authMode = "signup";
  let pendingPrompt = null;
  let syncTimer = null;
  let googleInitialized = false;

  let settings = loadSettings();
  let chats = [];
  let activeId = localStorage.getItem(STORE_ACTIVE) || null;
  let isIncognito = false;
  let incognitoChat = null;
  let openMenuChatId = null;
  let activeCtxMenu = null;
  let pendingAttachments = [];
  let ctrl = null;
  let activeReader = null;
  let streamSeq = 0;
  let isStreaming = false;
  let editingMsgIndex = null;
  let renamingChatId = null;
  let searchQuery = "";
  let toastTimer = null;
  let recognition = null;
  let isRecording = false;
  let activeSpeechBtn = null;
  let dragDepth = 0;

  // ---------- Storage & Migration ----------
  function loadSettings() {
    const defaults = {
      theme: "gold",
      mode: "dark",
      bgMotion: true,
      enterToSend: true,
      autoSpeak: false,
      nickname: "",
      language: "auto",
      style: "balanced",
      instructions: "",
    };
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_SETTINGS) || "{}");
      const theme = saved.theme === "cosmic" ? "gold" : saved.theme || "gold";
      return {
        theme,
        mode: saved.mode === "light" ? "light" : "dark",
        bgMotion: saved.bgMotion !== false,
        enterToSend: saved.enterToSend !== false,
        autoSpeak: !!saved.autoSpeak,
        nickname: typeof saved.nickname === "string" ? saved.nickname : "",
        language: typeof saved.language === "string" ? saved.language : "auto",
        style: typeof saved.style === "string" ? saved.style : "balanced",
        instructions: typeof saved.instructions === "string" ? saved.instructions : "",
      };
    } catch {
      return defaults;
    }
  }

  function saveSettings() {
    try {
      localStorage.setItem(STORE_SETTINGS, JSON.stringify(settings));
    } catch {}
  }

  function loadChats() {
    try {
      const v2 = localStorage.getItem(STORE_CHATS);
      if (v2) return JSON.parse(v2);
      // Migrate from v1
      const v1 = JSON.parse(localStorage.getItem("maryam_chats") || "[]");
      if (Array.isArray(v1) && v1.length) {
        return v1.map((c) => ({
          id: String(c.id || Date.now() + Math.random()),
          title: c.title || "New chat",
          pinned: false,
          createdAt: Number(c.id) || Date.now(),
          updatedAt: Number(c.id) || Date.now(),
          messages: Array.isArray(c.messages)
            ? c.messages.map((m) => ({
                role: m.role,
                content: m.content || "",
                ts: Number(c.id) || Date.now(),
              }))
            : [],
        }));
      }
    } catch {}
    return [];
  }

  function userLocalKey(uid) {
    return `orin_chats_u_${uid}`;
  }

  function saveUserLocalBackup(uid, list) {
    try {
      localStorage.setItem(userLocalKey(uid), JSON.stringify(slimChats(list)));
    } catch {}
  }

  function loadUserLocalBackup(uid) {
    try {
      const raw = localStorage.getItem(userLocalKey(uid));
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveChats() {
    if (isIncognito) return; // Never save incognito chats!
    if (currentUser) {
      saveUserLocalBackup(currentUser.id, chats);
      try {
        localStorage.setItem(STORE_ACTIVE, activeId || "");
      } catch {}
      scheduleCloudSync();
      return;
    }
    try {
      // Strip huge base64 binary payloads if storage approaches quota
      localStorage.setItem(STORE_CHATS, JSON.stringify(chats));
      localStorage.setItem(STORE_ACTIVE, activeId || "");
    } catch {
      try {
        const slim = slimChats(chats);
        localStorage.setItem(STORE_CHATS, JSON.stringify(slim));
        localStorage.setItem(STORE_ACTIVE, activeId || "");
      } catch {
        toast("Storage is full — older chats may not persist.");
      }
    }
  }

  function slimChats(list) {
    return list.map((c) => ({
      ...c,
      messages: (c.messages || []).map((m) => ({
        ...m,
        attachments: m.attachments
          ? m.attachments.map((a) => ({
              name: a.name,
              mimeType: a.mimeType,
              kind: a.kind,
              size: a.size,
            }))
          : undefined,
        generatedImage: m.imageRemoteUrl || (m.generatedImage && /^https:/.test(m.generatedImage) ? m.generatedImage : undefined),
      })),
    }));
  }

  function mergeChats(serverList, localList) {
    const map = new Map();
    const add = (c) => {
      if (!c || !c.id) return;
      const key = String(c.id);
      const prev = map.get(key);
      if (!prev) {
        map.set(key, c);
        return;
      }
      const prevTs = prev.updatedAt || prev.createdAt || 0;
      const curTs = c.updatedAt || c.createdAt || 0;
      const prevLen = (prev.messages || []).length;
      const curLen = (c.messages || []).length;
      // Keep the newer chat, or the one with more messages if timestamps tie
      if (curTs > prevTs || (curTs === prevTs && curLen > prevLen)) {
        map.set(key, c);
      }
    };
    (Array.isArray(serverList) ? serverList : []).forEach(add);
    (Array.isArray(localList) ? localList : []).forEach(add);
    return Array.from(map.values()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  }

  function flushCloudSync() {
    if (!currentUser || !chats.length) return;
    saveUserLocalBackup(currentUser.id, chats);
    try {
      fetch("/api/chats", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chats: slimChats(chats) }),
        keepalive: true,
      }).catch(() => {});
    } catch {}
  }

  window.addEventListener("beforeunload", flushCloudSync);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flushCloudSync();
  });

  function scheduleCloudSync() {
    if (!currentUser) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(async () => {
      try {
        const res = await fetch("/api/chats", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chats: slimChats(chats) }),
        });
        if (res.status === 401) showAuthScreen("Your session expired. Please sign in again.");
      } catch {}
    }, 350);
  }

  // ---------- Auth Flow ----------
  function setAuthMode(mode) {
    authMode = mode === "signup" ? "signup" : "login";
    document.querySelectorAll(".auth-tab").forEach((t) => {
      const on = t.dataset.authMode === authMode;
      t.classList.toggle("active", on);
      t.setAttribute("aria-selected", on ? "true" : "false");
    });
    const isSignup = authMode === "signup";
    authNameField.hidden = !isSignup;
    authName.required = isSignup;
    authPassword.autocomplete = isSignup ? "new-password" : "current-password";
    authSubmitBtn.textContent = isSignup ? "Create account" : "Sign in";
    authSubtitle.textContent = isSignup
      ? "Create your private account to chat with Orin"
      : "Sign in to access your private Orin AI chats";
    if (googleFallbackText) {
      googleFallbackText.textContent = isSignup ? "Sign up with Google" : "Continue with Google";
    }
    showAuthError("");
  }

  function showAuthError(msg) {
    if (!msg) {
      authError.hidden = true;
      authError.textContent = "";
    } else {
      authError.hidden = false;
      authError.textContent = msg;
    }
  }

  function renderUserCard() {
    if (!currentUser) {
      userCard.hidden = true;
      if (headerSignInBtn) headerSignInBtn.hidden = false;
      return;
    }
    userCard.hidden = false;
    if (headerSignInBtn) headerSignInBtn.hidden = true;
    userName.textContent = currentUser.name || "User";
    userEmail.textContent = currentUser.email || "";
    if (currentUser.picture) {
      userAvatar.innerHTML = "";
      const img = document.createElement("img");
      img.src = currentUser.picture;
      img.alt = currentUser.name || "Profile";
      img.referrerPolicy = "no-referrer";
      img.onerror = () => {
        userAvatar.textContent = (currentUser.name || "U").charAt(0).toUpperCase();
      };
      userAvatar.appendChild(img);
    } else {
      userAvatar.textContent = (currentUser.name || currentUser.email || "U").charAt(0).toUpperCase();
    }
  }

  function showAuthScreen(errMsg = "", preferredMode = "signup", customSubtitle = "") {
    if (errMsg && currentUser) {
      currentUser = null;
      renderUserCard();
    }
    setAuthMode(preferredMode);
    if (customSubtitle) authSubtitle.textContent = customSubtitle;
    if (errMsg) showAuthError(errMsg);
    authOverlay.hidden = false;
    setupGoogleButton();
  }

  function closeAuthScreen() {
    authOverlay.hidden = true;
    showAuthError("");
  }

  async function onAuthenticated(user) {
    currentUser = user;
    authOverlay.hidden = true;
    showAuthError("");
    authPassword.value = "";
    renderUserCard();

    // Merge server chats with this user's local backup so old chats are NEVER lost
    // even across Render restarts, tab switches, or closing the app quickly
    const backupChats = loadUserLocalBackup(user.id);
    const legacyChats = backupChats.length === 0 ? loadChats() : [];
    try {
      const res = await fetch("/api/chats");
      if (res.ok) {
        const data = await res.json();
        const serverChats = Array.isArray(data.chats) ? data.chats : [];
        const merged = mergeChats(serverChats, mergeChats(backupChats, legacyChats));
        chats = merged;
        if (chats.length > 0) {
          saveUserLocalBackup(user.id, chats);
          if (merged.length > serverChats.length) {
            await fetch("/api/chats", {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ chats: slimChats(chats) }),
            }).catch(() => {});
          }
        }
      } else {
        chats = mergeChats(backupChats, legacyChats);
      }
    } catch {
      chats = mergeChats(backupChats, legacyChats);
    }

    activeId = chats.some((c) => c.id === activeId) ? activeId : chats[0]?.id || null;
    renderList();
    renderChat();
    toast(`Welcome, ${user.name || user.email}!`);

    // Auto-send the question the guest typed before signing in/up!
    if (pendingPrompt) {
      const queued = pendingPrompt;
      pendingPrompt = null;
      inputEl.value = queued.text || "";
      pendingAttachments = Array.isArray(queued.attachments) ? queued.attachments : [];
      renderAttachments();
      autoResize();
      setTimeout(() => send(), 80);
    }
  }

  function setupGoogleButton() {
    const clientId = (serverConfig.googleClientId || "").trim();
    if (!clientId) {
      googleBtnMount.innerHTML = "";
      googleFallbackBtn.hidden = false;
      googleSetupNote.hidden = false;
      return;
    }

    googleSetupNote.hidden = true;
    let tries = 0;
    const tryInit = () => {
      if (window.google?.accounts?.id) {
        googleFallbackBtn.hidden = true;
        if (!googleInitialized) {
          window.google.accounts.id.initialize({
            client_id: clientId,
            callback: handleGoogleCredential,
            auto_select: false,
            cancel_on_tap_outside: true,
          });
          googleInitialized = true;
        }
        googleBtnMount.innerHTML = "";
        window.google.accounts.id.renderButton(googleBtnMount, {
          theme: "filled_black",
          size: "large",
          shape: "pill",
          text: authMode === "signup" ? "signup_with" : "continue_with",
          width: 340,
        });
      } else if (tries++ < 25) {
        setTimeout(tryInit, 160);
      } else {
        googleFallbackBtn.hidden = false;
      }
    };
    tryInit();
  }

  async function handleGoogleCredential(response) {
    if (!response?.credential) {
      showAuthError("Google sign-in did not return a credential.");
      return;
    }
    showAuthError("");
    try {
      const r = await fetch("/api/auth/google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credential: response.credential }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        showAuthError(data.error || "Google sign-in failed.");
        return;
      }
      await onAuthenticated(data.user);
    } catch {
      showAuthError("Could not reach the server. Please try again.");
    }
  }

  googleFallbackBtn.onclick = () => {
    const clientId = (serverConfig.googleClientId || "").trim();
    if (!clientId) {
      showAuthError("Add your GOOGLE_CLIENT_ID in .env and restart the server to turn on Google Sign-In. Email sign-up works right now!");
      return;
    }
    setupGoogleButton();
  };

  document.querySelectorAll(".auth-tab").forEach((tab) => {
    tab.onclick = () => {
      setAuthMode(tab.dataset.authMode);
      if (serverConfig.googleClientId) setupGoogleButton();
    };
  });

  authForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    showAuthError("");
    authSubmitBtn.disabled = true;
    const isSignup = authMode === "signup";
    const endpoint = isSignup ? "/api/auth/signup" : "/api/auth/login";
    const payload = isSignup
      ? { name: authName.value.trim(), email: authEmail.value.trim(), password: authPassword.value }
      : { email: authEmail.value.trim(), password: authPassword.value };

    try {
      const r = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        showAuthError(data.error || "Authentication failed.");
        return;
      }
      await onAuthenticated(data.user);
    } catch {
      showAuthError("Could not reach the server. Please try again.");
    } finally {
      authSubmitBtn.disabled = false;
    }
  });

  function openLogoutModal() {
    logoutModal.hidden = false;
  }

  function closeLogoutModal() {
    logoutModal.hidden = true;
  }

  logoutBtn.onclick = openLogoutModal;
  closeLogoutBtn.onclick = closeLogoutModal;
  cancelLogoutBtn.onclick = closeLogoutModal;
  logoutModal.addEventListener("click", (e) => {
    if (e.target === logoutModal) closeLogoutModal();
  });

  confirmLogoutBtn.onclick = async () => {
    closeLogoutModal();
    if (ctrl) ctrl.abort();
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {}
    if (window.google?.accounts?.id) {
      try { window.google.accounts.id.disableAutoSelect(); } catch {}
    }
    currentUser = null;
    pendingPrompt = null;
    isIncognito = false;
    incognitoChat = null;
    closeCtxMenu();
    shellEl.classList.remove("incognito");
    incogBtn.classList.remove("active");
    incogBtn.setAttribute("aria-pressed", "false");
    incogLabel.textContent = "Incognito";
    incogBanner.hidden = true;
    chats = [];
    activeId = null;
    pendingAttachments = [];
    renderUserCard();
    renderAttachments();
    renderList();
    renderChat();
    closeMobileSidebar();
    toast("Signed out");
  };

  headerSignInBtn.onclick = () => showAuthScreen("", "login");
  closeAuthBtn.onclick = closeAuthScreen;
  authOverlay.addEventListener("click", (e) => {
    if (e.target === authOverlay) closeAuthScreen();
  });

  const activeChat = () =>
    isIncognito ? incognitoChat : chats.find((c) => c.id === activeId) || null;

  function toast(msg, ms = 2600) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), ms);
  }

  function formatTime(ts) {
    if (!ts) return "";
    return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }

  function formatBytes(bytes) {
    if (!bytes) return "";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  function setStatus(mode, text) {
    if (!statusDot || !statusText) return;
    statusDot.className = "dot" + (mode === "busy" ? " busy" : mode === "warn" ? " warn" : "");
    statusText.textContent = text;
  }

  function applyAppearance() {
    const theme = settings.theme || "gold";
    const mode = settings.mode === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", theme);
    document.documentElement.setAttribute("data-mode", mode);
    window.setAccent?.(theme);
    window.setBgMode?.(mode);
    window.setBgMotion?.(settings.bgMotion !== false);
  }

  function setIncognito(on) {
    if (ctrl) {
      toast("Stop the current reply before switching mode.");
      return;
    }
    isIncognito = !!on;
    shellEl.classList.toggle("incognito", isIncognito);
    incogBtn.classList.toggle("active", isIncognito);
    incogBtn.setAttribute("aria-pressed", isIncognito ? "true" : "false");
    incogLabel.textContent = isIncognito ? "Incognito ON" : "Incognito";
    incogBanner.hidden = !isIncognito;

    if (isIncognito) {
      incognitoChat = {
        id: "incognito",
        title: "Incognito chat",
        messages: [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      toast("Incognito mode on — chat won't be saved");
    } else {
      incognitoChat = null;
      toast("Incognito mode off");
    }
    editingMsgIndex = null;
    pendingAttachments = [];
    renderAttachments();
    renderList();
    renderChat();
    inputEl.focus();
  }

  // ---------- Server Config ----------
  async function loadConfig() {
    try {
      const r = await fetch("/api/config");
      if (!r.ok) throw new Error("Failed");
      serverConfig = await r.json();
      applyAppearance();
      if (!serverConfig.hasKey) {
        setStatus("warn", "API key needed");
        configBannerText.textContent =
          "No API key configured yet. Add GEMINI_API_KEY or GROQ_API_KEY in .env and restart the server.";
        configBanner.hidden = false;
      } else {
        setStatus("ok", "Ready");
        configBanner.hidden = true;
      }

      if (serverConfig.user) {
        await onAuthenticated(serverConfig.user);
      } else {
        // Show the Welcome to Orin AI intro first — ask for sign-up when sending a message!
        currentUser = null;
        renderUserCard();
        authOverlay.hidden = true;
      }
    } catch {
      setStatus("warn", "Server offline");
    }
  }

  function closeCtxMenu() {
    if (activeCtxMenu) {
      activeCtxMenu.remove();
      activeCtxMenu = null;
    }
    if (openMenuChatId) {
      openMenuChatId = null;
      listEl.querySelectorAll(".item.menu-open").forEach((el) => el.classList.remove("menu-open"));
    }
  }

  function openCtxMenu(c, anchorBtn, rowEl) {
    const alreadyOpen = openMenuChatId === c.id;
    closeCtxMenu();
    if (alreadyOpen) return;

    openMenuChatId = c.id;
    rowEl.classList.add("menu-open");

    const menu = document.createElement("div");
    menu.className = "chat-ctx-menu";
    menu.setAttribute("role", "menu");

    const addItem = (label, onClick, isDanger = false) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.setAttribute("role", "menuitem");
      if (isDanger) btn.className = "danger";
      btn.innerHTML = label;
      btn.onclick = (e) => {
        e.stopPropagation();
        closeCtxMenu();
        onClick();
      };
      menu.appendChild(btn);
    };

    addItem(
      `<span>${c.pinned ? "☆" : "★"}</span><span>${c.pinned ? "Unpin" : "Pin chat"}</span>`,
      () => {
        c.pinned = !c.pinned;
        saveChats();
        renderList();
      }
    );
    addItem(`<span>✎</span><span>Rename</span>`, () => {
      renamingChatId = c.id;
      renderList();
    });
    addItem(`<span>↓</span><span>Export (.md)</span>`, () => {
      const prev = activeId;
      activeId = c.id;
      exportChat("md");
      activeId = prev;
    });

    const sep = document.createElement("div");
    sep.className = "sep";
    menu.appendChild(sep);

    addItem(
      `<span>🗑</span><span>Delete</span>`,
      () => {
        if (ctrl && activeId === c.id) ctrl.abort();
        chats = chats.filter((x) => x.id !== c.id);
        if (activeId === c.id) activeId = chats[0]?.id || null;
        saveChats();
        renderList();
        renderChat();
        toast("Chat deleted");
      },
      true
    );

    document.body.appendChild(menu);
    const rect = anchorBtn.getBoundingClientRect();
    const mw = 174;
    const mh = menu.offsetHeight || 165;
    let left = rect.right + 6;
    if (left + mw > window.innerWidth - 8) left = Math.max(8, rect.left - mw + rect.width);
    let top = rect.top;
    if (top + mh > window.innerHeight - 10) top = Math.max(8, window.innerHeight - mh - 10);
    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;
    activeCtxMenu = menu;
  }

  document.addEventListener("click", (e) => {
    if (activeCtxMenu && !e.target.closest(".chat-ctx-menu") && !e.target.closest(".item-dots")) {
      closeCtxMenu();
    }
  });
  listEl.addEventListener("scroll", closeCtxMenu);
  function groupLabel(c) {
    if (c.pinned) return "Pinned";
    const ts = c.updatedAt || c.createdAt || 0;
    const now = new Date();
    const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    if (ts >= startToday) return "Today";
    if (ts >= startToday - 86400000) return "Yesterday";
    if (ts >= startToday - 7 * 86400000) return "Previous 7 days";
    return "Older";
  }

  function renderList() {
    listEl.innerHTML = "";
    const q = searchQuery.trim().toLowerCase();
    const filtered = chats.filter((c) => {
      if (!q) return true;
      if ((c.title || "").toLowerCase().includes(q)) return true;
      return c.messages.some((m) => (m.content || "").toLowerCase().includes(q));
    });

    if (!filtered.length) {
      listEl.innerHTML = `<div class="empty-list">${q ? "No matching chats" : "No chats yet — start a conversation!"}</div>`;
      return;
    }

    const sorted = [...filtered].sort((a, b) => {
      if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });

    let lastGroup = "";
    sorted.forEach((c) => {
      const grp = groupLabel(c);
      if (grp !== lastGroup) {
        const gl = document.createElement("div");
        gl.className = "group-label";
        gl.textContent = grp;
        listEl.appendChild(gl);
        lastGroup = grp;
      }

      const row = document.createElement("div");
      row.className = "item" + (c.id === activeId ? " on" : "");
      row.setAttribute("role", "listitem");

      if (renamingChatId === c.id) {
        const inp = document.createElement("input");
        inp.className = "item-rename-input";
        inp.value = c.title || "New chat";
        const commit = () => {
          const val = inp.value.trim();
          if (val) c.title = val.slice(0, 60);
          renamingChatId = null;
          saveChats();
          renderList();
          if (c.id === activeId) titleEl.textContent = c.title;
        };
        inp.addEventListener("keydown", (e) => {
          if (e.key === "Enter") { e.preventDefault(); commit(); }
          if (e.key === "Escape") { renamingChatId = null; renderList(); }
        });
        inp.addEventListener("blur", commit);
        row.appendChild(inp);
        listEl.appendChild(row);
        setTimeout(() => { inp.focus(); inp.select(); }, 0);
        return;
      }

      if (c.pinned) {
        const pinIcon = document.createElement("span");
        pinIcon.className = "item-pin";
        pinIcon.textContent = "📌";
        row.appendChild(pinIcon);
      }

      const titleSpan = document.createElement("span");
      titleSpan.className = "item-title";
      titleSpan.textContent = c.title || "New chat";
      titleSpan.title = c.title || "New chat";
      row.appendChild(titleSpan);

      const dotsBtn = document.createElement("button");
      dotsBtn.type = "button";
      dotsBtn.className = "item-dots";
      dotsBtn.title = "More options";
      dotsBtn.setAttribute("aria-label", "Chat options");
      dotsBtn.textContent = "⋯";
      dotsBtn.onclick = (e) => {
        e.stopPropagation();
        openCtxMenu(c, dotsBtn, row);
      };
      row.appendChild(dotsBtn);

      row.onclick = () => {
        if (ctrl) {
          toast("Stop the current reply before switching chats.");
          return;
        }
        closeCtxMenu();
        if (isIncognito) {
          isIncognito = false;
          incognitoChat = null;
          shellEl.classList.remove("incognito");
          incogBtn.classList.remove("active");
          incogBtn.setAttribute("aria-pressed", "false");
          incogLabel.textContent = "Incognito";
          incogBanner.hidden = true;
        }
        activeId = c.id;
        editingMsgIndex = null;
        saveChats();
        renderList();
        renderChat();
        closeMobileSidebar();
      };
      row.ondblclick = () => {
        renamingChatId = c.id;
        renderList();
      };

      listEl.appendChild(row);
    });
  }

  function newChat(focusInput = true) {
    if (ctrl) {
      toast("Stop the current reply first.");
      return;
    }
    if (isIncognito) {
      incognitoChat = {
        id: "incognito",
        title: "Incognito chat",
        messages: [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      editingMsgIndex = null;
      pendingAttachments = [];
      renderAttachments();
      renderChat();
      if (focusInput) inputEl.focus();
      return;
    }
    const now = Date.now();
    const c = {
      id: String(now),
      title: "New chat",
      pinned: false,
      createdAt: now,
      updatedAt: now,
      messages: [],
    };
    chats.unshift(c);
    activeId = c.id;
    editingMsgIndex = null;
    pendingAttachments = [];
    renderAttachments();
    saveChats();
    renderList();
    renderChat();
    closeMobileSidebar();
    if (focusInput) inputEl.focus();
  }

  // ---------- Messages Rendering ----------
  function isNearBottom() {
    return chatEl.scrollHeight - chatEl.scrollTop - chatEl.clientHeight < 120;
  }

  function scrollToBottom(force = false) {
    if (force || isNearBottom()) {
      chatEl.scrollTop = chatEl.scrollHeight;
    }
    updateScrollBtn();
  }

  function updateScrollBtn() {
    scrollBtn.hidden = isNearBottom() || !activeChat()?.messages.length;
  }

  chatEl.addEventListener("scroll", updateScrollBtn);
  scrollBtn.onclick = () => scrollToBottom(true);

  function renderAttachmentNodes(atts) {
    const wrap = document.createElement("div");
    wrap.className = "msg-atts";
    atts.forEach((a) => {
      if (a.kind === "image" && a.data && a.mimeType) {
        const img = document.createElement("img");
        img.className = "msg-att-img";
        img.src = `data:${a.mimeType};base64,${a.data}`;
        img.alt = a.name || "attached image";
        img.onclick = () => window.open(img.src, "_blank", "noopener");
        wrap.appendChild(img);
      } else {
        const chip = document.createElement("div");
        chip.className = "msg-att-file";
        chip.textContent = `📎 ${a.name || "file"}${a.size ? ` (${formatBytes(a.size)})` : ""}`;
        wrap.appendChild(chip);
      }
    });
    return wrap;
  }

  function buildMessageRow(m, idx, isLast) {
    const row = document.createElement("div");
    row.className = `msg-row ${m.role}` + (m.error ? " always-meta" : "");
    row.dataset.index = String(idx);

    const avatar = document.createElement("div");
    avatar.className = "avatar " + (m.role === "assistant" ? "ai" : "me");
    if (m.role === "assistant") {
      avatar.innerHTML = `<img src="orin-logo.jpg" alt="Orin" />`;
    } else {
      avatar.textContent = "Y";
    }

    const wrap = document.createElement("div");
    wrap.className = "msg-wrap";

    const bubble = document.createElement("div");
    bubble.className = `msg ${m.role}` + (m.error ? " error" : "");

    if (editingMsgIndex === idx && m.role === "user") {
      const editBox = document.createElement("div");
      editBox.className = "edit-box";
      const ta = document.createElement("textarea");
      ta.value = m.content || "";
      const acts = document.createElement("div");
      acts.className = "edit-actions";
      const cancel = document.createElement("button");
      cancel.className = "ghost-btn";
      cancel.textContent = "Cancel";
      cancel.onclick = () => { editingMsgIndex = null; renderChat(); };
      const submit = document.createElement("button");
      submit.className = "btn3d";
      submit.textContent = "Save & resend";
      submit.onclick = () => {
        const newText = ta.value.trim();
        if (!newText) return;
        const c = activeChat();
        if (!c) return;
        c.messages[idx].content = newText;
        c.messages = c.messages.slice(0, idx + 1);
        c.updatedAt = Date.now();
        editingMsgIndex = null;
        saveChats();
        renderChat();
        streamAssistantReply(c);
      };
      acts.append(cancel, submit);
      editBox.append(ta, acts);
      bubble.appendChild(editBox);
      wrap.appendChild(bubble);
      row.append(avatar, wrap);
      setTimeout(() => ta.focus(), 0);
      return row;
    }

    if (m.attachments && m.attachments.length) {
      bubble.appendChild(renderAttachmentNodes(m.attachments));
    }

    if (m.role === "user") {
      const txt = document.createElement("div");
      txt.textContent = m.content || "";
      bubble.appendChild(txt);
    } else {
      if (m.thought) {
        const det = document.createElement("details");
        det.className = "thought-box";
        const sum = document.createElement("summary");
        sum.textContent = "Thinking process";
        const body = document.createElement("div");
        body.textContent = m.thought;
        det.append(sum, body);
        bubble.appendChild(det);
      }
      const content = document.createElement("div");
      content.className = "msg-content";
      if (m.error) {
        content.textContent = `⚠️ ${m.content}`;
      } else if (m.generatedImage) {
        const card = document.createElement("div");
        card.className = "gen-img-card";
        const img = document.createElement("img");
        img.src = m.generatedImage;
        img.alt = m.content || "Generated image";
        img.loading = "lazy";
        img.onclick = () => window.open(m.generatedImage, "_blank", "noopener");
        const acts = document.createElement("div");
        acts.className = "gen-img-actions";
        const dl = document.createElement("a");
        dl.className = "gen-img-dl";
        dl.href = m.generatedImage;
        dl.download = `orin-ai-${Date.now()}.jpg`;
        dl.target = "_blank";
        dl.rel = "noopener";
        dl.textContent = "↓ Download";
        acts.appendChild(dl);
        card.append(img, acts);
        content.appendChild(card);
      } else {
        content.innerHTML = window.renderMarkdown(m.content || "");
      }
      bubble.appendChild(content);
    }

    wrap.appendChild(bubble);

    // Action bar
    const meta = document.createElement("div");
    meta.className = "msg-meta";
    if (m.ts) {
      const time = document.createElement("span");
      time.className = "msg-time";
      time.textContent = formatTime(m.ts);
      meta.appendChild(time);
    }

    const copyBtn = makeActBtn("Copy", async () => {
      await navigator.clipboard.writeText(m.content || "").catch(() => {});
      toast("Copied to clipboard");
    });
    meta.appendChild(copyBtn);

    if (m.role === "assistant" && !m.error && m.content && !m.generatedImage) {
      const sb = makeActBtn("🔊 Listen", (btn) => toggleSpeak(m.content, btn));
      sb.classList.add("speak-btn");
      meta.appendChild(sb);
    }

    if (m.role === "user" && !ctrl) {
      meta.appendChild(
        makeActBtn("Edit", () => {
          editingMsgIndex = idx;
          renderChat();
        })
      );
    }

    if (isLast && m.role === "assistant" && !ctrl) {
      meta.appendChild(
        makeActBtn("Regenerate", () => regenerateLast())
      );
    }

    wrap.appendChild(meta);
    row.append(avatar, wrap);
    return row;
  }

  function makeActBtn(label, onClick) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "act-btn";
    b.textContent = label;
    b.onclick = () => onClick(b);
    return b;
  }

  function renderWelcome() {
    const hero = document.createElement("div");
    hero.className = "hello";
    if (isIncognito) {
      hero.innerHTML =
        `<div class="hero-orb">🕵</div>` +
        `<h2>Incognito Chat</h2>` +
        `<p>This chat won't be saved to your history or appear in the sidebar.</p>`;
    } else {
      hero.innerHTML =
        `<div class="hero-orb"><img src="orin-logo.jpg" alt="Orin AI" /></div>` +
        `<h2>Welcome to Orin AI</h2>` +
        `<p>Your intelligent AI assistant for ideas, writing, code, and everyday answers.</p>`;
    }
    const grid = document.createElement("div");
    grid.className = "starters";
    STARTERS.forEach((s) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "starter";
      btn.innerHTML = `<strong>${s.icon} ${s.title}</strong><span>${s.desc}</span>`;
      btn.onclick = () => {
        inputEl.value = s.prompt;
        autoResize();
        send();
      };
      grid.appendChild(btn);
    });
    hero.appendChild(grid);
    chatEl.appendChild(hero);
  }

  function renderChat() {
    const c = activeChat();
    chatEl.innerHTML = "";
    titleEl.textContent = c ? c.title : "New chat";
    if (!c || !c.messages.length) {
      renderWelcome();
      updateScrollBtn();
      return;
    }
    c.messages.forEach((m, i) => {
      chatEl.appendChild(buildMessageRow(m, i, i === c.messages.length - 1));
    });
    scrollToBottom(true);
  }

  // Copy code button delegation
  chatEl.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-copy-code]");
    if (!btn) return;
    const code = btn.closest(".code-block")?.querySelector("code")?.textContent || "";
    try {
      await navigator.clipboard.writeText(code);
      const sp = btn.querySelector("span");
      if (sp) {
        const old = sp.textContent;
        sp.textContent = "Copied!";
        setTimeout(() => (sp.textContent = old), 1400);
      }
      toast("Code copied");
    } catch {
      toast("Could not copy code");
    }
  });

  // ---------- Streaming Send & Bulletproof Stop ----------
  const SEND_ARROW_SVG = `<path d="M12 19V5M5 12l7-7 7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
  const STOP_SQUARE_SVG = `<rect x="6.5" y="6.5" width="11" height="11" rx="2.5" fill="currentColor" stroke="none"/>`;

  function setBusy(b) {
    isStreaming = !!b;
    sendBtn.classList.toggle("stop", !!b);
    sendBtn.title = b ? "Stop generating" : "Send message";
    sendBtn.setAttribute("aria-label", b ? "Stop generating" : "Send message");
    sendIcon.innerHTML = b ? STOP_SQUARE_SVG : SEND_ARROW_SVG;
    window.setThinking?.(!!b);
    setStatus(b ? "busy" : serverConfig.hasKey ? "ok" : "warn", b ? "Thinking..." : serverConfig.hasKey ? "Ready" : "API key needed");
  }

  let activeChatForStream = null;
  let activeStreamText = "";
  let activeStreamThought = "";
  let streamIdleTimer = null;

  function stopCurrentGeneration() {
    const mySeq = streamSeq;
    streamSeq++;
    clearTimeout(streamIdleTimer);
    streamIdleTimer = null;

    // 1. Immediately unlock UI & turn red Stop back into gold Arrow
    setBusy(false);

    // 2. Capture refs and clear immediately
    const myCtrl = ctrl;
    const myReader = activeReader;
    const targetChat = activeChatForStream;
    const partialText = activeStreamText;
    const partialThought = activeStreamThought;
    ctrl = null;
    activeReader = null;
    activeChatForStream = null;
    activeStreamText = "";
    activeStreamThought = "";

    // 3. Cancel upstream fetch & stream reader cleanly (never throw)
    try { myCtrl?.abort(); } catch {}
    try {
      const cp = myReader?.cancel?.();
      if (cp && typeof cp.catch === "function") cp.catch(() => {});
    } catch {}

    // 4. Stop any voice/TTS audio safely
    try { stopAllAudio(); } catch {}
    try { resetActiveSpeechBtn(); } catch {}

    // 5. Clean DOM immediately and keep partial reply if any text arrived
    document.querySelectorAll(".msg.streaming").forEach((el) => el.classList.remove("streaming"));
    document.querySelectorAll(".gen-img-loading").forEach((el) => {
      const r = el.closest(".msg-row");
      if (r) r.remove();
    });

    if (targetChat && partialText && mySeq >= 0) {
      targetChat.messages.push({
        role: "assistant",
        content: partialText,
        thought: partialThought || undefined,
        ts: Date.now(),
      });
      targetChat.updatedAt = Date.now();
      saveChats();
      renderList();
      renderChat();
    } else if (targetChat) {
      renderChat();
    }
  }

  function makeAutoTitle(text, atts) {
    const cleaned = (text || "").replace(/\s+/g, " ").trim();
    if (cleaned) return cleaned.length > 42 ? cleaned.slice(0, 42) + "…" : cleaned;
    if (atts && atts.length) return atts[0].name || "File analysis";
    return "New chat";
  }

  function looksLikeImageRequest(text) {
    const t = String(text || "").trim().toLowerCase();
    if (!t || /^(how|what|why|when|where|can you explain|explain|tell me about)\b/.test(t)) {
      return false;
    }
    const hasAction = /\b(create|generate|make|draw|paint|design|render|produce|build|give me|show me|undakku|undaakku|varakku|thaa|tharu|venam)\b/.test(t);
    const hasMedia = /\b(a?photo|a?image|a?pic|a?picture|wallpaper|logo|illustration|artwork|portrait|poster|sketch|drawing|chithram)\b/.test(t);
    if (hasAction && hasMedia) return true;
    if (/^(photo|image|picture|wallpaper|drawing|sketch)\s+of\b/.test(t)) return true;
    if (/^(draw|paint|sketch)\b/.test(t)) return true;
    if (/(ഫോട്ടോ|ചിത്രം|ഇമേജ്).*(ഉണ്ടാക്ക|വര|തര|വേണം)/.test(t)) return true;
    return false;
  }

  async function generateImageInChat(c, promptText) {
    const row = document.createElement("div");
    row.className = "msg-row assistant";
    const avatar = document.createElement("div");
    avatar.className = "avatar ai";
    avatar.innerHTML = `<img src="orin-logo.jpg" alt="Orin" />`;
    const wrap = document.createElement("div");
    wrap.className = "msg-wrap";
    const bubble = document.createElement("div");
    bubble.className = "msg assistant";
    bubble.innerHTML = `<div class="gen-img-loading"><span>✨</span><span>Creating your photo…</span></div>`;
    wrap.appendChild(bubble);
    row.append(avatar, wrap);
    chatEl.appendChild(row);
    scrollToBottom(true);

    const mySeq = ++streamSeq;
    const myCtrl = new AbortController();
    ctrl = myCtrl;
    setBusy(true);
    try {
      const r = await fetch("/api/image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: promptText }),
        signal: myCtrl.signal,
      });
      if (mySeq !== streamSeq || myCtrl.signal.aborted) {
        row.remove();
        return;
      }
      if (r.status === 401) {
        row.remove();
        showAuthScreen("Please sign in to create photos with Orin.");
        return;
      }
      const data = await r.json().catch(() => ({}));
      if (!r.ok || (!data.dataUrl && !data.imageUrl)) {
        throw new Error(data.error || "Could not create photo right now.");
      }
      c.messages.push({
        role: "assistant",
        content: promptText,
        generatedImage: data.dataUrl || data.imageUrl,
        imageRemoteUrl: data.imageUrl,
        ts: Date.now(),
      });
    } catch (e) {
      if (e?.name === "AbortError" || mySeq !== streamSeq) {
        row.remove();
        return;
      }
      c.messages.push({ role: "assistant", content: e.message || "Could not create photo.", error: true, ts: Date.now() });
    } finally {
      if (mySeq === streamSeq) {
        ctrl = null;
        setBusy(false);
      }
    }
    if (mySeq !== streamSeq) return;
    c.updatedAt = Date.now();
    saveChats();
    renderList();
    renderChat();
  }

  async function send() {
    if (isStreaming || ctrl) {
      stopCurrentGeneration();
      return;
    }
    const text = inputEl.value.trim();
    if (!text && pendingAttachments.length === 0) return;

    // Guest clicked Send: save their question and prompt Google Sign-Up / Sign-In!
    if (!currentUser) {
      pendingPrompt = {
        text,
        attachments: [...pendingAttachments],
      };
      showAuthScreen(
        "",
        "signup",
        "Sign up with Google or email to get Orin's reply — your question is ready!"
      );
      return;
    }

    let c = activeChat();
    if (!c) {
      newChat(false);
      c = activeChat();
    }

    const userMsg = {
      role: "user",
      content: text,
      ts: Date.now(),
      attachments: pendingAttachments.length ? [...pendingAttachments] : undefined,
    };

    const wantsImage = pendingAttachments.length === 0 && looksLikeImageRequest(text);

    c.messages.push(userMsg);
    if (!isIncognito && c.messages.length === 1) {
      c.title = makeAutoTitle(text, userMsg.attachments);
    }
    c.updatedAt = Date.now();

    inputEl.value = "";
    pendingAttachments = [];
    renderAttachments();
    autoResize();
    saveChats();
    renderList();
    renderChat();

    if (wantsImage && text) {
      await generateImageInChat(c, text);
    } else {
      await streamAssistantReply(c);
    }
  }

  function regenerateLast() {
    if (ctrl) return;
    const c = activeChat();
    if (!c || !c.messages.length) return;
    const last = c.messages[c.messages.length - 1];
    const wasImage = last.role === "assistant" && !!last.generatedImage;
    if (last.role === "assistant") {
      c.messages.pop();
    }
    if (!c.messages.length) return;
    saveChats();
    renderChat();
    const lastUser = c.messages[c.messages.length - 1];
    if (wasImage && lastUser?.content) {
      generateImageInChat(c, lastUser.content);
    } else {
      streamAssistantReply(c);
    }
  }

  async function streamAssistantReply(c) {
    // Build placeholder row for live streaming
    const row = document.createElement("div");
    row.className = "msg-row assistant";
    const avatar = document.createElement("div");
    avatar.className = "avatar ai";
    avatar.innerHTML = `<img src="orin-logo.jpg" alt="Orin" />`;
    const wrap = document.createElement("div");
    wrap.className = "msg-wrap";
    const bubble = document.createElement("div");
    bubble.className = "msg assistant streaming";

    const thoughtBox = document.createElement("details");
    thoughtBox.className = "thought-box";
    thoughtBox.hidden = true;
    const thoughtSum = document.createElement("summary");
    thoughtSum.textContent = "Thinking process";
    const thoughtBody = document.createElement("div");
    thoughtBox.append(thoughtSum, thoughtBody);

    const contentEl = document.createElement("div");
    contentEl.className = "msg-content";
    contentEl.innerHTML = `<div class="typing-dots"><span></span><span></span><span></span></div>`;

    bubble.append(thoughtBox, contentEl);
    wrap.appendChild(bubble);
    row.append(avatar, wrap);
    chatEl.appendChild(row);
    scrollToBottom(true);

    let full = "";
    let thought = "";
    let errMsg = "";
    const mySeq = ++streamSeq;
    const myCtrl = new AbortController();
    ctrl = myCtrl;
    activeChatForStream = c;
    activeStreamText = "";
    activeStreamThought = "";
    setBusy(true);

    const resetIdleTimer = () => {
      clearTimeout(streamIdleTimer);
      streamIdleTimer = setTimeout(() => {
        if (mySeq === streamSeq) stopCurrentGeneration();
      }, 28000);
    };
    resetIdleTimer();

    const payloadMessages = c.messages
      .filter((m) => !m.error && (m.role === "user" || m.role === "assistant"))
      .map((m) => ({
        role: m.role,
        content: m.content || "",
        attachments: m.attachments,
      }));

    try {
      const r = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: payloadMessages,
          voiceMode: !!voiceModeActive,
          customInstructions: {
            nickname: settings.nickname || "",
            language: "auto",
            style: settings.style || "balanced",
            instructions: settings.instructions || "",
          },
        }),
        signal: myCtrl.signal,
      });

      if (mySeq !== streamSeq || myCtrl.signal.aborted) {
        return;
      }
      if (r.status === 401) {
        row.remove();
        showAuthScreen("Please sign in to chat with Orin.");
        return;
      }
      if (!r.ok) {
        throw new Error(`Server returned HTTP ${r.status}`);
      }

      const reader = r.body.getReader();
      activeReader = reader;
      const dec = new TextDecoder();
      let buf = "";

      const handleEvent = (frame) => {
        if (mySeq !== streamSeq || myCtrl.signal.aborted) return;
        const lines = frame.split(/\r?\n/);
        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          const raw = line.slice(5).trim();
          if (!raw) continue;
          let obj;
          try {
            obj = JSON.parse(raw);
          } catch {
            continue;
          }
          if (obj.error) {
            errMsg = obj.error;
          } else if (obj.thought) {
            thought += obj.thought;
            activeStreamThought = thought;
            thoughtBox.hidden = false;
            thoughtBody.textContent = thought;
          } else if (obj.t) {
            full += obj.t;
            activeStreamText = full;
            contentEl.innerHTML = window.renderMarkdown(full);
            scrollToBottom(false);
          }
        }
      };

      while (true) {
        if (mySeq !== streamSeq || myCtrl.signal.aborted) break;
        const { done, value } = await reader.read();
        if (done || mySeq !== streamSeq || myCtrl.signal.aborted) break;
        resetIdleTimer();
        buf += dec.decode(value, { stream: true });
        const frames = buf.split(/\r?\n\r?\n/);
        buf = frames.pop() || "";
        for (const f of frames) handleEvent(f);
      }
      if (buf.trim() && mySeq === streamSeq && !myCtrl.signal.aborted) handleEvent(buf);
    } catch (e) {
      if (e.name !== "AbortError" && mySeq === streamSeq) {
        errMsg = e.message || "Could not reach the server. Is Orin running?";
      }
    } finally {
      if (mySeq === streamSeq) {
        clearTimeout(streamIdleTimer);
        streamIdleTimer = null;
        ctrl = null;
        activeReader = null;
        activeChatForStream = null;
        activeStreamText = "";
        activeStreamThought = "";
        setBusy(false);
      }
    }

    // If Stop was already pressed, stopCurrentGeneration() already saved & rendered!
    if (mySeq !== streamSeq || myCtrl.signal.aborted) return;
    bubble.classList.remove("streaming");

    if (errMsg && !full) {
      c.messages.push({ role: "assistant", content: errMsg, error: true, ts: Date.now() });
    } else if (full) {
      c.messages.push({
        role: "assistant",
        content: full,
        thought: thought || undefined,
        ts: Date.now(),
      });
    } else {
      row.remove();
      return;
    }

    c.updatedAt = Date.now();
    saveChats();
    renderList();
    renderChat();

    if (full && ((voiceModeActive && !voiceSpeakerMuted) || (!voiceModeActive && settings.autoSpeak))) {
      speakReplyText(
        full,
        () => {
          if (voiceModeActive && !voicePaused) {
            setTimeout(() => startVoiceTurnListening(), 250);
          }
        },
        undefined,
        false
      );
    } else if (voiceModeActive && !voicePaused) {
      setTimeout(() => startVoiceTurnListening(), 250);
    }
  }

  // ---------- Attachments ----------
  const MAX_FILES = 5;
  const MAX_FILE_BYTES = 10 * 1024 * 1024;
  const TEXT_EXT_RE = /\.(txt|md|js|ts|jsx|tsx|mjs|cjs|py|java|c|cpp|h|cs|go|rs|php|rb|html|css|scss|json|xml|yaml|yml|csv|sql|sh|bat|ps1|log|example)$/i;

  function renderAttachments() {
    attachStrip.innerHTML = "";
    attachStrip.hidden = pendingAttachments.length === 0;
    pendingAttachments.forEach((a, idx) => {
      const chip = document.createElement("div");
      chip.className = "att-chip";
      if (a.kind === "image" && a.data) {
        const img = document.createElement("img");
        img.src = `data:${a.mimeType};base64,${a.data}`;
        img.alt = a.name;
        chip.appendChild(img);
      } else {
        const ico = document.createElement("span");
        ico.textContent = a.kind === "pdf" ? "📄" : "📝";
        chip.appendChild(ico);
      }
      const name = document.createElement("span");
      name.textContent = a.name;
      name.title = `${a.name} (${formatBytes(a.size)})`;
      const rm = document.createElement("button");
      rm.type = "button";
      rm.textContent = "×";
      rm.title = "Remove";
      rm.onclick = () => {
        pendingAttachments.splice(idx, 1);
        renderAttachments();
      };
      chip.append(name, rm);
      attachStrip.appendChild(chip);
    });
  }

  function readAsBase64(file) {
    return new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => {
        const res = String(fr.result || "");
        resolve(res.split(",")[1] || "");
      };
      fr.onerror = reject;
      fr.readAsDataURL(file);
    });
  }

  function readAsText(file) {
    return new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result || ""));
      fr.onerror = reject;
      fr.readAsText(file);
    });
  }

  async function addFiles(fileList) {
    const files = Array.from(fileList || []);
    for (const f of files) {
      if (pendingAttachments.length >= MAX_FILES) {
        toast(`Maximum ${MAX_FILES} attachments per message.`);
        break;
      }
      if (f.size > MAX_FILE_BYTES) {
        toast(`"${f.name}" is too large (max 10 MB).`);
        continue;
      }
      try {
        if (f.type.startsWith("image/")) {
          const data = await readAsBase64(f);
          pendingAttachments.push({ name: f.name, mimeType: f.type, kind: "image", size: f.size, data });
        } else if (f.type === "application/pdf" || /\.pdf$/i.test(f.name)) {
          const data = await readAsBase64(f);
          pendingAttachments.push({ name: f.name, mimeType: "application/pdf", kind: "pdf", size: f.size, data });
        } else if (f.type.startsWith("text/") || TEXT_EXT_RE.test(f.name) || f.type === "application/json") {
          const textContent = await readAsText(f);
          pendingAttachments.push({ name: f.name, mimeType: f.type || "text/plain", kind: "text", size: f.size, textContent });
        } else {
          toast(`Unsupported file type: ${f.name}`);
        }
      } catch {
        toast(`Could not read ${f.name}`);
      }
    }
    renderAttachments();
  }

  attachBtn.onclick = () => fileInput.click();
  fileInput.onchange = () => {
    addFiles(fileInput.files);
    fileInput.value = "";
  };

  // Clipboard paste images
  inputEl.addEventListener("paste", (e) => {
    const items = Array.from(e.clipboardData?.items || []);
    const imgFiles = items.filter((it) => it.type.startsWith("image/")).map((it) => it.getAsFile()).filter(Boolean);
    if (imgFiles.length) {
      e.preventDefault();
      addFiles(imgFiles);
      toast("Image pasted");
    }
  });

  // Drag & drop files
  const mainEl = document.querySelector(".main");
  mainEl.addEventListener("dragenter", (e) => {
    if (!e.dataTransfer?.types?.includes("Files")) return;
    e.preventDefault();
    dragDepth++;
    dropOverlay.hidden = false;
  });
  mainEl.addEventListener("dragover", (e) => {
    if (!e.dataTransfer?.types?.includes("Files")) return;
    e.preventDefault();
  });
  mainEl.addEventListener("dragleave", () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) dropOverlay.hidden = true;
  });
  mainEl.addEventListener("drop", (e) => {
    e.preventDefault();
    dragDepth = 0;
    dropOverlay.hidden = true;
    if (e.dataTransfer?.files?.length) addFiles(e.dataTransfer.files);
  });

  // ---------- Voice Input & TTS ----------
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec) {
    micBtn.disabled = true;
    micBtn.title = "Voice input not supported in this browser";
  } else {
    micBtn.onclick = () => {
      if (isRecording && recognition) {
        recognition.stop();
        return;
      }
      recognition = new SpeechRec();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = navigator.language || "en-US";
      const baseText = inputEl.value ? inputEl.value + " " : "";
      recognition.onstart = () => {
        isRecording = true;
        micBtn.classList.add("recording");
        toast("Listening… click mic to stop");
      };
      recognition.onresult = (e) => {
        let finalText = "";
        let interim = "";
        for (let i = 0; i < e.results.length; i++) {
          const t = e.results[i][0].transcript;
          if (e.results[i].isFinal) finalText += t;
          else interim += t;
        }
        inputEl.value = baseText + finalText + interim;
        autoResize();
      };
      recognition.onerror = () => {
        isRecording = false;
        micBtn.classList.remove("recording");
      };
      recognition.onend = () => {
        isRecording = false;
        micBtn.classList.remove("recording");
      };
      try {
        recognition.start();
      } catch {
        isRecording = false;
        micBtn.classList.remove("recording");
      }
    };
  }

  // Single reusable Audio element unlocked directly inside user tap gesture
  // so mobile Safari (iOS) & Chrome (Android) allow async TTS playback!
  const sharedAudio = new Audio();
  sharedAudio.preload = "auto";
  let audioUnlocked = false;
  let activeAudioUrl = null;
  let ttsReqCtrl = null;

  function unlockAudio() {
    if (audioUnlocked) return;
    try {
      sharedAudio.src = "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";
      const p = sharedAudio.play();
      if (p && typeof p.then === "function") {
        p.then(() => { sharedAudio.pause(); sharedAudio.currentTime = 0; audioUnlocked = true; }).catch(() => {});
      }
    } catch {}
  }

  function stopAllAudio() {
    if (ttsReqCtrl) {
      try { ttsReqCtrl.abort(); } catch {}
      ttsReqCtrl = null;
    }
    try {
      sharedAudio.pause();
      sharedAudio.currentTime = 0;
      sharedAudio.onplay = null;
      sharedAudio.onended = null;
      sharedAudio.onerror = null;
    } catch {}
    if (activeAudioUrl) {
      try { URL.revokeObjectURL(activeAudioUrl); } catch {}
      activeAudioUrl = null;
    }
    if ("speechSynthesis" in window) {
      try { window.speechSynthesis.cancel(); } catch {}
    }
  }

  function cleanForSpeech(text) {
    return String(text || "")
      .replace(/```[\s\S]*?```/g, " ")
      .replace(/`([^`]+)`/g, "$1")
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .replace(/[#*_~>|]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 850);
  }

  async function speakReplyText(text, onDone, onStart, useFast = false) {
    stopAllAudio();
    const clean = cleanForSpeech(text);
    if (!clean) {
      if (onDone) onDone();
      return;
    }

    if (voiceModeActive) {
      setVoiceUI("thinking", "Speaking…");
    }

    ttsReqCtrl = new AbortController();
    const myCtrl = ttsReqCtrl;
    try {
      const langCode = (voiceLang || "ml-IN").slice(0, 2).toLowerCase();
      const r = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: clean,
          lang: langCode,
          fast: !!useFast,
        }),
        signal: myCtrl.signal,
      });
      if (!r.ok) throw new Error("TTS HTTP " + r.status);
      const blob = await r.blob();
      if (myCtrl.signal.aborted) return;

      activeAudioUrl = URL.createObjectURL(blob);
      sharedAudio.src = activeAudioUrl;
      sharedAudio.onplay = () => {
        if (voiceModeActive) setVoiceUI("speaking", "Speaking…", true);
        if (onStart) onStart();
      };
      sharedAudio.onended = () => {
        stopAllAudio();
        if (onDone) onDone();
      };
      sharedAudio.onerror = () => {
        stopAllAudio();
        if (onDone) onDone();
      };
      await sharedAudio.play();
      return;
    } catch (e) {
      if (e?.name === "AbortError") return;
      if (e?.name === "NotAllowedError" && voiceModeActive) {
        // Strict mobile browser blocked autoplay after async fetch — let user tap once to play
        setVoiceUI("", "Tap to hear reply", true);
        if (onDone) voicePendingReplay = { text, onDone };
        return;
      }
      if ("speechSynthesis" in window) {
        try {
          const utter = new SpeechSynthesisUtterance(clean);
          utter.lang = voiceLang || "ml-IN";
          utter.onstart = () => {
            if (voiceModeActive) setVoiceUI("speaking", "Speaking…", true);
            if (onStart) onStart();
          };
          utter.onend = () => { if (onDone) onDone(); };
          utter.onerror = () => { if (onDone) onDone(); };
          window.speechSynthesis.speak(utter);
          return;
        } catch {}
      }
      toast("Could not play audio — check device volume");
      if (onDone) onDone();
    } finally {
      if (ttsReqCtrl === myCtrl) ttsReqCtrl = null;
    }
  }

  function resetActiveSpeechBtn() {
    if (activeSpeechBtn) {
      activeSpeechBtn.textContent = "🔊 Listen";
      activeSpeechBtn.classList.remove("speaking");
      activeSpeechBtn = null;
    }
    document.querySelectorAll(".act-btn.speak-btn.speaking").forEach((el) => {
      el.textContent = "🔊 Listen";
      el.classList.remove("speaking");
    });
  }

  function toggleSpeak(text, btn) {
    unlockAudio();
    if (activeSpeechBtn === btn || btn.classList.contains("speaking")) {
      stopAllAudio();
      resetActiveSpeechBtn();
      return;
    }
    stopAllAudio();
    resetActiveSpeechBtn();
    activeSpeechBtn = btn;
    btn.textContent = "⏹ Stop";
    btn.classList.add("speaking");
    speakReplyText(
      text,
      () => {
        if (activeSpeechBtn === btn) resetActiveSpeechBtn();
      },
      () => {
        if (activeSpeechBtn === btn) btn.textContent = "⏹ Stop";
      },
      false
    );
  }

  // ---------- Hands-Free Live Voice Conversation Mode (Pure Voice, All Languages) ----------
  const MIC_ON_SVG = `<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 19v3M8 22h8"/>`;
  const MIC_OFF_SVG = `<line x1="1" y1="1" x2="23" y2="23"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6"/><path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2a7 7 0 0 1-.11 1.23M12 19v3M8 22h8"/>`;
  const STOP_SVG = `<rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor" stroke="none"/>`;

  const SPK_ON_SVG = `<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>`;
  const SPK_OFF_SVG = `<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>`;

  let voiceModeActive = false;
  let voicePaused = false;
  let voiceSpeakerMuted = false;
  let voiceRec = null;
  let voiceSilenceTimer = null;
  let voicePendingReplay = null;
  let voiceLang = localStorage.getItem("orin_voice_lang") || "ml-IN";

  function updateVoiceLangUI() {
    if (voiceLangSelect) voiceLangSelect.value = voiceLang;
  }
  updateVoiceLangUI();

  if (voiceLangSelect) {
    voiceLangSelect.onchange = () => {
      voiceLang = voiceLangSelect.value || "ml-IN";
      try { localStorage.setItem("orin_voice_lang", voiceLang); } catch {}
      if (voiceModeActive && !voicePaused) startVoiceTurnListening();
    };
  }

  function setVoiceUI(mode, label) {
    voiceOrbWrap.className = "voice-orb-wrap " + (mode || "");
    voiceState.textContent = label || "";
    if (voiceCaption) voiceCaption.hidden = true;

    // Dedicated, always-clear Mic On / Mic Off button
    voiceToggleBtn.classList.toggle("muted", voicePaused);
    if (voiceMicIcon) voiceMicIcon.innerHTML = voicePaused ? MIC_OFF_SVG : MIC_ON_SVG;
    if (voiceMicLbl) voiceMicLbl.textContent = voicePaused ? "Mic Off" : "Mic On";

    // Dedicated, always-clear AI Voice On / Voice Off button
    if (voiceSpeakerBtn) voiceSpeakerBtn.classList.toggle("muted", voiceSpeakerMuted);
    if (voiceSpkIcon) voiceSpkIcon.innerHTML = voiceSpeakerMuted ? SPK_OFF_SVG : SPK_ON_SVG;
    if (voiceSpkLbl) voiceSpkLbl.textContent = voiceSpeakerMuted ? "Voice Off" : "Voice On";
  }

  function stopVoiceRec() {
    clearTimeout(voiceSilenceTimer);
    if (voiceRec) {
      try {
        voiceRec.onresult = null;
        voiceRec.onerror = null;
        voiceRec.onend = null;
        voiceRec.stop();
      } catch {}
      voiceRec = null;
    }
  }

  function startVoiceTurnListening() {
    if (!voiceModeActive || voicePaused) return;
    if (!SpeechRec) {
      setVoiceUI("", "Voice not supported in this browser");
      return;
    }
    stopVoiceRec();
    stopAllAudio();
    voicePendingReplay = null;

    let finalTranscript = "";
    let latestTranscript = "";
    let submitted = false;

    const finishAndSend = () => {
      if (submitted) return;
      const toSend = (finalTranscript || latestTranscript).trim();
      if (!toSend) return;
      submitted = true;
      stopVoiceRec();
      if (voiceModeActive) submitVoicePrompt(toSend);
    };

    voiceRec = new SpeechRec();
    // continuous=false is far more reliable on Android Chrome & iOS Safari
    voiceRec.continuous = false;
    voiceRec.interimResults = true;
    voiceRec.lang = voiceLang;

    voiceRec.onstart = () => {
      setVoiceUI("listening", "Listening…");
    };

    voiceRec.onresult = (e) => {
      let interim = "";
      let fin = "";
      for (let i = 0; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) fin += res[0].transcript + " ";
        else interim += res[0].transcript;
      }
      if (fin.trim()) finalTranscript = fin.trim();
      latestTranscript = (fin + interim).trim();
      clearTimeout(voiceSilenceTimer);
      voiceSilenceTimer = setTimeout(finishAndSend, 1100);
    };

    voiceRec.onerror = (err) => {
      if (!voiceModeActive || voicePaused || submitted) return;
      if (err?.error === "not-allowed" || err?.error === "service-not-allowed") {
        voicePaused = true;
        setVoiceUI("", "Allow microphone access");
      } else if (latestTranscript) {
        finishAndSend();
      } else {
        setVoiceUI("", "Tap Mic On to speak");
      }
    };

    voiceRec.onend = () => {
      if (!voiceModeActive || voicePaused || submitted) return;
      if (finalTranscript || latestTranscript) {
        finishAndSend();
      } else {
        setVoiceUI("", "Tap Mic On to speak");
      }
    };

    try {
      voiceRec.start();
    } catch {
      setVoiceUI("", "Tap Mic On to speak");
    }
  }

  function submitVoicePrompt(spokenText) {
    if (!currentUser) {
      closeVoiceMode();
      pendingPrompt = { text: spokenText, attachments: [] };
      showAuthScreen("", "signup", "Sign up with Google or email to start chatting with Orin!");
      return;
    }
    setVoiceUI("thinking", "Thinking…", true);
    inputEl.value = spokenText;
    autoResize();
    send();
  }

  function openVoiceMode() {
    unlockAudio();
    if (!currentUser) {
      showAuthScreen("", "signup", "Sign up or sign in to talk with Orin!");
      return;
    }
    voiceModeActive = true;
    voicePaused = false;
    voiceSpeakerMuted = false;
    voicePendingReplay = null;
    updateVoiceLangUI();
    voiceOverlay.hidden = false;
    startVoiceTurnListening();
  }

  function closeVoiceMode() {
    voiceModeActive = false;
    voicePaused = false;
    voicePendingReplay = null;
    stopVoiceRec();
    stopAllAudio();
    resetActiveSpeechBtn();
    if (ctrl) {
      ctrl.abort();
      ctrl = null;
      setBusy(false);
    }
    voiceOverlay.hidden = true;
  }

  voiceModeBtn.onclick = openVoiceMode;
  voiceEndBtn.onclick = closeVoiceMode;
  closeVoiceTopBtn.onclick = closeVoiceMode;
  if (voiceSpeakerBtn) {
    voiceSpeakerBtn.onclick = () => {
      unlockAudio();
      voiceSpeakerMuted = !voiceSpeakerMuted;
      if (voiceSpeakerMuted) {
        stopAllAudio();
        if (voiceModeActive && !voicePaused && !isStreaming) startVoiceTurnListening();
        else setVoiceUI(isStreaming ? "thinking" : "", isStreaming ? "Thinking…" : voicePaused ? "Mic Off" : "Listening…");
      } else {
        setVoiceUI(voiceOrbWrap.classList.contains("listening") ? "listening" : "", voiceState.textContent || "Voice On");
      }
      toast(voiceSpeakerMuted ? "Orin voice muted" : "Orin voice on");
    };
  }

  voiceToggleBtn.onclick = () => {
    unlockAudio();
    if (!voiceModeActive) return;

    // If autoplay was blocked, tapping replays Orin's natural voice immediately!
    if (voicePendingReplay) {
      const rp = voicePendingReplay;
      voicePendingReplay = null;
      speakReplyText(rp.text, rp.onDone, undefined, false);
      return;
    }

    voicePaused = !voicePaused;
    if (voicePaused) {
      stopVoiceRec();
      setVoiceUI("", "Mic Off");
    } else {
      // Turn mic ON — if Orin was mid-speech, interrupt her cleanly to listen
      stopAllAudio();
      startVoiceTurnListening();
    }
  };

  // ---------- Export (available via chat ⋯ menu) ----------
  function downloadFile(filename, content, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportChat(format) {
    const c = activeChat();
    if (!c || !c.messages.length) {
      toast("Nothing to export in this chat yet.");
      return;
    }
    const slug = (c.title || "orin-chat").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "orin-chat";
    if (format === "json") {
      downloadFile(`${slug}.json`, JSON.stringify(c, null, 2), "application/json");
      toast("Downloaded JSON");
    } else {
      const md = `# ${c.title || "Orin Chat"}\n\n` +
        c.messages
          .map((m) => `### ${m.role === "user" ? "You" : "Orin"}\n\n${m.content || ""}\n`)
          .join("\n---\n\n");
      if (format === "copy") {
        navigator.clipboard.writeText(md).then(() => toast("Full chat copied")).catch(() => toast("Copy failed"));
      } else {
        downloadFile(`${slug}.md`, md, "text/markdown");
        toast("Downloaded Markdown");
      }
    }
  }

  // ---------- Settings Modal ----------
  function openSettings() {
    nicknameInput.value = settings.nickname || "";
    styleSelect.value = settings.style || "balanced";
    personalInstrInput.value = settings.instructions || "";
    bgMotionToggle.checked = settings.bgMotion !== false;
    enterToSendToggle.checked = settings.enterToSend !== false;
    autoSpeakToggle.checked = !!settings.autoSpeak;
    const curMode = settings.mode === "light" ? "light" : "dark";
    modeSwitch.querySelectorAll(".mode-btn").forEach((mb) => {
      mb.classList.toggle("active", mb.dataset.mode === curMode);
    });
    themeSwatches.querySelectorAll(".swatch").forEach((sw) => {
      sw.classList.toggle("active", sw.dataset.theme === (settings.theme || "gold"));
    });
    settingsModal.hidden = false;
  }

  function closeSettings() {
    settingsModal.hidden = true;
  }

  clearPersonalInstrBtn.onclick = () => {
    personalInstrInput.value = "";
    personalInstrInput.focus();
  };

  modeSwitch.addEventListener("click", (e) => {
    const mb = e.target.closest(".mode-btn");
    if (!mb) return;
    modeSwitch.querySelectorAll(".mode-btn").forEach((el) => el.classList.toggle("active", el === mb));
    document.documentElement.setAttribute("data-mode", mb.dataset.mode);
    window.setBgMode?.(mb.dataset.mode);
  });
  themeSwatches.addEventListener("click", (e) => {
    const sw = e.target.closest(".swatch");
    if (!sw) return;
    themeSwatches.querySelectorAll(".swatch").forEach((el) => el.classList.toggle("active", el === sw));
    document.documentElement.setAttribute("data-theme", sw.dataset.theme);
    window.setAccent?.(sw.dataset.theme);
  });

  $("#saveSettingsBtn").onclick = () => {
    const selectedMode = modeSwitch.querySelector(".mode-btn.active")?.dataset.mode || "dark";
    const selectedTheme = themeSwatches.querySelector(".swatch.active")?.dataset.theme || "gold";
    settings.mode = selectedMode;
    settings.theme = selectedTheme;
    settings.nickname = nicknameInput.value.trim().slice(0, 60);
    settings.language = "auto";
    settings.style = styleSelect.value;
    settings.instructions = personalInstrInput.value.trim().slice(0, 2000);
    settings.bgMotion = bgMotionToggle.checked;
    settings.enterToSend = enterToSendToggle.checked;
    settings.autoSpeak = autoSpeakToggle.checked;
    saveSettings();
    applyAppearance();
    closeSettings();
    toast("Settings saved");
  };

  $("#cancelSettingsBtn").onclick = () => {
    applyAppearance(); // revert previewed theme
    closeSettings();
  };
  $("#closeSettingsBtn").onclick = () => {
    applyAppearance();
    closeSettings();
  };
  settingsModal.addEventListener("click", (e) => {
    if (e.target === settingsModal) {
      applyAppearance();
      closeSettings();
    }
  });

  // ---------- Sidebar Toggle & Controls ----------
  function closeMobileSidebar() {
    side.classList.remove("open");
    backdrop.classList.remove("show");
  }

  $("#menuBtn").onclick = () => {
    if (window.innerWidth <= 860) {
      const opening = !side.classList.contains("open");
      side.classList.toggle("open", opening);
      backdrop.classList.toggle("show", opening);
    } else {
      side.classList.toggle("collapsed");
    }
  };
  $("#collapseSideBtn").onclick = () => {
    if (window.innerWidth <= 860) closeMobileSidebar();
    else side.classList.add("collapsed");
  };
  backdrop.onclick = closeMobileSidebar;

  $("#newBtn").onclick = () => newChat(true);
  $("#headerNewBtn").onclick = () => newChat(true);
  $("#settingsBtn").onclick = openSettings;
  incogBtn.onclick = () => setIncognito(!isIncognito);
  exitIncogBtn.onclick = () => setIncognito(false);
  $("#configBannerClose").onclick = () => (configBanner.hidden = true);

  $("#clearAllBtn").onclick = () => {
    if (!chats.length) return;
    if (!confirm("Delete all chats? This cannot be undone.")) return;
    if (ctrl) ctrl.abort();
    chats = [];
    activeId = null;
    saveChats();
    renderList();
    renderChat();
    toast("All chats cleared");
  };

  searchInput.addEventListener("input", () => {
    searchQuery = searchInput.value;
    clearSearchBtn.hidden = !searchQuery;
    renderList();
  });
  clearSearchBtn.onclick = () => {
    searchInput.value = "";
    searchQuery = "";
    clearSearchBtn.hidden = true;
    renderList();
  };

  // ---------- Input UX & Shortcuts ----------
  function autoResize() {
    inputEl.style.height = "auto";
    inputEl.style.height = Math.min(inputEl.scrollHeight, 150) + "px";
    const len = inputEl.value.length;
    charCount.textContent = len > 0 ? `${len} chars` : "";
  }

  inputEl.addEventListener("input", autoResize);
  inputEl.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey && settings.enterToSend !== false) {
      e.preventDefault();
      if (!ctrl) send();
    } else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      if (!ctrl) send();
    }
  });
  sendBtn.addEventListener("click", (e) => {
    e.preventDefault();
    if (isStreaming || ctrl) {
      stopCurrentGeneration();
      return;
    }
    send();
  });

  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      newChat(true);
    } else if (e.key === "Escape") {
      if (voiceModeActive) closeVoiceMode();
      else if (activeCtxMenu) closeCtxMenu();
      else if (!logoutModal.hidden) closeLogoutModal();
      else if (!authOverlay.hidden) closeAuthScreen();
      else if (!settingsModal.hidden) { applyAppearance(); closeSettings(); }
      else if (editingMsgIndex !== null) { editingMsgIndex = null; renderChat(); }
      else if (side.classList.contains("open")) closeMobileSidebar();
      else if (isRecording && recognition) recognition.stop();
    }
  });

  // ---------- Init ----------
  if (!activeChat()) activeId = chats[0]?.id || null;
  applyAppearance();
  renderList();
  renderChat();
  loadConfig();
})();
