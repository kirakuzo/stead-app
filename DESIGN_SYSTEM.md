# Stead — Design System & UI Contract

> *"Better than yesterday. Work to live."*

Calm, restorative, human-first editorial design system for **Stead** (web app + Android 16 APK). Built in pure vanilla CSS with cascade layers, zero frameworks, zero neon/purple clichés, WCAG AA verified contrast, and an OriginOS 6-inspired obsidian **Atomic Island**.

---

## 1. Files & Stylesheet Load Order

Always load stylesheets in this exact order using **relative paths** (so `WebViewAssetLoader` works offline in Android):

```html
<meta name="color-scheme" content="light dark">
<link rel="icon" type="image/svg+xml" href="./assets/app-icon.svg">
<link rel="apple-touch-icon" href="./assets/app-icon-192.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400..600;1,9..144,400&family=JetBrains+Mono:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="./styles/tokens.css">
<link rel="stylesheet" href="./styles/base.css">
<link rel="stylesheet" href="./styles/island.css">
<link rel="stylesheet" href="./styles/views.css">
```

Cascade layers declared upfront in `tokens.css`:
`@layer reset, tokens, base, layout, island, components, views, utilities;`

---

## 2. Generated Visual Assets (`/home/antigravity/stead/web/assets/`)

All artwork uses a cohesive Scandinavian gouache/linen editorial style with zero embedded text, zero neon, and zero purple:

| File | Dimensions | Aspect | Usage |
|---|---|---|---|
| `hero-horizon.png` | `1344 × 756` | `16:9` | Today view editorial hero banner (morning hills, sunlit wooden desk notebook & ceramic mug) |
| `evening-rest.png` | `1344 × 756` | `16:9` | Body/Sleep Sanctuary hero banner (slate-olive dusk horizon, warm amber bedside lamp, book & teacup) |
| `detox-nature.png` | `1152 × 864` | `4:3` | Detox Hub hero card (olive/eucalyptus leaves, open paper book, botanical bookmark, stoneware teacup) |
| `app-icon.png` | `1024 × 1024` | `1:1` | Master Android 16 launcher icon (`#1F6F63` field — edge corner `#1f6d5f` — rising terracotta sun dome, alabaster horizon bars & dawn arc) |
| `app-icon-512.png` | `512 × 512` | `1:1` | PWA manifest icon (`512x512`) & APK banner visual |
| `app-icon-192.png` | `192 × 192` | `1:1` | PWA manifest icon (`192x192`) & `apple-touch-icon` |
| `app-icon.svg` | Vector | `1:1` | Crisp favicon & brand lockup mark in sidebar/topbar |

---

## 3. Modern Web Guidance Constraints Applied

1. **Color Scheme & FOUC Prevention**: `<meta name="color-scheme" content="light dark">` + root-level `color-scheme: light | dark` on `:root` and `:root[data-theme="evening"]`, plus `@media (prefers-color-scheme: dark)` fallback before JS runs. `scrollbar-color` with `@supports not (scrollbar-color: auto)` WebKit fallback (never animated); `accent-color` for native controls.
2. **Cascade & Scoping**: Explicit `@layer` stack, zero global `*` resets, logical properties (`padding-inline`, `margin-block`, `inset-inline-start`), and `:where()` for low-specificity focus rules.
3. **Top-Layer Dialog & Exit Animation**: Native `<dialog class="modal">` with `overscroll-behavior: contain` on both `dialog:modal` and `dialog::backdrop` (`overflow: hidden`). Uses `@starting-style`, `transition-behavior: allow-discrete`, `overlay`, and `[data-closing]` fallback hook for Firefox/Safari exit transitions.
4. **Motion & Spring Physics**: OriginOS 6 Atomic Island morphs use `--ease-spring: cubic-bezier(0.32, 1.38, 0.56, 1)`; `--ease-physics: linear(...)` is defined for subtle spring interactions. All spatial motion sits inside `@media (prefers-reduced-motion: no-preference)`. Reduced motion shortens opacity fades instead of `animation-duration: 0.01ms`.
5. **View Transitions**: Crossfade keyframes on `::view-transition-old(root)` / `::view-transition-new(root)` with `animation: none !important` under `prefers-reduced-motion: reduce`. Shift focus to the new view's `<h1>` (`tabindex="-1"`) after transitions resolve.
6. **Accessibility**: `focus-visible` outlines >= 3:1 contrast, `forced-colors: active` borders/outlines, touch targets `>= 44px` (`--touch-min`), non-color-only active tab indicators (`border-block-end` underline on `[aria-selected="true"]`), and WCAG AA verified color pairs below.

---

## 4. Theme Tokens & Verified WCAG AA Contrast

Theme is controlled on `<html>`:
- Day Clarity: `:root` (or `<html data-theme="day">`)
- Evening Rest: `<html data-theme="evening">` (NO purple, NO pure `#000` background — only the hardware-like Atomic Island capsule uses `#0E1211`!)
- Phone Cutout Simulator: `<body data-phone-preview="true">`
- Android Safe Areas (pushed by `window.SteadNative.onInsets(topPx, bottomPx)`): `--android-inset-top`, `--android-inset-bottom`

### Neutral Surfaces

| Token | Day Clarity | Evening Rest | Contrast note |
|---|---|---|---|
| `--bg` | `#F6F4EF` | `#141918` | Canvas |
| `--bg-elevated` | `#FAF9F5` | `#19201E` | Desktop left rail |
| `--surface` | `#FFFFFF` | `#1D2422` | Cards |
| `--surface-muted` | `#ECE9E0` | `#252E2B` | Tracks, segmented pills |
| `--surface-subtle` | `#F1EFE8` | `#202825` | Tonal inner rows |
| `--ink` | `#1C2422` | `#F2EFE9` | 14.42:1 Day / 15.48:1 Evening |
| `--ink-muted` | `#586360` | `#A6B1AD` | 5.67:1 Day / 8.05:1 Evening |
| `--hairline` | `#DDD8CE` | `#2F3A36` | Subtle card/divider hairline |
| `--hairline-strong` | `#C9C2B4` | `#3E4C47` | Input & button outlines |

### Color Psychology Pillars (`data-pillar="mind" | "move" | "know" | "sleep" | "warm" | "detox"`)

Adding `data-pillar="<key>"` to any element scopes `--pillar-color`, `--pillar-strong`, `--pillar-soft`, `--pillar-ink`, and `--pillar-contrast` automatically!

| Pillar | Purpose | Day Base | Day `-strong` (fill) | Day `-soft` | Day `-ink` (on soft/bg) | Day `-contrast` (on `-strong`) | Evening Accent (`-strong`/`-ink`) | Evening `-soft` | Evening `-contrast` | Island Accent (on `#0E1211`) |
|---|---|---|---|---|---|---|---|---|---|---|
| `mind` | Study & Deep Work | `#1F6F63` | `#195C52` | `#E4F0EE` | `#17544B` (7.48:1) | `#FFFFFF` (5.98:1) | `#6EC3B5` (7.63:1) | `#1B312D` | `#0D1F1C` (8.24:1) | `#6EC3B5` (9.10:1) |
| `move` | Running & Fitness | `#C85A32` | `#B24C26` | `#F8EAE4` | `#9A4020` (5.72:1) | `#FFFFFF` (5.31:1) | `#ED8E6A` (6.54:1) | `#34221C` | `#1F110B` (7.59:1) | `#ED8E6A` (7.80:1) |
| `know` | Reading & Knowledge | `#2E456B` | `#233654` | `#E6ECF3` | `#233654` (10.22:1) | `#FFFFFF` (9.63:1) | `#8DAEDB` (6.94:1) | `#1D2634` | `#0E1520` (8.03:1) | `#8DAEDB` (8.27:1) |
| `sleep` | Sleep & Recovery | `#4E5673` | `#3B425B` | `#EAECF1` | `#3B425B` (8.40:1) | `#FFFFFF` (7.23:1) | `#A6B0CF` (7.33:1) | `#232631` | `#12151E` (8.45:1) | `#A6B0CF` (8.74:1) |
| `warm` | Work Cutoff & Warmth | `#B87A19` | `#8C5C10` | `#F6EEDF` | `#85560E` (5.46:1) | `#FFFFFF` (5.75:1) | `#E3AE57` (7.88:1) | `#302719` | `#1D1508` (8.99:1) | `#E3AE57` (9.39:1) |
| `detox` | Anti-Brainrot & Detox | `#3F6A3B` | `#2F522C` | `#E7F0E6` | `#2F522C` (7.62:1) | `#FFFFFF` (6.29:1) | `#8EC088` (7.57:1) | `#1F2C1E` | `#101B0F` (8.47:1) | `#8EC088` (9.02:1) |

> **Important**: For solid filled buttons/badges with terracotta (`move`) or honey amber (`warm`), always use `--pillar-strong` as background and `--pillar-contrast` as foreground so contrast exceeds 5.3:1 in both themes.

---

## 5. Typography & Anti-Cliché Rules

- **Display / Headings**: `--font-display` (`Fraunces` -> Georgia serif fallback). Only `font-weight: 500`, clean letter-spacing, zero gradient fills.
- **Body & UI**: `--font-body` (`Plus Jakarta Sans` -> system sans-serif fallback).
- **Timers, Deltas & Tabular Numbers**: `--font-mono` (`JetBrains Mono` -> monospace fallback) with `font-variant-numeric: tabular-nums`.
- **Forbidden**: purple on dark, colored left/top border stripes on cards, glowing neon outlines, pulsing eyebrow biscuit pills above `h1`, gradient text fills on headlines, grid/dot backgrounds, card-inside-card-inside-card nesting (use `.row-item` or `.list-divided` inside `.card`).

---

## 6. HTML Markup Contracts

### 6.1 App Shell & Navigation (`index.html` / `app.js`)

```html
<a href="#main-content" class="skip-link">Skip to content</a>

<div class="island-scrim" id="island-scrim" aria-hidden="true"></div>
<div class="island-stage" id="island-stage" data-expanded="false" aria-live="off">
  <!-- Rendered by island.js -->
</div>

<div class="app-shell">
  <!-- Desktop Left Rail (>= 960px) -->
  <aside class="sidebar">
    <div>
      <div class="sidebar-brand">
        <a href="#today" class="brand-lockup" data-nav="today">
          <img class="brand-mark" src="./assets/app-icon.svg" alt="" width="36" height="36">
          <span class="brand-text">
            <span class="brand-name">Stead</span>
            <span class="brand-tagline">Work to live.</span>
          </span>
        </a>
      </div>
      <nav class="sidebar-nav" aria-label="Primary">
        <ul>
          <li><button type="button" class="nav-item" data-nav="today" aria-current="page"><svg>...</svg><span>Today</span></button></li>
          <!-- focus, body, detox, knowledge, rhythm -->
        </ul>
      </nav>
    </div>
    <div class="sidebar-footer">
      <div class="sidebar-phase">
        <span class="sidebar-phase-label"><span class="dot" data-pillar="mind"></span> Day Clarity</span>
        <span class="sidebar-phase-sub mono">Cutoff 18:00</span>
      </div>
      <div class="segmented" role="group" aria-label="Theme">
        <button type="button" data-theme-set="auto" aria-pressed="true">Auto</button>
        <button type="button" data-theme-set="day" aria-pressed="false">Day</button>
        <button type="button" data-theme-set="evening" aria-pressed="false">Eve</button>
      </div>
    </div>
  </aside>

  <!-- Main Canvas -->
  <main id="main-content" class="app-main">
    <header class="mobile-topbar">
      <a href="#today" class="brand-lockup" data-nav="today">
        <img class="brand-mark" src="./assets/app-icon.svg" alt="" width="34" height="34">
        <span class="brand-text">
          <span class="brand-name">Stead</span>
          <span class="brand-tagline">Better than yesterday</span>
        </span>
      </a>
      <button type="button" class="btn btn-ghost btn-icon" data-theme-cycle aria-label="Switch theme"><svg>...</svg></button>
    </header>
    <div id="view-root" class="view-root"></div>
  </main>

  <!-- Mobile Bottom Navigation (< 960px) -->
  <nav class="mobile-nav" aria-label="Primary mobile">
    <button type="button" class="nav-item" data-nav="today" aria-current="page"><svg>...</svg><span>Today</span></button>
    <!-- focus, body, detox, knowledge, rhythm -->
  </nav>
</div>

<div class="toast-region" id="toast-region" aria-live="polite" aria-atomic="true"></div>
```

### 6.2 OriginOS 6 Atomic Island (`island.js`)

**Compact Single / Idle / Toast / Dual Split Capsule:**
```html
<div class="island-stage" id="island-stage" data-expanded="false">
  <div class="island-cluster">
    <button type="button" class="island-capsule is-morphing" data-state="single|idle|toast" data-pillar="mind|move|know|sleep|warm|detox" aria-expanded="false" aria-label="Open Atomic Island">
      <span class="island-cutout-dot" aria-hidden="true"></span>
      <!-- Ring or icon or dot -->
      <svg class="island-ring" viewBox="0 0 24 24" aria-hidden="true">
        <circle class="island-ring-track" cx="12" cy="12" r="9.5"></circle>
        <circle class="island-ring-fill" cx="12" cy="12" r="9.5" stroke-dasharray="59.7" stroke-dashoffset="18"></circle>
      </svg>
      <span class="island-label">Systems Thinking</span>
      <span class="island-sep" aria-hidden="true"></span>
      <span class="island-meta">34:40</span>
      <span class="island-wave is-active" aria-hidden="true"><span></span><span></span><span></span><span></span></span>
    </button>

    <!-- Shown ONLY when 2+ activities are active (OriginOS 6 Split Dual Capsule) -->
    <button type="button" class="island-bubble" data-pillar="detox" aria-label="Switch to Detox Shield">
      <svg class="bubble-ring" viewBox="0 0 36 36" aria-hidden="true">...</svg>
      <svg class="bubble-icon" viewBox="0 0 24 24" aria-hidden="true">...</svg>
      <span class="island-bubble-count" aria-hidden="true"></span>
    </button>
  </div>

  <!-- Expanded Atomic Card (shown when data-expanded="true") -->
  <section class="island-card" data-pillar="mind" role="dialog" aria-modal="false" aria-label="Atomic Island controls">
    <div class="island-grabber" aria-hidden="true"></div>
    <div class="island-card-head">
      <div class="island-card-title-group">
        <span class="island-card-badge"><svg>...</svg></span>
        <div>
          <div class="island-card-title">Systems Thinking</div>
          <div class="island-card-subtitle">Deep focus · Phone away</div>
        </div>
      </div>
      <button type="button" class="island-btn-icon" data-island-close aria-label="Collapse">×</button>
    </div>
    <!-- Optional multi-activity switcher -->
    <div class="island-switcher" role="tablist">
      <button type="button" class="island-switch-pill" data-pillar="mind" aria-selected="true">Study · 34:40</button>
      <button type="button" class="island-switch-pill" data-pillar="detox" aria-selected="false">Detox · 34:40</button>
    </div>
    <div class="island-hero-row">
      <div class="island-timer">34:40</div>
      <span class="island-status-tag">Phone away</span>
    </div>
    <div class="island-progress"><div class="island-progress-fill" style="inline-size: 42%;"></div></div>
    <!-- Optional: .island-stats-grid (.island-stat > .island-stat-val + .island-stat-key) -->
    <!-- Optional: .island-audio-row (.island-audio-btn[aria-pressed]) -->
    <!-- Optional: .breathing-stage > .breathing-orb[data-phase="inhale|hold|exhale"] + .breathing-phase-label -->
    <!-- Optional (idle): .island-launch-grid > .island-launch-tile[data-pillar] -->
    <div class="island-actions">
      <button type="button" class="island-btn">Pause</button>
      <button type="button" class="island-btn">+5 min</button>
      <button type="button" class="island-btn island-btn-primary">Finish</button>
    </div>
  </section>
</div>
```

Toast morph content inside `.island-capsule[data-state="toast"]`:
```html
<span class="island-icon">...</span>
<span class="island-toast-copy">
  <span class="island-toast-title">Work day complete</span>
  <span class="island-toast-sub">Close your tabs — go live.</span>
</span>
```

### 6.3 View Layout & Shared Components

- **View wrapper**: `<div class="view-stack view-enter">`
- **View header**: `.view-header` > `.view-header-copy` (`eyebrow`, `<h1 tabindex="-1">`, `lede`) + `.view-header-actions`
- **Sections**: `.section` > `.section-head` (`<h2>`, subtitle/action)
- **Grids**: `.grid.grid-2`, `.grid.grid-3`, `.grid.grid-4`, `.grid.grid-delta`, `.grid.grid-asymmetric` (1.45fr / 1fr on desktop)
- **Flex helpers**: `.stack`, `.stack-sm`, `.stack-lg`, `.cluster`, `.cluster-lg`, `.split-row`, `.grow`, `.shrink-0`, `.text-end`, `.text-center`, `.w-full`, `.nowrap`
- **Cards**: `.card`, `.card-muted`, `.card-interactive` (add `data-pillar="..."` if pillar-accented buttons/badges live inside). Inside cards use `.row-item` or `.list-divided` instead of nested `.card`.
- **Icons/Badges**: `.icon-badge`, `.badge`, `.dot`, `.native-status-pill[data-granted="true|false"]`
- **Delta Chip**: `<span class="delta-chip" data-dir="up|down|flat">+14m vs yday</span>`
- **Buttons**: `.btn` combined with `.btn-primary`, `.btn-secondary`, `.btn-soft`, `.btn-ghost`, `.btn-danger`, `.btn-icon`, `.btn-sm` (inherits `data-pillar` colors automatically!)
- **Filter Chips**: `.chip-group` > `<button type="button" class="chip" aria-pressed="true|false">`
- **Segmented Control**: `.segmented` > `<button type="button" aria-pressed="true|false">`
- **Tabs**: `.tabs` > `.tablist[role="tablist"]` > `button.tab[role="tab"][aria-selected="true|false"]` + `.tabpanel[role="tabpanel"]`
- **Forms**: `.field` > `<label class="field-label">` + `.field-hint` + `.input` / `.select` / `.textarea` / `.range`
- **Toggle Switch**: `<label class="switch-row"><span class="switch-copy">...</span><input type="checkbox" class="switch"></label>`
- **Checklist Row**: `<label class="check-row"><input type="checkbox"><span class="check-label">...</span></label>`
- **Progress Bar**: `<div class="progress-track" data-pillar="mind"><div class="progress-fill" style="inline-size: 62%;"></div></div>`
- **Charts**: `.chart-frame` (SVG container) + `.chart-legend` > `.chart-legend-item` (`<span class="dot">`)
- **Empty State**: `.empty-state`
- **Divider**: `<hr class="divider">`

### 6.4 Native Modal Dialog (`openModal`)

```html
<dialog class="modal" data-compact="false" aria-labelledby="modal-title">
  <div class="modal-header">
    <h1 id="modal-title">Add Knowledge Note</h1>
    <button type="button" class="btn btn-ghost btn-icon" data-modal-close aria-label="Close">×</button>
  </div>
  <div class="modal-body">...</div>
  <div class="modal-footer">
    <button type="button" class="btn btn-secondary">Cancel</button>
    <button type="button" class="btn btn-primary">Save</button>
  </div>
</dialog>
```

### 6.5 Toast Notifications (`#toast-region`)

```html
<div class="toast">
  <span class="dot" data-pillar="detox"></span>
  <span>Urge surfed. Notice how quickly it passed.</span>
</div>
```

### 6.6 Domain View Components (`views.css`)

- **Editorial Hero Banner**: `.hero-banner` (modifiers: `.hero-reverse`, `.hero-detox`) containing `.hero-media > img` + `.hero-content` (`.hero-mantra`, `.hero-cutoff-bar > .hero-cutoff-time`)
- **Quick Launch Strip**: `.launch-strip` > `button.launch-btn[data-pillar]` > `.icon-badge` + `.launch-btn-text` (`.launch-btn-title`, `.launch-btn-sub`)
- **You vs. Yesterday Delta Card**: `.delta-card[data-pillar]` > `.delta-card-head` (`.delta-card-label` + `.delta-chip`) + `.delta-card-value` (`.delta-card-unit`) + `.delta-card-foot` (comparison label + `.delta-spark`)
- **1–5 Scale Picker**: `.scale-picker` > `button.scale-btn[aria-pressed="true|false"]`
- **Skills Studio**: `.skill-card[data-pillar]`, `.skill-hours`, `.preset-row`
- **Run Telemetry**: `.telemetry-grid` > `.telemetry-cell` (`.telemetry-val`, `.telemetry-key`)
- **Sleep Sanctuary Breathing Card**: `.sanctuary-breath-card` > `.breathing-stage` > `.breathing-orb[data-phase]` + `.breathing-phase-label`
- **Reality Check Decoder**: `.reality-card`, `.reality-claim`, `.reality-truth`, `.reality-action`, `.decoder-result`
- **90-Second Urge Surf**: `.urge-surf-box` > `.urge-timer`
- **Offline Replacement Deck**: `.deck-card`
- **Knowledge Notes & Micro-Essays**: `.note-card`, `.note-takeaway`, `.essay-card`, `.essay-body`
- **24-Hour Balance Wheel**: `.wheel-layout` > `.wheel-stage` (+ `.wheel-stats` > `.wheel-stat` > `.wheel-stat-hrs`) + sliders column
- **Evening Reflection Stepper**: `.step-dots` > `.step-dot` (`.is-current`, `.is-done`)
- **Weekly Summary Box**: `.summary-box`
- **APK Download Banner**: `.apk-banner` > `.apk-icon` (`./assets/app-icon-192.png`) + copy + CTA button
- **Form Label Group Helper**: `.field-label-text` (`display: inline-flex; align-items: center; gap: 6px;`) wraps icon + text inside `.field-label` so trailing values stay flush right

### 6.7 Stead v2.0.0 Native, Detox & Sync Components (`views.css`)

- **Today Android Setup Banner**: `.setup-banner` (`data-tone="warm|mind"`) > `.setup-banner-main` (`.icon-badge` + `.setup-banner-copy` > `.setup-banner-title`, `.setup-banner-sub`) + `.setup-banner-actions`.
- **Permission Health Center (`rhythm.js`)**:
  - `.perm-score-bar` > `.perm-score-head` (`.perm-score-value`, `.perm-score-meta`) + `.progress-track`
  - `.perm-list` > `.perm-row[data-granted="true|false"]` > `.perm-row-info` (`.icon-badge` + `.perm-row-copy` > `.perm-row-title`, `.perm-row-desc`) + `.perm-row-actions` (`.native-status-pill` + `.btn`)
- **Real Android Screen-Time & Brainrot App Bars (`detox.js`)**:
  - `.usage-app-list` > `.usage-app-row[data-brainrot="true|false"]` > `.usage-app-icon` + `.usage-app-main` (`.usage-app-name-row` > `.usage-app-name`, optional `.usage-app-tag` + `.usage-bar` > `.usage-bar-fill`) + `.usage-app-mins` (optional `.usage-app-sub`)
  - Productive/neutral apps fill with `--color-mind` (eucalyptus); distracting/brainrot apps fill with `--color-move` (terracotta) and `.color-caution-soft`/`--color-caution-ink` tag.
- **Camera Punch-Hole Calibration Preview (`rhythm.js`)**:
  - `.calibration-preview` (optional `.is-guiding` while 5s alignment guide is active) accepts live inline CSS variables: `--cal-y: <px>`, `--cal-gap: <px>`, `--cal-scale: <num>`.
  - Children: `.calibration-status-row`, `.cal-guide-line`, `.cal-pill` (`.cal-wing` left + `.cal-camera-hole` centered + `.cal-wing` right with `.cal-wing-timer`), `.cal-caption`.
- **Cross-Device Sync Status Card (`rhythm.js`)**:
  - `.sync-status-card` > `.sync-status-head` (title + `.sync-pill[data-status="connected|syncing|offline|error"]` > `.sync-pill-dot`) + `.sync-meta` + `.field` inputs + actions row.
- **Home Screen Widget & Quick Settings Tile Guide (`rhythm.js`)**:
  - `.widget-guide-grid` > `.widget-guide-item` containing either `.widget-mockup` (`.widget-mockup-stats` > `.widget-mockup-val`/`.widget-mockup-lbl` + `.widget-mockup-actions` > `.widget-mockup-btn[data-pillar]`) or `.qs-tile-mockup` (`.qs-tile-copy` > `.qs-tile-title`, `.qs-tile-sub`).

