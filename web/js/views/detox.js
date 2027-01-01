/**
 * Stead — Detox View (Anti-Brainrot & Smartphone Detox Hub)
 * Features:
 * - Phone-free vs screen-time breakdown + Android Digital Wellbeing / Usage Access launcher
 * - Internet False Effect Reality Check Decoder (6 curated traps + custom claim analyzer)
 * - 90-second Urge Surf Protocol synced with chimes & Detox Atomic Island
 * - Randomized Offline Replacement Deck (5 / 15 / 30 min real-world activities)
 * - Smartphone Boundaries daily checklist
 */

const BOUNDARIES = [
  { id: 'first-45', label: 'Keep the first 45 minutes of morning phone-free' },
  { id: 'bedroom-dock', label: 'Charge the phone outside the bedroom at night' },
  { id: 'grayscale', label: 'Switch screen to grayscale after 9:00 PM' },
  { id: 'batch-notifs', label: 'Batch or mute all non-human notifications' },
  { id: 'remove-shorts', label: 'Remove or time-limit endless short-form video apps' },
  { id: 'sunday-analog', label: 'Enjoy one fully analog hour every Sunday' },
];

const REALITY_TRAPS = [
  {
    id: 'trap_1m',
    claim: '“Made $1M at 19 working 2 hrs/day from my laptop.”',
    tags: ['Survivorship Bias', 'Lifestyle Editing'],
    truth: 'Clips show the rare outlier’s loudest week — almost never family capital, failed years, full-time teams, or that the real revenue comes from selling the dream to younger viewers.',
    action: 'Invest 30 quiet minutes in one real skill that keeps paying off next year.',
  },
  {
    id: 'trap_4am',
    claim: '“Sleep is for the weak — 4 AM grind or stay broke.”',
    tags: ['Hustle-Toxicity'],
    truth: 'Chronic sleep debt quietly degrades memory, emotional regulation, immune health, and judgment. Rested minds solve in two focused hours what exhausted ones fumble over ten.',
    action: 'Honor tonight’s bedtime and treat deep sleep as your unfair calm advantage.',
  },
  {
    id: 'trap_997',
    claim: '“Buy my $997 secret formula — only 3 spots left tonight!”',
    tags: ['Manufactured Urgency', 'Survivorship Bias'],
    truth: 'Real craft rarely hides behind countdown clocks or comment-a-keyword funnels. When someone rushes your wallet, the product is usually your impatience, not a reliable blueprint.',
    action: 'Close the tab. Check a free public-library book or foundational essay instead.',
  },
  {
    id: 'trap_car',
    claim: '“Look at my supercar & penthouse lifestyle — why aren’t you here?”',
    tags: ['Lifestyle Editing', 'Dopamine Hook'],
    truth: 'Hourly rentals, borrowed backdrops, and cropped camera frames manufacture envy on demand. Actual financial peace is quiet, boring, and usually invisible on a feed.',
    action: 'Mute accounts that sell inadequacy and notice one real comfort already in your room.',
  },
  {
    id: 'trap_ahead',
    claim: '“Everyone your age is already ahead of you.”',
    tags: ['Dopamine Hook', 'Survivorship Bias'],
    truth: 'Algorithms gather the top 0.01% of highlights from millions of strangers into a single vertical stream. Comparing your ordinary Tuesday to a global highlight reel always breaks math.',
    action: 'Check your own You vs. Yesterday screen — that is the only honest scoreboard.',
  },
  {
    id: 'trap_scroll',
    claim: '“Just one more scroll for motivation before I start.”',
    tags: ['Dopamine Hook'],
    truth: 'Passive inspiration creates a tiny dopamine preview without effort, making real work feel heavier afterward. Action usually produces motivation — rarely the other way around.',
    action: 'Put the phone in another room and do just two easy minutes of the real task.',
  },
];

const DECODER_RULES = [
  {
    label: 'Survivorship Bias',
    patterns: [/\b(million|millionaire|\$1m|100k|50k|10x|retired at|dropped out|overnight|passive income|easy money|anyone can|secret|2\s*hrs?\/?day|30 days|get rich|lambo money|financial freedom fast)\b/i],
    explanation: 'Highlights one extraordinary or unverified outcome while erasing the thousands who tried the exact same path with quietly different results.',
    nextStep: 'Ask: “What would the average person’s honest 2-year path look like here?”',
  },
  {
    label: 'Hustle-Toxicity',
    patterns: [/\b(sleep is for|4\s*am|5\s*am|grind|hustle|no days off|outwork|weak|lazy|rest when|16 hours|rise and grind|crush everyone|sacrifice everything|burn the boats)\b/i],
    explanation: 'Frames exhaustion and neglect of health as virtue. Sustainable focus and physical resilience are built through rhythmic effort plus real recovery.',
    nextStep: 'Protect tonight’s sleep and one hard-stop hour — steady work outlasts burnout.',
  },
  {
    label: 'Manufactured Urgency',
    patterns: [/\b(last chance|only \d+ spots?|hurry|before it.?s gone|expires|limited time|act now|don.?t miss|secret formula|dm me|link in bio|course|\$997|\$497|blueprint|spots left|closing tonight)\b/i],
    explanation: 'Uses artificial scarcity or countdown pressure to bypass calm reflection so you click or buy before thinking clearly.',
    nextStep: 'Apply the 72-hour rule: if it is genuinely useful, it will still be true next week.',
  },
  {
    label: 'Lifestyle Editing / Flex Illusion',
    patterns: [/\b(supercar|lamborghini|ferrari|private jet|dubai|yacht|penthouse|rolex|luxury|look at my|flex|dream life|beach laptop|aesthetic morning|first class|watch collection)\b/i],
    explanation: 'Turns rented props, curated angles, and status markers into implied proof of competence — even though wealth shown off is often rented or leveraged.',
    nextStep: 'Real contentment rarely needs an audience. Step outside or message a genuine friend.',
  },
  {
    label: 'Dopamine Hook',
    patterns: [/\b(just one more|wait until|you won.?t believe|shocking|watch this|viral|scroll|feed|motivation|everyone your age|already ahead|falling behind|change your life in|mind-blowing|binge)\b/i],
    explanation: 'Engineered to trigger social comparison, FOMO, or an open curiosity loop that steals the next 40 minutes of your attention.',
    nextStep: 'Close the app and surf the urge for 90 calm seconds before deciding what you actually want.',
  },
];

const QUICK_EXAMPLES = [
  'Made $1M at 20 working 2 hrs/day — DM me for my secret formula!',
  'Sleep is for the weak. 4 AM grind or stay behind everyone your age.',
  'Only 3 spots left for the luxury Dubai lifestyle blueprint!',
];

const OFFLINE_DECK = [
  { id: 'off_1', mins: 5, title: 'Cold water face reset', detail: 'Splash cool water on your face and take three slow exhales by a sink.' },
  { id: 'off_2', mins: 5, title: 'Drink water near a window', detail: 'Pour a tall glass of water and let your eyes rest on the farthest tree or skyline.' },
  { id: 'off_3', mins: 5, title: 'Notice three real sounds', detail: 'Set the phone face-down, close your eyes, and name three quiet sounds in the room.' },
  { id: 'off_4', mins: 5, title: 'Shoulder & neck release', detail: 'Drop your shoulders, roll slowly backward ten times, and unclench your jaw.' },
  { id: 'off_5', mins: 15, title: 'Walk without headphones', detail: 'Leave earbuds behind and walk one unhurried block at natural pace.' },
  { id: 'off_6', mins: 15, title: 'Read 8 real pages', detail: 'Pick up a physical book, magazine, or printed essay away from your notifications.' },
  { id: 'off_7', mins: 15, title: 'Brew tea slowly', detail: 'Make tea or warm water with zero screen in your hand while it steeps.' },
  { id: 'off_8', mins: 15, title: 'Tidy one small surface', detail: 'Clear one desk corner or kitchen counter to give your visual mind immediate calm.' },
  { id: 'off_9', mins: 30, title: 'Cook something simple', detail: 'Prepare one honest meal or snack using real ingredients and zero scrolling.' },
  { id: 'off_10', mins: 30, title: 'Text a real friend to meet', detail: 'Send one warm message to catch up in person — then set the phone down.' },
  { id: 'off_11', mins: 30, title: 'Paper sketch or honest note', detail: 'Write one messy paragraph or sketch on blank paper with no audience watching.' },
  { id: 'off_12', mins: 30, title: 'Easy outdoor sunlight loop', detail: 'Step outside for half an hour of daylight movement to reset mood and sleep drive.' },
];

const ICONS = {
  shield: '<svg viewBox="0 0 24 24" width="16" height="16" style="flex-shrink:0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v5.5c0 4.5-3 7.8-7 9.5-4-1.7-7-5-7-9.5V6l7-3z"/><path d="m9 12 2 2 4-4"/></svg>',
  shuffle: '<svg viewBox="0 0 24 24" width="16" height="16" style="flex-shrink:0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg>',
  settings: '<svg viewBox="0 0 24 24" width="16" height="16" style="flex-shrink:0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.2.6.8 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/></svg>',
};

function defaultEsc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function analyzeClaim(rawText) {
  const text = String(rawText || '').trim();
  if (!text) return null;
  const matches = DECODER_RULES.filter((rule) => rule.patterns.some((re) => re.test(text)));

  // Gentle extra heuristic for excessive exclamation/dollar/percent hype
  const hasHypeSymbols = /(!{2,}|\$\s?\d{3,}|%\s?(return|guaranteed))/i.test(text);

  if (matches.length === 0 && !hasHypeSymbols) {
    return {
      level: 'grounded',
      matches: [],
      summary: 'No obvious manipulation triggers detected in this phrasing. Still, check whether it asks for urgent money, triggers envy, or replaces real rest and practice.',
      offlineStep: 'Take ten quiet seconds: will acting on this still matter to you next month?',
    };
  }

  const finalMatches = [...matches];
  if (matches.length === 0 && hasHypeSymbols) {
    finalMatches.push({
      label: 'Manufactured Urgency',
      explanation: 'High-pressure punctuation or big dollar claims try to shortcut calm thinking.',
      nextStep: 'Step back for a full day before giving it your attention or money.',
    });
  }

  return {
    level: finalMatches.length >= 2 ? 'high' : 'moderate',
    matches: finalMatches,
    summary:
      finalMatches.length >= 2
        ? `Spotted ${finalMatches.length} common online illusion patterns working together to pull your attention or wallet.`
        : 'Spotted one common attention trap hiding inside this claim.',
    offlineStep: finalMatches[0].nextStep,
  };
}

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function render(container, ctx) {
  const esc = ctx.escapeHtml || defaultEsc;
  const { store, island, audio, bridge } = ctx;

  let deckFilter = 'all';
  let visibleDeck = shuffleArray(OFFLINE_DECK).slice(0, 3);
  let lastClaimText = '';
  let lastAnalysis = null;

  // 90-second urge surf timer
  let surfActive = false;
  let surfSecLeft = 90;
  let surfTimer = null;
  let unsubStore = null;

  function formatMmSs(sec) {
    const s = Math.max(0, Math.floor(sec));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  function surfGuidance(secLeft) {
    if (secLeft > 65) return 'Inhale gently for 4s · Notice the itch to check without obeying it.';
    if (secLeft > 35) return 'Wave cresting · Stay still and breathe out slowly. Every urge peaks and drops.';
    if (secLeft > 0) return 'Wave receding · Notice your shoulders softening. You are back in charge.';
    return 'Urge surfed. Notice how quickly that impulse passed.';
  }

  function stopSurfTimer(reset = false) {
    if (surfTimer) {
      window.clearInterval(surfTimer);
      surfTimer = null;
    }
    surfActive = false;
    if (reset) surfSecLeft = 90;
  }

  function updateSurfUi() {
    const tEl = container.querySelector('[data-surf-timer]');
    const gEl = container.querySelector('[data-surf-guide]');
    const bStart = container.querySelector('[data-surf-start]');
    const bReset = container.querySelector('[data-surf-reset]');
    const fill = container.querySelector('[data-surf-bar]');
    if (tEl) tEl.textContent = formatMmSs(surfSecLeft);
    if (gEl) gEl.textContent = surfActive || surfSecLeft === 0 ? surfGuidance(surfSecLeft) : 'Most impulses fade within 90 seconds if you simply ride them without scrolling.';
    if (bStart) bStart.textContent = surfActive ? 'Pause Wave' : surfSecLeft < 90 && surfSecLeft > 0 ? 'Resume Wave' : 'Start 90s Urge Surf';
    if (bReset) bReset.hidden = surfSecLeft === 90 && !surfActive;
    if (fill) fill.style.inlineSize = `${Math.round(((90 - surfSecLeft) / 90) * 100)}%`;
  }

  function toggleSurf() {
    if (surfActive) {
      stopSurfTimer(false);
      updateSurfUi();
      return;
    }
    if (surfSecLeft <= 0) surfSecLeft = 90;
    surfActive = true;
    audio.playChime('start');
    bridge.triggerHaptic('medium');
    island.startActivity('detox', { label: '90s Urge Surf', targetSec: surfSecLeft });
    updateSurfUi();

    surfTimer = window.setInterval(() => {
      surfSecLeft -= 1;
      if (surfSecLeft === 60 || surfSecLeft === 30) {
        audio.playChime('breatheOut');
        bridge.triggerHaptic('breathe');
      }
      if (surfSecLeft <= 0) {
        surfSecLeft = 0;
        stopSurfTimer(false);
        store.incrementToday('brainrotUrgesSurfed', 1);
        store.incrementToday('phoneFreeHrs', 0.1);
        audio.playChime('complete');
        bridge.triggerHaptic('success');
        island.pulseToast('Urge surfed', 'Brainrot impulse passed cleanly (+1).', 'detox');
      }
      updateSurfUi();
    }, 1000);
  }

  function pickDeck(filter = deckFilter) {
    const pool = filter === 'all' ? OFFLINE_DECK : OFFLINE_DECK.filter((a) => a.mins === Number(filter));
    visibleDeck = shuffleArray(pool).slice(0, 3);
  }

  function openUsageGuideModal() {
    const modal = ctx.openModal({
      title: 'Phone Screen-Time Guardrails',
      content: `<div class="stack">
        <p class="small muted">On the Stead Android 16 app, one tap jumps straight into Digital Wellbeing Usage Access. In your browser right now, here is the calm 60-second setup for any phone:</p>
        <ol class="stack-sm small" style="padding-inline-start:1.25rem;line-height:1.6">
          <li><strong>Android Digital Wellbeing</strong>: Settings → Digital Wellbeing → App timers → cap short-form video feeds at 15 min/day.</li>
          <li><strong>Bedtime Grayscale</strong>: Settings → Digital Wellbeing → Bedtime mode → turn on Grayscale &amp; Do Not Disturb starting 45 minutes before bed.</li>
          <li><strong>iPhone Screen Time</strong>: Settings → Screen Time → App Limits &amp; Downtime.</li>
          <li><strong>Home Screen Friction</strong>: Move tempting apps off your first screen so opening them requires intention instead of muscle memory.</li>
        </ol>
        <div class="modal-footer" style="padding:var(--space-4) 0 0;border-block-start:1px solid var(--hairline)">
          <button type="button" class="btn btn-primary" data-pillar="detox" data-modal-done>Got it</button>
        </div>
      </div>`,
    });
    modal.body.querySelector('[data-modal-done]')?.addEventListener('click', () => modal.close());
  }

  function renderAnalysisHtml() {
    if (!lastAnalysis) return '';
    const badges = lastAnalysis.matches.length
      ? `<div class="cluster">${lastAnalysis.matches.map((m) => `<span class="badge" data-pillar="warm">${esc(m.label)}</span>`).join('')}</div>`
      : `<span class="badge" data-pillar="detox">Clear phrasing</span>`;
    const details = lastAnalysis.matches.length
      ? `<div class="list-divided">${lastAnalysis.matches
          .map(
            (m) => `<div class="stack-sm" style="gap:3px">
              <div class="small" style="font-weight:700">${esc(m.label)}</div>
              <p class="small muted">${esc(m.explanation)}</p>
            </div>`
          )
          .join('')}</div>`
      : '';

    return `<div class="decoder-result" data-pillar="detox">
      <div class="split-row">
        <span class="eyebrow">Grounded Reality Check</span>
        ${badges}
      </div>
      <p class="reality-truth">${esc(lastAnalysis.summary)}</p>
      ${details}
      <hr class="divider">
      <div class="split-row">
        <div class="reality-action">${ICONS.shield}<span>${esc(lastAnalysis.offlineStep)}</span></div>
        <div class="cluster">
          <button type="button" class="btn btn-primary btn-sm" data-decoder-detox>Lock Phone 15m</button>
          <button type="button" class="btn btn-secondary btn-sm" data-decoder-save>Save to Notes</button>
        </div>
      </div>
    </div>`;
  }

  function renderDeckCardsHtml() {
    return visibleDeck
      .map(
        (item) => `<article class="deck-card" data-pillar="detox">
          <div class="stack-sm">
            <span class="badge" data-pillar="detox">${item.mins} min offline</span>
            <h3>${esc(item.title)}</h3>
            <p class="small muted">${esc(item.detail)}</p>
          </div>
          <button type="button" class="btn btn-soft btn-sm w-full" data-deck-done="${esc(item.id)}">Mark Done (+Focus Win)</button>
        </article>`
      )
      .join('');
  }

  function paint() {
    const today = store.getTodayMetrics();
    const deltas = store.getDeltas();
    const profile = store.getState().profile;
    const androidInfo = bridge.getAndroidInfo();
    const boundaryDone = new Set(today.checklists?.boundaries || []);
    const goalHrs = profile.dailyGoals.phoneFreeHrs || 6;
    const freePct = Math.min(100, Math.round((today.phoneFreeHrs / Math.max(1, goalHrs)) * 100));
    const screenHrs = (today.phoneScreenMins / 60).toFixed(1);

    container.innerHTML = `<div class="view-stack view-enter">
      <!-- Calm Hero Card -->
      <section class="hero-banner hero-detox" aria-labelledby="detox-heading">
        <div class="hero-media">
          <img src="./assets/detox-nature.png" alt="Quiet botanical olive leaves in morning light beside an open paper book and ceramic teacup">
        </div>
        <div class="hero-content">
          <span class="eyebrow">Anti-Brainrot Sanctuary</span>
          <h1 id="detox-heading" tabindex="-1">Reclaim your attention</h1>
          <p class="small muted">Your calm mind is not the product. Step away from engineered outrage, fake urgency, and endless loops.</p>
          <div class="telemetry-grid">
            <div class="telemetry-cell">
              <span class="telemetry-val" data-free-val>${Number(today.phoneFreeHrs).toFixed(1)}h</span>
              <span class="telemetry-key">Phone-free (${deltas.screenFree.deltaFormatted})</span>
            </div>
            <div class="telemetry-cell">
              <span class="telemetry-val">${screenHrs}h</span>
              <span class="telemetry-key">Screen time (${deltas.screenTime.deltaFormatted})</span>
            </div>
            <div class="telemetry-cell">
              <span class="telemetry-val" data-surfed-val>${esc(today.brainrotUrgesSurfed)}</span>
              <span class="telemetry-key">Urges surfed</span>
            </div>
          </div>
          <div class="progress-track" data-pillar="detox" aria-label="Phone-free goal progress">
            <div class="progress-fill" style="inline-size:${freePct}%"></div>
          </div>
          <div class="cluster">
            <button type="button" class="btn btn-primary btn-sm" data-pillar="detox" data-usage-btn>
              ${ICONS.settings}<span>${androidInfo.isAndroid ? 'Open Digital Wellbeing Access' : 'Phone Usage Guardrails Guide'}</span>
            </button>
            ${androidInfo.isAndroid ? `<span class="native-status-pill" data-granted="${androidInfo.usageStatsGranted}">${androidInfo.usageStatsGranted ? 'Usage access granted' : 'Optional access'}</span>` : ''}
          </div>
        </div>
      </section>

      <!-- Real Android Screen-Time & Brainrot Apps -->
      <section class="card stack" data-pillar="detox" aria-labelledby="real-usage-title">
        ${(() => {
          const u = store.getUsageStats ? store.getUsageStats() : { granted: false, topApps: [] };
          const apps = Array.isArray(u.topApps) ? u.topApps : [];
          const maxMins = Math.max(1, ...apps.map((a) => Number(a.mins) || 0));
          const deltaScreen = (Number(u.todayScreenMins) || 0) - (Number(u.yesterdayScreenMins) || 0);
          const deltaBrain = (Number(u.todayBrainrotMins) || 0) - (Number(u.yesterdayBrainrotMins) || 0);
          const appsHtml = apps.length
            ? `<div class="usage-app-list">
                ${apps
                  .slice(0, 8)
                  .map((app) => {
                    const mins = Math.max(0, Math.round(Number(app.mins) || 0));
                    const pct = Math.min(100, Math.round((mins / maxMins) * 100));
                    const initial = String(app.label || app.packageName || 'A').trim().charAt(0).toUpperCase();
                    return `<div class="usage-app-row" data-brainrot="${Boolean(app.isBrainrot)}">
                      <span class="usage-app-icon" aria-hidden="true">${esc(initial)}</span>
                      <div class="usage-app-main">
                        <div class="usage-app-name-row">
                          <span class="usage-app-name">${esc(app.label || app.packageName)}</span>
                          ${app.isBrainrot ? '<span class="usage-app-tag">Brainrot</span>' : ''}
                        </div>
                        <div class="usage-bar" aria-hidden="true"><div class="usage-bar-fill" style="inline-size:${pct}%"></div></div>
                      </div>
                      <div class="usage-app-mins">
                        <div>${mins}m</div>
                        ${app.isBrainrot ? '<div class="usage-app-sub">distracting</div>' : '<div class="usage-app-sub">neutral</div>'}
                      </div>
                    </div>`;
                  })
                  .join('')}
              </div>`
            : `<p class="small muted">No app foreground activity recorded yet today.</p>`;

          return `<div class="split-row">
            <div>
              <h2 id="real-usage-title" style="font-size:var(--text-xl)">Real Screen-Time &amp; Brainrot Apps</h2>
              <p class="small muted">${
                u.granted
                  ? 'Measured directly on this device via Digital Wellbeing Usage Access.'
                  : androidInfo.isAndroid
                    ? 'Grant Usage Access to replace manual estimates with real screen-time minutes, pickups, and distracting-app detection.'
                    : 'Connect the Android 16 app to read real on-device app minutes, pickups, and distracting short-form video time.'
              }</p>
            </div>
            <div class="cluster">
              ${
                androidInfo.isAndroid
                  ? `<button type="button" class="btn btn-secondary btn-sm" data-refresh-usage>Refresh Usage</button>`
                  : ''
              }
              <button type="button" class="btn ${u.granted ? 'btn-ghost' : 'btn-primary'} btn-sm" data-pillar="detox" data-usage-grant-btn>
                ${u.granted ? 'Manage Access' : androidInfo.isAndroid ? 'Grant Usage Access' : 'Setup Guide'}
              </button>
            </div>
          </div>
          ${
            u.granted
              ? `<div class="telemetry-grid">
                  <div class="telemetry-cell">
                    <span class="telemetry-val">${u.todayScreenMins}m</span>
                    <span class="telemetry-key">Today vs ${u.yesterdayScreenMins}m yday (${deltaScreen > 0 ? `+${deltaScreen}` : deltaScreen}m)</span>
                  </div>
                  <div class="telemetry-cell">
                    <span class="telemetry-val">${u.todayBrainrotMins}m</span>
                    <span class="telemetry-key">Brainrot apps (${deltaBrain > 0 ? `+${deltaBrain}` : deltaBrain}m)</span>
                  </div>
                  <div class="telemetry-cell">
                    <span class="telemetry-val">${esc(u.pickupsToday)}</span>
                    <span class="telemetry-key">Phone pickups today</span>
                  </div>
                </div>
                ${appsHtml}`
              : `<div class="row-item">
                  <span class="small muted">${androidInfo.isAndroid ? 'Permission not enabled yet — tap Grant Usage Access above.' : 'Manual tracking stays active on web; real app breakdown unlocks on Android 16.'}</span>
                  <span class="native-status-pill" data-granted="false">${androidInfo.isAndroid ? 'Permission needed' : 'Android feature'}</span>
                </div>`
          }`;
        })()}
      </section>

      <!-- 90s Urge Surf + Boundaries Checklist -->
      <div class="grid grid-2">
        <section class="urge-surf-box" aria-labelledby="surf-title">
          <span class="badge" data-pillar="detox">90-Second Protocol</span>
          <h2 id="surf-title" style="font-size:var(--text-xl)">Urge Surf Timer</h2>
          <div class="urge-timer" data-surf-timer aria-live="off">${formatMmSs(surfSecLeft)}</div>
          <p class="small" style="max-inline-size:36ch" data-surf-guide>${surfActive || surfSecLeft === 0 ? surfGuidance(surfSecLeft) : 'Most impulses fade within 90 seconds if you simply ride them without scrolling.'}</p>
          <div class="progress-track" data-pillar="detox" style="max-inline-size:280px;background:color-mix(in oklab, var(--color-detox) 18%, transparent)">
            <div class="progress-fill" data-surf-bar style="inline-size:${Math.round(((90 - surfSecLeft) / 90) * 100)}%"></div>
          </div>
          <div class="cluster" style="justify-content:center">
            <button type="button" class="btn btn-primary" data-pillar="detox" data-surf-start>${surfActive ? 'Pause Wave' : 'Start 90s Urge Surf'}</button>
            <button type="button" class="btn btn-secondary" data-surf-reset ${surfSecLeft === 90 && !surfActive ? 'hidden' : ''}>Reset</button>
          </div>
        </section>

        <section class="card stack" data-pillar="detox" aria-labelledby="boundaries-title">
          <div class="split-row">
            <h2 id="boundaries-title" style="font-size:var(--text-xl)">Smartphone Boundaries</h2>
            <span class="badge" data-pillar="detox" data-bound-count>${boundaryDone.size}/${BOUNDARIES.length}</span>
          </div>
          <p class="small muted">Gentle physical friction beats pure willpower every time.</p>
          <div class="stack-sm">
            ${BOUNDARIES.map(
              (b) => `<label class="check-row" data-pillar="detox">
                <input type="checkbox" data-boundary-id="${b.id}" ${boundaryDone.has(b.id) ? 'checked' : ''}>
                <span class="check-label small">${esc(b.label)}</span>
              </label>`
            ).join('')}
          </div>
        </section>
      </div>

      <!-- Reality Check Decoder -->
      <section class="section" aria-labelledby="decoder-title">
        <div class="section-head">
          <div>
            <h2 id="decoder-title">Internet False Effect — Reality Check</h2>
            <p class="small muted">Paste any loud claim, reel caption, or hustle headline to strip away the illusion calmly.</p>
          </div>
        </div>

        <article class="card stack" data-pillar="detox">
          <form class="stack" data-decoder-form>
            <div class="field">
              <label class="field-label" for="claim-input">Paste a claim or headline</label>
              <textarea id="claim-input" class="textarea" rows="3" maxlength="600" placeholder="e.g., “Made $1M at 19 working 2 hrs/day — grab my $997 formula before midnight!”">${esc(lastClaimText)}</textarea>
            </div>
            <div class="cluster">
              <button type="submit" class="btn btn-primary" data-pillar="detox">${ICONS.shield}<span>Check Reality</span></button>
              <span class="xs muted">Try an example:</span>
              ${QUICK_EXAMPLES.map(
                (ex, i) => `<button type="button" class="chip" data-example-idx="${i}">Example ${i + 1}</button>`
              ).join('')}
            </div>
          </form>
          <div data-decoder-output>${renderAnalysisHtml()}</div>
        </article>

        <div class="grid grid-2">
          ${REALITY_TRAPS.map(
            (trap) => `<article class="reality-card" data-pillar="detox">
              <div class="cluster">${trap.tags.map((t) => `<span class="badge" data-pillar="warm">${esc(t)}</span>`).join('')}</div>
              <blockquote class="reality-claim">${esc(trap.claim)}</blockquote>
              <p class="reality-truth">${esc(trap.truth)}</p>
              <div class="reality-action">${ICONS.shield}<span>${esc(trap.action)}</span></div>
            </article>`
          ).join('')}
        </div>
      </section>

      <!-- Offline Replacement Deck -->
      <section class="section" aria-labelledby="deck-title">
        <div class="section-head">
          <div>
            <h2 id="deck-title">Offline Replacement Deck</h2>
            <p class="small muted">Swap a doomscroll urge for something real, tactile, and restorative.</p>
          </div>
          <div class="cluster">
            <div class="chip-group" role="group" aria-label="Filter offline activity duration">
              ${['all', '5', '15', '30']
                .map(
                  (f) => `<button type="button" class="chip" data-pillar="detox" data-deck-filter="${f}" aria-pressed="${deckFilter === f}">${f === 'all' ? 'All' : `${f} min`}</button>`
                )
                .join('')}
            </div>
            <button type="button" class="btn btn-secondary btn-sm" data-deck-shuffle>${ICONS.shuffle}<span>Shuffle</span></button>
          </div>
        </div>
        <div class="grid grid-3" data-deck-grid>${renderDeckCardsHtml()}</div>
      </section>
    </div>`;

    bindEvents();
  }

  function bindEvents() {
    container.querySelectorAll('[data-usage-btn], [data-usage-grant-btn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (bridge.isAndroid()) {
          bridge.openUsageSettings();
        } else {
          openUsageGuideModal();
        }
      });
    });

    container.querySelector('[data-refresh-usage]')?.addEventListener('click', () => {
      const snap = bridge.getUsageStats();
      if (store.setAndroidUsage) store.setAndroidUsage(snap);
      bridge.triggerHaptic('light');
      ctx.toast(
        snap.granted ? 'Usage stats refreshed' : 'Usage Access not enabled yet',
        snap.granted ? `${snap.todayScreenMins}m today · ${snap.todayBrainrotMins}m distracting` : 'Tap Grant Usage Access to turn on live tracking.',
        snap.granted ? 'detox' : 'warm'
      );
      paint();
    });

    container.querySelector('[data-surf-start]')?.addEventListener('click', toggleSurf);
    container.querySelector('[data-surf-reset]')?.addEventListener('click', () => {
      stopSurfTimer(true);
      updateSurfUi();
    });

    container.querySelectorAll('[data-boundary-id]').forEach((input) => {
      input.addEventListener('change', () => {
        store.toggleChecklistItem('boundaries', input.dataset.boundaryId);
        bridge.triggerHaptic('light');
        const cnt = (store.getTodayMetrics().checklists?.boundaries || []).length;
        const badge = container.querySelector('[data-bound-count]');
        if (badge) badge.textContent = `${cnt}/${BOUNDARIES.length}`;
      });
    });

    const form = container.querySelector('[data-decoder-form]');
    const input = container.querySelector('#claim-input');
    const out = container.querySelector('[data-decoder-output]');

    const runDecoder = () => {
      lastClaimText = input?.value.trim() || '';
      if (!lastClaimText) {
        ctx.toast('Paste a claim first', 'Add any headline or reel caption to check it.', 'warm');
        return;
      }
      lastAnalysis = analyzeClaim(lastClaimText);
      if (out) {
        out.innerHTML = renderAnalysisHtml();
        bindDecoderResultActions(out);
      }
      bridge.triggerHaptic('light');
    };

    const bindDecoderResultActions = (scope) => {
      scope.querySelector('[data-decoder-detox]')?.addEventListener('click', () => {
        island.startActivity('detox', { label: 'Reality Check Reset', targetSec: 15 * 60 });
        island.expand('detox');
      });
      scope.querySelector('[data-decoder-save]')?.addEventListener('click', () => {
        if (!lastAnalysis) return;
        const tags = lastAnalysis.matches.map((m) => m.label).join(', ') || 'Reality check';
        const res = store.addNote({
          title: lastClaimText.slice(0, 72) + (lastClaimText.length > 72 ? '…' : ''),
          source: 'Reality Check Decoder',
          sourceType: 'life',
          tag: 'anti-hype',
          takeaway: `${lastAnalysis.summary} Next step: ${lastAnalysis.offlineStep} (${tags})`,
        });
        if (res.ok) {
          island.pulseToast('Saved to Knowledge', 'Kept for future calm reference.', 'know');
        }
      });
    };

    form?.addEventListener('submit', (e) => {
      e.preventDefault();
      runDecoder();
    });

    container.querySelectorAll('[data-example-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ex = QUICK_EXAMPLES[Number(btn.dataset.exampleIdx)] || '';
        if (input) input.value = ex;
        runDecoder();
      });
    });

    if (out && lastAnalysis) bindDecoderResultActions(out);

    const bindDeckDone = () => {
      container.querySelectorAll('[data-deck-done]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const item = OFFLINE_DECK.find((x) => x.id === btn.dataset.deckDone);
          if (!item) return;
          store.incrementToday('brainrotUrgesSurfed', 1);
          store.incrementToday('phoneFreeHrs', Number((item.mins / 60).toFixed(2)));
          bridge.triggerHaptic('success');
          island.pulseToast(`+${item.mins}m offline win`, item.title, 'detox');

          // Swap completed card smoothly for a fresh unshown one
          const pool = (deckFilter === 'all' ? OFFLINE_DECK : OFFLINE_DECK.filter((a) => a.mins === Number(deckFilter)))
            .filter((x) => !visibleDeck.some((v) => v.id === x.id));
          if (pool.length > 0) {
            const replacement = pool[Math.floor(Math.random() * pool.length)];
            visibleDeck = visibleDeck.map((v) => (v.id === item.id ? replacement : v));
          } else {
            pickDeck(deckFilter);
          }
          const grid = container.querySelector('[data-deck-grid]');
          if (grid) {
            grid.innerHTML = renderDeckCardsHtml();
            bindDeckDone();
          }
        });
      });
    };
    bindDeckDone();

    container.querySelectorAll('[data-deck-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        deckFilter = btn.dataset.deckFilter;
        pickDeck(deckFilter);
        container.querySelectorAll('[data-deck-filter]').forEach((b) =>
          b.setAttribute('aria-pressed', String(b === btn))
        );
        const grid = container.querySelector('[data-deck-grid]');
        if (grid) {
          grid.innerHTML = renderDeckCardsHtml();
          bindDeckDone();
        }
      });
    });

    container.querySelector('[data-deck-shuffle]')?.addEventListener('click', () => {
      pickDeck(deckFilter);
      const grid = container.querySelector('[data-deck-grid]');
      if (grid) {
        grid.innerHTML = renderDeckCardsHtml();
        bindDeckDone();
      }
      bridge.triggerHaptic('light');
    });
  }

  paint();

  unsubStore = store.subscribe((_s, reason) => {
    const active = document.activeElement;
    if (active && active.id === 'claim-input') return;
    if (reason === 'reset' || reason === 'import' || reason === 'usage') {
      paint();
      return;
    }
    const today = store.getTodayMetrics();
    const freeEl = container.querySelector('[data-free-val]');
    const surfEl = container.querySelector('[data-surfed-val]');
    if (freeEl) freeEl.textContent = `${Number(today.phoneFreeHrs).toFixed(1)}h`;
    if (surfEl) surfEl.textContent = String(today.brainrotUrgesSurfed);
  });

  const unsubUsage = bridge.onUsageStats ? bridge.onUsageStats(() => {
    const active = document.activeElement;
    if (active && active.id === 'claim-input') return;
    paint();
  }) : null;
  const unsubPerm = bridge.onPermissionState ? bridge.onPermissionState(() => {
    const active = document.activeElement;
    if (active && active.id === 'claim-input') return;
    paint();
  }) : null;

  return () => {
    stopSurfTimer(false);
    if (unsubStore) unsubStore();
    if (unsubUsage) unsubUsage();
    if (unsubPerm) unsubPerm();
  };
}
