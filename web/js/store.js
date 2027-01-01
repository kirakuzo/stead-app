/**
 * Stead — Offline-first reactive state store (localStorage).
 * Key: `stead_state_v1`, zero external dependencies.
 */

import { bridge } from './bridge.js';

const STORAGE_KEY = 'stead_state_v1';
const SCHEMA_VERSION = 2;
const MAX_ACTIVE_SKILLS = 3;

const PILLAR_COLORS = {
  mind: '#1F6F63',
  move: '#C85A32',
  know: '#2E456B',
  sleep: '#4E5673',
  warm: '#B87A19',
  detox: '#3F6A3B',
};

const listeners = new Set();

function pad2(num) {
  return String(num).padStart(2, '0');
}

/**
 * Formats a Date into local YYYY-MM-DD (never shifts across UTC boundaries).
 * @param {Date} [date]
 * @returns {string}
 */
export function toDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = pad2(date.getMonth() + 1);
  const d = pad2(date.getDate());
  return `${y}-${m}-${d}`;
}

export function parseDateKey(key) {
  const [y, m, d] = String(key).split('-').map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function getTodayKey() {
  return toDateKey(new Date());
}

export function getYesterdayKey() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return toDateKey(d);
}

export function getLastNDaysKeys(n = 7, endDate = new Date()) {
  const keys = [];
  for (let i = n - 1; i >= 0; i -= 1) {
    const d = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate() - i, 12, 0, 0);
    keys.push(toDateKey(d));
  }
  return keys;
}

export function makeId(prefix = 'id') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function round1(value) {
  return Math.round(value * 10) / 10;
}

function emptyDay() {
  return {
    studyMins: 0,
    runKm: 0,
    runMins: 0,
    sleepHrs: 0,
    sleepQuality: 0,
    phoneScreenMins: 0,
    phoneFreeHrs: 0,
    brainrotUrgesSurfed: 0,
    pagesRead: 0,
    moodScore: 0,
    energyScore: 0,
    waterGlasses: 0,
    sunlightDone: false,
    phoneFreeMorning: false,
    reflection: {
      learned: '',
      bodyFelt: '',
      smallWin: '',
    },
    workStoppedOnTime: null,
    checklists: {
      windDown: [],
      boundaries: [],
    },
  };
}

function defaultIslandConfig() {
  return {
    yOffsetDp: 0,
    cameraGapDp: 38,
    widthScale: 1.0,
    idlePillEnabled: true,
    brainrotNudge: true,
    liveUpdateEnabled: true,
    islandMode: 'auto',
    originIslandTemplate: 'auto',
  };
}

function defaultAlarms() {
  return {
    workStopEnabled: true,
    bedtimeEnabled: true,
    morningEnabled: true,
  };
}

function defaultSync() {
  return {
    serverUrl: '',
    syncKey: '',
    deviceName: 'Stead Device',
    lastSyncedAt: null,
  };
}

function defaultAndroidUsage() {
  return {
    granted: false,
    updatedAt: null,
    todayScreenMins: 0,
    yesterdayScreenMins: 0,
    todayBrainrotMins: 0,
    yesterdayBrainrotMins: 0,
    pickupsToday: 0,
    topApps: [],
  };
}

function defaultProfile() {
  return {
    name: 'Friend',
    wakeTime: '06:45',
    bedtime: '22:45',
    workStartHour: 9,
    workStopHour: 18,
    dailyGoals: {
      studyMins: 90,
      runKm: 4.0,
      sleepHrs: 8.0,
      phoneFreeHrs: 6.0,
      readPages: 20,
    },
    theme: 'auto', // 'auto' | 'day' | 'evening'
    islandPreviewMode: false,
    androidOverlayEnabled: true,
    soundEnabled: true,
    soundVolume: 0.45,
    caffeineWindowHrs: 9,
    islandConfig: defaultIslandConfig(),
    alarms: defaultAlarms(),
    sync: defaultSync(),
  };
}

/**
 * Generates a grounded, humane 14-day starter journey so users immediately see
 * "Yesterday vs Today" and compounding curves in action. Clearly tagged as sample data.
 */
function buildSampleState() {
  const keys = getLastNDaysKeys(14);
  const history = {};

  const sampleRows = [
    { studyMins: 35, runKm: 0.0, runMins: 0, sleepHrs: 6.6, sleepQuality: 3, phoneScreenMins: 245, phoneFreeHrs: 3.2, brainrotUrgesSurfed: 1, pagesRead: 8, moodScore: 3, energyScore: 3, waterGlasses: 5, sunlightDone: false, phoneFreeMorning: false, workStoppedOnTime: false, windDown: ['dim-lights'], boundaries: ['batch-notifs'] },
    { studyMins: 40, runKm: 2.1, runMins: 16, sleepHrs: 6.9, sleepQuality: 3, phoneScreenMins: 228, phoneFreeHrs: 3.5, brainrotUrgesSurfed: 2, pagesRead: 10, moodScore: 3, energyScore: 3, waterGlasses: 6, sunlightDone: true, phoneFreeMorning: false, workStoppedOnTime: false, windDown: ['dim-lights', 'herbal-tea'], boundaries: ['batch-notifs'] },
    { studyMins: 45, runKm: 2.4, runMins: 18, sleepHrs: 7.1, sleepQuality: 3, phoneScreenMins: 210, phoneFreeHrs: 4.0, brainrotUrgesSurfed: 2, pagesRead: 12, moodScore: 3, energyScore: 4, waterGlasses: 6, sunlightDone: true, phoneFreeMorning: false, workStoppedOnTime: true, windDown: ['dim-lights', 'herbal-tea'], boundaries: ['batch-notifs', 'grayscale'] },
    { studyMins: 50, runKm: 0.0, runMins: 0, sleepHrs: 7.0, sleepQuality: 3, phoneScreenMins: 204, phoneFreeHrs: 4.2, brainrotUrgesSurfed: 3, pagesRead: 14, moodScore: 4, energyScore: 3, waterGlasses: 6, sunlightDone: false, phoneFreeMorning: true, workStoppedOnTime: true, windDown: ['dim-lights', 'read-paper'], boundaries: ['first-45', 'batch-notifs'] },
    { studyMins: 55, runKm: 3.0, runMins: 21, sleepHrs: 7.3, sleepQuality: 4, phoneScreenMins: 192, phoneFreeHrs: 4.5, brainrotUrgesSurfed: 3, pagesRead: 14, moodScore: 4, energyScore: 4, waterGlasses: 7, sunlightDone: true, phoneFreeMorning: true, workStoppedOnTime: true, windDown: ['dim-lights', 'phone-outside'], boundaries: ['first-45', 'bedroom-dock'] },
    { studyMins: 60, runKm: 3.2, runMins: 22, sleepHrs: 7.2, sleepQuality: 4, phoneScreenMins: 186, phoneFreeHrs: 4.8, brainrotUrgesSurfed: 3, pagesRead: 16, moodScore: 4, energyScore: 4, waterGlasses: 7, sunlightDone: true, phoneFreeMorning: true, workStoppedOnTime: false, windDown: ['dim-lights', 'herbal-tea'], boundaries: ['first-45', 'bedroom-dock', 'batch-notifs'] },
    { studyMins: 48, runKm: 2.0, runMins: 15, sleepHrs: 7.4, sleepQuality: 4, phoneScreenMins: 175, phoneFreeHrs: 5.0, brainrotUrgesSurfed: 4, pagesRead: 15, moodScore: 4, energyScore: 4, waterGlasses: 7, sunlightDone: true, phoneFreeMorning: true, workStoppedOnTime: true, windDown: ['dim-lights', 'read-paper', 'stretch'], boundaries: ['first-45', 'bedroom-dock', 'sunday-analog'] },
    { studyMins: 62, runKm: 3.4, runMins: 23, sleepHrs: 7.4, sleepQuality: 4, phoneScreenMins: 168, phoneFreeHrs: 5.1, brainrotUrgesSurfed: 4, pagesRead: 18, moodScore: 4, energyScore: 4, waterGlasses: 7, sunlightDone: true, phoneFreeMorning: true, workStoppedOnTime: true, windDown: ['dim-lights', 'phone-outside', 'herbal-tea'], boundaries: ['first-45', 'bedroom-dock', 'grayscale'] },
    { studyMins: 65, runKm: 0.0, runMins: 0, sleepHrs: 7.5, sleepQuality: 4, phoneScreenMins: 162, phoneFreeHrs: 5.3, brainrotUrgesSurfed: 4, pagesRead: 16, moodScore: 4, energyScore: 4, waterGlasses: 6, sunlightDone: true, phoneFreeMorning: true, workStoppedOnTime: true, windDown: ['dim-lights', 'stretch'], boundaries: ['first-45', 'batch-notifs', 'grayscale'] },
    { studyMins: 70, runKm: 3.6, runMins: 24, sleepHrs: 7.6, sleepQuality: 4, phoneScreenMins: 154, phoneFreeHrs: 5.5, brainrotUrgesSurfed: 5, pagesRead: 20, moodScore: 4, energyScore: 4, waterGlasses: 8, sunlightDone: true, phoneFreeMorning: true, workStoppedOnTime: true, windDown: ['dim-lights', 'phone-outside', 'read-paper'], boundaries: ['first-45', 'bedroom-dock', 'batch-notifs'] },
    { studyMins: 72, runKm: 3.8, runMins: 25, sleepHrs: 7.5, sleepQuality: 4, phoneScreenMins: 148, phoneFreeHrs: 5.6, brainrotUrgesSurfed: 4, pagesRead: 19, moodScore: 4, energyScore: 4, waterGlasses: 7, sunlightDone: true, phoneFreeMorning: true, workStoppedOnTime: true, windDown: ['dim-lights', 'phone-outside', 'herbal-tea'], boundaries: ['first-45', 'bedroom-dock', 'grayscale'] },
    { studyMins: 76, runKm: 3.5, runMins: 23, sleepHrs: 7.7, sleepQuality: 4, phoneScreenMins: 139, phoneFreeHrs: 5.8, brainrotUrgesSurfed: 5, pagesRead: 22, moodScore: 4, energyScore: 4, waterGlasses: 8, sunlightDone: true, phoneFreeMorning: true, workStoppedOnTime: true, windDown: ['dim-lights', 'phone-outside', 'read-paper', 'stretch'], boundaries: ['first-45', 'bedroom-dock', 'batch-notifs', 'grayscale'] },
    // Yesterday (index 12)
    { studyMins: 75, runKm: 3.4, runMins: 22, sleepHrs: 7.4, sleepQuality: 4, phoneScreenMins: 134, phoneFreeHrs: 5.7, brainrotUrgesSurfed: 5, pagesRead: 20, moodScore: 4, energyScore: 4, waterGlasses: 7, sunlightDone: true, phoneFreeMorning: true, workStoppedOnTime: true, windDown: ['dim-lights', 'phone-outside', 'herbal-tea'], boundaries: ['first-45', 'bedroom-dock', 'batch-notifs', 'grayscale'], reflection: { learned: 'Drawing a quiet boundary around 6 PM made my evening feel twice as long.', bodyFelt: 'Legs steady after a slow run; eyes less tired without late scrolling.', smallWin: 'Closed my laptop on time and walked without headphones.' } },
    // Today (index 13) — gently ahead of yesterday
    { studyMins: 85, runKm: 4.1, runMins: 26, sleepHrs: 7.8, sleepQuality: 4, phoneScreenMins: 112, phoneFreeHrs: 6.4, brainrotUrgesSurfed: 6, pagesRead: 24, moodScore: 4, energyScore: 4, waterGlasses: 6, sunlightDone: true, phoneFreeMorning: true, workStoppedOnTime: true, windDown: ['dim-lights', 'phone-outside'], boundaries: ['first-45', 'bedroom-dock', 'batch-notifs', 'remove-shorts'], reflection: { learned: '', bodyFelt: '', smallWin: 'Resisted opening short-form video after lunch and read six pages instead.' } },
  ];

  keys.forEach((key, idx) => {
    const row = sampleRows[idx] || {};
    history[key] = {
      ...emptyDay(),
      studyMins: row.studyMins ?? 0,
      runKm: row.runKm ?? 0,
      runMins: row.runMins ?? 0,
      sleepHrs: row.sleepHrs ?? 0,
      sleepQuality: row.sleepQuality ?? 0,
      phoneScreenMins: row.phoneScreenMins ?? 0,
      phoneFreeHrs: row.phoneFreeHrs ?? 0,
      brainrotUrgesSurfed: row.brainrotUrgesSurfed ?? 0,
      pagesRead: row.pagesRead ?? 0,
      moodScore: row.moodScore ?? 0,
      energyScore: row.energyScore ?? 0,
      waterGlasses: row.waterGlasses ?? 0,
      sunlightDone: Boolean(row.sunlightDone),
      phoneFreeMorning: Boolean(row.phoneFreeMorning),
      workStoppedOnTime: row.workStoppedOnTime ?? null,
      reflection: row.reflection || { learned: '', bodyFelt: '', smallWin: '' },
      checklists: {
        windDown: Array.isArray(row.windDown) ? [...row.windDown] : [],
        boundaries: Array.isArray(row.boundaries) ? [...row.boundaries] : [],
      },
    };
  });

  const now = Date.now();
  const skills = [
    {
      id: 'skill_craft',
      name: 'Systems Thinking & Writing',
      category: 'Deep Craft',
      targetHrs: 40,
      loggedMins: 1290, // 21.5 hrs
      color: PILLAR_COLORS.mind,
      archived: false,
      milestones: [
        { id: 'ms_1', text: 'Summarize 5 foundational essays in my own words', done: true },
        { id: 'ms_2', text: 'Write a 600-word explanation without jargon', done: true },
        { id: 'ms_3', text: 'Publish one clear, unhurried field note each week', done: false },
      ],
    },
    {
      id: 'skill_endurance',
      name: 'Easy Aerobic Base',
      category: 'Health & Body',
      targetHrs: 25,
      loggedMins: 645, // 10.75 hrs
      color: PILLAR_COLORS.move,
      archived: false,
      milestones: [
        { id: 'ms_4', text: 'Run 20 minutes conversationally without checking pace', done: true },
        { id: 'ms_5', text: 'Complete 3 easy mornings in a row', done: true },
        { id: 'ms_6', text: 'Build calmly toward a relaxed 5 km loop', done: false },
      ],
    },
    {
      id: 'skill_lang',
      name: 'Practical Communication',
      category: 'Real-World Skill',
      targetHrs: 30,
      loggedMins: 510, // 8.5 hrs
      color: PILLAR_COLORS.know,
      archived: false,
      milestones: [
        { id: 'ms_7', text: 'Practice active listening with phone face-down', done: true },
        { id: 'ms_8', text: 'Read one physical chapter aloud each Sunday', done: false },
      ],
    },
  ];

  const notes = [
    {
      id: 'note_1',
      title: 'Attention grows back in quiet rooms',
      source: 'Deep Work — Cal Newport',
      sourceType: 'book',
      takeaway: 'Checking a feed between paragraphs leaves attention residue. Protecting even 45 uninterrupted minutes beats four fragmented hours.',
      tag: 'focus',
      createdAt: new Date(now - 3 * 86400000).toISOString(),
      revisitedCount: 2,
    },
    {
      id: 'note_2',
      title: 'Most online urgency is engineered',
      source: 'Field note',
      sourceType: 'life',
      takeaway: 'If a headline promises instant wealth while counting down a fake timer, the product is my impatience. Real skills compound slowly and quietly.',
      tag: 'anti-hype',
      createdAt: new Date(now - 2 * 86400000).toISOString(),
      revisitedCount: 3,
    },
    {
      id: 'note_3',
      title: 'Sleep protects tomorrow’s calm',
      source: 'Why We Sleep — M. Walker',
      sourceType: 'book',
      takeaway: 'Stopping caffeine nine hours before bedtime and dimming lights early makes tomorrow’s focus feel natural instead of forced.',
      tag: 'sleep',
      createdAt: new Date(now - 86400000).toISOString(),
      revisitedCount: 1,
    },
    {
      id: 'note_4',
      title: 'Enough is an active decision',
      source: 'The Psychology of Money',
      sourceType: 'essay',
      takeaway: 'Moving the goalpost endlessly steals the very evening we were working to enjoy. Define a good day before it begins.',
      tag: 'work-to-live',
      createdAt: new Date(now - 5 * 3600000).toISOString(),
      revisitedCount: 1,
    },
  ];

  const sessions = [
    {
      id: 'ses_1',
      type: 'run',
      label: 'Easy Morning Loop',
      durationSec: 1560,
      meta: { distanceKm: 4.1, pace: '6:20 /km', steps: 5256, moodAfter: 5 },
      timestamp: new Date(now - 7 * 3600000).toISOString(),
    },
    {
      id: 'ses_2',
      type: 'study',
      label: 'Systems Thinking & Writing',
      durationSec: 2700,
      meta: { skillId: 'skill_craft', phoneAway: true, ambient: 'brownNoise' },
      timestamp: new Date(now - 4 * 3600000).toISOString(),
    },
    {
      id: 'ses_3',
      type: 'detox',
      label: 'Afternoon Urge Shield',
      durationSec: 1800,
      meta: { urgesSurfed: 2 },
      timestamp: new Date(now - 2 * 3600000).toISOString(),
    },
    {
      id: 'ses_4',
      type: 'sleep',
      label: 'Overnight Rest',
      durationSec: 28080,
      meta: { quality: 4, morningEnergy: 4 },
      timestamp: new Date(now - 9 * 3600000).toISOString(),
    },
  ];

  return {
    version: SCHEMA_VERSION,
    meta: {
      isSampleData: true,
      createdAt: new Date(now).toISOString(),
      updatedAt: new Date(now).toISOString(),
    },
    profile: defaultProfile(),
    history,
    skills,
    notes,
    sessions,
    androidUsage: defaultAndroidUsage(),
  };
}

function buildFreshState(existingProfile) {
  const today = getTodayKey();
  return {
    version: SCHEMA_VERSION,
    meta: {
      isSampleData: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    profile: { ...defaultProfile(), ...(existingProfile || {}) },
    history: {
      [today]: emptyDay(),
    },
    skills: [],
    notes: [],
    sessions: [],
    androidUsage: defaultAndroidUsage(),
  };
}

function sanitizeDay(raw) {
  const base = emptyDay();
  if (!raw || typeof raw !== 'object') return base;
  return {
    studyMins: clamp(Number(raw.studyMins) || 0, 0, 1440),
    runKm: round1(clamp(Number(raw.runKm) || 0, 0, 200)),
    runMins: clamp(Number(raw.runMins) || 0, 0, 1440),
    sleepHrs: round1(clamp(Number(raw.sleepHrs) || 0, 0, 24)),
    sleepQuality: clamp(Math.round(Number(raw.sleepQuality) || 0), 0, 5),
    phoneScreenMins: clamp(Number(raw.phoneScreenMins) || 0, 0, 1440),
    phoneFreeHrs: round1(clamp(Number(raw.phoneFreeHrs) || 0, 0, 24)),
    brainrotUrgesSurfed: clamp(Math.round(Number(raw.brainrotUrgesSurfed) || 0), 0, 500),
    pagesRead: clamp(Math.round(Number(raw.pagesRead) || 0), 0, 2000),
    moodScore: clamp(Math.round(Number(raw.moodScore) || 0), 0, 5),
    energyScore: clamp(Math.round(Number(raw.energyScore) || 0), 0, 5),
    waterGlasses: clamp(Math.round(Number(raw.waterGlasses) || 0), 0, 30),
    sunlightDone: Boolean(raw.sunlightDone),
    phoneFreeMorning: Boolean(raw.phoneFreeMorning),
    workStoppedOnTime: typeof raw.workStoppedOnTime === 'boolean' ? raw.workStoppedOnTime : null,
    reflection: {
      learned: String(raw.reflection?.learned || '').slice(0, 1200),
      bodyFelt: String(raw.reflection?.bodyFelt || '').slice(0, 1200),
      smallWin: String(raw.reflection?.smallWin || '').slice(0, 1200),
    },
    checklists: {
      windDown: Array.isArray(raw.checklists?.windDown)
        ? [...new Set(raw.checklists.windDown.map(String).slice(0, 40))]
        : [],
      boundaries: Array.isArray(raw.checklists?.boundaries)
        ? [...new Set(raw.checklists.boundaries.map(String).slice(0, 40))]
        : [],
    },
  };
}

function sanitizeState(raw) {
  if (!raw || typeof raw !== 'object') return buildSampleState();
  const baseProfile = defaultProfile();
  const p = raw.profile || {};
  const theme = ['auto', 'day', 'evening'].includes(p.theme) ? p.theme : baseProfile.theme;

  const profile = {
    name: String(p.name || baseProfile.name).trim().slice(0, 48) || 'Friend',
    wakeTime: /^\d{2}:\d{2}$/.test(String(p.wakeTime || '')) ? String(p.wakeTime) : baseProfile.wakeTime,
    bedtime: /^\d{2}:\d{2}$/.test(String(p.bedtime || '')) ? String(p.bedtime) : baseProfile.bedtime,
    workStartHour: clamp(Number(p.workStartHour ?? baseProfile.workStartHour), 0, 23),
    workStopHour: clamp(Number(p.workStopHour ?? baseProfile.workStopHour), 1, 24),
    dailyGoals: {
      studyMins: clamp(Number(p.dailyGoals?.studyMins ?? baseProfile.dailyGoals.studyMins), 10, 600),
      runKm: round1(clamp(Number(p.dailyGoals?.runKm ?? baseProfile.dailyGoals.runKm), 0.5, 50)),
      sleepHrs: round1(clamp(Number(p.dailyGoals?.sleepHrs ?? baseProfile.dailyGoals.sleepHrs), 4, 12)),
      phoneFreeHrs: round1(clamp(Number(p.dailyGoals?.phoneFreeHrs ?? baseProfile.dailyGoals.phoneFreeHrs), 1, 18)),
      readPages: clamp(Number(p.dailyGoals?.readPages ?? baseProfile.dailyGoals.readPages), 1, 300),
    },
    theme,
    islandPreviewMode: Boolean(p.islandPreviewMode),
    androidOverlayEnabled: p.androidOverlayEnabled !== undefined ? Boolean(p.androidOverlayEnabled) : true,
    soundEnabled: p.soundEnabled !== undefined ? Boolean(p.soundEnabled) : true,
    soundVolume: clamp(Number(p.soundVolume ?? baseProfile.soundVolume), 0, 1),
    caffeineWindowHrs: clamp(Number(p.caffeineWindowHrs ?? baseProfile.caffeineWindowHrs), 6, 12),
    islandConfig: {
      yOffsetDp: clamp(Math.round(Number(p.islandConfig?.yOffsetDp ?? 0)), -20, 30),
      cameraGapDp: clamp(Math.round(Number(p.islandConfig?.cameraGapDp ?? 38)), 0, 72),
      widthScale: Math.round(clamp(Number(p.islandConfig?.widthScale ?? 1.0), 0.8, 1.25) * 100) / 100,
      idlePillEnabled: p.islandConfig?.idlePillEnabled !== undefined ? Boolean(p.islandConfig.idlePillEnabled) : true,
      brainrotNudge: p.islandConfig?.brainrotNudge !== undefined ? Boolean(p.islandConfig.brainrotNudge) : true,
      liveUpdateEnabled: p.islandConfig?.liveUpdateEnabled !== undefined ? Boolean(p.islandConfig.liveUpdateEnabled) : true,
      islandMode: ['auto', 'origin', 'liveupdate', 'overlay', 'both'].includes(p.islandConfig?.islandMode)
        ? p.islandConfig.islandMode
        : 'auto',
      originIslandTemplate: ['auto', 'progress', 'rhythm', 'capsule', 'text_icon'].includes(p.islandConfig?.originIslandTemplate)
        ? p.islandConfig.originIslandTemplate
        : 'auto',
    },
    alarms: {
      workStopEnabled: p.alarms?.workStopEnabled !== undefined ? Boolean(p.alarms.workStopEnabled) : true,
      bedtimeEnabled: p.alarms?.bedtimeEnabled !== undefined ? Boolean(p.alarms.bedtimeEnabled) : true,
      morningEnabled: p.alarms?.morningEnabled !== undefined ? Boolean(p.alarms.morningEnabled) : true,
    },
    sync: {
      serverUrl: String(p.sync?.serverUrl || '').trim().replace(/\/+$/, '').slice(0, 240),
      syncKey: String(p.sync?.syncKey || '').trim().slice(0, 120),
      deviceName: String(p.sync?.deviceName || 'Stead Device').trim().slice(0, 64) || 'Stead Device',
      lastSyncedAt: p.sync?.lastSyncedAt ? String(p.sync.lastSyncedAt) : null,
    },
  };

  const history = {};
  if (raw.history && typeof raw.history === 'object') {
    Object.keys(raw.history).forEach((key) => {
      if (/^\d{4}-\d{2}-\d{2}$/.test(key)) {
        history[key] = sanitizeDay(raw.history[key]);
      }
    });
  }

  const skills = Array.isArray(raw.skills)
    ? raw.skills.slice(0, 30).map((s) => ({
        id: String(s?.id || makeId('skill')),
        name: String(s?.name || 'Untitled Skill').trim().slice(0, 64),
        category: String(s?.category || 'Practice').trim().slice(0, 36),
        targetHrs: clamp(Number(s?.targetHrs) || 20, 1, 2000),
        loggedMins: clamp(Number(s?.loggedMins) || 0, 0, 120000),
        color: /^#[0-9a-fA-F]{3,8}$/.test(String(s?.color || '')) ? String(s.color) : PILLAR_COLORS.mind,
        archived: Boolean(s?.archived),
        milestones: Array.isArray(s?.milestones)
          ? s.milestones.slice(0, 30).map((m) => ({
              id: String(m?.id || makeId('ms')),
              text: String(m?.text || '').trim().slice(0, 160),
              done: Boolean(m?.done),
            }))
          : [],
      }))
    : [];

  const notes = Array.isArray(raw.notes)
    ? raw.notes.slice(0, 500).map((n) => ({
        id: String(n?.id || makeId('note')),
        title: String(n?.title || 'Untitled Note').trim().slice(0, 120),
        source: String(n?.source || 'Personal reflection').trim().slice(0, 100),
        sourceType: ['book', 'essay', 'podcast', 'life'].includes(n?.sourceType) ? n.sourceType : 'life',
        takeaway: String(n?.takeaway || '').trim().slice(0, 2000),
        tag: String(n?.tag || 'insight').trim().toLowerCase().slice(0, 32),
        createdAt: String(n?.createdAt || new Date().toISOString()),
        revisitedCount: clamp(Math.round(Number(n?.revisitedCount) || 0), 0, 9999),
      }))
    : [];

  const sessions = Array.isArray(raw.sessions)
    ? raw.sessions.slice(0, 400).map((ses) => ({
        id: String(ses?.id || makeId('ses')),
        type: ['run', 'study', 'sleep', 'detox'].includes(ses?.type) ? ses.type : 'study',
        label: String(ses?.label || 'Session').trim().slice(0, 80),
        durationSec: clamp(Math.round(Number(ses?.durationSec) || 0), 0, 86400 * 3),
        meta: ses?.meta && typeof ses.meta === 'object' ? { ...ses.meta } : {},
        timestamp: String(ses?.timestamp || new Date().toISOString()),
      }))
    : [];

  const rawUsage = raw.androidUsage || {};
  const androidUsage = {
    granted: Boolean(rawUsage.granted),
    updatedAt: rawUsage.updatedAt ? String(rawUsage.updatedAt) : null,
    todayScreenMins: clamp(Math.round(Number(rawUsage.todayScreenMins) || 0), 0, 1440),
    yesterdayScreenMins: clamp(Math.round(Number(rawUsage.yesterdayScreenMins) || 0), 0, 1440),
    todayBrainrotMins: clamp(Math.round(Number(rawUsage.todayBrainrotMins) || 0), 0, 1440),
    yesterdayBrainrotMins: clamp(Math.round(Number(rawUsage.yesterdayBrainrotMins) || 0), 0, 1440),
    pickupsToday: clamp(Math.round(Number(rawUsage.pickupsToday) || 0), 0, 2000),
    topApps: Array.isArray(rawUsage.topApps)
      ? rawUsage.topApps.slice(0, 20).map((a) => ({
          packageName: String(a?.packageName || '').slice(0, 120),
          label: String(a?.label || 'App').slice(0, 64),
          mins: clamp(Math.round(Number(a?.mins) || 0), 0, 1440),
          isBrainrot: Boolean(a?.isBrainrot),
        }))
      : [],
  };

  return {
    version: SCHEMA_VERSION,
    meta: {
      isSampleData: Boolean(raw.meta?.isSampleData),
      createdAt: String(raw.meta?.createdAt || new Date().toISOString()),
      updatedAt: String(raw.meta?.updatedAt || new Date().toISOString()),
    },
    profile,
    history,
    skills,
    notes,
    sessions,
    androidUsage,
  };
}

let dbSaveTimer = null;

function loadState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = buildSampleState();
      saveState(seeded, false);
      return seeded;
    }
    return sanitizeState(JSON.parse(raw));
  } catch {
    const seeded = buildSampleState();
    saveState(seeded, false);
    return seeded;
  }
}

function saveState(next, syncSqlite = true) {
  let serialized = '';
  try {
    serialized = JSON.stringify(next);
    window.localStorage.setItem(STORAGE_KEY, serialized);
  } catch {
    // Gracefully continue in-memory if storage quota is restricted
  }
  if (syncSqlite && bridge.isAndroid() && serialized) {
    if (dbSaveTimer) window.clearTimeout(dbSaveTimer);
    dbSaveTimer = window.setTimeout(() => {
      dbSaveTimer = null;
      bridge.dbSaveState(serialized);
    }, 350);
  }
}

let state = loadState();

function emit(reason = 'update') {
  state.meta.updatedAt = new Date().toISOString();
  saveState(state);
  listeners.forEach((fn) => {
    try {
      fn(state, reason);
    } catch (err) {
      console.error('[Stead store] subscriber error:', err);
    }
  });
}

function computeDelta(todayVal, yesterdayVal, { higherIsBetter = true, unit = '' } = {}) {
  const t = Number(todayVal) || 0;
  const y = Number(yesterdayVal) || 0;
  const diff = round1(t - y);
  const pct = y > 0 ? Math.round(((t - y) / y) * 100) : t > 0 ? 100 : 0;
  let direction = 'flat';
  if (diff > 0) direction = 'up';
  if (diff < 0) direction = 'down';
  const improved = direction === 'flat' ? null : higherIsBetter ? diff > 0 : diff < 0;
  const sign = diff > 0 ? '+' : '';
  return {
    today: t,
    yesterday: y,
    delta: diff,
    deltaFormatted: `${sign}${Number.isInteger(diff) ? diff : diff.toFixed(1)}${unit ? ` ${unit}` : ''}`,
    pct,
    direction,
    improved,
  };
}

function countNotesOnDate(dateKey) {
  return state.notes.filter((n) => {
    const d = new Date(n.createdAt);
    return !Number.isNaN(d.getTime()) && toDateKey(d) === dateKey;
  }).length;
}

function hasAnyActivity(day) {
  if (!day) return false;
  return (
    day.studyMins >= 15 ||
    day.runKm >= 0.5 ||
    day.runMins >= 10 ||
    day.pagesRead >= 5 ||
    day.brainrotUrgesSurfed >= 1 ||
    day.sleepHrs >= 6.5 ||
    (day.reflection && Boolean(day.reflection.smallWin))
  );
}

export const store = {
  STORAGE_KEY,
  SCHEMA_VERSION,
  MAX_ACTIVE_SKILLS,
  PILLAR_COLORS,

  getState() {
    return state;
  },

  subscribe(fn) {
    if (typeof fn !== 'function') return () => {};
    listeners.add(fn);
    return () => listeners.delete(fn);
  },

  update(mutator, reason = 'update') {
    mutator(state);
    emit(reason);
    return state;
  },

  getTodayKey,
  getYesterdayKey,
  toDateKey,
  getLastNDaysKeys,

  getDay(dateKey = getTodayKey()) {
    return state.history[dateKey] ? state.history[dateKey] : emptyDay();
  },

  ensureDay(dateKey = getTodayKey()) {
    if (!state.history[dateKey]) {
      state.history[dateKey] = emptyDay();
    }
    return state.history[dateKey];
  },

  updateDay(dateKey, patch, reason = 'day') {
    const day = this.ensureDay(dateKey);
    if (patch.reflection) {
      day.reflection = { ...day.reflection, ...patch.reflection };
    }
    if (patch.checklists) {
      day.checklists = {
        windDown: patch.checklists.windDown ? [...patch.checklists.windDown] : day.checklists.windDown,
        boundaries: patch.checklists.boundaries ? [...patch.checklists.boundaries] : day.checklists.boundaries,
      };
    }
    Object.keys(patch).forEach((k) => {
      if (k !== 'reflection' && k !== 'checklists') {
        day[k] = patch[k];
      }
    });
    state.history[dateKey] = sanitizeDay(day);
    emit(reason);
    return state.history[dateKey];
  },

  updateToday(patch, reason = 'today') {
    return this.updateDay(getTodayKey(), patch, reason);
  },

  incrementToday(field, delta, reason = 'today') {
    const key = getTodayKey();
    const day = this.ensureDay(key);
    const current = Number(day[field]) || 0;
    day[field] = current + (Number(delta) || 0);
    state.history[key] = sanitizeDay(day);
    emit(reason);
    return state.history[key][field];
  },

  toggleChecklistItem(listName, itemId, dateKey = getTodayKey()) {
    if (listName !== 'windDown' && listName !== 'boundaries') return false;
    const day = this.ensureDay(dateKey);
    const list = day.checklists[listName] || [];
    const exists = list.includes(itemId);
    day.checklists[listName] = exists ? list.filter((x) => x !== itemId) : [...list, itemId];
    emit('checklist');
    return !exists;
  },

  getTodayMetrics() {
    const key = getTodayKey();
    const day = this.getDay(key);
    const notesAdded = countNotesOnDate(key);
    return {
      dateKey: key,
      ...day,
      notesAdded,
      knowledgeScore: day.pagesRead + notesAdded * 10,
    };
  },

  getYesterdayMetrics() {
    const key = getYesterdayKey();
    const day = this.getDay(key);
    const notesAdded = countNotesOnDate(key);
    return {
      dateKey: key,
      ...day,
      notesAdded,
      knowledgeScore: day.pagesRead + notesAdded * 10,
    };
  },

  /**
   * Returns exact "You vs Yesterday" deltas across every core pillar.
   */
  getDeltas() {
    const today = this.getTodayMetrics();
    const yesterday = this.getYesterdayMetrics();
    return {
      study: computeDelta(today.studyMins, yesterday.studyMins, { higherIsBetter: true, unit: 'm' }),
      run: computeDelta(today.runKm, yesterday.runKm, { higherIsBetter: true, unit: 'km' }),
      sleep: computeDelta(today.sleepHrs, yesterday.sleepHrs, { higherIsBetter: true, unit: 'h' }),
      screenFree: computeDelta(today.phoneFreeHrs, yesterday.phoneFreeHrs, { higherIsBetter: true, unit: 'h' }),
      screenTime: computeDelta(today.phoneScreenMins, yesterday.phoneScreenMins, { higherIsBetter: false, unit: 'm' }),
      knowledge: computeDelta(today.pagesRead, yesterday.pagesRead, { higherIsBetter: true, unit: 'p' }),
      urgesSurfed: computeDelta(today.brainrotUrgesSurfed, yesterday.brainrotUrgesSurfed, { higherIsBetter: true, unit: '' }),
    };
  },

  getStreak() {
    let streak = 0;
    const cursor = new Date();
    cursor.setHours(12, 0, 0, 0);
    // Count today if active, otherwise allow checking from yesterday so streak doesn't punish mornings
    const todayKey = toDateKey(cursor);
    if (!hasAnyActivity(state.history[todayKey])) {
      cursor.setDate(cursor.getDate() - 1);
    }
    for (let i = 0; i < 365; i += 1) {
      const k = toDateKey(cursor);
      if (hasAnyActivity(state.history[k])) {
        streak += 1;
        cursor.setDate(cursor.getDate() - 1);
      } else {
        break;
      }
    }
    return streak;
  },

  /**
   * Computes a 1% daily compounding curve vs flat baseline + recent actual gentle index.
   * @param {number} [days=30]
   */
  getCompoundingCurve(days = 30) {
    const total = clamp(Math.round(days), 7, 120);
    const points = [];
    const goals = state.profile.dailyGoals;
    const recentKeys = getLastNDaysKeys(Math.min(14, total));
    const recentMap = new Map();

    recentKeys.forEach((k) => {
      const d = state.history[k];
      if (!d) return;
      const ratio =
        (clamp(d.studyMins / goals.studyMins, 0, 1.3) +
          clamp(d.runKm / goals.runKm, 0, 1.3) +
          clamp(d.sleepHrs / goals.sleepHrs, 0, 1.2) +
          clamp(d.phoneFreeHrs / goals.phoneFreeHrs, 0, 1.3)) /
        4;
      recentMap.set(k, ratio);
    });

    // Anchor actual cumulative index over the available history window
    let running = 1.0;
    const actualList = recentKeys.map((k) => {
      const r = recentMap.get(k);
      if (r !== undefined) {
        running *= 1 + (r - 0.55) * 0.022;
      }
      return round1(clamp(running, 0.92, 1.8) * 100) / 100;
    });

    for (let i = 0; i < total; i += 1) {
      const steady = Math.pow(1.01, i);
      const actual = i < actualList.length ? actualList[i] : null;
      points.push({
        day: i + 1,
        label: i === 0 ? 'Day 1' : i === total - 1 ? `Day ${total}` : `D${i + 1}`,
        stead: Number(steady.toFixed(3)),
        baseline: 1.0,
        actual,
      });
    }
    return points;
  },

  updateProfile(patch) {
    const merged = {
      ...state.profile,
      ...patch,
      dailyGoals: patch.dailyGoals
        ? { ...state.profile.dailyGoals, ...patch.dailyGoals }
        : state.profile.dailyGoals,
    };
    state.profile = sanitizeState({ ...state, profile: merged }).profile;
    emit('profile');
    return state.profile;
  },

  getActiveSkills() {
    return state.skills.filter((s) => !s.archived);
  },

  addSkill(input) {
    const activeCount = this.getActiveSkills().length;
    if (activeCount >= MAX_ACTIVE_SKILLS) {
      return { ok: false, error: `Keep focus calm: up to ${MAX_ACTIVE_SKILLS} active skills at a time. Archive one first.` };
    }
    const skill = {
      id: makeId('skill'),
      name: String(input?.name || '').trim().slice(0, 64),
      category: String(input?.category || 'Deep Craft').trim().slice(0, 36),
      targetHrs: clamp(Number(input?.targetHrs) || 25, 1, 2000),
      loggedMins: clamp(Number(input?.loggedMins) || 0, 0, 120000),
      color: /^#[0-9a-fA-F]{3,8}$/.test(String(input?.color || '')) ? String(input.color) : PILLAR_COLORS.mind,
      archived: false,
      milestones: Array.isArray(input?.milestones)
        ? input.milestones
            .filter((m) => String(m?.text || m || '').trim())
            .slice(0, 20)
            .map((m) => ({
              id: makeId('ms'),
              text: String(typeof m === 'string' ? m : m.text).trim().slice(0, 160),
              done: Boolean(typeof m === 'object' && m.done),
            }))
        : [],
    };
    if (!skill.name) return { ok: false, error: 'Give your skill a short, clear name.' };
    state.skills.push(skill);
    emit('skills');
    return { ok: true, skill };
  },

  updateSkill(id, patch) {
    const skill = state.skills.find((s) => s.id === id);
    if (!skill) return null;
    if (patch.name !== undefined) skill.name = String(patch.name).trim().slice(0, 64) || skill.name;
    if (patch.category !== undefined) skill.category = String(patch.category).trim().slice(0, 36) || skill.category;
    if (patch.targetHrs !== undefined) skill.targetHrs = clamp(Number(patch.targetHrs) || skill.targetHrs, 1, 2000);
    if (patch.loggedMins !== undefined) skill.loggedMins = clamp(Number(patch.loggedMins) || 0, 0, 120000);
    if (patch.color !== undefined && /^#[0-9a-fA-F]{3,8}$/.test(String(patch.color))) skill.color = String(patch.color);
    emit('skills');
    return skill;
  },

  archiveSkill(id) {
    const skill = state.skills.find((s) => s.id === id);
    if (!skill) return false;
    skill.archived = true;
    emit('skills');
    return true;
  },

  restoreSkill(id) {
    const skill = state.skills.find((s) => s.id === id);
    if (!skill) return { ok: false, error: 'Skill not found.' };
    if (!skill.archived) return { ok: true, skill };
    if (this.getActiveSkills().length >= MAX_ACTIVE_SKILLS) {
      return { ok: false, error: `Archive one of your ${MAX_ACTIVE_SKILLS} active skills before restoring another.` };
    }
    skill.archived = false;
    emit('skills');
    return { ok: true, skill };
  },

  deleteSkill(id) {
    const before = state.skills.length;
    state.skills = state.skills.filter((s) => s.id !== id);
    if (state.skills.length !== before) {
      emit('skills');
      return true;
    }
    return false;
  },

  toggleMilestone(skillId, milestoneId) {
    const skill = state.skills.find((s) => s.id === skillId);
    const ms = skill?.milestones.find((m) => m.id === milestoneId);
    if (!ms) return false;
    ms.done = !ms.done;
    emit('skills');
    return ms.done;
  },

  addMilestone(skillId, text) {
    const skill = state.skills.find((s) => s.id === skillId);
    const clean = String(text || '').trim().slice(0, 160);
    if (!skill || !clean) return null;
    const ms = { id: makeId('ms'), text: clean, done: false };
    skill.milestones.push(ms);
    emit('skills');
    return ms;
  },

  logSkillMinutes(skillId, mins) {
    const skill = state.skills.find((s) => s.id === skillId);
    if (!skill) return 0;
    const add = Math.max(0, Math.round(Number(mins) || 0));
    skill.loggedMins += add;
    emit('skills');
    return skill.loggedMins;
  },

  addNote(input) {
    const title = String(input?.title || '').trim().slice(0, 120);
    const takeaway = String(input?.takeaway || '').trim().slice(0, 2000);
    if (!title || !takeaway) {
      return { ok: false, error: 'Add both a title and a real takeaway to keep this note.' };
    }
    const note = {
      id: makeId('note'),
      title,
      source: String(input?.source || 'Personal observation').trim().slice(0, 100),
      sourceType: ['book', 'essay', 'podcast', 'life'].includes(input?.sourceType) ? input.sourceType : 'life',
      takeaway,
      tag: String(input?.tag || 'insight').trim().toLowerCase().slice(0, 32) || 'insight',
      createdAt: new Date().toISOString(),
      revisitedCount: 0,
    };
    state.notes.unshift(note);
    emit('notes');
    return { ok: true, note };
  },

  updateNote(id, patch) {
    const note = state.notes.find((n) => n.id === id);
    if (!note) return null;
    if (patch.title !== undefined) note.title = String(patch.title).trim().slice(0, 120) || note.title;
    if (patch.source !== undefined) note.source = String(patch.source).trim().slice(0, 100);
    if (patch.sourceType !== undefined && ['book', 'essay', 'podcast', 'life'].includes(patch.sourceType)) {
      note.sourceType = patch.sourceType;
    }
    if (patch.takeaway !== undefined) note.takeaway = String(patch.takeaway).trim().slice(0, 2000) || note.takeaway;
    if (patch.tag !== undefined) note.tag = String(patch.tag).trim().toLowerCase().slice(0, 32) || note.tag;
    emit('notes');
    return note;
  },

  deleteNote(id) {
    const before = state.notes.length;
    state.notes = state.notes.filter((n) => n.id !== id);
    if (state.notes.length !== before) {
      emit('notes');
      return true;
    }
    return false;
  },

  revisitNote(id) {
    const note = state.notes.find((n) => n.id === id);
    if (!note) return 0;
    note.revisitedCount += 1;
    emit('notes');
    return note.revisitedCount;
  },

  /**
   * Records a finished session and folds metrics into today's history automatically.
   */
  logSession({ type, label, durationSec, meta = {}, timestamp = new Date().toISOString() }) {
    const validType = ['run', 'study', 'sleep', 'detox'].includes(type) ? type : 'study';
    const sec = Math.max(0, Math.round(Number(durationSec) || 0));
    const session = {
      id: makeId('ses'),
      type: validType,
      label: String(label || validType).trim().slice(0, 80),
      durationSec: sec,
      meta: { ...meta },
      timestamp,
    };
    state.sessions.unshift(session);
    if (state.sessions.length > 400) state.sessions.length = 400;

    const todayKey = getTodayKey();
    const day = this.ensureDay(todayKey);
    const mins = Math.max(1, Math.round(sec / 60));

    if (validType === 'study') {
      day.studyMins += mins;
      if (meta.skillId) {
        const sk = state.skills.find((s) => s.id === meta.skillId);
        if (sk) sk.loggedMins += mins;
      }
      if (meta.phoneAway) {
        day.phoneFreeHrs = round1(day.phoneFreeHrs + sec / 3600);
      }
    } else if (validType === 'run') {
      const km = Math.max(0, Number(meta.distanceKm) || 0);
      day.runKm = round1(day.runKm + km);
      day.runMins += mins;
      if (meta.moodAfter >= 1 && meta.moodAfter <= 5) {
        day.moodScore = Math.round(meta.moodAfter);
      }
    } else if (validType === 'sleep') {
      const hrs = round1(sec / 3600);
      if (hrs >= 0.25) day.sleepHrs = hrs;
      if (meta.quality >= 1 && meta.quality <= 5) day.sleepQuality = Math.round(meta.quality);
      if (meta.morningEnergy >= 1 && meta.morningEnergy <= 5) day.energyScore = Math.round(meta.morningEnergy);
    } else if (validType === 'detox') {
      day.phoneFreeHrs = round1(day.phoneFreeHrs + sec / 3600);
      if (meta.urgesSurfed) {
        day.brainrotUrgesSurfed += Math.round(Number(meta.urgesSurfed) || 0);
      }
    }

    state.history[todayKey] = sanitizeDay(day);
    emit('session');
    return session;
  },

  /**
   * Computes humane "Work to Live" day rhythm & cutoff countdown.
   */
  getWorkCutoffInfo(now = new Date()) {
    const startH = Number(state.profile.workStartHour) || 9;
    const stopH = Number(state.profile.workStopHour) || 18;
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const startMin = startH * 60;
    const stopMin = stopH * 60;

    let status = 'during';
    let remainingMins = 0;
    let progress = 0;
    let phaseKey = 'focus';
    let phaseLabel = 'Focused Day';
    let label = '';
    let shortLabel = '';

    if (nowMin < startMin) {
      status = 'before';
      remainingMins = startMin - nowMin;
      const hrs = Math.floor(remainingMins / 60);
      const mins = remainingMins % 60;
      phaseKey = now.getHours() < 7 ? 'restore' : 'morning';
      phaseLabel = 'Quiet Morning';
      label = `Work begins in ${hrs > 0 ? `${hrs}h ` : ''}${mins}m — enjoy an unhurried morning.`;
      shortLabel = `Starts in ${hrs > 0 ? `${hrs}h ` : ''}${mins}m`;
      progress = 0;
    } else if (nowMin < stopMin) {
      status = 'during';
      remainingMins = stopMin - nowMin;
      const hrs = Math.floor(remainingMins / 60);
      const mins = remainingMins % 60;
      const total = Math.max(1, stopMin - startMin);
      progress = clamp((nowMin - startMin) / total, 0, 1);
      phaseKey = 'focus';
      phaseLabel = 'Work Hours';
      label = `${hrs > 0 ? `${hrs}h ` : ''}${mins}m left until you close work & reclaim your evening.`;
      shortLabel = `Work ends ${hrs > 0 ? `${hrs}h ` : ''}${mins}m`;
    } else {
      status = 'after';
      remainingMins = 0;
      progress = 1;
      const [bedH, bedM] = String(state.profile.bedtime || '22:45').split(':').map(Number);
      const bedMin = (bedH || 22) * 60 + (bedM || 45);
      const toBed = bedMin > nowMin ? bedMin - nowMin : 0;
      if (now.getHours() >= 21 || (toBed > 0 && toBed <= 90)) {
        phaseKey = 'restore';
        phaseLabel = 'Evening Rest';
        label = 'Wind down gently — screens aside, let tomorrow meet a rested mind.';
        shortLabel = 'Evening Rest';
      } else {
        phaseKey = 'live';
        phaseLabel = 'Live Hours';
        label = 'Work is closed for today. Go live, move, rest, or be with people you love.';
        shortLabel = 'Off the clock';
      }
    }

    return {
      status,
      remainingMins,
      progress,
      phaseKey,
      phaseLabel,
      label,
      shortLabel,
      workStartHour: startH,
      workStopHour: stopH,
      currentHour: nowMin / 60,
    };
  },

  exportJSON() {
    return JSON.stringify(state, null, 2);
  },

  importJSON(jsonString) {
    try {
      const parsed = JSON.parse(jsonString);
      if (!parsed || typeof parsed !== 'object' || !parsed.history) {
        return { ok: false, error: 'That file does not look like a valid Stead backup.' };
      }
      state = sanitizeState(parsed);
      emit('import');
      return { ok: true };
    } catch {
      return { ok: false, error: 'Could not read that JSON backup file.' };
    }
  },

  updateIslandConfig(patch = {}) {
    const merged = { ...(state.profile.islandConfig || defaultIslandConfig()), ...patch };
    state.profile.islandConfig = sanitizeState({ ...state, profile: { ...state.profile, islandConfig: merged } }).profile.islandConfig;
    emit('islandConfig');
    return state.profile.islandConfig;
  },

  updateAlarms(patch = {}) {
    const merged = { ...(state.profile.alarms || defaultAlarms()), ...patch };
    state.profile.alarms = sanitizeState({ ...state, profile: { ...state.profile, alarms: merged } }).profile.alarms;
    emit('alarms');
    return state.profile.alarms;
  },

  updateSyncConfig(patch = {}) {
    const merged = { ...(state.profile.sync || defaultSync()), ...patch };
    state.profile.sync = sanitizeState({ ...state, profile: { ...state.profile, sync: merged } }).profile.sync;
    emit('sync');
    return state.profile.sync;
  },

  getAlarmPayload() {
    const p = state.profile;
    const alarms = p.alarms || defaultAlarms();
    const [bedH, bedM] = String(p.bedtime || '22:45').split(':').map(Number);
    // Bedtime wind-down fires 30 minutes before target bedtime
    let windMin = ((bedH || 22) * 60 + (bedM || 45) - 30 + 1440) % 1440;
    const [wakeH, wakeM] = String(p.wakeTime || '06:45').split(':').map(Number);
    return {
      workStopEnabled: Boolean(alarms.workStopEnabled),
      workStopHour: clamp(Math.floor(Number(p.workStopHour) || 18), 0, 23),
      workStopMinute: 0,
      bedtimeEnabled: Boolean(alarms.bedtimeEnabled),
      bedtimeHour: Math.floor(windMin / 60),
      bedtimeMinute: windMin % 60,
      morningEnabled: Boolean(alarms.morningEnabled),
      morningHour: clamp(wakeH || 6, 0, 23),
      morningMinute: clamp(wakeM || 45, 0, 59),
    };
  },

  setAndroidUsage(snap) {
    if (!snap || typeof snap !== 'object') return state.androidUsage;
    const clean = sanitizeState({ ...state, androidUsage: snap }).androidUsage;
    state.androidUsage = clean;
    if (clean.granted) {
      if (clean.todayScreenMins > 0) {
        this.ensureDay(getTodayKey()).phoneScreenMins = clean.todayScreenMins;
      }
      if (clean.yesterdayScreenMins > 0) {
        this.ensureDay(getYesterdayKey()).phoneScreenMins = clean.yesterdayScreenMins;
      }
    }
    emit('usage');
    return clean;
  },

  getUsageStats() {
    return state.androidUsage || defaultAndroidUsage();
  },

  hydrateFromNative() {
    if (!bridge.isAndroid()) return false;
    try {
      const raw = bridge.dbLoadState();
      if (!raw) {
        bridge.dbSaveState(JSON.stringify(state));
        return false;
      }
      const nativeState = sanitizeState(JSON.parse(raw));
      const localTs = Date.parse(state.meta?.updatedAt || '') || 0;
      const nativeTs = Date.parse(nativeState.meta?.updatedAt || '') || 0;
      if (nativeTs > localTs) {
        // Keep local non-empty syncKey if SQLite backup omitted it
        const localKey = state.profile?.sync?.syncKey || '';
        state = nativeState;
        if (!state.profile.sync.syncKey && localKey) state.profile.sync.syncKey = localKey;
        saveState(state, false);
        listeners.forEach((fn) => {
          try { fn(state, 'hydrate'); } catch { /* ignore */ }
        });
        return true;
      }
      return false;
    } catch {
      return false;
    }
  },

  async pairSyncServer(serverUrl, deviceName = 'Stead Device', existingKey = '') {
    const base = String(serverUrl || '').trim().replace(/\/+$/, '');
    if (!/^https?:\/\/.+/i.test(base)) {
      return { ok: false, error: 'Enter a valid http:// or https:// server address.' };
    }
    try {
      const res = await fetch(`${base}/api/pair`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deviceName: String(deviceName || 'Stead Device').slice(0, 64),
          existingKey: String(existingKey || '').trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok || !data.syncKey) {
        return { ok: false, error: data.error || `Pairing failed (${res.status}).` };
      }
      this.updateSyncConfig({
        serverUrl: base,
        syncKey: data.syncKey,
        deviceName: String(deviceName || 'Stead Device').slice(0, 64),
      });
      return { ok: true, syncKey: data.syncKey, pairCode: data.pairCode || '', deviceCount: data.deviceCount || 1 };
    } catch (err) {
      return { ok: false, error: `Could not reach sync server (${err?.message || 'network error'}).` };
    }
  },

  async syncNow(mode = 'both') {
    const syncCfg = state.profile.sync || defaultSync();
    const base = String(syncCfg.serverUrl || '').trim().replace(/\/+$/, '');
    const key = String(syncCfg.syncKey || '').trim();
    if (!base || !key) {
      return { ok: false, error: 'Pair with a sync server first.' };
    }
    try {
      const headers = { 'Content-Type': 'application/json', 'X-Stead-Key': key };
      let pulled = false;
      let pushed = false;

      if (mode === 'both' || mode === 'pull') {
        const getRes = await fetch(`${base}/api/state`, { method: 'GET', headers });
        const getData = await getRes.json().catch(() => ({}));
        if (!getRes.ok) {
          return { ok: false, error: getData.error || `Sync pull failed (${getRes.status}).` };
        }
        const remoteState = getData.state;
        const remoteTs = Date.parse(remoteState?.meta?.updatedAt || getData.updatedAt || '') || 0;
        const localTs = Date.parse(state.meta?.updatedAt || '') || 0;
        if (remoteState && (mode === 'pull' || remoteTs > localTs)) {
          const next = sanitizeState(remoteState);
          next.profile.sync = { ...state.profile.sync, lastSyncedAt: new Date().toISOString() };
          state = next;
          pulled = true;
          emit('sync');
        }
      }

      if ((mode === 'both' || mode === 'push') && !pulled) {
        const clone = JSON.parse(JSON.stringify(state));
        if (clone.profile?.sync) clone.profile.sync.syncKey = '';
        const putRes = await fetch(`${base}/api/state`, {
          method: 'PUT',
          headers,
          body: JSON.stringify({ state: clone }),
        });
        const putData = await putRes.json().catch(() => ({}));
        if (!putRes.ok || !putData.ok) {
          return { ok: false, error: putData.error || `Sync push failed (${putRes.status}).` };
        }
        pushed = true;
        this.updateSyncConfig({ lastSyncedAt: putData.updatedAt || new Date().toISOString() });
      }

      // Upload real usage snapshot opportunistically
      if (state.androidUsage?.granted) {
        this.uploadUsageSnapshot().catch(() => {});
      }

      return { ok: true, pulled, pushed, lastSyncedAt: state.profile.sync.lastSyncedAt };
    } catch (err) {
      return { ok: false, error: `Sync failed (${err?.message || 'network error'}).` };
    }
  },

  async uploadUsageSnapshot() {
    const syncCfg = state.profile.sync || defaultSync();
    const base = String(syncCfg.serverUrl || '').trim().replace(/\/+$/, '');
    const key = String(syncCfg.syncKey || '').trim();
    if (!base || !key || !state.androidUsage?.granted) return { ok: false };
    try {
      const res = await fetch(`${base}/api/usage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Stead-Key': key },
        body: JSON.stringify({ ...state.androidUsage, dateKey: getTodayKey() }),
      });
      return { ok: res.ok };
    } catch {
      return { ok: false };
    }
  },

  resetToSample() {
    state = buildSampleState();
    emit('reset');
    return state;
  },

  resetToFresh() {
    state = buildFreshState(state.profile);
    emit('reset');
    return state;
  },
};
