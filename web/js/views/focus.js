/**
 * Stead — Focus View (Skills & Deep Study Studio)
 * Anti-overwhelm rule: max 3 active skills, interactive milestones,
 * session configurator synced with ambient soundscapes and Phone-Away Dual Atomic Island.
 */

const PILLAR_BY_HEX = {
  '#1f6f63': 'mind',
  '#c85a32': 'move',
  '#2e456b': 'know',
  '#4e5673': 'sleep',
  '#b87a19': 'warm',
  '#3f6a3b': 'detox',
};

const SKILL_COLOR_OPTIONS = [
  { key: 'mind', label: 'Eucalyptus', hex: '#1F6F63' },
  { key: 'know', label: 'Slate Ink', hex: '#2E456B' },
  { key: 'move', label: 'Terracotta', hex: '#C85A32' },
  { key: 'detox', label: 'Olive', hex: '#3F6A3B' },
  { key: 'sleep', label: 'Dusk Slate', hex: '#4E5673' },
  { key: 'warm', label: 'Amber', hex: '#B87A19' },
];

const DURATION_PRESETS = [15, 25, 45, 60, 90];

const SOUND_OPTIONS = [
  { id: 'none', label: 'Silence' },
  { id: 'brownNoise', label: 'Brown Noise' },
  { id: 'softRain', label: 'Soft Rain' },
  { id: 'forestWind', label: 'Forest Wind' },
];

const ICONS = {
  plus: '<svg viewBox="0 0 24 24" width="17" height="17" style="flex-shrink:0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  play: '<svg viewBox="0 0 24 24" width="17" height="17" style="flex-shrink:0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="6,4 20,12 6,20"/></svg>',
  edit: '<svg viewBox="0 0 24 24" width="17" height="17" style="flex-shrink:0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
  archive: '<svg viewBox="0 0 24 24" width="17" height="17" style="flex-shrink:0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8M10 12h4"/></svg>',
  sound: '<svg viewBox="0 0 24 24" width="16" height="16" style="flex-shrink:0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
};

function defaultEsc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function pillarFromColor(hex) {
  return PILLAR_BY_HEX[String(hex || '').toLowerCase()] || 'mind';
}

function formatDurationShort(sec) {
  const mins = Math.max(1, Math.round((Number(sec) || 0) / 60));
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

function formatRelTime(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const diffMin = Math.round((Date.now() - d.getTime()) / 60000);
  if (diffMin < 2) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const hrs = Math.round(diffMin / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function render(container, ctx) {
  const esc = ctx.escapeHtml || defaultEsc;
  const { store, island, audio, charts, bridge } = ctx;

  let selectedDuration = 45;
  let selectedSkillId = store.getActiveSkills()[0]?.id || '';
  let selectedSound = audio.getActiveSound() || 'none';
  let phoneAway = true;
  let unsubStore = null;
  let unsubAudio = null;

  function openSkillModal(existing = null) {
    const isEdit = Boolean(existing);
    const currentColor = existing?.color || '#1F6F63';
    const html = `<form class="stack" id="skill-modal-form">
      <div class="field">
        <label class="field-label" for="sk-name">Skill or practice name</label>
        <input id="sk-name" class="input" type="text" maxlength="64" required value="${esc(existing?.name || '')}" placeholder="e.g., Clear Technical Writing">
      </div>
      <div class="grid grid-2">
        <div class="field">
          <label class="field-label" for="sk-cat">Category</label>
          <input id="sk-cat" class="input" type="text" maxlength="36" value="${esc(existing?.category || 'Deep Craft')}" placeholder="Deep Craft">
        </div>
        <div class="field">
          <label class="field-label" for="sk-hours">Target hours</label>
          <input id="sk-hours" class="input mono" type="number" min="1" max="500" step="1" required value="${esc(existing?.targetHrs || 30)}">
        </div>
      </div>
      <div class="field">
        <span class="field-label">Calm color accent</span>
        <div class="chip-group" role="group" aria-label="Skill color">
          ${SKILL_COLOR_OPTIONS.map(
            (c) => `<button type="button" class="chip" data-pillar="${c.key}" data-color-pick="${c.hex}" aria-pressed="${currentColor.toLowerCase() === c.hex.toLowerCase()}"><span class="dot" data-pillar="${c.key}"></span>${c.label}</button>`
          ).join('')}
        </div>
        <input type="hidden" id="sk-color" value="${esc(currentColor)}">
      </div>
      ${isEdit ? '' : `<div class="field">
        <label class="field-label" for="sk-milestone">First small milestone (optional)</label>
        <input id="sk-milestone" class="input" type="text" maxlength="160" placeholder="e.g., Read chapter 1 and summarize 3 ideas">
      </div>`}
      <div class="modal-footer" style="padding:var(--space-4) 0 0;border-block-start:1px solid var(--hairline)">
        <button type="button" class="btn btn-secondary" data-modal-cancel>Cancel</button>
        <button type="submit" class="btn btn-primary" data-pillar="mind">${isEdit ? 'Save Changes' : 'Add Active Skill'}</button>
      </div>
    </form>`;

    const modal = ctx.openModal({
      title: isEdit ? 'Edit Skill' : 'Add Active Skill',
      content: html,
      ariaLabel: isEdit ? 'Edit skill' : 'Add active skill',
    });

    const form = modal.body.querySelector('#skill-modal-form');
    const colorInput = modal.body.querySelector('#sk-color');
    modal.body.querySelectorAll('[data-color-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        colorInput.value = btn.dataset.colorPick;
        modal.body.querySelectorAll('[data-color-pick]').forEach((b) =>
          b.setAttribute('aria-pressed', String(b === btn))
        );
      });
    });
    modal.body.querySelector('[data-modal-cancel]')?.addEventListener('click', () => modal.close());

    form?.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = modal.body.querySelector('#sk-name')?.value.trim() || '';
      const category = modal.body.querySelector('#sk-cat')?.value.trim() || 'Deep Craft';
      const targetHrs = Number(modal.body.querySelector('#sk-hours')?.value) || 25;
      const color = colorInput.value || '#1F6F63';
      if (!name) return;

      if (isEdit) {
        store.updateSkill(existing.id, { name, category, targetHrs, color });
        ctx.toast('Skill updated', name, pillarFromColor(color));
        modal.close();
      } else {
        const msText = modal.body.querySelector('#sk-milestone')?.value.trim() || '';
        const res = store.addSkill({
          name,
          category,
          targetHrs,
          color,
          milestones: msText ? [{ text: msText, done: false }] : [],
        });
        if (!res.ok) {
          ctx.toast('Keep focus calm', res.error, 'warm');
          return;
        }
        selectedSkillId = res.skill.id;
        bridge.triggerHaptic('success');
        ctx.toast('Skill added', `${name} (${store.getActiveSkills().length}/${store.MAX_ACTIVE_SKILLS})`, pillarFromColor(color));
        modal.close();
      }
    });
  }

  function confirmDeleteSkill(skill) {
    const modal = ctx.openModal({
      title: 'Delete archived skill?',
      compact: true,
      content: `<p class="small muted">Remove <strong>${esc(skill.name)}</strong> permanently from your device? Past daily study minutes stay intact.</p>
        <div class="modal-footer" style="padding:var(--space-4) 0 0;border-block-start:1px solid var(--hairline)">
          <button type="button" class="btn btn-secondary" data-modal-cancel>Keep</button>
          <button type="button" class="btn btn-danger" data-confirm-del>Delete</button>
        </div>`,
    });
    modal.body.querySelector('[data-modal-cancel]')?.addEventListener('click', () => modal.close());
    modal.body.querySelector('[data-confirm-del]')?.addEventListener('click', () => {
      store.deleteSkill(skill.id);
      ctx.toast('Skill removed', skill.name, 'warm');
      modal.close();
    });
  }

  function paint() {
    const state = store.getState();
    const activeSkills = store.getActiveSkills();
    const archivedSkills = state.skills.filter((s) => s.archived);
    if (selectedSkillId && !activeSkills.some((s) => s.id === selectedSkillId)) {
      selectedSkillId = activeSkills[0]?.id || '';
    }

    const canAdd = activeSkills.length < store.MAX_ACTIVE_SKILLS;
    const keys7 = store.getLastNDaysKeys(7);
    const labels7 = keys7.map((k) => {
      const dt = new Date(`${k}T12:00:00`);
      return dt.toLocaleDateString(undefined, { weekday: 'short' });
    });
    const studyArr = keys7.map((k) => store.getDay(k).studyMins || 0);
    const scrollArr = keys7.map((k) => store.getDay(k).phoneScreenMins || 0);

    const studySessions = state.sessions.filter((s) => s.type === 'study').slice(0, 6);

    const skillCardsHtml = activeSkills.length
      ? activeSkills
          .map((sk) => {
            const pKey = pillarFromColor(sk.color);
            const hrsLogged = sk.loggedMins / 60;
            const pct = Math.min(100, Math.round((hrsLogged / Math.max(1, sk.targetHrs)) * 100));
            const msList = sk.milestones.length
              ? sk.milestones
                  .map(
                    (ms) => `<label class="check-row" data-pillar="${pKey}">
                      <input type="checkbox" data-ms-skill="${esc(sk.id)}" data-ms-id="${esc(ms.id)}" ${ms.done ? 'checked' : ''}>
                      <span class="check-label small">${esc(ms.text)}</span>
                    </label>`
                  )
                  .join('')
              : `<p class="xs muted">Add a gentle milestone to keep your next session obvious.</p>`;

            return `<article class="skill-card" data-pillar="${pKey}">
              <div class="split-row" style="align-items:flex-start;flex-wrap:nowrap;gap:8px">
                <div class="stack-sm" style="gap:4px;min-inline-size:0;flex:1">
                  <span class="badge" data-pillar="${pKey}" style="align-self:flex-start">${esc(sk.category)}</span>
                  <h3 style="font-family:var(--font-display);font-weight:500">${esc(sk.name)}</h3>
                </div>
                <div class="cluster" style="gap:2px;flex-shrink:0;flex-wrap:nowrap">
                  <button type="button" class="btn btn-ghost btn-icon btn-sm" data-edit-skill="${esc(sk.id)}" aria-label="Edit ${esc(sk.name)}">${ICONS.edit}</button>
                  <button type="button" class="btn btn-ghost btn-icon btn-sm" data-archive-skill="${esc(sk.id)}" aria-label="Archive ${esc(sk.name)}">${ICONS.archive}</button>
                </div>
              </div>

              <div class="stack-sm" style="gap:6px">
                <div class="split-row">
                  <span class="skill-hours">${hrsLogged.toFixed(1)}h / ${esc(sk.targetHrs)}h</span>
                  <span class="skill-hours" style="font-weight:700">${pct}%</span>
                </div>
                <div class="progress-track" data-pillar="${pKey}">
                  <div class="progress-fill" style="inline-size:${pct}%"></div>
                </div>
              </div>

              <div class="stack-sm" style="gap:2px">
                ${msList}
              </div>

              <form class="cluster" data-add-ms-form="${esc(sk.id)}" style="flex-wrap:nowrap">
                <label for="ms-in-${esc(sk.id)}" class="visually-hidden">Add milestone for ${esc(sk.name)}</label>
                <input id="ms-in-${esc(sk.id)}" class="input" type="text" maxlength="160" placeholder="Add milestone…" style="min-block-size:40px">
                <button type="submit" class="btn btn-secondary btn-sm shrink-0" aria-label="Save milestone for ${esc(sk.name)}">Add</button>
              </form>

              <button type="button" class="btn btn-primary w-full" data-launch-skill="${esc(sk.id)}" style="margin-block-start:auto">
                ${ICONS.play}<span>Launch Study Island</span>
              </button>
            </article>`;
          })
          .join('')
      : `<div class="empty-state" style="grid-column:1/-1">
          <h3>Room for one calm focus</h3>
          <p class="small">Choose up to 3 real skills you care about. No endless backlog.</p>
          <button type="button" class="btn btn-primary" data-open-add-skill>${ICONS.plus}<span>Add First Skill</span></button>
        </div>`;

    const archivedSection = archivedSkills.length
      ? `<section class="card stack" aria-labelledby="archived-title">
          <div class="section-head">
            <h3 id="archived-title">Archived Skills</h3>
            <span class="xs muted">Swap back in whenever a slot opens</span>
          </div>
          <div class="list-divided">
            ${archivedSkills
              .map(
                (sk) => `<div class="row-item">
                  <div>
                    <div class="small" style="font-weight:600">${esc(sk.name)}</div>
                    <div class="xs muted">${(sk.loggedMins / 60).toFixed(1)}h logged · ${esc(sk.category)}</div>
                  </div>
                  <div class="cluster">
                    <button type="button" class="btn btn-secondary btn-sm" data-restore-skill="${esc(sk.id)}">Restore</button>
                    <button type="button" class="btn btn-danger btn-sm" data-delete-skill="${esc(sk.id)}">Delete</button>
                  </div>
                </div>`
              )
              .join('')}
          </div>
        </section>`
      : '';

    container.innerHTML = `<div class="view-stack view-enter">
      <header class="view-header">
        <div class="view-header-copy">
          <span class="eyebrow">Anti-Overwhelm Studio</span>
          <h1 tabindex="-1">Skills &amp; Deep Study</h1>
          <p class="lede">Master up to three real skills at a time. Quiet hours outlast frantic hustle.</p>
        </div>
        <div class="view-header-actions">
          <span class="badge" data-pillar="mind">${activeSkills.length} / ${store.MAX_ACTIVE_SKILLS} Active Slots</span>
          <button type="button" class="btn btn-primary" data-pillar="mind" data-open-add-skill ${canAdd ? '' : 'aria-disabled="true"'}>
            ${ICONS.plus}<span>Add Skill</span>
          </button>
        </div>
      </header>

      <!-- Active Skills Grid (Max 3) -->
      <section class="section" aria-label="Active skills">
        <div class="grid grid-3">${skillCardsHtml}</div>
        ${!canAdd ? `<p class="xs muted">All 3 focus slots are full — by design. Archive one skill before starting a new one so depth stays protected.</p>` : ''}
      </section>

      <!-- Study Session Configurator -->
      <section class="card stack-lg" data-pillar="mind" aria-labelledby="config-title">
        <div class="split-row">
          <div>
            <h2 id="config-title">Deep Study Session</h2>
            <p class="small muted">Pair focused blocks with gentle soundscapes and an optional dual-capsule Phone-Away shield.</p>
          </div>
          <span class="badge" data-pillar="detox" ${phoneAway ? '' : 'hidden'} data-dual-badge>Dual Atomic Island Ready</span>
        </div>

        <div class="grid grid-2">
          <div class="field">
            <label class="field-label" for="session-subject">What are you practicing?</label>
            <select id="session-subject" class="select">
              ${activeSkills.map((sk) => `<option value="${esc(sk.id)}" ${sk.id === selectedSkillId ? 'selected' : ''}>${esc(sk.name)}</option>`).join('')}
              <option value="" ${selectedSkillId === '' ? 'selected' : ''}>Unassigned Deep Reading / Study</option>
            </select>
          </div>

          <div class="field">
            <span class="field-label">Duration preset</span>
            <div class="preset-row" role="group" aria-label="Study duration">
              ${DURATION_PRESETS.map(
                (m) => `<button type="button" class="chip" data-duration="${m}" aria-pressed="${selectedDuration === m}">${m} min</button>`
              ).join('')}
            </div>
          </div>
        </div>

        <div class="grid grid-2">
          <div class="field">
            <span class="field-label"><span class="field-label-text">${ICONS.sound}<span>Ambient soundscape</span></span></span>
            <div class="chip-group" role="group" aria-label="Ambient sound">
              ${SOUND_OPTIONS.map(
                (s) => `<button type="button" class="chip" data-sound="${s.id}" aria-pressed="${selectedSound === s.id}">${s.label}</button>`
              ).join('')}
            </div>
            <label class="field-label xs muted" for="focus-vol" style="margin-block-start:4px">
              <span>Sound volume</span>
              <span class="mono" data-vol-pct>${Math.round(audio.getVolume() * 100)}%</span>
            </label>
            <input id="focus-vol" class="range" type="range" min="0" max="100" step="5" value="${Math.round(audio.getVolume() * 100)}" data-pillar="mind">
          </div>

          <div class="stack" style="justify-content:space-between">
            <label class="switch-row" data-pillar="detox">
              <span class="switch-copy">
                <span class="small" style="font-weight:600">Phone-Away Dual Shield</span>
                <span class="xs muted">Starts a paired Detox bubble right beside your study pill in the Atomic Island.</span>
              </span>
              <input type="checkbox" class="switch" id="toggle-phone-away" ${phoneAway ? 'checked' : ''}>
            </label>

            <div class="cluster">
              <button type="button" class="btn btn-primary grow" data-start-session>${ICONS.play}<span>Begin ${selectedDuration}m Study Session</span></button>
              <button type="button" class="btn btn-secondary" data-manual-log>Log Offline Minutes</button>
            </div>
          </div>
        </div>
      </section>

      <!-- Weekly Chart + Recent Sessions -->
      <div class="grid grid-asymmetric">
        <section class="card stack" aria-labelledby="weekly-focus-title">
          <div class="section-head">
            <div>
              <h2 id="weekly-focus-title">Deep Study vs. Screen Time</h2>
              <p class="small muted">Reclaiming even 30 minutes from feeds reshapes your week.</p>
            </div>
          </div>
          <div class="chart-frame">
            ${charts.renderWeeklyBars(labels7, studyArr, scrollArr, {
              labelA: 'Deep Study',
              labelB: 'Screen Time',
              colorA: 'var(--color-mind)',
              colorB: 'var(--color-move)',
              unit: 'm',
              height: 230,
              target: state.profile.dailyGoals.studyMins,
              ariaLabel: 'Weekly comparison of deep study minutes and phone screen time minutes',
            })}
          </div>
        </section>

        <section class="card stack" aria-labelledby="recent-study-title">
          <h2 id="recent-study-title">Recent Study Logs</h2>
          ${studySessions.length
            ? `<div class="list-divided">${studySessions
                .map(
                  (ses) => `<div class="row-item">
                    <div class="grow">
                      <div class="small" style="font-weight:600">${esc(ses.label)}</div>
                      <div class="xs muted">${formatRelTime(ses.timestamp)}${ses.meta?.phoneAway ? ' · Phone away' : ''}</div>
                    </div>
                    <span class="badge" data-pillar="mind">${formatDurationShort(ses.durationSec)}</span>
                  </div>`
                )
                .join('')}</div>`
            : `<p class="small muted">Completed study sessions will appear here cleanly.</p>`}
        </section>
      </div>

      ${archivedSection}
    </div>`;

    bindEvents();
  }

  function startConfiguredStudy(overrideSkill = null) {
    const activeSkills = store.getActiveSkills();
    const skill = overrideSkill || activeSkills.find((s) => s.id === selectedSkillId) || null;
    const label = skill ? skill.name : 'Deep Study';
    const targetSec = selectedDuration * 60;

    if (selectedSound !== 'none') {
      audio.setEnabled(true);
      audio.playSoundscape(selectedSound);
    } else {
      audio.stopSoundscape();
    }

    island.startActivity('study', {
      label,
      skillId: skill ? skill.id : null,
      targetSec,
      ambient: selectedSound,
      phoneAway,
    });
    island.expand('study');
    bridge.triggerHaptic('medium');
    ctx.toast(
      phoneAway ? 'Dual Island Active' : 'Deep Study started',
      phoneAway ? `${label} paired with Phone-Away Shield` : `${selectedDuration}m quiet block`,
      'mind'
    );
  }

  function openManualLogModal() {
    const activeSkills = store.getActiveSkills();
    const modal = ctx.openModal({
      title: 'Log Offline Study',
      compact: true,
      content: `<form class="stack" id="manual-study-form">
        <div class="field">
          <label class="field-label" for="ms-skill-sel">Skill or topic</label>
          <select id="ms-skill-sel" class="select">
            ${activeSkills.map((sk) => `<option value="${esc(sk.id)}">${esc(sk.name)}</option>`).join('')}
            <option value="">General Reading / Practice</option>
          </select>
        </div>
        <div class="field">
          <label class="field-label" for="ms-mins">Minutes completed</label>
          <input id="ms-mins" class="input mono" type="number" min="1" max="480" value="30" required>
        </div>
        <label class="check-row" data-pillar="detox">
          <input type="checkbox" id="ms-phone-away" checked>
          <span class="check-label small">Kept my phone away the whole time</span>
        </label>
        <div class="modal-footer" style="padding:var(--space-4) 0 0;border-block-start:1px solid var(--hairline)">
          <button type="button" class="btn btn-secondary" data-modal-cancel>Cancel</button>
          <button type="submit" class="btn btn-primary" data-pillar="mind">Save Session</button>
        </div>
      </form>`,
    });
    modal.body.querySelector('[data-modal-cancel]')?.addEventListener('click', () => modal.close());
    modal.body.querySelector('#manual-study-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const sId = modal.body.querySelector('#ms-skill-sel')?.value || '';
      const mins = Math.max(1, Math.min(480, Number(modal.body.querySelector('#ms-mins')?.value) || 0));
      const away = Boolean(modal.body.querySelector('#ms-phone-away')?.checked);
      const sk = store.getActiveSkills().find((s) => s.id === sId);
      store.logSession({
        type: 'study',
        label: sk ? sk.name : 'Offline Deep Study',
        durationSec: mins * 60,
        meta: { skillId: sk ? sk.id : null, phoneAway: away, manual: true },
      });
      bridge.triggerHaptic('success');
      island.pulseToast(`+${mins}m deep study`, sk ? sk.name : 'Quietly logged.', 'mind');
      modal.close();
    });
  }

  function bindEvents() {
    container.querySelectorAll('[data-open-add-skill]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (store.getActiveSkills().length >= store.MAX_ACTIVE_SKILLS) {
          ctx.toast('3 slots full by design', 'Archive one skill to keep focus calm and uncluttered.', 'warm');
          return;
        }
        openSkillModal(null);
      });
    });

    container.querySelectorAll('[data-edit-skill]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sk = store.getState().skills.find((s) => s.id === btn.dataset.editSkill);
        if (sk) openSkillModal(sk);
      });
    });

    container.querySelectorAll('[data-archive-skill]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sk = store.getState().skills.find((s) => s.id === btn.dataset.archiveSkill);
        if (sk) {
          store.archiveSkill(sk.id);
          ctx.toast('Skill archived', `${sk.name} moved out of your 3 active slots.`, 'warm');
        }
      });
    });

    container.querySelectorAll('[data-restore-skill]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = store.restoreSkill(btn.dataset.restoreSkill);
        if (!res.ok) ctx.toast('Slot limit reached', res.error, 'warm');
        else ctx.toast('Skill restored', res.skill.name, 'mind');
      });
    });

    container.querySelectorAll('[data-delete-skill]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sk = store.getState().skills.find((s) => s.id === btn.dataset.deleteSkill);
        if (sk) confirmDeleteSkill(sk);
      });
    });

    container.querySelectorAll('[data-ms-skill]').forEach((input) => {
      input.addEventListener('change', () => {
        store.toggleMilestone(input.dataset.msSkill, input.dataset.msId);
        bridge.triggerHaptic('light');
      });
    });

    container.querySelectorAll('[data-add-ms-form]').forEach((form) => {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const skId = form.dataset.addMsForm;
        const input = form.querySelector('input');
        const txt = input?.value.trim() || '';
        if (!txt) return;
        store.addMilestone(skId, txt);
        bridge.triggerHaptic('light');
      });
    });

    container.querySelectorAll('[data-launch-skill]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sk = store.getActiveSkills().find((s) => s.id === btn.dataset.launchSkill);
        if (sk) {
          selectedSkillId = sk.id;
          startConfiguredStudy(sk);
        }
      });
    });

    container.querySelector('#session-subject')?.addEventListener('change', (e) => {
      selectedSkillId = e.target.value;
    });

    container.querySelectorAll('[data-duration]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedDuration = Number(btn.dataset.duration);
        container.querySelectorAll('[data-duration]').forEach((b) =>
          b.setAttribute('aria-pressed', String(b === btn))
        );
        const startSpan = container.querySelector('[data-start-session] span');
        if (startSpan) startSpan.textContent = `Begin ${selectedDuration}m Study Session`;
      });
    });

    container.querySelectorAll('[data-sound]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedSound = btn.dataset.sound;
        audio.setEnabled(true);
        audio.playSoundscape(selectedSound);
        container.querySelectorAll('[data-sound]').forEach((b) =>
          b.setAttribute('aria-pressed', String(b === btn))
        );
      });
    });

    container.querySelector('#focus-vol')?.addEventListener('input', (e) => {
      const pct = Number(e.target.value);
      audio.setVolume(pct / 100);
      store.updateProfile({ soundVolume: pct / 100 });
      const lbl = container.querySelector('[data-vol-pct]');
      if (lbl) lbl.textContent = `${pct}%`;
    });

    container.querySelector('#toggle-phone-away')?.addEventListener('change', (e) => {
      phoneAway = e.target.checked;
      const badge = container.querySelector('[data-dual-badge]');
      if (badge) badge.hidden = !phoneAway;
    });

    container.querySelector('[data-start-session]')?.addEventListener('click', () => startConfiguredStudy());
    container.querySelector('[data-manual-log]')?.addEventListener('click', () => openManualLogModal());
  }

  paint();

  unsubStore = store.subscribe((_s, reason) => {
    const active = document.activeElement;
    if (active && active.closest('form[data-add-ms-form]')) return;
    if (reason === 'profile') return;
    paint();
  });

  unsubAudio = audio.subscribe((activeSound) => {
    selectedSound = typeof activeSound === 'string' ? activeSound : 'none';
    container.querySelectorAll('[data-sound]').forEach((b) =>
      b.setAttribute('aria-pressed', String(b.dataset.sound === selectedSound))
    );
  });

  return () => {
    if (unsubStore) unsubStore();
    if (unsubAudio) unsubAudio();
  };
}
