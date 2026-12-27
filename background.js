const MENU_ID = "save_to_quick_templates";
const PENDING_KEY = "pending_quick_add";

function setupContextMenu() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_ID,
      title: "Save to Quick Templates",
      contexts: ["selection"],
    });
  });
}

chrome.runtime.onInstalled.addListener(() => {
  setupContextMenu();
});

chrome.runtime.onStartup.addListener(() => {
  setupContextMenu();
});

chrome.contextMenus.onClicked.addListener(async (info) => {
  if (info.menuItemId !== MENU_ID) return;
  const text = (info.selectionText || "").trim();
  if (!text) return;

  await chrome.storage.local.set({
    [PENDING_KEY]: {
      text,
      createdAt: Date.now(),
    },
  });

  // Open the toolbar popup directly (Chrome 127+), with a compact popup window fallback
  try {
    if (chrome.action && typeof chrome.action.openPopup === "function") {
      await chrome.action.openPopup();
      return;
    }
  } catch {
    // Fallback below if openPopup isn't available in the current window state
  }

  await chrome.windows.create({
    url: chrome.runtime.getURL("popup.html?mode=quickadd"),
    type: "popup",
    width: 410,
    height: 470,
    focused: true,
  });
});
