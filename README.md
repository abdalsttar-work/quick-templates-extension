# Quick Templates — Chrome Extension

A fast, lightweight Google Chrome extension (Manifest V3) for storing and copying your reusable text templates with a single click.

---

## Features

- **One-Click & `1–9` Hotkey Copy:** Click anywhere on a template card, or press `1`–`9` right after opening the popup (works on both English and Arabic keyboard layouts; use `Alt + 1–9` while typing in search).
- **Drag & Drop Reordering:** Drag any template card using its handle to arrange your quotes in the exact order you want (synced automatically).
- **Text Size Control:** Cycle between **Small**, **Medium**, and **Large** text sizes directly from the `Aa` button in the header.
- **Resizable Window & Full-Height Side Panel:** Drag the left edge, bottom edge, or bottom-left corner of the popup to resize (up to `800 × 600`, remembered automatically), or click the **Side Panel** icon in the header to pin it at full browser height alongside your tabs.
- **Right-Click Save to Quick Templates:** Highlight any text on any webpage → Right-click → **Save to Quick Templates** — opens the editor pre-filled with your selected text and clickable color-coded tag pills so you can pick or type a tag and save in one click.
- **Add, Edit & Delete with Trash History:** Clean inline modal for creating/editing templates (`Ctrl + Enter` to save), instant **4.5-second Undo** toast, plus a **Deleted History (`Trash`)** drawer storing up to 50 deleted templates with timestamps so you can restore or permanently remove them anytime.
- **Instant Search & Color-Coded Tags:** Start typing any letter (or press `/`) to search immediately; filter templates quickly using color-coded tag pills (each tag automatically gets a unique Light/Dark-adaptive color).
- **Customizable Keyboard Shortcut:** Open the board from anywhere using `Alt + Shift + T` (default), or click the keyboard icon in the header to set your own shortcut in Chrome.
- **Chrome Sync (`chrome.storage.sync`):** Your templates sync automatically across all devices signed into your Chrome profile — no backend or account setup needed.
- **Auto RTL / LTR Support:** Automatically aligns Arabic and English text per card and input field (`dir="auto"`).
- **Auto Light / Dark Mode:** Follows your system theme by default, with a one-click manual toggle (Auto / Light / Dark).
- **Zero Dependencies & Privacy-First:** Pure HTML, CSS, and JavaScript with minimal permissions (`storage` only) and no external network requests.

---

## Installation (Load Unpacked in Chrome)

1. Download or clone this repository:
   ```bash
   git clone https://github.com/abdalsttar-work/quick-templates-extension.git
   ```
2. Open Google Chrome and navigate to:
   ```
   chrome://extensions
   ```
3. Enable **Developer mode** (toggle switch in the top-right corner).
4. Click **Load unpacked** (top-left) and select the `quick-templates-extension` folder.
5. *(Optional)* Click the puzzle icon 🧩 in the Chrome toolbar and **Pin** **Quick Templates** for instant access.

---

## Customizing the Keyboard Shortcut

- **Default shortcut:** `Alt + Shift + T`
- **To change it:**
  - Click the **Keyboard icon** inside the extension header, **or**
  - Open `chrome://extensions/shortcuts` in Chrome, find **Quick Templates**, and set any shortcut you prefer.

---

## طريقة التثبيت والاستخدام (بالعربي)

1. افتح متصفح Google Chrome واكتب في شريط العنوان: `chrome://extensions`
2. فعّل وضع المطور **Developer mode** من الزرار الموجود في أعلى اليمين.
3. اضغط على **Load unpacked** (تحميل إضافة غير مضغوطة) واختار فولدر المشروع `quick-templates-extension`.
4. اضغط على أيقونة الإضافات 🧩 في شريط المتصفح واعمل **Pin** لإضافة **Quick Templates** عشان تفضل ظاهرة فوق.
5. افتحها بالضغط على الأيقونة أو بالاختصار `Alt + Shift + T` (وتقدر تغير الاختصار من أيقونة الكيبورد جوه الإضافة).

---

## Project Structure

```text
quick-templates-extension/
├── manifest.json       # Chrome Extension Manifest V3 configuration & shortcut command
├── background.js       # Right-click "Save to Quick Templates" context menu handler
├── popup.html          # Popup layout & Add/Edit modal
├── popup.css           # Light/Dark themes, responsive card layout & RTL/LTR styling
├── popup.js            # Chrome Sync storage, search, tag filtering, copy & undo logic
├── icons/
│   ├── icon16.png      # Toolbar icon (16×16)
│   ├── icon48.png      # Extensions page icon (48×48)
│   └── icon128.png     # Web Store / high-DPI icon (128×128)
├── LICENSE
└── README.md
```

---

## Storage Notes

- Each template is stored under its own key (`tpl_<id>`) in `chrome.storage.sync` to maximize the available sync quota (~100 KB total, up to ~7.5 KB per individual template).
- All data stays inside your Chrome account sync storage; nothing is sent to third-party servers.

---

## License

MIT License — see [LICENSE](LICENSE) for details.
