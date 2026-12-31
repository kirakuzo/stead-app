/**
 * Stead — Knowledge Shelf (Anti-Slop Reading & Spaced Recall)
 * Capture durable real-world notes (CRUD + search + source filters + revisit counter)
 * plus 4 thoughtfully written, calm grounded micro-essays.
 */

const SOURCE_TYPES = [
  { id: 'all', label: 'All' },
  { id: 'book', label: 'Book' },
  { id: 'essay', label: 'Essay' },
  { id: 'podcast', label: 'Podcast' },
  { id: 'life', label: 'Life Lesson' },
];

const MICRO_ESSAYS = [
  {
    id: 'essay_behind',
    title: 'The Myth of Falling Behind',
    readMins: 4,
    pagesEq: 8,
    tag: 'perspective',
    summary: 'Why the feeling that everyone else is sprinting ahead is usually a math artifact of modern feeds.',
    insight: 'Comparing your ordinary week to a stitched highlight reel of millions of strangers always bends reality. Real progress moves at the speed of your own honest life.',
    paragraphs: [
      'A hundred years ago, you mostly measured your pace against a small neighborhood of ordinary people. You saw their slow seasons alongside their good ones — the quiet mornings, the tired evenings, the years where nothing dramatic happened at all.',
      'Today, a single glance at a screen stitches together the peak week of ten thousand strangers and presents it as the baseline for a normal Tuesday. One person shares a promotion, another shares a cliffside holiday, a third posts a carefully lit desk at five in the morning. None of them show the months of hesitation or luck underneath.',
      'That illusion quietly tricks us into treating a healthy, balanced life like a race we are already losing. We stay up too late chasing vague ambition, skim books we never digest, and forget that competence is built slowly — usually out of public view.',
      'Tomorrow morning, try a gentler metric: compare your week only to your own last month. Did you learn something real, move your body, sleep honestly, and keep a little evening peace? If the answer is even slightly yes, you are right on time.',
    ],
  },
  {
    id: 'essay_container',
    title: 'Work Is a Container, Not an Identity',
    readMins: 3,
    pagesEq: 6,
    tag: 'work-to-live',
    summary: 'How drawing a crisp closing line at the end of your workday protects both your craft and your actual life.',
    insight: 'A clear daily hard-stop forces better judgment during working hours and restores the evenings, relationships, and rest that work exists to support.',
    paragraphs: [
      'When work has no edge, it slowly expands to fill every quiet hour you leave unguarded. You answer one harmless message at dinner, check a thread before sleeping, and start carrying a low hum of unfinished obligations into walks with people you love.',
      'Hustle culture praises blurred lines as dedication, yet craft usually suffers when you never step back. Tired minds mistake busyness for value. They polish trivial slides, rewrite emails three times, and avoid the calm hard thinking that actually matters.',
      'Think of your workday as a sturdy ceramic cup rather than an endless river. Set a clear hard-stop hour and let the container stay firm. When you know the laptop closes at six, you naturally respect the morning hours more — and once it closes, your evening truly belongs to living.',
      'Your job title is something you do for a portion of the day. Who you are when the screen goes dark — rested, curious, kind, physically awake — is the whole point.',
    ],
  },
  {
    id: 'essay_silence',
    title: 'How Attention Recovers in Silence',
    readMins: 4,
    pagesEq: 8,
    tag: 'focus',
    summary: 'Why replacing micro-breaks on your phone with brief stillness makes hard reading feel strangely lighter.',
    insight: 'Your brain does not treat scrolling as rest. Five minutes of genuine quiet clears working memory far better than thirty minutes of clipped videos.',
    paragraphs: [
      'Notice how you reach for your phone during the smallest gaps: waiting for water to boil, riding an elevator, pausing after a difficult paragraph. We call it taking a quick break, yet five minutes later our eyes feel tighter and our thoughts scatter faster.',
      'Short-form feeds flood your working memory with rapid context switches — a joke, an argument, a sales pitch, a recipe — all inside sixty seconds. Every switch leaves a faint residue that lingers long after you lock the screen.',
      'True recovery feels almost suspiciously plain at first. Stare out a window. Drink warm water slowly. Walk around the block without earbuds. In those unadorned minutes, your mind finishes filing away what you just learned and lets your nervous system exhale.',
      'If deep study has felt exhausting lately, the problem may not be weak discipline. You may simply need quieter breaks between efforts.',
    ],
  },
  {
    id: 'essay_boredom',
    title: 'Boredom Is Where Real Skills Grow',
    readMins: 3,
    pagesEq: 7,
    tag: 'craft',
    summary: 'The quiet awkward middle of learning anything worthwhile is a feature, never a sign you should switch apps.',
    insight: 'Instant stimulation teaches you to quit the moment learning gets slow. Staying through ten ordinary minutes of boredom unlocks compounding skill.',
    paragraphs: [
      'Every meaningful skill passes through an unglamorous middle stretch. Writing your own thoughts feels clumsier than reading clever threads. Jogging slowly feels humbler than watching marathon documentaries. Practicing fundamentals feels quiet.',
      'Modern apps are remarkably good at rescuing you from even four seconds of friction. The instant a page stops entertaining you, a brighter rectangle offers effortless novelty. Over time, that trains your attention span to expect fireworks before offering focus.',
      'Rebuilding patience happens in tiny doses. Stay with one slightly boring chapter for ten extra minutes. Finish the imperfect rough draft before checking messages. Sit calmly at a café without pulling out a screen while waiting for a friend.',
      'On the other side of that small quiet wall lives rare satisfaction: the grounded confidence that you can actually build, finish, and understand things deeply.',
    ],
  },
];

const READ_STORAGE_KEY = 'stead_essays_read_v1';

const ICONS = {
  plus: '<svg viewBox="0 0 24 24" width="17" height="17" style="flex-shrink:0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  book: '<svg viewBox="0 0 24 24" width="17" height="17" style="flex-shrink:0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5V5.8A2.8 2.8 0 0 1 6.8 3H20v14H6.8A2.8 2.8 0 0 0 4 19.8z"/><path d="M4 19.8A2.2 2.2 0 0 0 6.2 22H20"/></svg>',
  repeat: '<svg viewBox="0 0 24 24" width="16" height="16" style="flex-shrink:0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></svg>',
  edit: '<svg viewBox="0 0 24 24" width="17" height="17" style="flex-shrink:0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
  trash: '<svg viewBox="0 0 24 24" width="17" height="17" style="flex-shrink:0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>',
};

function defaultEsc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function loadReadEssays() {
  try {
    const raw = window.localStorage.getItem(READ_STORAGE_KEY);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
}

function saveReadEssays(set) {
  try {
    window.localStorage.setItem(READ_STORAGE_KEY, JSON.stringify([...set]));
  } catch {
    // ignore storage errors
  }
}

function formatSourceLabel(type) {
  const m = { book: 'Book', essay: 'Essay', podcast: 'Podcast', life: 'Life Lesson' };
  return m[type] || 'Note';
}

export function render(container, ctx) {
  const esc = ctx.escapeHtml || defaultEsc;
  const { store, island, bridge } = ctx;

  let filterType = 'all';
  let searchQuery = '';
  const readEssays = loadReadEssays();
  let unsubStore = null;

  function openNoteModal(existing = null) {
    const isEdit = Boolean(existing);
    const html = `<form class="stack" id="note-modal-form">
      <div class="field">
        <label class="field-label" for="nt-title">Title</label>
        <input id="nt-title" class="input" type="text" maxlength="120" required value="${esc(existing?.title || '')}" placeholder="e.g., Enough is an active decision">
      </div>
      <div class="grid grid-2">
        <div class="field">
          <label class="field-label" for="nt-source">Source</label>
          <input id="nt-source" class="input" type="text" maxlength="100" value="${esc(existing?.source || '')}" placeholder="Book, essay, or personal moment">
        </div>
        <div class="field">
          <label class="field-label" for="nt-type">Type</label>
          <select id="nt-type" class="select">
            <option value="book" ${(existing?.sourceType || 'book') === 'book' ? 'selected' : ''}>Book</option>
            <option value="essay" ${existing?.sourceType === 'essay' ? 'selected' : ''}>Essay</option>
            <option value="podcast" ${existing?.sourceType === 'podcast' ? 'selected' : ''}>Podcast</option>
            <option value="life" ${existing?.sourceType === 'life' ? 'selected' : ''}>Life Lesson</option>
          </select>
        </div>
      </div>
      <div class="field">
        <label class="field-label" for="nt-tag">Tag (short)</label>
        <input id="nt-tag" class="input" type="text" maxlength="32" value="${esc(existing?.tag || 'insight')}" placeholder="focus, sleep, craft, anti-hype">
      </div>
      <div class="field">
        <label class="field-label" for="nt-takeaway">Key takeaway in your own words</label>
        <textarea id="nt-takeaway" class="textarea" rows="4" maxlength="2000" required placeholder="What feels genuinely worth remembering next year?">${esc(existing?.takeaway || '')}</textarea>
      </div>
      <div class="modal-footer" style="padding:var(--space-4) 0 0;border-block-start:1px solid var(--hairline)">
        <button type="button" class="btn btn-secondary" data-modal-cancel>Cancel</button>
        <button type="submit" class="btn btn-primary" data-pillar="know">${isEdit ? 'Save Changes' : 'Save Note'}</button>
      </div>
    </form>`;

    const modal = ctx.openModal({
      title: isEdit ? 'Edit Knowledge Note' : 'Capture Real Knowledge',
      content: html,
    });

    modal.body.querySelector('[data-modal-cancel]')?.addEventListener('click', () => modal.close());
    modal.body.querySelector('#note-modal-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const payload = {
        title: modal.body.querySelector('#nt-title')?.value.trim() || '',
        source: modal.body.querySelector('#nt-source')?.value.trim() || 'Personal observation',
        sourceType: modal.body.querySelector('#nt-type')?.value || 'life',
        tag: modal.body.querySelector('#nt-tag')?.value.trim() || 'insight',
        takeaway: modal.body.querySelector('#nt-takeaway')?.value.trim() || '',
      };
      if (!payload.title || !payload.takeaway) return;

      if (isEdit) {
        store.updateNote(existing.id, payload);
        ctx.toast('Note updated', payload.title, 'know');
      } else {
        const res = store.addNote(payload);
        if (!res.ok) {
          ctx.toast('Missing detail', res.error, 'warm');
          return;
        }
        bridge.triggerHaptic('success');
        island.pulseToast('Knowledge saved', payload.title, 'know');
      }
      modal.close();
    });
  }

  function confirmDeleteNote(note) {
    const modal = ctx.openModal({
      title: 'Delete note?',
      compact: true,
      content: `<p class="small muted">Remove <strong>${esc(note.title)}</strong> from your Knowledge Shelf?</p>
        <div class="modal-footer" style="padding:var(--space-4) 0 0;border-block-start:1px solid var(--hairline)">
          <button type="button" class="btn btn-secondary" data-modal-cancel>Keep</button>
          <button type="button" class="btn btn-danger" data-confirm-del>Delete</button>
        </div>`,
    });
    modal.body.querySelector('[data-modal-cancel]')?.addEventListener('click', () => modal.close());
    modal.body.querySelector('[data-confirm-del]')?.addEventListener('click', () => {
      store.deleteNote(note.id);
      ctx.toast('Note removed', note.title, 'warm');
      modal.close();
    });
  }

  function openEssayModal(essay) {
    const alreadyRead = readEssays.has(essay.id);
    const bodyHtml = `<article class="stack">
      <div class="cluster">
        <span class="badge" data-pillar="know">${essay.readMins} min read</span>
        <span class="badge">${esc(essay.tag)}</span>
        ${alreadyRead ? '<span class="badge" data-pillar="detox">Read</span>' : ''}
      </div>
      <div class="essay-body">
        ${essay.paragraphs.map((p) => `<p>${esc(p)}</p>`).join('')}
      </div>
      <div class="row-item" data-pillar="know" style="flex-direction:column;align-items:flex-start;gap:4px">
        <span class="xs" style="font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:var(--color-know-ink)">Key Insight</span>
        <p class="small">${esc(essay.insight)}</p>
      </div>
      <div class="modal-footer" style="padding:var(--space-4) 0 0;border-block-start:1px solid var(--hairline)">
        <button type="button" class="btn btn-secondary" data-modal-close-essay>Close</button>
        <button type="button" class="btn btn-primary" data-pillar="know" data-finish-essay>
          ${alreadyRead ? 'Log Re-Read (+Pages)' : `Finished Reading (+${essay.pagesEq}p & Insight)`}
        </button>
      </div>
    </article>`;

    const modal = ctx.openModal({
      title: essay.title,
      content: bodyHtml,
    });

    modal.body.querySelector('[data-modal-close-essay]')?.addEventListener('click', () => modal.close());
    modal.body.querySelector('[data-finish-essay]')?.addEventListener('click', () => {
      const firstTime = !readEssays.has(essay.id);
      readEssays.add(essay.id);
      saveReadEssays(readEssays);
      store.incrementToday('pagesRead', essay.pagesEq);
      if (firstTime) {
        store.addNote({
          title: essay.title,
          source: 'Stead Grounded Micro-Essay',
          sourceType: 'essay',
          tag: essay.tag,
          takeaway: essay.insight,
        });
      }
      bridge.triggerHaptic('success');
      island.pulseToast(`+${essay.pagesEq} pages read`, firstTime ? 'Saved insight to your shelf.' : 'Nice spaced revisit.', 'know');
      modal.close();
      paint();
    });
  }

  function filteredNotes() {
    const notes = store.getState().notes;
    const q = searchQuery.trim().toLowerCase();
    return notes.filter((n) => {
      if (filterType !== 'all' && n.sourceType !== filterType) return false;
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.source.toLowerCase().includes(q) ||
        n.tag.toLowerCase().includes(q) ||
        n.takeaway.toLowerCase().includes(q)
      );
    });
  }

  function renderNotesGridHtml() {
    const list = filteredNotes();
    if (!list.length) {
      return `<div class="empty-state" style="grid-column:1/-1">
        <h3>No matching notes yet</h3>
        <p class="small">Save one durable takeaway from a book, conversation, or quiet walk instead of hoarding 40 unread bookmarks.</p>
        <button type="button" class="btn btn-primary" data-pillar="know" data-open-add-note>${ICONS.plus}<span>Add Knowledge Note</span></button>
      </div>`;
    }

    return list
      .map(
        (n) => `<article class="note-card" data-pillar="know">
          <div class="split-row" style="align-items:flex-start">
            <div class="cluster">
              <span class="badge" data-pillar="know">${esc(formatSourceLabel(n.sourceType))}</span>
              <span class="badge">#${esc(n.tag)}</span>
            </div>
            <span class="xs muted mono" title="Spaced recall count">Revisited ${esc(n.revisitedCount)}×</span>
          </div>
          <div class="stack-sm" style="gap:3px">
            <h3 style="font-family:var(--font-display);font-weight:500">${esc(n.title)}</h3>
            <p class="xs muted">${esc(n.source)}</p>
          </div>
          <p class="note-takeaway">${esc(n.takeaway)}</p>
          <div class="split-row" style="margin-block-start:auto;padding-block-start:var(--space-2);border-block-start:1px solid var(--hairline)">
            <button type="button" class="btn btn-soft btn-sm" data-revisit-note="${esc(n.id)}">${ICONS.repeat}<span>Revisited</span></button>
            <div class="cluster" style="gap:2px">
              <button type="button" class="btn btn-ghost btn-icon btn-sm" data-edit-note="${esc(n.id)}" aria-label="Edit ${esc(n.title)}">${ICONS.edit}</button>
              <button type="button" class="btn btn-ghost btn-icon btn-sm" data-delete-note="${esc(n.id)}" aria-label="Delete ${esc(n.title)}">${ICONS.trash}</button>
            </div>
          </div>
        </article>`
      )
      .join('');
  }

  function bindNotesEvents() {
    container.querySelectorAll('[data-open-add-note]').forEach((btn) =>
      btn.addEventListener('click', () => openNoteModal(null))
    );
    container.querySelectorAll('[data-revisit-note]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const count = store.revisitNote(btn.dataset.revisitNote);
        bridge.triggerHaptic('light');
        ctx.toast('Spaced recall logged', `Revisited ${count}× — memory deepens gently.`, 'know');
      });
    });
    container.querySelectorAll('[data-edit-note]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const n = store.getState().notes.find((x) => x.id === btn.dataset.editNote);
        if (n) openNoteModal(n);
      });
    });
    container.querySelectorAll('[data-delete-note]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const n = store.getState().notes.find((x) => x.id === btn.dataset.deleteNote);
        if (n) confirmDeleteNote(n);
      });
    });
  }

  function paint() {
    const notes = store.getState().notes;
    const today = store.getTodayMetrics();
    const deltas = store.getDeltas();
    const totalRecalls = notes.reduce((sum, n) => sum + (Number(n.revisitedCount) || 0), 0);

    container.innerHTML = `<div class="view-stack view-enter">
      <header class="view-header">
        <div class="view-header-copy">
          <span class="eyebrow">Anti-Slop Reading</span>
          <h1 tabindex="-1">Knowledge Shelf</h1>
          <p class="lede">Keep ideas that still hold up next year. Let disposable noise drift right past.</p>
        </div>
        <div class="view-header-actions">
          <button type="button" class="btn btn-primary" data-pillar="know" data-open-add-note>${ICONS.plus}<span>Add Note</span></button>
        </div>
      </header>

      <!-- Reading & Recall Summary -->
      <section class="grid grid-3" aria-label="Knowledge summary">
        <article class="delta-card" data-pillar="know">
          <div class="delta-card-head">
            <span class="delta-card-label">Pages Read Today</span>
            <span class="delta-chip" data-dir="${deltas.knowledge.improved === true ? 'up' : deltas.knowledge.improved === false ? 'down' : 'flat'}">${deltas.knowledge.deltaFormatted} vs yday</span>
          </div>
          <div class="delta-card-value">${esc(today.pagesRead)}<span class="delta-card-unit">pages</span></div>
        </article>
        <article class="delta-card" data-pillar="know">
          <div class="delta-card-head"><span class="delta-card-label">Durable Notes Saved</span></div>
          <div class="delta-card-value">${esc(notes.length)}<span class="delta-card-unit">notes</span></div>
        </article>
        <article class="delta-card" data-pillar="know">
          <div class="delta-card-head"><span class="delta-card-label">Spaced Recalls</span></div>
          <div class="delta-card-value">${esc(totalRecalls)}<span class="delta-card-unit">revisits</span></div>
        </article>
      </section>

      <!-- Grounded Micro-Essays -->
      <section class="section" aria-labelledby="essays-title">
        <div class="section-head">
          <div>
            <h2 id="essays-title">Grounded Micro-Essays</h2>
            <p class="small muted">Unhurried three-minute reads — calm antidotes to frantic feeds.</p>
          </div>
          <span class="badge" data-pillar="know">${readEssays.size}/${MICRO_ESSAYS.length} Read</span>
        </div>
        <div class="grid grid-2">
          ${MICRO_ESSAYS.map((essay) => {
            const isRead = readEssays.has(essay.id);
            return `<article class="essay-card" data-pillar="know">
              <div class="split-row">
                <span class="badge" data-pillar="know">${essay.readMins} min · ~${essay.pagesEq}p</span>
                ${isRead ? '<span class="badge" data-pillar="detox">Completed</span>' : `<span class="xs muted">#${esc(essay.tag)}</span>`}
              </div>
              <h3 style="font-family:var(--font-display);font-weight:500;font-size:var(--text-xl)">${esc(essay.title)}</h3>
              <p class="small muted">${esc(essay.summary)}</p>
              <div style="margin-block-start:auto;padding-block-start:var(--space-2)">
                <button type="button" class="btn btn-soft btn-sm" data-open-essay="${esc(essay.id)}">${ICONS.book}<span>${isRead ? 'Re-read Essay' : 'Read Essay'}</span></button>
              </div>
            </article>`;
          }).join('')}
        </div>
      </section>

      <!-- Notes Library -->
      <section class="section" aria-labelledby="notes-title">
        <div class="section-head">
          <h2 id="notes-title">Your Saved Insights</h2>
        </div>

        <div class="split-row" style="align-items:stretch">
          <div class="field grow" style="min-inline-size:200px">
            <label for="knowledge-search" class="visually-hidden">Search saved notes</label>
            <input id="knowledge-search" class="input" type="search" placeholder="Search titles, sources, tags, takeaways…" value="${esc(searchQuery)}">
          </div>
          <div class="chip-group" role="group" aria-label="Filter notes by source type">
            ${SOURCE_TYPES.map(
              (t) => `<button type="button" class="chip" data-pillar="know" data-note-filter="${t.id}" aria-pressed="${filterType === t.id}">${t.label}</button>`
            ).join('')}
          </div>
        </div>

        <div class="grid grid-2" data-notes-grid>${renderNotesGridHtml()}</div>
      </section>
    </div>`;

    bindEvents();
  }

  function bindEvents() {
    container.querySelectorAll('[data-open-essay]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const es = MICRO_ESSAYS.find((x) => x.id === btn.dataset.openEssay);
        if (es) openEssayModal(es);
      });
    });

    container.querySelector('#knowledge-search')?.addEventListener('input', (e) => {
      searchQuery = e.target.value;
      const grid = container.querySelector('[data-notes-grid]');
      if (grid) {
        grid.innerHTML = renderNotesGridHtml();
        bindNotesEvents();
      }
    });

    container.querySelectorAll('[data-note-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        filterType = btn.dataset.noteFilter;
        container.querySelectorAll('[data-note-filter]').forEach((b) =>
          b.setAttribute('aria-pressed', String(b === btn))
        );
        const grid = container.querySelector('[data-notes-grid]');
        if (grid) {
          grid.innerHTML = renderNotesGridHtml();
          bindNotesEvents();
        }
      });
    });

    bindNotesEvents();
  }

  paint();

  unsubStore = store.subscribe((_s, reason) => {
    const active = document.activeElement;
    if (active && active.id === 'knowledge-search') return;
    if (reason === 'notes' || reason === 'reset' || reason === 'import' || reason === 'today') {
      paint();
    }
  });

  return () => {
    if (unsubStore) unsubStore();
  };
}
