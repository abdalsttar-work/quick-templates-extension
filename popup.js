(() => {
  const PREFIX = "tpl_";
  const INIT_KEY = "meta_initialized";
  const THEME_KEY = "pref_theme";
  const TEXT_SIZE_KEY = "pref_text_size";
  const POPUP_SIZE_KEY = "pref_popup_size";
  const PENDING_QUICK_ADD_KEY = "pending_quick_add";
  const DELETED_HISTORY_KEY = "deleted_history";
  const MAX_HISTORY_ITEMS = 50;
  const MAX_SYNC_ITEM_BYTES = 7500;
  const TEXT_SIZES = ["sm", "md", "lg"];
  const TEXT_SIZE_LABELS = { sm: "Small", md: "Medium", lg: "Large" };
  const TAG_COLOR_COUNT = 12;
  const DEFAULT_POPUP_SIZE = { width: 380, height: 540 };
  const MIN_POPUP_WIDTH = 320;
  const MAX_POPUP_WIDTH = 800;
  const MIN_POPUP_HEIGHT = 340;
  const MAX_POPUP_HEIGHT = 600;

  const DEFAULT_TEMPLATES = [
    {
      id: "welcome_ar",
      title: "رد سريع",
      tag: "عام",
      text: "أهلاً بك! تم استلام رسالتك وجاري المراجعة، وهتواصل معاك في أقرب وقت.",
      order: 0,
      createdAt: Date.now() - 2000,
      updatedAt: Date.now() - 2000,
    },
    {
      id: "welcome_en",
      title: "Quick Follow-up",
      tag: "Work",
      text: "Hi there,\nJust following up on my previous message. Let me know if you need anything else!",
      order: 1,
      createdAt: Date.now() - 1000,
      updatedAt: Date.now() - 1000,
    },
  ];

  // State
  let templates = [];
  let visibleTemplates = [];
  let activeTag = "ALL";
  let searchQuery = "";
  let editingId = null;
  let currentTheme = "auto";
  let currentTextSize = "md";
  let toastTimer = null;
  let lastDeleted = null;
  let deletedHistory = [];
  let draggedId = null;
  let tagColorMap = new Map();

  // DOM Elements
  const boardEl = document.getElementById("board");
  const emptyStateEl = document.getElementById("emptyState");
  const emptyTitleEl = document.getElementById("emptyTitle");
  const emptySubtitleEl = document.getElementById("emptySubtitle");
  const emptyAddBtn = document.getElementById("emptyAddBtn");
  const tagsBarEl = document.getElementById("tagsBar");
  const searchInput = document.getElementById("searchInput");
  const clearSearchBtn = document.getElementById("clearSearchBtn");
  const countBadge = document.getElementById("countBadge");
  const historyBtn = document.getElementById("historyBtn");
  const historyBtnLabel = document.getElementById("historyBtnLabel");

  const historyOverlay = document.getElementById("historyOverlay");
  const historyCount = document.getElementById("historyCount");
  const historyList = document.getElementById("historyList");
  const historyEmpty = document.getElementById("historyEmpty");
  const clearHistoryBtn = document.getElementById("clearHistoryBtn");
  const closeHistoryBtn = document.getElementById("closeHistoryBtn");

  const addBtn = document.getElementById("addBtn");
  const sidePanelBtn = document.getElementById("sidePanelBtn");
  const textSizeBtn = document.getElementById("textSizeBtn");
  const shortcutBtn = document.getElementById("shortcutBtn");
  const themeBtn = document.getElementById("themeBtn");
  const themeIcon = document.getElementById("themeIcon");

  const editorOverlay = document.getElementById("editorOverlay");
  const editorTitle = document.getElementById("editorTitle");
  const editorForm = document.getElementById("editorForm");
  const titleInput = document.getElementById("titleInput");
  const tagInput = document.getElementById("tagInput");
  const tagSuggestions = document.getElementById("tagSuggestions");
  const editorTagChips = document.getElementById("editorTagChips");
  const textInput = document.getElementById("textInput");
  const charCount = document.getElementById("charCount");
  const closeEditorBtn = document.getElementById("closeEditorBtn");
  const cancelEditorBtn = document.getElementById("cancelEditorBtn");
  const saveEditorBtn = document.getElementById("saveEditorBtn");

  const toastEl = document.getElementById("toast");
  const toastMessage = document.getElementById("toastMessage");
  const toastAction = document.getElementById("toastAction");

  const resizeLeft = document.getElementById("resizeLeft");
  const resizeBottom = document.getElementById("resizeBottom");
  const resizeCorner = document.getElementById("resizeCorner");
  const sizeIndicator = document.getElementById("sizeIndicator");

  // Storage Adapter (chrome.storage.sync with localStorage fallback for local preview)
  const hasChromeSync = typeof chrome !== "undefined" && chrome.storage && chrome.storage.sync;

  const storage = {
    async getAll() {
      if (hasChromeSync) {
        return new Promise((resolve, reject) => {
          chrome.storage.sync.get(null, (items) => {
            if (chrome.runtime.lastError) reject(new Error(chrome.runtime.lastError.message));
            else resolve(items || {});
          });
        });
      }
      const out = {};
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        try {
          out[k] = JSON.parse(localStorage.getItem(k));
        } catch {
          out[k] = localStorage.getItem(k);
        }
      }
      return out;
    },

    async set(obj) {
      if (hasChromeSync) {
        return new Promise((resolve, reject) => {
          chrome.storage.sync.set(obj, () => {
            if (chrome.runtime.lastError) reject(new Error(chrome.runtime.lastError.message));
            else resolve();
          });
        });
      }
      Object.entries(obj).forEach(([k, v]) => localStorage.setItem(k, JSON.stringify(v)));
    },

    async remove(key) {
      if (hasChromeSync) {
        return new Promise((resolve, reject) => {
          chrome.storage.sync.remove(key, () => {
            if (chrome.runtime.lastError) reject(new Error(chrome.runtime.lastError.message));
            else resolve();
          });
        });
      }
      localStorage.removeItem(key);
    },
  };

  const hasChromeLocal = typeof chrome !== "undefined" && chrome.storage && chrome.storage.local;

  const localStore = {
    async get(key) {
      if (hasChromeLocal) {
        return new Promise((resolve) => {
          chrome.storage.local.get(key, (res) => resolve(res ? res[key] : undefined));
        });
      }
      try {
        return JSON.parse(localStorage.getItem(key));
      } catch {
        return undefined;
      }
    },
    async set(key, value) {
      if (hasChromeLocal) {
        return new Promise((resolve) => {
          chrome.storage.local.set({ [key]: value }, resolve);
        });
      }
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {
        // ignore
      }
    },
  };

  function formatRelativeTime(ts) {
    if (!ts) return "";
    const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (diffSec < 60) return "Just now";
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    const diffDay = Math.floor(diffHr / 24);
    if (diffDay < 7) return `${diffDay}d ago`;
    return new Date(ts).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  }

  async function loadDeletedHistory() {
    const saved = await localStore.get(DELETED_HISTORY_KEY);
    deletedHistory = Array.isArray(saved) ? saved : [];
    updateHistoryBadge();
  }

  async function saveDeletedHistory() {
    if (deletedHistory.length > MAX_HISTORY_ITEMS) {
      deletedHistory = deletedHistory.slice(0, MAX_HISTORY_ITEMS);
    }
    await localStore.set(DELETED_HISTORY_KEY, deletedHistory);
    updateHistoryBadge();
  }

  function updateHistoryBadge() {
    const count = deletedHistory.length;
    historyBtnLabel.textContent = count > 0 ? `Trash (${count})` : "Trash";
    historyBtn.classList.toggle("has-items", count > 0);
    historyCount.textContent = String(count);
    clearHistoryBtn.classList.toggle("hidden", count === 0);
  }

  function renderDeletedHistory() {
    updateHistoryBadge();
    historyList.innerHTML = "";

    if (deletedHistory.length === 0) {
      historyList.classList.add("hidden");
      historyEmpty.classList.remove("hidden");
      return;
    }

    historyEmpty.classList.add("hidden");
    historyList.classList.remove("hidden");

    const frag = document.createDocumentFragment();
    deletedHistory.forEach((entry) => {
      const item = document.createElement("div");
      item.className = "history-item";

      const top = document.createElement("div");
      top.className = "history-item-top";

      const meta = document.createElement("div");
      meta.className = "history-item-meta";

      if (entry.title && entry.title.trim()) {
        const titleEl = document.createElement("span");
        titleEl.className = "card-title";
        titleEl.dir = "auto";
        titleEl.textContent = entry.title.trim();
        meta.appendChild(titleEl);
      }

      if (entry.tag && entry.tag.trim()) {
        const tagEl = document.createElement("span");
        tagEl.className = "card-tag";
        tagEl.dir = "auto";
        tagEl.dataset.tagColor = String(getTagColorIndex(entry.tag));
        tagEl.textContent = entry.tag.trim();
        meta.appendChild(tagEl);
      }

      const timeEl = document.createElement("span");
      timeEl.className = "history-time";
      timeEl.textContent = formatRelativeTime(entry.deletedAt);

      top.append(meta, timeEl);

      const textEl = document.createElement("div");
      textEl.className = "history-item-text";
      textEl.dir = "auto";
      textEl.textContent = entry.text;

      const actions = document.createElement("div");
      actions.className = "history-item-actions";

      const purgeBtn = document.createElement("button");
      purgeBtn.type = "button";
      purgeBtn.className = "btn-purge";
      purgeBtn.textContent = "Remove";
      purgeBtn.title = "Delete permanently";
      purgeBtn.addEventListener("click", async () => {
        deletedHistory = deletedHistory.filter((h) => h.historyId !== entry.historyId);
        await saveDeletedHistory();
        renderDeletedHistory();
      });

      const restoreBtn = document.createElement("button");
      restoreBtn.type = "button";
      restoreBtn.className = "btn-restore";
      restoreBtn.innerHTML =
        '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><polyline points="1 4 1 10 7 10"></polyline><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path></svg><span>Restore</span>';
      restoreBtn.addEventListener("click", () => restoreFromHistory(entry));

      actions.append(purgeBtn, restoreBtn);
      item.append(top, textEl, actions);
      frag.appendChild(item);
    });

    historyList.appendChild(frag);
  }

  async function restoreFromHistory(entry) {
    const idExists = templates.some((t) => t.id === entry.id);
    const restored = {
      id: idExists ? generateId() : entry.id,
      title: entry.title || "",
      tag: entry.tag || "",
      text: entry.text,
      order: templates.length,
      createdAt: entry.createdAt || Date.now(),
      updatedAt: Date.now(),
    };

    try {
      await storage.set({ [PREFIX + restored.id]: restored, [INIT_KEY]: true });
      templates.push(restored);
      await persistOrder();
      sortTemplates();

      deletedHistory = deletedHistory.filter((h) => h.historyId !== entry.historyId);
      await saveDeletedHistory();

      render();
      renderDeletedHistory();
      showToast("Template restored ✓");
    } catch (err) {
      showToast("Sync storage full. Could not restore template.");
      console.error(err);
    }
  }

  function openHistoryModal() {
    renderDeletedHistory();
    historyOverlay.classList.remove("hidden");
  }

  function closeHistoryModal() {
    historyOverlay.classList.add("hidden");
  }

  // Helpers
  function generateId() {
    if (typeof crypto !== "undefined" && crypto.randomUUID) {
      return crypto.randomUUID().slice(0, 8);
    }
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function byteSize(obj) {
    return new Blob([JSON.stringify(obj)]).size;
  }

  function canReorder() {
    return activeTag === "ALL" && !searchQuery.trim() && templates.length > 1;
  }

  function clampPopupSize(width, height) {
    return {
      width: Math.round(Math.min(MAX_POPUP_WIDTH, Math.max(MIN_POPUP_WIDTH, width))),
      height: Math.round(Math.min(MAX_POPUP_HEIGHT, Math.max(MIN_POPUP_HEIGHT, height))),
    };
  }

  let currentPopupSize = { ...DEFAULT_POPUP_SIZE };

  function applyPopupSize(width, height) {
    const clamped = clampPopupSize(width, height);
    currentPopupSize = clamped;
    document.documentElement.style.setProperty("--popup-width", `${clamped.width}px`);
    document.documentElement.style.setProperty("--popup-height", `${clamped.height}px`);
  }

  function loadSavedPopupSizeSync() {
    try {
      const raw = localStorage.getItem(POPUP_SIZE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.width === "number" && typeof parsed.height === "number") {
          applyPopupSize(parsed.width, parsed.height);
        }
      }
    } catch {
      // ignore storage errors
    }
  }

  function savePopupSize(size) {
    const clamped = clampPopupSize(size.width, size.height);
    try {
      localStorage.setItem(POPUP_SIZE_KEY, JSON.stringify(clamped));
    } catch {
      // ignore
    }
    if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ [POPUP_SIZE_KEY]: clamped });
    }
  }

  function initResizeHandles() {
    function startResize(mode, e) {
      e.preventDefault();
      const startX = e.screenX;
      const startY = e.screenY;
      const startW = currentPopupSize.width;
      const startH = currentPopupSize.height;

      document.body.classList.add("resizing");
      sizeIndicator.textContent = `${startW} × ${startH}`;
      sizeIndicator.classList.remove("hidden");

      function onMove(ev) {
        let nextW = startW;
        let nextH = startH;
        if (mode === "left" || mode === "corner") {
          nextW = startW + (startX - ev.screenX);
        }
        if (mode === "bottom" || mode === "corner") {
          nextH = startH + (ev.screenY - startY);
        }
        applyPopupSize(nextW, nextH);
        sizeIndicator.textContent = `${currentPopupSize.width} × ${currentPopupSize.height}`;
      }

      function onUp() {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
        document.body.classList.remove("resizing");
        sizeIndicator.classList.add("hidden");
        savePopupSize(currentPopupSize);
      }

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
    }

    function resetSize() {
      applyPopupSize(DEFAULT_POPUP_SIZE.width, DEFAULT_POPUP_SIZE.height);
      savePopupSize(currentPopupSize);
      showToast(`Size reset (${DEFAULT_POPUP_SIZE.width} × ${DEFAULT_POPUP_SIZE.height})`, null, null, 1500);
    }

    resizeLeft.addEventListener("pointerdown", (e) => startResize("left", e));
    resizeBottom.addEventListener("pointerdown", (e) => startResize("bottom", e));
    resizeCorner.addEventListener("pointerdown", (e) => startResize("corner", e));

    resizeLeft.addEventListener("dblclick", resetSize);
    resizeBottom.addEventListener("dblclick", resetSize);
    resizeCorner.addEventListener("dblclick", resetSize);
  }

  const modeParam = new URLSearchParams(window.location.search).get("mode");
  const isSidePanel = modeParam === "sidepanel";
  const isQuickAddWindow = modeParam === "quickadd";
  if (isSidePanel) {
    document.documentElement.setAttribute("data-mode", "sidepanel");
  } else if (isQuickAddWindow) {
    document.documentElement.setAttribute("data-mode", "quickadd");
  }

  let currentWindowId = null;
  if (!isSidePanel && !isQuickAddWindow && typeof chrome !== "undefined" && chrome.windows && chrome.windows.getCurrent) {
    chrome.windows.getCurrent((win) => {
      if (win) currentWindowId = win.id;
    });
  }

  // Apply saved popup dimensions immediately to prevent open flicker (popup mode only)
  if (!isSidePanel && !isQuickAddWindow) {
    loadSavedPopupSizeSync();
  }

  function applyTheme(theme) {
    currentTheme = theme;
    if (theme === "auto") {
      document.documentElement.removeAttribute("data-theme");
      themeBtn.title = "Theme: Auto (click for Light)";
      themeIcon.innerHTML =
        '<circle cx="12" cy="12" r="9"></circle><path d="M12 3v18"></path><path d="M12 7.5a4.5 4.5 0 0 1 0 9"></path>';
    } else if (theme === "light") {
      document.documentElement.setAttribute("data-theme", "light");
      themeBtn.title = "Theme: Light (click for Dark)";
      themeIcon.innerHTML =
        '<circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>';
    } else {
      document.documentElement.setAttribute("data-theme", "dark");
      themeBtn.title = "Theme: Dark (click for Auto)";
      themeIcon.innerHTML =
        '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>';
    }
  }

  function applyTextSize(size) {
    const valid = TEXT_SIZES.includes(size) ? size : "md";
    currentTextSize = valid;
    document.documentElement.setAttribute("data-text-size", valid);
    textSizeBtn.dataset.size = valid;
    const nextSize = TEXT_SIZES[(TEXT_SIZES.indexOf(valid) + 1) % TEXT_SIZES.length];
    textSizeBtn.title = `Text size: ${TEXT_SIZE_LABELS[valid]} (click for ${TEXT_SIZE_LABELS[nextSize]})`;
  }

  function showToast(message, actionLabel = null, onAction = null, duration = 2200) {
    clearTimeout(toastTimer);
    toastMessage.textContent = message;

    if (actionLabel && onAction) {
      toastAction.textContent = actionLabel;
      toastAction.classList.remove("hidden");
      toastAction.onclick = () => {
        clearTimeout(toastTimer);
        toastEl.classList.add("hidden");
        onAction();
      };
    } else {
      toastAction.classList.add("hidden");
      toastAction.onclick = null;
    }

    toastEl.classList.remove("hidden");
    toastTimer = setTimeout(() => {
      toastEl.classList.add("hidden");
    }, duration);
  }

  async function copyText(text, cardEl = null, label = "Copied to clipboard ✓") {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const helper = document.createElement("textarea");
      helper.value = text;
      helper.style.position = "fixed";
      helper.style.opacity = "0";
      document.body.appendChild(helper);
      helper.select();
      document.execCommand("copy");
      document.body.removeChild(helper);
    }

    if (cardEl) {
      cardEl.classList.add("copied");
      setTimeout(() => cardEl.classList.remove("copied"), 650);
    }
    showToast(label, null, null, 1600);
  }

  // Load Data
  async function loadData() {
    const all = await storage.getAll();
    applyTheme(all[THEME_KEY] || "auto");
    applyTextSize(all[TEXT_SIZE_KEY] || "md");

    const loaded = Object.entries(all)
      .filter(([key, val]) => key.startsWith(PREFIX) && val && typeof val.text === "string")
      .map(([, val]) => val);

    if (!all[INIT_KEY] && loaded.length === 0) {
      const seed = { [INIT_KEY]: true };
      DEFAULT_TEMPLATES.forEach((tpl) => {
        seed[PREFIX + tpl.id] = tpl;
      });
      await storage.set(seed);
      templates = [...DEFAULT_TEMPLATES];
    } else {
      templates = loaded;
    }

    sortTemplates();
    render();
  }

  function sortTemplates() {
    templates.sort((a, b) => {
      const aHasOrder = typeof a.order === "number";
      const bHasOrder = typeof b.order === "number";
      if (aHasOrder && bHasOrder) return a.order - b.order;
      if (aHasOrder) return -1;
      if (bHasOrder) return 1;
      return (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0);
    });
  }

  async function persistOrder() {
    const updates = {};
    templates.forEach((tpl, idx) => {
      if (tpl.order !== idx) {
        tpl.order = idx;
        updates[PREFIX + tpl.id] = tpl;
      }
    });
    if (Object.keys(updates).length > 0) {
      await storage.set(updates);
    }
  }

  function getUniqueTags() {
    const set = new Set();
    templates.forEach((t) => {
      if (t.tag && t.tag.trim()) set.add(t.tag.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }

  function hashTag(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) {
      h = (h * 31 + str.charCodeAt(i)) >>> 0;
    }
    return h % TAG_COLOR_COUNT;
  }

  function buildTagColorMap(tags) {
    const map = new Map();
    const used = new Set();
    tags.forEach((tag) => {
      let idx = hashTag(tag.toLowerCase());
      if (used.size < TAG_COLOR_COUNT) {
        while (used.has(idx)) {
          idx = (idx + 1) % TAG_COLOR_COUNT;
        }
        used.add(idx);
      }
      map.set(tag, idx);
    });
    tagColorMap = map;
  }

  function getTagColorIndex(tag) {
    const clean = (tag || "").trim();
    if (!clean) return 0;
    return tagColorMap.has(clean) ? tagColorMap.get(clean) : hashTag(clean.toLowerCase());
  }

  function getFilteredTemplates() {
    const q = searchQuery.trim().toLowerCase();
    return templates.filter((t) => {
      const matchesTag = activeTag === "ALL" || (t.tag || "").trim() === activeTag;
      if (!matchesTag) return false;
      if (!q) return true;
      return (
        (t.title || "").toLowerCase().includes(q) ||
        (t.text || "").toLowerCase().includes(q) ||
        (t.tag || "").toLowerCase().includes(q)
      );
    });
  }

  // Rendering
  function renderTags() {
    const tags = getUniqueTags();
    buildTagColorMap(tags);

    tagSuggestions.innerHTML = "";
    tags.forEach((tag) => {
      const opt = document.createElement("option");
      opt.value = tag;
      tagSuggestions.appendChild(opt);
    });

    if (tags.length === 0) {
      tagsBarEl.classList.add("hidden");
      activeTag = "ALL";
      return;
    }

    if (activeTag !== "ALL" && !tags.includes(activeTag)) {
      activeTag = "ALL";
    }

    tagsBarEl.classList.remove("hidden");
    tagsBarEl.innerHTML = "";

    tagsBarEl.appendChild(createTagPill("All", "ALL"));
    tags.forEach((tag) => {
      tagsBarEl.appendChild(createTagPill(tag, tag));
    });
  }

  function createTagPill(label, value) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "tag-pill" + (activeTag === value ? " active" : "");
    btn.textContent = label;
    if (value !== "ALL") {
      btn.dataset.tagColor = String(getTagColorIndex(value));
    }
    btn.setAttribute("role", "tab");
    btn.setAttribute("aria-selected", String(activeTag === value));
    btn.addEventListener("click", () => {
      activeTag = value;
      render();
    });
    return btn;
  }

  function clearDragIndicators() {
    boardEl.querySelectorAll(".card").forEach((el) => {
      el.classList.remove("drag-over-top", "drag-over-bottom");
    });
  }

  function createCard(tpl, index) {
    const card = document.createElement("article");
    const reorderable = canReorder();
    const hotkeyNum = index < 9 ? index + 1 : null;

    card.className = "card";
    card.dataset.id = tpl.id;
    card.title = hotkeyNum ? `Click or press ${hotkeyNum} to copy` : "Click to copy";

    if (reorderable) {
      card.draggable = true;

      card.addEventListener("dragstart", (e) => {
        draggedId = tpl.id;
        card.classList.add("dragging");
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", tpl.id);
      });

      card.addEventListener("dragend", () => {
        draggedId = null;
        card.classList.remove("dragging");
        clearDragIndicators();
      });

      card.addEventListener("dragover", (e) => {
        if (!draggedId || draggedId === tpl.id) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        clearDragIndicators();
        const rect = card.getBoundingClientRect();
        const isTopHalf = e.clientY < rect.top + rect.height / 2;
        card.classList.add(isTopHalf ? "drag-over-top" : "drag-over-bottom");
      });

      card.addEventListener("dragleave", () => {
        card.classList.remove("drag-over-top", "drag-over-bottom");
      });

      card.addEventListener("drop", async (e) => {
        e.preventDefault();
        const sourceId = draggedId || e.dataTransfer.getData("text/plain");
        clearDragIndicators();
        if (!sourceId || sourceId === tpl.id) return;

        const fromIdx = templates.findIndex((t) => t.id === sourceId);
        let toIdx = templates.findIndex((t) => t.id === tpl.id);
        if (fromIdx === -1 || toIdx === -1) return;

        const rect = card.getBoundingClientRect();
        const insertAfter = e.clientY >= rect.top + rect.height / 2;

        const [moved] = templates.splice(fromIdx, 1);
        toIdx = templates.findIndex((t) => t.id === tpl.id);
        templates.splice(insertAfter ? toIdx + 1 : toIdx, 0, moved);

        render();
        try {
          await persistOrder();
        } catch (err) {
          console.error(err);
          showToast("Could not save new order");
        }
      });
    }

    card.addEventListener("click", () => copyText(tpl.text, card));

    const actions = document.createElement("div");
    actions.className = "card-actions";

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "card-btn copy-btn";
    copyBtn.title = "Copy";
    copyBtn.setAttribute("aria-label", "Copy template");
    copyBtn.innerHTML =
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>';
    copyBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      copyText(tpl.text, card);
    });

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "card-btn edit-btn";
    editBtn.title = "Edit";
    editBtn.setAttribute("aria-label", "Edit template");
    editBtn.innerHTML =
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>';
    editBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      openEditor(tpl);
    });

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "card-btn delete-btn";
    deleteBtn.title = "Delete";
    deleteBtn.setAttribute("aria-label", "Delete template");
    deleteBtn.innerHTML =
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>';
    deleteBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      deleteTemplate(tpl.id);
    });

    actions.append(copyBtn, editBtn, deleteBtn);

    const top = document.createElement("div");
    top.className = "card-top";

    const meta = document.createElement("div");
    meta.className = "card-meta";

    if (reorderable) {
      const handle = document.createElement("span");
      handle.className = "drag-handle";
      handle.title = "Drag to reorder";
      handle.setAttribute("aria-hidden", "true");
      handle.innerHTML =
        '<svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor"><circle cx="5" cy="3.5" r="1.25"></circle><circle cx="11" cy="3.5" r="1.25"></circle><circle cx="5" cy="8" r="1.25"></circle><circle cx="11" cy="8" r="1.25"></circle><circle cx="5" cy="12.5" r="1.25"></circle><circle cx="11" cy="12.5" r="1.25"></circle></svg>';
      meta.appendChild(handle);
    }

    if (hotkeyNum !== null) {
      const badge = document.createElement("span");
      badge.className = "card-hotkey";
      badge.textContent = String(hotkeyNum);
      badge.title = `Press ${hotkeyNum} to copy`;
      meta.appendChild(badge);
    }

    if (tpl.title && tpl.title.trim()) {
      const titleEl = document.createElement("span");
      titleEl.className = "card-title";
      titleEl.dir = "auto";
      titleEl.textContent = tpl.title.trim();
      meta.appendChild(titleEl);
    }

    if (tpl.tag && tpl.tag.trim()) {
      const tagEl = document.createElement("span");
      tagEl.className = "card-tag";
      tagEl.dir = "auto";
      tagEl.dataset.tagColor = String(getTagColorIndex(tpl.tag));
      tagEl.textContent = tpl.tag.trim();
      meta.appendChild(tagEl);
    }

    top.append(meta, actions);
    card.appendChild(top);

    const textEl = document.createElement("div");
    textEl.className = "card-text";
    textEl.dir = "auto";
    textEl.textContent = tpl.text;
    card.appendChild(textEl);

    return card;
  }

  function render() {
    renderTags();
    visibleTemplates = getFilteredTemplates();
    boardEl.innerHTML = "";

    const total = templates.length;
    countBadge.textContent = total === 1 ? "1 template" : `${total} templates`;

    if (visibleTemplates.length === 0) {
      boardEl.classList.add("hidden");
      emptyStateEl.classList.remove("hidden");

      if (templates.length === 0) {
        emptyTitleEl.textContent = "No templates yet";
        emptySubtitleEl.textContent = "Save your frequently used sentences and copy them with one click.";
        emptyAddBtn.classList.remove("hidden");
      } else {
        emptyTitleEl.textContent = "No matching templates";
        emptySubtitleEl.textContent = "Try a different search word or switch back to All tags.";
        emptyAddBtn.classList.add("hidden");
      }
      return;
    }

    emptyStateEl.classList.add("hidden");
    boardEl.classList.remove("hidden");

    const frag = document.createDocumentFragment();
    visibleTemplates.forEach((tpl, idx) => frag.appendChild(createCard(tpl, idx)));
    boardEl.appendChild(frag);
  }

  // CRUD Operations
  function renderEditorTagChips() {
    const tags = getUniqueTags();
    editorTagChips.innerHTML = "";

    if (tags.length === 0) {
      editorTagChips.classList.add("hidden");
      return;
    }

    const currentVal = tagInput.value.trim().toLowerCase();
    tags.forEach((tag) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "editor-tag-chip" + (tag.toLowerCase() === currentVal ? " selected" : "");
      chip.dataset.tagColor = String(getTagColorIndex(tag));
      chip.dir = "auto";
      chip.textContent = tag;
      chip.addEventListener("click", () => {
        if (tagInput.value.trim().toLowerCase() === tag.toLowerCase()) {
          tagInput.value = "";
        } else {
          tagInput.value = tag;
        }
        renderEditorTagChips();
      });
      editorTagChips.appendChild(chip);
    });

    editorTagChips.classList.remove("hidden");
  }

  function openEditor(tpl = null, prefill = null) {
    editingId = tpl ? tpl.id : null;
    if (tpl) {
      editorTitle.textContent = "Edit Template";
      saveEditorBtn.textContent = "Save Changes";
    } else if (prefill && prefill.fromContextMenu) {
      editorTitle.textContent = "Save Selected Text";
      saveEditorBtn.textContent = "Save Template";
    } else {
      editorTitle.textContent = "New Template";
      saveEditorBtn.textContent = "Save Template";
    }

    titleInput.value = tpl ? tpl.title || "" : "";
    tagInput.value = tpl
      ? tpl.tag || ""
      : prefill && typeof prefill.tag === "string"
        ? prefill.tag
        : activeTag !== "ALL"
          ? activeTag
          : "";
    textInput.value = tpl ? tpl.text || "" : prefill && prefill.text ? prefill.text : "";
    updateCharCount();
    renderEditorTagChips();

    editorOverlay.classList.remove("hidden");
    if (prefill && prefill.focusTag) {
      tagInput.focus();
    } else {
      textInput.focus();
    }
  }

  function closeEditor() {
    editorOverlay.classList.add("hidden");
    editingId = null;
    if (isQuickAddWindow) {
      window.close();
    }
  }

  function updateCharCount() {
    const len = textInput.value.length;
    charCount.textContent = len === 1 ? "1 char" : `${len} chars`;
  }

  async function saveTemplate(e) {
    e.preventDefault();
    const text = textInput.value.trim();
    if (!text) {
      textInput.focus();
      return;
    }

    const now = Date.now();
    const existing = editingId ? templates.find((t) => t.id === editingId) : null;

    const item = {
      id: existing ? existing.id : generateId(),
      title: titleInput.value.trim(),
      tag: tagInput.value.trim(),
      text,
      order: existing && typeof existing.order === "number" ? existing.order : templates.length,
      createdAt: existing ? existing.createdAt : now,
      updatedAt: now,
    };

    if (byteSize(item) > MAX_SYNC_ITEM_BYTES) {
      showToast("Template is too long for Chrome Sync (max ~7 KB)", null, null, 3200);
      return;
    }

    try {
      if (existing) {
        await storage.set({ [PREFIX + item.id]: item, [INIT_KEY]: true });
        templates = templates.map((t) => (t.id === item.id ? item : t));
        showToast("Template updated ✓");
      } else {
        templates.push(item);
        await storage.set({ [PREFIX + item.id]: item, [INIT_KEY]: true });
        await persistOrder();
        showToast("Template added ✓");
      }
      sortTemplates();
      closeEditor();
      render();
      if (!existing) {
        boardEl.scrollTop = boardEl.scrollHeight;
      }
    } catch (err) {
      showToast("Sync storage full. Try shortening or deleting old items.", null, null, 3500);
      console.error(err);
    }
  }

  async function deleteTemplate(id) {
    const target = templates.find((t) => t.id === id);
    if (!target) return;

    const historyEntry = {
      ...target,
      historyId: `${target.id}_${Date.now()}`,
      deletedAt: Date.now(),
    };

    lastDeleted = historyEntry;
    templates = templates.filter((t) => t.id !== id);
    render();

    try {
      await storage.remove(PREFIX + id);
      deletedHistory.unshift(historyEntry);
      await saveDeletedHistory();

      showToast(
        "Template deleted",
        "Undo",
        async () => {
          if (!lastDeleted) return;
          const restoredEntry = lastDeleted;
          lastDeleted = null;
          const { historyId, deletedAt, ...originalTpl } = restoredEntry;
          await storage.set({ [PREFIX + originalTpl.id]: originalTpl });
          templates.push(originalTpl);
          sortTemplates();
          deletedHistory = deletedHistory.filter((h) => h.historyId !== historyId);
          await saveDeletedHistory();
          render();
          showToast("Template restored ✓");
        },
        4500
      );
    } catch (err) {
      templates.push(target);
      sortTemplates();
      render();
      showToast("Could not delete template");
      console.error(err);
    }
  }

  // Event Listeners
  addBtn.addEventListener("click", () => openEditor());
  emptyAddBtn.addEventListener("click", () => openEditor());
  closeEditorBtn.addEventListener("click", closeEditor);
  cancelEditorBtn.addEventListener("click", closeEditor);
  editorForm.addEventListener("submit", saveTemplate);
  textInput.addEventListener("input", updateCharCount);
  tagInput.addEventListener("input", renderEditorTagChips);

  editorOverlay.addEventListener("click", (e) => {
    if (e.target === editorOverlay) closeEditor();
  });

  historyBtn.addEventListener("click", openHistoryModal);
  closeHistoryBtn.addEventListener("click", closeHistoryModal);
  historyOverlay.addEventListener("click", (e) => {
    if (e.target === historyOverlay) closeHistoryModal();
  });

  clearHistoryBtn.addEventListener("click", async () => {
    deletedHistory = [];
    await saveDeletedHistory();
    renderDeletedHistory();
    showToast("Deleted history cleared");
  });

  textInput.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      editorForm.requestSubmit();
    }
  });

  document.addEventListener("keydown", (e) => {
    const isEditorOpen = !editorOverlay.classList.contains("hidden");
    const isHistoryOpen = !historyOverlay.classList.contains("hidden");
    const active = document.activeElement;
    const isTypingInField =
      active && (active.tagName === "INPUT" || active.tagName === "TEXTAREA" || active.isContentEditable);

    if (e.key === "Escape") {
      if (isEditorOpen) {
        e.preventDefault();
        closeEditor();
      } else if (isHistoryOpen) {
        e.preventDefault();
        closeHistoryModal();
      } else if (searchQuery) {
        searchQuery = "";
        searchInput.value = "";
        clearSearchBtn.classList.add("hidden");
        searchInput.blur();
        render();
      } else if (isTypingInField) {
        active.blur();
      }
      return;
    }

    if (isEditorOpen || isHistoryOpen) return;

    // Number keys 1-9 (including Numpad & Arabic keyboard layout via e.code):
    // copy the corresponding visible template immediately
    const codeMatch = /^(?:Digit|Numpad)([1-9])$/.exec(e.code || "");
    const digit = /^[1-9]$/.test(e.key) ? e.key : codeMatch ? codeMatch[1] : null;
    if (digit && !e.ctrlKey && !e.metaKey) {
      if (!isTypingInField || e.altKey) {
        const idx = Number(digit) - 1;
        if (idx < visibleTemplates.length) {
          e.preventDefault();
          const tpl = visibleTemplates[idx];
          const cardEl = boardEl.querySelector(`.card[data-id="${CSS.escape(tpl.id)}"]`);
          copyText(tpl.text, cardEl, `Copied #${digit} ✓`);
        }
        return;
      }
    }

    // Press '/' to focus search
    if (e.key === "/" && !isTypingInField && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      searchInput.focus();
      return;
    }

    // Typing any non-digit character starts searching seamlessly
    if (
      !isTypingInField &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey &&
      e.key.length === 1 &&
      !/^[0-9]$/.test(e.key)
    ) {
      searchInput.focus();
    }
  });

  searchInput.addEventListener("input", () => {
    searchQuery = searchInput.value;
    clearSearchBtn.classList.toggle("hidden", !searchQuery);
    render();
  });

  clearSearchBtn.addEventListener("click", () => {
    searchQuery = "";
    searchInput.value = "";
    clearSearchBtn.classList.add("hidden");
    render();
    searchInput.focus();
  });

  sidePanelBtn.addEventListener("click", async () => {
    if (typeof chrome === "undefined" || !chrome.sidePanel || !chrome.sidePanel.open) {
      showToast("Side Panel requires Chrome 116+");
      return;
    }
    try {
      if (currentWindowId !== null) {
        await chrome.sidePanel.open({ windowId: currentWindowId });
      } else {
        const win = await chrome.windows.getCurrent();
        await chrome.sidePanel.open({ windowId: win.id });
      }
      window.close();
    } catch (err) {
      console.error(err);
      showToast("Could not open Side Panel");
    }
  });

  textSizeBtn.addEventListener("click", async () => {
    const next = TEXT_SIZES[(TEXT_SIZES.indexOf(currentTextSize) + 1) % TEXT_SIZES.length];
    applyTextSize(next);
    await storage.set({ [TEXT_SIZE_KEY]: next });
    showToast(`Text size: ${TEXT_SIZE_LABELS[next]}`, null, null, 1300);
  });

  themeBtn.addEventListener("click", async () => {
    const order = ["auto", "light", "dark"];
    const next = order[(order.indexOf(currentTheme) + 1) % order.length];
    applyTheme(next);
    await storage.set({ [THEME_KEY]: next });
  });

  shortcutBtn.addEventListener("click", () => {
    if (typeof chrome !== "undefined" && chrome.tabs && chrome.tabs.create) {
      chrome.tabs.create({ url: "chrome://extensions/shortcuts" });
    } else {
      showToast("Open chrome://extensions/shortcuts in Chrome");
    }
  });

  // Init (keep focus on board so pressing 1-9 works immediately on popup open)
  if (!isSidePanel && !isQuickAddWindow) {
    initResizeHandles();
    if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
      chrome.storage.local.get(POPUP_SIZE_KEY, (res) => {
        const saved = res && res[POPUP_SIZE_KEY];
        if (saved && typeof saved.width === "number" && typeof saved.height === "number") {
          applyPopupSize(saved.width, saved.height);
          try {
            localStorage.setItem(POPUP_SIZE_KEY, JSON.stringify(currentPopupSize));
          } catch {
            // ignore
          }
        }
      });
    }
  }

  async function checkPendingQuickAdd() {
    if (isSidePanel) return;
    if (typeof chrome === "undefined" || !chrome.storage || !chrome.storage.local) return;
    chrome.storage.local.get(PENDING_QUICK_ADD_KEY, (res) => {
      const pending = res && res[PENDING_QUICK_ADD_KEY];
      if (!pending || !pending.text) return;
      chrome.storage.local.remove(PENDING_QUICK_ADD_KEY);
      // Only honor recent right-click selections (< 2 minutes)
      if (pending.createdAt && Date.now() - pending.createdAt > 120000) return;
      openEditor(null, { text: pending.text, tag: "", focusTag: true, fromContextMenu: true });
    });
  }

  if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName === "sync") {
        loadData();
      } else if (areaName === "local" && changes[DELETED_HISTORY_KEY]) {
        loadDeletedHistory().then(() => {
          if (!historyOverlay.classList.contains("hidden")) {
            renderDeletedHistory();
          }
        });
      }
    });
  }

  Promise.all([loadData(), loadDeletedHistory()]).then(checkPendingQuickAdd);
})();
