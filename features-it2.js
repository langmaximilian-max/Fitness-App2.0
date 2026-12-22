// ════════════════════════════════════════════════════════════════════════════
// STRENGTHIQ — ITERATION 2 FEATURE MODULE
// Features: Set Types & Supersets, Per-Ex Rest & Gym-PWA, Pinned Notes,
// Plate Calculator & 1-Click Warm-up Pyramid, Interactive Muscle Heatmap &
// MEV/MAV/MRV Traffic-Light, Shareable Workout-Recap-Card (PNG)
// ════════════════════════════════════════════════════════════════════════════

function escapeHtmlIt2(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// ── 1. SET TYPES (N / W / D / F) & SUPERSETS ─────────────────────────────────
const SET_TYPES_IT2 = ['N', 'W', 'D', 'F'];

function getSetType(s) {
  if (!s || !s.type) return 'N';
  const t = String(s.type).toUpperCase();
  return (t === 'W' || t === 'D' || t === 'F') ? t : 'N';
}

function isWorkingSet(s) {
  return !!s && getSetType(s) !== 'W';
}

function getWorkingSetNumber(sets, idx) {
  let n = 0;
  for (let i = 0; i <= idx && i < sets.length; i++) {
    if (isWorkingSet(sets[i])) n++;
  }
  return Math.max(1, n);
}

function renderWmSetChips(wid, e, si) {
  const eidSafe = String(e.id).replace(/'/g, "''");
  return (e.sets || []).map((st, i) => {
    const t = getSetType(st);
    const tCls = t !== 'N' ? (' st-' + t.toLowerCase()) : '';
    const cls = (st.done ? 'done' : i === si ? 'current' : '') + tCls;
    let lbl;
    if (t === 'N') {
      lbl = st.done ? '✓' : String(getWorkingSetNumber(e.sets, i));
    } else {
      lbl = st.done ? (t + '✓') : t;
    }
    return '<div class="wm-chip ' + cls + '" onclick="wmJumpToSet(' + wid + ',\'' + eidSafe + '\',' + i + ')">' + lbl + '</div>';
  }).join('');
}

function formatDoneBtnLabel(sets, si) {
  const s = sets[si];
  const t = getSetType(s);
  if (t === 'W') return '✓ WARM-UP ABSCHLIESSEN';
  if (t === 'D') return '✓ DROPSET ABSCHLIESSEN';
  if (t === 'F') return '✓ FAILURE-SATZ ABSCHLIESSEN';
  return '✓ SATZ ' + getWorkingSetNumber(sets, si) + ' ABSCHLIESSEN';
}

function setSetType(wid, eid, si, type) {
  const w = WKS.find(x => x.id == wid);
  const e = w && w.exercises.find(x => String(x.id) === String(eid));
  if (!e || !e.sets[si]) return;
  const valid = SET_TYPES_IT2.includes(type) ? type : 'N';
  e.sets[si].type = valid;
  sv();
  if (!window._wmSetIdx) window._wmSetIdx = {};
  window._wmSetIdx[eid] = si;
  wmRefreshExView(wid, e, si);
}

function cycleSetType(wid, eid, si) {
  const w = WKS.find(x => x.id == wid);
  const e = w && w.exercises.find(x => String(x.id) === String(eid));
  if (!e || !e.sets[si]) return;
  const cur = getSetType(e.sets[si]);
  const next = SET_TYPES_IT2[(SET_TYPES_IT2.indexOf(cur) + 1) % SET_TYPES_IT2.length];
  setSetType(wid, eid, si, next);
}

// Supersets
function getSupersetPartners(w, e) {
  if (!w || !e || !e.supersetGroup) return [];
  const res = [];
  (w.exercises || []).forEach((ex, idx) => {
    if (ex && String(ex.id) !== String(e.id) && ex.supersetGroup === e.supersetGroup) {
      res.push({ ex, idx });
    }
  });
  return res;
}

function getNextSupersetGroup(w) {
  const used = new Set((w.exercises || []).map(x => x.supersetGroup).filter(Boolean));
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  for (let i = 0; i < letters.length; i++) {
    if (!used.has(letters[i])) return letters[i];
  }
  return 'S' + (used.size + 1);
}

function openSupersetModal(wid, eid) {
  const w = WKS.find(x => x.id == wid);
  const e = w && w.exercises.find(x => String(x.id) === String(eid));
  if (!w || !e) return;
  const sub = document.getElementById('it2-ss-sub');
  const list = document.getElementById('it2-ss-list');
  if (!list) return;
  if (sub) {
    sub.textContent = e.supersetGroup
      ? e.name + ' ist aktuell in Supersatz ' + e.supersetGroup + '.'
      : 'Wähle eine Partner-Übung für ' + e.name + ':';
  }
  const eidSafe = String(e.id).replace(/'/g, "''");
  let html = '';
  if (e.supersetGroup) {
    html += '<button type="button" onclick="unlinkSuperset(' + wid + ',\'' + eidSafe + '\')" style="width:100%;min-height:46px;background:var(--danger-bg);border:1px solid var(--danger-border);border-radius:11px;color:var(--danger);font-family:inherit;font-size:0.84rem;font-weight:700;cursor:pointer;touch-action:manipulation;margin-bottom:4px">✕ Aus Supersatz ' + e.supersetGroup + ' lösen</button>';
  }
  const others = (w.exercises || []).filter(x => String(x.id) !== String(e.id));
  if (!others.length) {
    html += '<div style="padding:14px;text-align:center;color:var(--muted);font-size:0.82rem">Füge erst eine weitere Übung zum Training hinzu.</div>';
  } else {
    others.forEach(other => {
      const oidSafe = String(other.id).replace(/'/g, "''");
      const linked = e.supersetGroup && other.supersetGroup === e.supersetGroup;
      html += '<button type="button" onclick="linkSuperset(' + wid + ',\'' + eidSafe + '\',\'' + oidSafe + '\')" style="width:100%;min-height:48px;background:' + (linked ? 'var(--accent-bg)' : 'var(--surface)') + ';border:1.5px solid ' + (linked ? 'var(--accent)' : 'var(--border)') + ';border-radius:11px;padding:10px 14px;color:var(--text);font-family:inherit;font-size:0.84rem;font-weight:600;cursor:pointer;touch-action:manipulation;display:flex;align-items:center;justify-content:space-between;gap:8px;text-align:left">'
        + '<span>' + escapeHtmlIt2(other.name) + '</span>'
        + (other.supersetGroup ? '<span class="ss-badge">SS ' + other.supersetGroup + '</span>' : '<span style="font-size:0.74rem;color:var(--accent);font-weight:700">+ Verknüpfen</span>')
        + '</button>';
    });
  }
  list.innerHTML = html;
  const mo = document.getElementById('mo-superset');
  if (mo) mo.classList.add('open');
}

function linkSuperset(wid, eid, partnerEid) {
  const w = WKS.find(x => x.id == wid);
  const e = w && w.exercises.find(x => String(x.id) === String(eid));
  const p = w && w.exercises.find(x => String(x.id) === String(partnerEid));
  if (!w || !e || !p) return;
  const group = e.supersetGroup || p.supersetGroup || getNextSupersetGroup(w);
  e.supersetGroup = group;
  p.supersetGroup = group;
  sv();
  closeModal('mo-superset');
  showToast('🔗 Supersatz ' + group + ' verknüpft');
  renderToday();
}

function unlinkSuperset(wid, eid) {
  const w = WKS.find(x => x.id == wid);
  const e = w && w.exercises.find(x => String(x.id) === String(eid));
  if (!w || !e) return;
  const oldGroup = e.supersetGroup;
  delete e.supersetGroup;
  // If only 1 exercise remains in oldGroup, clean it up too
  if (oldGroup) {
    const remaining = w.exercises.filter(x => x.supersetGroup === oldGroup);
    if (remaining.length === 1) delete remaining[0].supersetGroup;
  }
  sv();
  closeModal('mo-superset');
  showToast('Supersatz gelöst');
  renderToday();
}

// ── 2. PER-EXERCISE REST DURATION + GYM-PWA-MODUS ────────────────────────────
const LS_EX_REST = 'tl_ex_rest';
const LS_GYM_PWA = 'tl_gym_pwa';
let _it2RestModalCtx = null;

function getExRestMap() {
  try { return JSON.parse(localStorage.getItem(LS_EX_REST) || '{}') || {}; } catch (e) { return {}; }
}

function hasCustomExerciseRest(exName) {
  if (!exName) return false;
  const map = getExRestMap();
  return typeof map[exName] === 'number' && map[exName] > 0;
}

function getExerciseRestSec(exName) {
  if (exName) {
    const map = getExRestMap();
    if (typeof map[exName] === 'number' && map[exName] > 0) return map[exName];
  }
  const prof = typeof getActiveProfile === 'function' ? getActiveProfile() : null;
  return (prof && prof.restSec) ? prof.restSec : 90;
}

function setExerciseRestSec(exName, sec) {
  if (!exName) return;
  const map = getExRestMap();
  const n = parseInt(sec, 10);
  if (!n || n <= 0) {
    delete map[exName];
  } else {
    map[exName] = Math.max(10, Math.min(600, n));
  }
  try { localStorage.setItem(LS_EX_REST, JSON.stringify(map)); } catch (e) {}
}

function openExRestModal(wid, eid) {
  const w = WKS.find(x => x.id == wid);
  const e = w && w.exercises.find(x => String(x.id) === String(eid));
  if (!e) return;
  _it2RestModalCtx = { wid, eid, exName: e.name };
  const curSec = getExerciseRestSec(e.name);
  const prof = typeof getActiveProfile === 'function' ? getActiveProfile() : { restSec: 90 };
  const sub = document.getElementById('it2-rest-sub');
  if (sub) sub.textContent = e.name + ' · Profil-Standard: ' + (prof.restSec || 90) + 's';
  const presets = [45, 60, 90, 120, 180];
  const pEl = document.getElementById('it2-rest-presets');
  if (pEl) {
    pEl.innerHTML = presets.map(sec =>
      '<button type="button" class="plate-preset-btn ' + (curSec === sec ? 'active' : '') + '" onclick="applyExRestPreset(' + sec + ')">' + sec + 's</button>'
    ).join('');
  }
  const inp = document.getElementById('it2-rest-custom');
  if (inp) inp.value = String(curSec);
  const mo = document.getElementById('mo-ex-rest');
  if (mo) mo.classList.add('open');
}

function applyExRestPreset(sec) {
  if (!_it2RestModalCtx) return;
  setExerciseRestSec(_it2RestModalCtx.exName, sec);
  closeModal('mo-ex-rest');
  showToast('⏱ Pausenzeit: ' + sec + 's für ' + _it2RestModalCtx.exName);
  renderToday();
}

function saveCustomExRest() {
  if (!_it2RestModalCtx) return;
  const inp = document.getElementById('it2-rest-custom');
  const val = parseInt(inp && inp.value, 10);
  if (!val || val < 10 || val > 600) {
    showToast('Bitte 10–600 Sekunden eingeben');
    return;
  }
  setExerciseRestSec(_it2RestModalCtx.exName, val);
  closeModal('mo-ex-rest');
  showToast('⏱ Pausenzeit: ' + val + 's gespeichert');
  renderToday();
}

function resetExRestToDefault() {
  if (!_it2RestModalCtx) return;
  setExerciseRestSec(_it2RestModalCtx.exName, 0);
  closeModal('mo-ex-rest');
  showToast('⏱ Profil-Standard wiederhergestellt');
  renderToday();
}

// Gym-PWA-Modus (Wake Lock, Vibration, Web Audio Chime)
let _it2WakeLock = null;
let _it2AudioCtx = null;

function getGymPwaCfg() {
  const def = { wakeLock: true, vibrate: true, sound: true };
  try {
    const raw = JSON.parse(localStorage.getItem(LS_GYM_PWA) || 'null');
    if (!raw || typeof raw !== 'object') return def;
    return {
      wakeLock: raw.wakeLock !== false,
      vibrate: raw.vibrate !== false,
      sound: raw.sound !== false
    };
  } catch (e) {
    return def;
  }
}

function setGymPwaCfg(cfg) {
  try { localStorage.setItem(LS_GYM_PWA, JSON.stringify(cfg)); } catch (e) {}
}

function syncGymPwaUI() {
  const cfg = getGymPwaCfg();
  ['wakeLock', 'vibrate', 'sound'].forEach(k => {
    const sw1 = document.getElementById('it2-sw-prof-' + k);
    const sw2 = document.getElementById('it2-sw-quick-' + k);
    if (sw1) sw1.classList.toggle('on', !!cfg[k]);
    if (sw2) sw2.classList.toggle('on', !!cfg[k]);
  });
  const wlEl = document.getElementById('it2-wakelock-status');
  if (wlEl) {
    if (!('wakeLock' in navigator)) {
      wlEl.textContent = 'Vom Browser nicht unterstützt (Fallback aktiv)';
    } else if (_it2WakeLock && !_it2WakeLock.released) {
      wlEl.textContent = 'Aktiv — Bildschirm bleibt an';
    } else {
      wlEl.textContent = cfg.wakeLock ? 'Bereit — aktiviert im Training' : 'Ausgeschaltet';
    }
  }
}

function toggleGymPwaOpt(key) {
  const cfg = getGymPwaCfg();
  cfg[key] = !cfg[key];
  setGymPwaCfg(cfg);
  if (key === 'sound' && cfg.sound) unlockGymAudio();
  if (key === 'wakeLock') {
    if (cfg.wakeLock) acquireWakeLock();
    else releaseWakeLock();
  }
  syncGymPwaUI();
}

function openGymPwaModal() {
  syncGymPwaUI();
  const mo = document.getElementById('mo-gym-pwa');
  if (mo) mo.classList.add('open');
}

async function acquireWakeLock() {
  const cfg = getGymPwaCfg();
  if (!cfg.wakeLock) return false;
  if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return false;
  if (_it2WakeLock && !_it2WakeLock.released) return true;
  try {
    _it2WakeLock = await navigator.wakeLock.request('screen');
    _it2WakeLock.addEventListener('release', () => { syncGymPwaUI(); });
    syncGymPwaUI();
    return true;
  } catch (e) {
    return false;
  }
}

async function releaseWakeLock() {
  if (_it2WakeLock) {
    try { await _it2WakeLock.release(); } catch (e) {}
    _it2WakeLock = null;
    syncGymPwaUI();
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      const cfg = getGymPwaCfg();
      const hasActiveWk = document.body && (document.body.classList.contains('workout-active') || document.querySelector('.wm-wrap'));
      if (cfg.wakeLock && hasActiveWk) acquireWakeLock();
    }
  });
}

function unlockGymAudio() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!_it2AudioCtx) _it2AudioCtx = new AC();
    if (_it2AudioCtx.state === 'suspended') _it2AudioCtx.resume();
    return _it2AudioCtx;
  } catch (e) {
    return null;
  }
}

function playRestDoneChime() {
  try {
    const ctx = unlockGymAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [880, 1174.66]; // A5 -> D6 subtle crisp gym chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.13);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.13);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.13 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.13 + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.13);
      osc.stop(now + idx * 0.13 + 0.26);
    });
  } catch (e) {}
}

function triggerRestDoneFeedback() {
  const cfg = getGymPwaCfg();
  if (cfg.vibrate && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try { navigator.vibrate([180, 90, 220]); } catch (e) {}
  }
  if (cfg.sound) {
    playRestDoneChime();
  }
  if (typeof showToast === 'function') {
    showToast('⏱ Satzpause vorbei — weiter geht\'s!');
  }
}

// ── 3. PINNED EXERCISE NOTES ─────────────────────────────────────────────────
const LS_EX_NOTES = 'tl_ex_notes';
let _it2NoteModalCtx = null;

function getExNotesMap() {
  try { return JSON.parse(localStorage.getItem(LS_EX_NOTES) || '{}') || {}; } catch (e) { return {}; }
}

function getExerciseNote(exName) {
  if (!exName) return '';
  const map = getExNotesMap();
  return typeof map[exName] === 'string' ? map[exName].trim() : '';
}

function setExerciseNote(exName, text) {
  if (!exName) return;
  const map = getExNotesMap();
  const clean = String(text || '').trim();
  if (!clean) delete map[exName];
  else map[exName] = clean;
  try { localStorage.setItem(LS_EX_NOTES, JSON.stringify(map)); } catch (e) {}
}

function openExNoteModal(wid, eid) {
  const w = WKS.find(x => x.id == wid);
  const e = w && w.exercises.find(x => String(x.id) === String(eid));
  if (!e) return;
  _it2NoteModalCtx = { wid, eid, exName: e.name };
  const sub = document.getElementById('it2-note-sub');
  const inp = document.getElementById('it2-note-input');
  if (sub) sub.textContent = e.name + ' (wird in jedem Training angezeigt)';
  if (inp) inp.value = getExerciseNote(e.name);
  const mo = document.getElementById('mo-ex-note');
  if (mo) mo.classList.add('open');
  setTimeout(() => { if (inp) inp.focus(); }, 120);
}

function saveExNoteModal() {
  if (!_it2NoteModalCtx) return;
  const inp = document.getElementById('it2-note-input');
  setExerciseNote(_it2NoteModalCtx.exName, inp ? inp.value : '');
  closeModal('mo-ex-note');
  showToast('📌 Notiz angepinnt');
  renderToday();
}

function clearExNoteModal() {
  if (!_it2NoteModalCtx) return;
  setExerciseNote(_it2NoteModalCtx.exName, '');
  closeModal('mo-ex-note');
  showToast('Notiz entfernt');
  renderToday();
}

// ── 4. PLATE CALCULATOR & 1-CLICK WARM-UP PYRAMID ───────────────────────────
const LS_PLATE_CFG = 'tl_plate_cfg';
const ALL_PLATES_IT2 = [25, 20, 15, 10, 5, 2.5, 1.25];
const PLATE_STYLES_IT2 = {
  25:   { bg: '#E53935', fg: '#FFFFFF', h: 80, w: 18 },
  20:   { bg: '#1E88E5', fg: '#FFFFFF', h: 76, w: 17 },
  15:   { bg: '#FDD835', fg: '#111111', h: 68, w: 16 },
  10:   { bg: '#43A047', fg: '#FFFFFF', h: 60, w: 15 },
  5:    { bg: '#E2E8F0', fg: '#111111', h: 50, w: 14 },
  2.5:  { bg: '#FF5A00', fg: '#FFFFFF', h: 42, w: 13 },
  1.25: { bg: '#94A3B8', fg: '#090A0C', h: 34, w: 12 }
};

let _it2PlateCtx = { wid: null, eid: null, targetKg: 60 };

function getPlateCfg() {
  const def = { barKg: 20, plates: [25, 20, 15, 10, 5, 2.5, 1.25] };
  try {
    const raw = JSON.parse(localStorage.getItem(LS_PLATE_CFG) || 'null');
    if (!raw || typeof raw !== 'object') return def;
    const barKg = [20, 15, 10, 0].includes(Number(raw.barKg)) ? Number(raw.barKg) : 20;
    const plates = Array.isArray(raw.plates) && raw.plates.length
      ? raw.plates.map(Number).filter(p => ALL_PLATES_IT2.includes(p))
      : def.plates;
    return { barKg, plates: plates.length ? plates : def.plates };
  } catch (e) {
    return def;
  }
}

function savePlateCfg(cfg) {
  try { localStorage.setItem(LS_PLATE_CFG, JSON.stringify(cfg)); } catch (e) {}
}

function calculatePlates(targetKg, barKg, availablePlates) {
  const t = Math.max(0, Number(targetKg) || 0);
  const b = Math.max(0, Number(barKg) || 0);
  const avail = (availablePlates || ALL_PLATES_IT2)
    .map(Number)
    .filter(p => p > 0)
    .sort((a, z) => z - a);

  if (t <= b) {
    return {
      targetKg: t,
      barKg: b,
      perSideTarget: 0,
      platesPerSide: [],
      actualKg: b,
      remainderKg: +(t - b).toFixed(2),
      underBar: t < b
    };
  }

  let remSide = (t - b) / 2;
  const platesPerSide = [];
  let loadedSide = 0;

  for (let i = 0; i < avail.length; i++) {
    const p = avail[i];
    const count = Math.floor((remSide + 1e-9) / p);
    if (count > 0) {
      platesPerSide.push({ kg: p, count });
      loadedSide += p * count;
      remSide = +(remSide - p * count).toFixed(4);
    }
  }

  const actualKg = +(b + loadedSide * 2).toFixed(2);
  const remainderKg = +(t - actualKg).toFixed(2);
  return {
    targetKg: t,
    barKg: b,
    perSideTarget: +((t - b) / 2).toFixed(2),
    platesPerSide,
    actualKg,
    remainderKg,
    underBar: false
  };
}

function openPlateCalcModal(wid, eid) {
  const w = WKS.find(x => x.id == wid);
  const e = w && w.exercises.find(x => String(x.id) === String(eid));
  let initKg = 60;
  if (e) {
    const forcedSi = window._wmSetIdx && window._wmSetIdx[e.id] !== undefined ? window._wmSetIdx[e.id] : -1;
    const autoSi = e.sets.findIndex(s => !s.done);
    const si = forcedSi >= 0 && forcedSi < e.sets.length ? forcedSi : (autoSi >= 0 ? autoSi : 0);
    const curS = e.sets[si];
    const kgVal = parseFloat(curS && curS.kg);
    if (kgVal > 0) initKg = kgVal;
    else {
      const firstKg = e.sets.map(s => parseFloat(s.kg) || 0).find(k => k > 0);
      if (firstKg) initKg = firstKg;
    }
  }
  _it2PlateCtx = { wid, eid, targetKg: initKg };
  renderPlateCalcModal();
  const mo = document.getElementById('mo-plate-calc');
  if (mo) mo.classList.add('open');
}

function renderPlateCalcModal() {
  const el = document.getElementById('it2-plate-content');
  if (!el) return;
  const cfg = getPlateCfg();
  const res = calculatePlates(_it2PlateCtx.targetKg, cfg.barKg, cfg.plates);

  // Build sleeve discs HTML (one side, largest inside -> smallest outside)
  let discsHtml = '';
  res.platesPerSide.forEach(item => {
    const st = PLATE_STYLES_IT2[item.kg] || { bg: '#FF5A00', fg: '#fff', h: 48, w: 14 };
    for (let c = 0; c < item.count; c++) {
      discsHtml += '<div class="plate-disc" style="background:' + st.bg + ';color:' + st.fg + ';height:' + st.h + 'px;width:' + st.w + 'px">' + item.kg + '</div>';
    }
  });
  if (!discsHtml) {
    discsHtml = '<span style="position:relative;z-index:1;font-size:0.7rem;color:var(--muted);padding:0 12px">Keine Scheiben</span>';
  }

  const perSideSummary = res.platesPerSide.length
    ? res.platesPerSide.map(p => '<strong>' + p.count + '× ' + p.kg + ' kg</strong>').join(' · ')
    : 'Nur Stange (' + cfg.barKg + ' kg)';

  let hintHtml = '';
  if (res.underBar) {
    hintHtml = '<div style="font-size:0.74rem;color:var(--warn);margin-top:6px">⚠ Zielgewicht liegt unter dem Stangengewicht (' + cfg.barKg + ' kg).</div>';
  } else if (Math.abs(res.remainderKg) > 0.01) {
    hintHtml = '<div style="font-size:0.74rem;color:var(--warn);margin-top:6px">⚠ Exakt mit aktiven Scheiben: <strong>' + res.actualKg + ' kg</strong> (Rest: ' + (res.remainderKg > 0 ? '+' : '') + res.remainderKg + ' kg)</div>';
  } else {
    hintHtml = '<div style="font-size:0.74rem;color:var(--success);margin-top:6px">✓ Exakt ' + res.actualKg + ' kg (' + res.perSideTarget + ' kg pro Seite)</div>';
  }

  const eidSafe = String(_it2PlateCtx.eid || '').replace(/'/g, "''");

  el.innerHTML =
    // Target weight stepper
    '<div style="display:flex;align-items:center;gap:8px;margin:10px 0 4px">'
      + '<button type="button" class="wm-big-adj" style="min-width:48px;min-height:48px" onclick="plateCalcAdjKg(-2.5)">−</button>'
      + '<div style="flex:1;text-align:center">'
        + '<input type="number" id="it2-plate-kg-inp" value="' + _it2PlateCtx.targetKg + '" step="0.5" min="0" inputmode="decimal" oninput="plateCalcSetWeight(this.value)" style="width:100%;text-align:center;min-height:48px;background:var(--surface);border:1.5px solid var(--border2);border-radius:12px;color:var(--text);font-family:inherit;font-size:1.35rem;font-weight:800;font-variant-numeric:tabular-nums">'
      + '</div>'
      + '<button type="button" class="wm-big-adj" style="min-width:48px;min-height:48px" onclick="plateCalcAdjKg(2.5)">+</button>'
    + '</div>'

    // Barbell visual
    + '<div class="plate-barbell-viz">'
      + '<div class="plate-sleeve-wrap">'
        + (cfg.barKg > 0 ? '<div class="plate-bar-shaft"></div><div class="plate-bar-collar"></div>' : '')
        + '<div class="plate-sleeve">' + discsHtml + '</div>'
      + '</div>'
    + '</div>'

    // Per-side breakdown
    + '<div style="background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:10px 12px;margin-bottom:12px;text-align:center">'
      + '<div style="font-size:0.65rem;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:var(--muted);margin-bottom:4px">PRO SEITE LADEN</div>'
      + '<div style="font-size:0.9rem;color:var(--text);font-variant-numeric:tabular-nums">' + perSideSummary + '</div>'
      + hintHtml
    + '</div>'

    // Bar weight selector
    + '<div style="font-size:0.66rem;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:var(--muted);margin-bottom:6px">STANGE</div>'
    + '<div class="plate-preset-grid">'
      + [20, 15, 10, 0].map(b =>
          '<button type="button" class="plate-preset-btn ' + (cfg.barKg === b ? 'active' : '') + '" onclick="plateCalcSetBar(' + b + ')">' + (b === 0 ? '0 kg' : b + ' kg') + '</button>'
        ).join('')
    + '</div>'

    // Available plates selector
    + '<div style="font-size:0.66rem;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:var(--muted);margin-bottom:6px">VERFÜGBARE SCHEIBEN (KG)</div>'
    + '<div class="plate-avail-grid">'
      + ALL_PLATES_IT2.map(p =>
          '<button type="button" class="plate-avail-btn ' + (cfg.plates.includes(p) ? 'on' : '') + '" onclick="plateCalcTogglePlate(' + p + ')">' + p + '</button>'
        ).join('')
    + '</div>'

    // Actions
    + '<div style="display:flex;gap:8px;margin-top:6px">'
      + '<button type="button" onclick="plateCalcApplyWeight()" style="flex:1.3;min-height:46px;background:var(--accent);border:none;border-radius:11px;color:#fff;font-family:inherit;font-size:0.84rem;font-weight:700;cursor:pointer;touch-action:manipulation">Gewicht übernehmen</button>'
      + '<button type="button" onclick="closeModal(\'mo-plate-calc\');insertWarmupPyramid(' + _it2PlateCtx.wid + ',\'' + eidSafe + '\',' + _it2PlateCtx.targetKg + ')" style="flex:1;min-height:46px;background:rgba(255,176,32,0.14);border:1px solid rgba(255,176,32,0.45);border-radius:11px;color:var(--warn);font-family:inherit;font-size:0.8rem;font-weight:700;cursor:pointer;touch-action:manipulation">🔥 Aufwärmen</button>'
    + '</div>'
    + '<div class="ma" style="margin-top:8px"><button class="bk" onclick="closeModal(\'mo-plate-calc\')">Schließen</button></div>';
}

function plateCalcSetWeight(val) {
  const n = parseFloat(val);
  _it2PlateCtx.targetKg = isNaN(n) ? 0 : Math.max(0, n);
  renderPlateCalcModal();
  const inp = document.getElementById('it2-plate-kg-inp');
  if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
}

function plateCalcAdjKg(delta) {
  _it2PlateCtx.targetKg = Math.max(0, Math.round((_it2PlateCtx.targetKg + delta) * 4) / 4);
  renderPlateCalcModal();
}

function plateCalcSetBar(barKg) {
  const cfg = getPlateCfg();
  cfg.barKg = barKg;
  savePlateCfg(cfg);
  renderPlateCalcModal();
}

function plateCalcTogglePlate(p) {
  const cfg = getPlateCfg();
  if (cfg.plates.includes(p)) {
    if (cfg.plates.length <= 1) return;
    cfg.plates = cfg.plates.filter(x => x !== p);
  } else {
    cfg.plates.push(p);
  }
  savePlateCfg(cfg);
  renderPlateCalcModal();
}

function plateCalcApplyWeight() {
  const w = WKS.find(x => x.id == _it2PlateCtx.wid);
  const e = w && w.exercises.find(x => String(x.id) === String(_it2PlateCtx.eid));
  if (e && e.sets.length) {
    const forcedSi = window._wmSetIdx && window._wmSetIdx[e.id] !== undefined ? window._wmSetIdx[e.id] : -1;
    const autoSi = e.sets.findIndex(s => !s.done);
    const si = forcedSi >= 0 && forcedSi < e.sets.length ? forcedSi : (autoSi >= 0 ? autoSi : 0);
    const cfg = getPlateCfg();
    const res = calculatePlates(_it2PlateCtx.targetKg, cfg.barKg, cfg.plates);
    e.sets[si].kg = String(res.actualKg);
    sv();
    wmRefreshExView(_it2PlateCtx.wid, e, si);
    showToast('🏋️ ' + res.actualKg + ' kg übernommen');
  }
  closeModal('mo-plate-calc');
}

// 1-Click Warm-up Pyramid
function roundToNearest2_5(kg) {
  return Math.max(2.5, Math.round((Number(kg) || 0) / 2.5) * 2.5);
}

function generateWarmupPyramid(workingKg) {
  const target = parseFloat(workingKg) || 0;
  if (target <= 0) return [];
  const steps = [
    { pct: 0.50, reps: 8 },
    { pct: 0.70, reps: 5 },
    { pct: 0.85, reps: 2 }
  ];
  const minFloor = target >= 40 ? 20 : 2.5;
  const sets = [];
  let prevKg = 0;
  steps.forEach(st => {
    let w = roundToNearest2_5(target * st.pct);
    if (w < minFloor) w = minFloor;
    if (w >= target) w = Math.max(2.5, roundToNearest2_5(target - 2.5));
    if (w <= prevKg && prevKg + 2.5 < target) w = +(prevKg + 2.5).toFixed(2);
    prevKg = w;
    sets.push({ kg: String(w), reps: String(st.reps), rir: '', type: 'W', done: false });
  });
  return sets;
}

function insertWarmupPyramid(wid, eid, overrideKg) {
  const w = WKS.find(x => x.id == wid);
  const e = w && w.exercises.find(x => String(x.id) === String(eid));
  if (!e) return;

  // Determine working weight (override > first working set kg > history topSet > rec)
  let workKg = parseFloat(overrideKg) || 0;
  if (!workKg) {
    const workSetWithKg = (e.sets || []).find(s => isWorkingSet(s) && parseFloat(s.kg) > 0);
    if (workSetWithKg) workKg = parseFloat(workSetWithKg.kg);
  }
  if (!workKg && typeof getHistory === 'function') {
    const h = getHistory(e.name, 1);
    if (h.length && h[0].topSet && h[0].topSet.kg) workKg = parseFloat(h[0].topSet.kg);
  }
  if (!workKg) {
    showToast('Bitte erst ein Arbeitsgewicht (kg) eintragen');
    return;
  }

  const warmups = generateWarmupPyramid(workKg);
  if (!warmups.length) return;

  // Keep all working sets intact; replace existing leading warm-ups if already present
  const existingWorking = (e.sets || []).filter(isWorkingSet);
  const hadWarmups = existingWorking.length < (e.sets || []).length;
  e.sets = warmups.concat(existingWorking);
  sv();
  if (!window._wmSetIdx) window._wmSetIdx = {};
  window._wmSetIdx[e.id] = 0;
  showToast(hadWarmups ? '🔥 Aufwärmpyramide aktualisiert (' + workKg + ' kg)' : '🔥 3 Aufwärmsätze eingefügt (' + warmups.map(s => s.kg + '×' + s.reps).join(' · ') + ')');
  renderToday();
}

// ── 5. INTERACTIVE MUSCLE HEATMAP & WEEKLY VOLUME TRAFFIC-LIGHT (MEV/MAV/MRV) ──
const MUSCLE_GROUPS_IT2 = [
  { id: 'chest',      name: 'Brust',                 mev: 8,  mav: 14, mrv: 20, view: 'front' },
  { id: 'shoulders',  name: 'Schultern',             mev: 8,  mav: 16, mrv: 22, view: 'both'  },
  { id: 'biceps',     name: 'Bizeps',                mev: 6,  mav: 14, mrv: 20, view: 'front' },
  { id: 'triceps',    name: 'Trizeps',               mev: 6,  mav: 12, mrv: 18, view: 'back'  },
  { id: 'core',       name: 'Bauch / Core',          mev: 6,  mav: 12, mrv: 18, view: 'front' },
  { id: 'quads',      name: 'Quads',                 mev: 8,  mav: 14, mrv: 20, view: 'front' },
  { id: 'calves',     name: 'Waden',                 mev: 6,  mav: 12, mrv: 18, view: 'both'  },
  { id: 'lats',       name: 'Rücken / Lat',          mev: 8,  mav: 16, mrv: 22, view: 'back'  },
  { id: 'upper_back', name: 'Oberer Rücken / Trapez',mev: 6,  mav: 14, mrv: 20, view: 'back'  },
  { id: 'hamstrings', name: 'Beinbeuger',            mev: 6,  mav: 12, mrv: 18, view: 'back'  },
  { id: 'glutes',     name: 'Gesäß',                 mev: 6,  mav: 12, mrv: 18, view: 'back'  },
  { id: 'forearms',   name: 'Unterarme',             mev: 4,  mav: 10, mrv: 16, view: 'both'  }
];

function mapExerciseToMuscles(exName) {
  const name = String(exName || '').trim();
  const low = name.toLowerCase();
  const dbEx = (typeof EX_DB !== 'undefined' ? EX_DB : []).find(x => x && x.n === name);

  const primary = [];
  const secondary = [];
  const addP = id => { if (!primary.includes(id)) primary.push(id); };
  const addS = id => { if (!primary.includes(id) && !secondary.includes(id)) secondary.push(id); };

  // Smart German/English keyword refinement
  if (/wade|calf|calves/.test(low)) {
    addP('calves');
  } else if (/rumänisch|rdl|beinbeuger|leg curl|hamstring|good morning|nordic/.test(low)) {
    addP('hamstrings'); addS('glutes');
  } else if (/kreuzheben|deadlift/.test(low)) {
    addP('hamstrings'); addP('lats'); addS('glutes'); addS('upper_back'); addS('forearms');
  } else if (/hip thrust|glute|gesäß|abdukt|kickback.*bein|bridge/.test(low)) {
    addP('glutes'); addS('hamstrings');
  } else if (/kniebeuge|squat|beinpresse|leg press|beinstrecker|leg ext|ausfallschritt|lunge|bulgarian|hack squat|sissy/.test(low)) {
    addP('quads'); addS('glutes');
  } else if (/klimmzug|klimmzüg|pull.?up|chin.?up|latzug|lat pull|pulldown|überzüg|pullover/.test(low)) {
    addP('lats'); addS('upper_back'); addS('biceps');
  } else if (/shrug|nacken|trapez|face pull|reverse fly|vorg.*seitheben|rear delt/.test(low)) {
    addP('upper_back'); addS('shoulders');
  } else if (/rudern|row|t-bar|pendlay|seal row/.test(low)) {
    addP('upper_back'); addP('lats'); addS('biceps'); addS('forearms');
  } else if (/bankdrücken|bench|brust|chest|fliegend|fly|crossover|butterfly|pec|liegestütz|push.?up|dip/.test(low)) {
    addP('chest'); addS('shoulders'); addS('triceps');
  } else if (/schulter|shoulder|overhead|military|arnold|seitheben|lateral raise|frontheben|front raise|press/.test(low) && !/leg press|beinpresse|trizeps/.test(low)) {
    addP('shoulders'); addS('triceps'); addS('upper_back');
  } else if (/trizeps|tricep|pushdown|french press|skull|stirndrücken|kickback|eng.*bank/.test(low)) {
    addP('triceps');
  } else if (/bizeps|bicep|curl|hammer|preacher|scott|konzentration/.test(low) && !/leg curl|beinbeuger/.test(low)) {
    addP('biceps'); addS('forearms');
  } else if (/unterarm|forearm|wrist|handgelenk|farmer|griffkraft/.test(low)) {
    addP('forearms');
  } else if (/bauch|crunch|plank|sit.?up|ab |abs|beinheben|leg raise|russian twist|hollow|cable crunch|woodchop|core/.test(low)) {
    addP('core');
  }

  // Fallback / enrichment from EX_DB if keywords didn't match primary
  if (!primary.length && dbEx && dbEx.m) {
    const mapDb = {
      'Brust': 'chest',
      'Schulter': 'shoulders',
      'Bizeps': 'biceps',
      'Trizeps': 'triceps',
      'Core': 'core',
      'Beine': 'quads',
      'Rücken': 'lats',
      'Gesäß': 'glutes',
      'Unterarm': 'forearms',
      'Nacken': 'upper_back'
    };
    if (mapDb[dbEx.m]) addP(mapDb[dbEx.m]);
    if (Array.isArray(dbEx.s)) {
      dbEx.s.forEach(sec => { if (mapDb[sec]) addS(mapDb[sec]); });
    }
  }

  return { primary, secondary };
}

function classifyVolumeZone(weeklySets, mev, mav, mrv) {
  const s = Number(weeklySets) || 0;
  if (s <= 0) return { zone: 'none', label: '0 Sätze', color: '#1E2126', textColor: 'var(--muted)', badgeBg: 'var(--surface)' };
  if (s < mev) return { zone: 'below_mev', label: 'Unter MEV', color: '#FFB020', textColor: 'var(--warn)', badgeBg: 'var(--warn-bg)' };
  if (s <= mav) return { zone: 'optimal', label: 'Optimal (MEV–MAV)', color: '#41D66C', textColor: 'var(--success)', badgeBg: 'var(--success-bg)' };
  if (s <= mrv) return { zone: 'high', label: 'Hoch (MAV–MRV)', color: '#FF5A00', textColor: 'var(--accent)', badgeBg: 'var(--accent-bg)' };
  return { zone: 'over_mrv', label: 'Über MRV!', color: '#F04438', textColor: 'var(--danger)', badgeBg: 'var(--danger-bg)' };
}

window._it2HmTimeframe = window._it2HmTimeframe || 'week';
window._it2HmSelected = window._it2HmSelected || null;

function computeMuscleHeatmapData(wks, timeframe) {
  const tf = timeframe || 'week';
  const now = new Date();
  let startStr;
  let weeksDivisor = 1;

  if (tf === 'week') {
    const mon = new Date(now);
    const day = mon.getDay() || 7; // Mon=1 .. Sun=7
    mon.setDate(mon.getDate() - day + 1);
    startStr = mon.toISOString().split('T')[0];
    weeksDivisor = 1;
  } else if (tf === '7d') {
    const d7 = new Date(now);
    d7.setDate(d7.getDate() - 6);
    startStr = d7.toISOString().split('T')[0];
    weeksDivisor = 1;
  } else {
    const d30 = new Date(now);
    d30.setDate(d30.getDate() - 29);
    startStr = d30.toISOString().split('T')[0];
    weeksDivisor = 30 / 7;
  }

  const map = {};
  MUSCLE_GROUPS_IT2.forEach(mg => {
    map[mg.id] = { ...mg, totalSets: 0, weeklySets: 0, exercises: {} };
  });

  (wks || []).filter(w => w && w.finished && w.date >= startStr).forEach(w => {
    (w.exercises || []).forEach(e => {
      if (!e || !e.name) return;
      // CRITICAL: exclude Warm-up ('W') sets!
      const workingDone = (e.sets || []).filter(s => s && s.done && isWorkingSet(s)).length;
      if (!workingDone) return;
      const mapped = mapExerciseToMuscles(e.name);
      mapped.primary.forEach(mid => {
        if (map[mid]) {
          map[mid].totalSets += workingDone;
          map[mid].exercises[e.name] = (map[mid].exercises[e.name] || 0) + workingDone;
        }
      });
      mapped.secondary.forEach(mid => {
        if (map[mid]) {
          const half = workingDone * 0.5;
          map[mid].totalSets += half;
          map[mid].exercises[e.name] = (map[mid].exercises[e.name] || 0) + half;
        }
      });
    });
  });

  Object.values(map).forEach(item => {
    item.totalSets = Math.round(item.totalSets * 10) / 10;
    item.weeklySets = Math.round((item.totalSets / weeksDivisor) * 10) / 10;
    item.status = classifyVolumeZone(item.weeklySets, item.mev, item.mav, item.mrv);
  });

  return { timeframe: tf, weeksDivisor, muscles: map };
}

const BODY_GENDER_KEY_IT3 = 'strengthiq_body_gender';

function getHeatmapGender() {
  if (window._it3BodyGender === 'female' || window._it3BodyGender === 'male') {
    return window._it3BodyGender;
  }
  try {
    const saved = localStorage.getItem(BODY_GENDER_KEY_IT3);
    window._it3BodyGender = (saved === 'female') ? 'female' : 'male';
  } catch (e) {
    window._it3BodyGender = 'male';
  }
  return window._it3BodyGender;
}

function syncHeatmapGenderUI() {
  const g = getHeatmapGender();
  const btnM = document.getElementById('it3-prof-gender-male');
  const btnF = document.getElementById('it3-prof-gender-female');
  if (btnM) btnM.classList.toggle('active', g === 'male');
  if (btnF) btnF.classList.toggle('active', g === 'female');
}

function setHeatmapGender(g) {
  const val = (g === 'female') ? 'female' : 'male';
  window._it3BodyGender = val;
  try { localStorage.setItem(BODY_GENDER_KEY_IT3, val); } catch (e) {}
  syncHeatmapGenderUI();
  const root = document.getElementById('it2-heatmap-root');
  if (root) root.innerHTML = renderMuscleHeatmapHTML();
}

function _hmFill(data, mid) {
  const m = data.muscles[mid];
  if (!m || m.weeklySets <= 0) return '#282E3A';
  return m.status.color;
}

function _hmCls(mid) {
  return 'hm-muscle' + (window._it2HmSelected === mid ? ' selected' : '');
}

// ── SYMMETRIC SVG PATH MIRROR HELPER (mirrors absolute M/L/C/Q/Z across cx=110) ──
function _hmMirrorPath(d, cx) {
  const c = (cx == null) ? 110 : cx;
  const tokens = d.match(/[MLCQZ]|-?\d*\.?\d+/gi) || [];
  let out = [];
  let isX = true;
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (/^[MLCQZ]$/i.test(t)) {
      out.push(t);
      isX = true;
    } else {
      const n = parseFloat(t);
      if (isX) {
        const mx = Math.round((2 * c - n) * 100) / 100;
        out.push(String(mx));
      } else {
        out.push(String(n));
      }
      isX = !isX;
    }
  }
  return out.join(' ');
}

function _hmZoneKey(data, mid) {
  const m = data && data.muscles && data.muscles[mid];
  if (!m || m.weeklySets <= 0) return 'none';
  return m.status && m.status.zone ? m.status.zone : 'none';
}

function _hmFillGrad(prefix, data, mid) {
  const z = _hmZoneKey(data, mid);
  return 'url(#' + prefix + '-g-' + z + ')';
}

function _hmSvgDefs(prefix) {
  return '<defs>'
    // Base body dark anatomical sculpture gradient
    + '<linearGradient id="' + prefix + '-body" x1="0" y1="0" x2="0" y2="1">'
      + '<stop offset="0%" stop-color="#232833"/>'
      + '<stop offset="45%" stop-color="#191E27"/>'
      + '<stop offset="100%" stop-color="#12151D"/>'
    + '</linearGradient>'
    + '<linearGradient id="' + prefix + '-head" x1="0.2" y1="0" x2="0.8" y2="1">'
      + '<stop offset="0%" stop-color="#282E3A"/>'
      + '<stop offset="100%" stop-color="#171B23"/>'
    + '</linearGradient>'
    // Muscle zone 3D sculpted shading gradients
    + '<linearGradient id="' + prefix + '-g-none" x1="0.15" y1="0" x2="0.85" y2="1">'
      + '<stop offset="0%" stop-color="#333B4A"/>'
      + '<stop offset="55%" stop-color="#282E3A"/>'
      + '<stop offset="100%" stop-color="#1E232D"/>'
    + '</linearGradient>'
    + '<linearGradient id="' + prefix + '-g-below_mev" x1="0.15" y1="0" x2="0.85" y2="1">'
      + '<stop offset="0%" stop-color="#FFD466"/>'
      + '<stop offset="55%" stop-color="#FFB020"/>'
      + '<stop offset="100%" stop-color="#C97B00"/>'
    + '</linearGradient>'
    + '<linearGradient id="' + prefix + '-g-optimal" x1="0.15" y1="0" x2="0.85" y2="1">'
      + '<stop offset="0%" stop-color="#6BF294"/>'
      + '<stop offset="55%" stop-color="#3CD167"/>'
      + '<stop offset="100%" stop-color="#1B9E42"/>'
    + '</linearGradient>'
    + '<linearGradient id="' + prefix + '-g-high" x1="0.15" y1="0" x2="0.85" y2="1">'
      + '<stop offset="0%" stop-color="#FF944D"/>'
      + '<stop offset="55%" stop-color="#FF5A00"/>'
      + '<stop offset="100%" stop-color="#C83D00"/>'
    + '</linearGradient>'
    + '<linearGradient id="' + prefix + '-g-over_mrv" x1="0.15" y1="0" x2="0.85" y2="1">'
      + '<stop offset="0%" stop-color="#FF7B70"/>'
      + '<stop offset="55%" stop-color="#F04438"/>'
      + '<stop offset="100%" stop-color="#B81B1B"/>'
    + '</linearGradient>'
    // Selected luminous glow filter
    + '<filter id="' + prefix + '-sel-glow" x="-30%" y="-30%" width="160%" height="160%">'
      + '<feGaussianBlur stdDeviation="3.4" result="blur"/>'
      + '<feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>'
    + '</filter>'
  + '</defs>';
}

function _hmMusclePath(prefix, data, mid, d, mirror) {
  const fill = _hmFillGrad(prefix, data, mid);
  const z = _hmZoneKey(data, mid);
  const isSel = (window._it2HmSelected === mid);
  const cls = 'hm-muscle' + (z !== 'none' ? ' hm-active' : '') + (isSel ? ' selected' : '');
  const filterAttr = isSel ? ' filter="url(#' + prefix + '-sel-glow)"' : '';
  let out = '<path class="' + cls + '" data-muscle="' + mid + '" onclick="selectHeatmapMuscle(\'' + mid + '\')" fill="' + fill + '"' + filterAttr + ' d="' + d + '"/>';
  if (mirror) {
    out += '<path class="' + cls + '" data-muscle="' + mid + '" onclick="selectHeatmapMuscle(\'' + mid + '\')" fill="' + fill + '"' + filterAttr + ' d="' + _hmMirrorPath(d, 110) + '"/>';
  }
  return out;
}

function _hmDetailStroke(d, mirror, op, color) {
  const a = op == null ? 0.28 : op;
  const c = color || '#090A0C';
  let out = '<path class="hm-detail-line" d="' + d + '" stroke="' + c + '" stroke-opacity="' + a + '"/>';
  if (mirror) {
    out += '<path class="hm-detail-line" d="' + _hmMirrorPath(d, 110) + '" stroke="' + c + '" stroke-opacity="' + a + '"/>';
  }
  return out;
}

// ── MALE BODY SILHOUETTE (viewBox 0 0 220 440, cx=110) ──
const _HM_MALE_BODY =
  'M 100 58'
  + ' C 100 66 98 72 91 76'
  + ' C 81 81 66 84 55 91'
  + ' C 45 98 41 112 42 128'
  + ' C 40 144 38 160 37 174'
  + ' C 32 188 28 208 26 224'
  + ' C 22 232 19 244 22 252 C 24 257 29 257 32 251 C 35 246 37 239 38 234 C 40 235 42 232 40 227'
  + ' C 43 213 48 196 53 180'
  + ' C 57 166 61 150 65 134'
  + ' C 68 144 70 162 73 182 C 75 194 73 206 70 218'
  + ' C 66 234 65 258 68 282 C 71 298 74 310 75 322'
  + ' C 72 336 70 354 73 372 C 75 384 78 396 79 406'
  + ' C 75 414 69 421 71 426 C 74 430 88 430 94 426 C 98 423 98 416 96 408'
  + ' C 98 394 102 376 102 356 C 102 342 99 330 98 320'
  + ' C 101 304 105 280 107 254 C 108 242 109 236 110 234'
  // Right half (exact mirror across x=110)
  + ' C 111 236 112 242 113 254 C 115 280 119 304 122 320'
  + ' C 121 330 118 342 118 356 C 118 376 122 394 124 408'
  + ' C 122 416 122 423 126 426 C 132 430 146 430 149 426 C 151 421 145 414 141 406'
  + ' C 142 396 145 384 147 372 C 150 354 148 336 145 322'
  + ' C 146 310 149 298 152 282 C 155 258 154 234 150 218'
  + ' C 147 206 145 194 147 182 C 150 162 152 144 155 134'
  + ' C 159 150 163 166 167 180'
  + ' C 172 196 177 213 180 227'
  + ' C 178 232 180 235 182 234 C 183 239 185 246 188 251 C 191 257 196 257 198 252 C 201 244 198 232 194 224'
  + ' C 192 208 188 188 183 174'
  + ' C 182 160 180 144 178 128'
  + ' C 179 112 175 98 165 91'
  + ' C 154 84 139 81 129 76'
  + ' C 122 72 120 66 120 58 Z';

const _HM_MALE_HEAD =
  'M 110 14 C 98 14 92 23 92 35 C 92 46 95 54 101 59 C 105 62 108 63 110 63 C 112 63 115 62 119 59 C 125 54 128 46 128 35 C 128 23 122 14 110 14 Z';

// ── FEMALE BODY SILHOUETTE (viewBox 0 0 220 440, cx=110) ──
const _HM_FEMALE_BODY =
  'M 103 60'
  + ' C 103 68 101 75 95 79'
  + ' C 86 84 74 87 65 92'
  + ' C 56 97 53 109 53 124'
  + ' C 51 140 49 156 47 170'
  + ' C 43 185 39 204 37 220'
  + ' C 33 228 31 239 33 247 C 35 251 39 251 42 246 C 44 241 46 235 47 230 C 49 231 50 228 49 223'
  + ' C 52 210 56 193 60 177'
  + ' C 63 163 66 148 70 132'
  // Feminine narrow ribcage -> sculpted hourglass waist -> wide athletic hips
  + ' C 74 143 79 159 83 176'
  + ' C 84 185 78 197 71 210'
  + ' C 64 224 63 244 66 266'
  + ' C 69 286 74 304 77 320'
  // Sleek knee -> toned calf -> slender ankle & foot
  + ' C 75 335 74 353 76 371 C 78 384 81 396 82 406'
  + ' C 79 414 74 421 76 426 C 78 430 90 430 95 426 C 98 423 98 416 96 408'
  + ' C 98 394 101 376 101 356 C 101 342 99 330 98 320'
  + ' C 101 302 104 278 107 254 C 108 242 109 236 110 234'
  // Right half (exact mirror across x=110)
  + ' C 111 236 112 242 113 254 C 116 278 119 302 122 320'
  + ' C 121 330 119 342 119 356 C 119 376 122 394 124 408'
  + ' C 122 416 122 423 125 426 C 130 430 142 430 144 426 C 146 421 141 414 138 406'
  + ' C 139 396 142 384 144 371 C 146 353 145 335 143 320'
  + ' C 146 304 151 286 154 266'
  + ' C 157 244 156 224 149 210'
  + ' C 142 197 136 185 137 176'
  + ' C 141 159 146 143 150 132'
  + ' C 154 148 157 163 160 177'
  + ' C 164 193 168 210 171 223'
  + ' C 170 228 171 231 173 230 C 174 235 176 241 178 246 C 181 251 185 251 187 247 C 189 239 187 228 183 220'
  + ' C 181 204 177 185 173 170'
  + ' C 171 156 169 140 167 124'
  + ' C 167 109 164 97 155 92'
  + ' C 146 87 134 84 125 79'
  + ' C 119 75 117 68 117 60 Z';

const _HM_FEMALE_HEAD =
  'M 110 16 C 100 16 95 24 95 36 C 95 46 98 54 103 59 C 106 62 108 63 110 63 C 112 63 114 62 117 59 C 122 54 125 46 125 36 C 125 24 120 16 110 16 Z';

const _HM_FEMALE_HAIR_FRONT =
  'M 102 18 C 101 11 105 8 110 8 C 115 8 119 11 118 18 C 114 16 106 16 102 18 Z';

const _HM_FEMALE_PONY_BACK =
  'M 103 20 C 103 13 106 9 110 9 C 114 9 117 13 117 20 C 122 27 122 43 118 57 C 115 65 113 71 110 74 C 107 71 105 65 102 57 C 98 43 98 27 103 20 Z';

function buildBodySvgFront(data, gender) {
  const g = (gender === 'female') ? 'female' : 'male';
  const p = (g === 'female') ? 'hm-ff' : 'hm-mf';
  let s = '<svg class="hm-body-svg" viewBox="0 0 220 440" xmlns="http://www.w3.org/2000/svg">'
    + _hmSvgDefs(p);

  if (g === 'male') {
    s += '<path class="hm-silhouette" fill="url(#' + p + '-body)" d="' + _HM_MALE_BODY + '"/>';
    s += '<path class="hm-silhouette" fill="url(#' + p + '-head)" d="' + _HM_MALE_HEAD + '"/>';
    // Neck sternocleidomastoid subtle V-lines
    s += _hmDetailStroke('M 102 64 C 104 72 107 80 109 86', true, 0.24, '#FFFFFF');
    // Upper traps
    s += _hmMusclePath(p, data, 'upper_back', 'M 98 73 C 89 79 77 83 66 88 C 75 91 87 92 99 88 C 101 82 100 77 98 73 Z', true);
    // Shoulders (Front Delts)
    s += _hmMusclePath(p, data, 'shoulders', 'M 64 89 C 52 93 44 105 44 121 C 44 128 48 134 54 134 C 60 128 65 117 67 104 C 67 96 66 91 64 89 Z', true);
    // Chest (Sculpted Pectorals)
    s += _hmMusclePath(p, data, 'chest', 'M 108 93 C 96 92 78 93 68 98 C 66 109 66 122 69 133 C 75 140 88 142 102 140 C 107 139 108 135 108 128 Z', true);
    // Biceps
    s += _hmMusclePath(p, data, 'biceps', 'M 62 130 C 56 136 48 136 44 132 C 42 146 40 160 40 172 C 44 177 50 177 54 171 C 58 160 61 146 62 130 Z', true);
    // Forearms
    s += _hmMusclePath(p, data, 'forearms', 'M 39 175 C 34 188 30 206 28 222 C 31 225 36 225 39 221 C 43 207 48 192 52 178 C 48 175 43 174 39 175 Z', true);
    // Core (Rectus Abdominis + Obliques)
    s += _hmMusclePath(p, data, 'core', 'M 92 144 C 99 142 121 142 128 144 C 127 166 124 190 118 214 C 114 221 106 221 102 214 C 96 190 93 166 92 144 Z', false);
    s += _hmMusclePath(p, data, 'core', 'M 71 140 C 77 143 84 145 89 146 C 90 168 92 190 98 210 C 89 208 80 200 75 190 C 73 175 71 158 71 140 Z', true);
    // Quads (sculpted sweep from hip crest down to teardrop above knee)
    s += _hmMusclePath(p, data, 'quads', 'M 74 212 C 83 219 95 225 106 234 C 106 260 102 287 96 310 C 90 315 81 315 77 308 C 71 283 68 248 74 212 Z', true);
    // Calves (organic medial gastrocnemius & lateral shin contour)
    s += _hmMusclePath(p, data, 'calves', 'M 76 329 C 72 344 72 362 76 380 C 79 387 82 385 83 376 C 83 360 82 344 81 330 Z', true);
    s += _hmMusclePath(p, data, 'calves', 'M 96 328 C 101 342 101 360 97 377 C 94 384 90 381 90 372 C 91 356 93 341 96 328 Z', true);
    // Anatomical interior definition lines
    s += _hmDetailStroke('M 103 87 C 92 90 79 91 69 91', true, 0.25); // clavicles
    s += _hmDetailStroke('M 110 144 L 110 216', false, 0.36); // linea alba
    s += _hmDetailStroke('M 94 161 C 102 164 118 164 126 161', false, 0.34); // abs row 1
    s += _hmDetailStroke('M 95 179 C 103 182 117 182 125 179', false, 0.34); // abs row 2
    s += _hmDetailStroke('M 98 196 C 104 199 116 199 122 196', false, 0.30); // abs row 3
    s += _hmDetailStroke('M 83 228 C 82 256 84 285 86 307', true, 0.26); // quad rectus femoris
    s += _hmDetailStroke('M 95 278 C 92 290 91 300 92 308', true, 0.22); // vastus medialis teardrop
    s += _hmDetailStroke('M 81 318 C 85 315 91 315 94 318 C 92 325 84 325 81 318 Z', true, 0.24); // patella
  } else {
    // FEMALE FRONT
    s += '<path class="hm-silhouette" fill="url(#' + p + '-head)" d="' + _HM_FEMALE_HAIR_FRONT + '"/>';
    s += '<path class="hm-silhouette" fill="url(#' + p + '-body)" d="' + _HM_FEMALE_BODY + '"/>';
    s += '<path class="hm-silhouette" fill="url(#' + p + '-head)" d="' + _HM_FEMALE_HEAD + '"/>';
    // Neck subtle V
    s += _hmDetailStroke('M 105 66 C 106 74 108 81 109 87', true, 0.20, '#FFFFFF');
    // Upper traps (sleek)
    s += _hmMusclePath(p, data, 'upper_back', 'M 101 76 C 93 81 83 85 74 89 C 82 91 92 92 102 89 C 103 84 102 79 101 76 Z', true);
    // Shoulders (toned feminine delts)
    s += _hmMusclePath(p, data, 'shoulders', 'M 71 91 C 61 94 55 104 55 119 C 55 125 59 130 64 130 C 69 124 73 114 74 103 C 74 96 73 92 71 91 Z', true);
    // Chest (natural rounded feminine upper chest / bust contour — softer & distinctly female)
    s += _hmMusclePath(p, data, 'chest', 'M 107 101 C 99 96 86 96 78 103 C 74 113 75 128 81 137 C 87 144 98 145 105 138 C 109 133 109 116 107 101 Z', true);
    // Biceps (slimmer toned)
    s += _hmMusclePath(p, data, 'biceps', 'M 69 128 C 64 133 58 133 54 129 C 52 143 50 156 49 168 C 53 173 58 172 61 167 C 64 156 67 143 69 128 Z', true);
    // Forearms (slender)
    s += _hmMusclePath(p, data, 'forearms', 'M 48 172 C 44 186 41 203 39 218 C 42 221 46 221 48 217 C 52 204 56 189 59 175 C 55 172 51 171 48 172 Z', true);
    // Core (slender toned abs + concave hourglass obliques)
    s += _hmMusclePath(p, data, 'core', 'M 96 147 C 102 145 118 145 124 147 C 122 168 120 190 117 212 C 113 218 107 218 103 212 C 100 190 98 168 96 147 Z', false);
    s += _hmMusclePath(p, data, 'core', 'M 80 144 C 85 146 90 148 94 149 C 95 168 97 188 100 207 C 91 204 85 196 84 184 C 85 171 83 157 80 144 Z', true);
    // Quads (fuller graceful hip-to-thigh curve sweeping cleanly into sleek knee)
    s += _hmMusclePath(p, data, 'quads', 'M 72 208 C 82 217 95 225 106 234 C 106 260 101 287 96 310 C 90 315 83 315 79 308 C 72 283 64 244 72 208 Z', true);
    // Calves (toned feminine front peek)
    s += _hmMusclePath(p, data, 'calves', 'M 77 329 C 75 344 75 362 78 378 C 81 384 84 382 84 374 C 84 359 83 344 82 330 Z', true);
    s += _hmMusclePath(p, data, 'calves', 'M 96 328 C 100 342 100 360 97 377 C 94 383 91 380 91 372 C 92 356 94 341 96 328 Z', true);
    // Subtle feminine anatomical definition lines
    s += _hmDetailStroke('M 104 89 C 95 92 84 93 76 93', true, 0.24); // clavicles
    s += _hmDetailStroke('M 110 148 L 110 213', false, 0.26); // linea alba
    s += _hmDetailStroke('M 98 166 C 104 168 116 168 122 166', false, 0.22); // subtle abs
    s += _hmDetailStroke('M 99 184 C 105 186 115 186 121 184', false, 0.22);
    s += _hmDetailStroke('M 84 232 C 84 259 86 285 87 306', true, 0.20); // quad sweep
    s += _hmDetailStroke('M 82 318 C 86 315 91 315 94 318 C 92 324 85 324 82 318 Z', true, 0.22); // patella
  }

  s += '</svg>';
  return s;
}

function buildBodySvgBack(data, gender) {
  const g = (gender === 'female') ? 'female' : 'male';
  const p = (g === 'female') ? 'hm-fb' : 'hm-mb';
  let s = '<svg class="hm-body-svg" viewBox="0 0 220 440" xmlns="http://www.w3.org/2000/svg">'
    + _hmSvgDefs(p);

  if (g === 'male') {
    s += '<path class="hm-silhouette" fill="url(#' + p + '-body)" d="' + _HM_MALE_BODY + '"/>';
    s += '<path class="hm-silhouette" fill="url(#' + p + '-head)" d="' + _HM_MALE_HEAD + '"/>';
    // Upper Back / Trapezius + Infraspinatus/Rhomboids (fills shoulder blade seamlessly!)
    s += _hmMusclePath(p, data, 'upper_back', 'M 100 70 C 104 68 116 68 120 70 C 128 79 142 85 155 90 C 155 104 152 117 148 126 C 138 136 122 148 110 156 C 98 148 82 136 72 126 C 68 117 65 104 65 90 C 78 85 92 79 100 70 Z', false);
    // Shoulders (Rear delts)
    s += _hmMusclePath(p, data, 'shoulders', 'M 63 89 C 52 93 44 105 44 121 C 45 128 49 133 55 133 C 61 126 66 115 67 103 C 67 96 65 91 63 89 Z', true);
    // Lats (Sweeping V-taper wings tucked cleanly under upper back & rear delt)
    s += _hmMusclePath(p, data, 'lats', 'M 68 124 C 67 142 70 162 75 186 C 82 194 96 197 108 196 C 108 182 108 168 108 157 C 96 149 81 137 68 124 Z', true);
    // Triceps (horseshoe back of upper arm)
    s += _hmMusclePath(p, data, 'triceps', 'M 62 130 C 56 135 48 135 44 131 C 41 146 40 160 40 172 C 44 177 50 177 55 171 C 59 159 62 145 62 130 Z', true);
    // Forearms
    s += _hmMusclePath(p, data, 'forearms', 'M 39 175 C 34 188 30 206 28 222 C 31 225 36 225 39 221 C 43 207 48 192 52 178 C 48 175 43 174 39 175 Z', true);
    // Glutes
    s += _hmMusclePath(p, data, 'glutes', 'M 74 198 C 84 196 98 199 108 205 C 109 220 108 235 105 245 C 94 249 80 247 72 238 C 70 224 71 210 74 198 Z', true);
    // Hamstrings
    s += _hmMusclePath(p, data, 'hamstrings', 'M 72 243 C 81 251 94 252 104 248 C 104 270 100 294 95 313 C 89 317 81 316 77 311 C 72 290 69 266 72 243 Z', true);
    // Calves (full diamond gastrocnemius & soleus)
    s += _hmMusclePath(p, data, 'calves', 'M 76 326 C 83 324 91 324 97 326 C 101 344 101 364 95 384 C 92 392 84 392 81 384 C 74 364 73 344 76 326 Z', true);
    // Anatomical back definition lines
    s += _hmDetailStroke('M 110 74 L 110 198', false, 0.34); // spine groove
    s += _hmDetailStroke('M 73 108 C 85 117 97 119 106 114', true, 0.26); // scapular ridge
    s += _hmDetailStroke('M 87 254 C 86 276 86 296 86 312', true, 0.24); // hamstring split
    s += _hmDetailStroke('M 87 332 C 87 346 87 358 88 368', true, 0.26); // gastroc dual-head split
  } else {
    // FEMALE BACK
    s += '<path class="hm-silhouette" fill="url(#' + p + '-body)" d="' + _HM_FEMALE_BODY + '"/>';
    s += '<path class="hm-silhouette" fill="url(#' + p + '-head)" d="' + _HM_FEMALE_HEAD + '"/>';
    s += '<path class="hm-silhouette" fill="url(#' + p + '-head)" d="' + _HM_FEMALE_PONY_BACK + '"/>';
    // Upper back / Trapezius + Scapula (fills seamlessly to rear delt!)
    s += _hmMusclePath(p, data, 'upper_back', 'M 102 74 C 106 72 114 72 118 74 C 125 81 137 86 147 91 C 147 104 144 116 140 125 C 132 135 120 146 110 153 C 100 146 88 135 80 125 C 76 116 73 104 73 91 C 83 86 95 81 102 74 Z', false);
    // Shoulders (Rear delts)
    s += _hmMusclePath(p, data, 'shoulders', 'M 71 91 C 61 94 55 104 55 119 C 56 125 59 130 64 130 C 69 124 73 114 74 103 C 74 96 73 92 71 91 Z', true);
    // Lats (toned taper into narrow hourglass waist, seamlessly meeting upper back)
    s += _hmMusclePath(p, data, 'lats', 'M 76 123 C 76 140 80 158 84 178 C 89 187 99 193 108 193 C 108 180 108 167 108 154 C 98 147 86 136 76 123 Z', true);
    // Triceps
    s += _hmMusclePath(p, data, 'triceps', 'M 69 128 C 64 133 58 133 54 129 C 52 143 50 156 49 168 C 53 173 58 172 61 167 C 64 156 67 143 69 128 Z', true);
    // Forearms
    s += _hmMusclePath(p, data, 'forearms', 'M 48 172 C 44 186 41 203 39 218 C 42 221 46 221 48 217 C 52 204 56 189 59 175 C 55 172 51 171 48 172 Z', true);
    // Glutes (fuller, rounder sculpted athletic female glutes)
    s += _hmMusclePath(p, data, 'glutes', 'M 77 195 C 87 193 99 197 108 205 C 109 222 108 238 104 251 C 92 257 75 253 67 241 C 64 226 68 208 77 195 Z', true);
    // Hamstrings (smooth athletic curve below glutes)
    s += _hmMusclePath(p, data, 'hamstrings', 'M 68 247 C 78 258 93 259 104 254 C 104 274 100 296 95 313 C 89 317 82 316 79 311 C 74 292 68 269 68 247 Z', true);
    // Calves (toned feminine gastrocnemius)
    s += _hmMusclePath(p, data, 'calves', 'M 78 326 C 84 324 91 324 97 326 C 100 344 100 364 95 384 C 92 391 85 391 82 384 C 76 364 75 344 78 326 Z', true);
    // Anatomical back definition lines
    s += _hmDetailStroke('M 110 76 L 110 196', false, 0.30); // spine groove
    s += _hmDetailStroke('M 79 108 C 88 115 98 117 106 113', true, 0.22); // scapular ridge
    s += _hmDetailStroke('M 87 260 C 86 280 86 298 87 312', true, 0.20); // hamstring split
    s += _hmDetailStroke('M 88 332 C 88 346 88 358 88 368', true, 0.24); // gastroc split
  }

  s += '</svg>';
  return s;
}


function renderMuscleHeatmapHTML() {
  const tf = window._it2HmTimeframe || 'week';
  const gender = getHeatmapGender();
  const data = computeMuscleHeatmapData(WKS, tf);
  const selId = window._it2HmSelected;
  const selM = selId ? data.muscles[selId] : null;

  let html = '<div class="hm-card">';

  // Header Row with Male / Female Anatomy Toggle
  html += '<div class="hm-header-row">'
    + '<span class="hm-header-label">Anatomie (' + (gender === 'female' ? 'Frau' : 'Mann') + ')</span>'
    + '<div class="hm-gender-seg" role="group" aria-label="Geschlecht für Muskel-Heatmap">'
      + '<button type="button" class="hm-gender-btn ' + (gender === 'male' ? 'active' : '') + '" onclick="setHeatmapGender(\'male\')">♂ Mann</button>'
      + '<button type="button" class="hm-gender-btn ' + (gender === 'female' ? 'active' : '') + '" onclick="setHeatmapGender(\'female\')">♀ Frau</button>'
    + '</div>'
    + '</div>';

  // Timeframe Tabs
  html += '<div class="hm-tf-tabs">'
    + '<button type="button" class="hm-tf-btn ' + (tf === 'week' ? 'active' : '') + '" onclick="setHeatmapTimeframe(\'week\')">Diese Woche</button>'
    + '<button type="button" class="hm-tf-btn ' + (tf === '7d' ? 'active' : '') + '" onclick="setHeatmapTimeframe(\'7d\')">7 Tage</button>'
    + '<button type="button" class="hm-tf-btn ' + (tf === '30d' ? 'active' : '') + '" onclick="setHeatmapTimeframe(\'30d\')">30 Tage</button>'
    + '</div>';

  // Interactive Front & Back Sculpted SVG Silhouettes
  html += '<div class="hm-svg-grid">'
    + '<div class="hm-svg-box"><div class="hm-svg-title">VORNE</div>' + buildBodySvgFront(data, gender) + '</div>'
    + '<div class="hm-svg-box"><div class="hm-svg-title">HINTEN</div>' + buildBodySvgBack(data, gender) + '</div>'
    + '</div>';

  // Legend
  html += '<div class="hm-legend">'
    + '<span class="hm-leg-item"><span class="hm-leg-dot" style="background:#2A303B"></span>0 Sätze</span>'
    + '<span class="hm-leg-item"><span class="hm-leg-dot" style="background:#FFB020"></span>&lt;MEV</span>'
    + '<span class="hm-leg-item"><span class="hm-leg-dot" style="background:#41D66C"></span>MEV–MAV</span>'
    + '<span class="hm-leg-item"><span class="hm-leg-dot" style="background:#FF5A00"></span>MAV–MRV</span>'
    + '<span class="hm-leg-item"><span class="hm-leg-dot" style="background:#F04438"></span>&gt;MRV</span>'
    + '</div>';

  // Selected Muscle Detail Panel
  if (selM) {
    const exEntries = Object.entries(selM.exercises).sort((a, b) => b[1] - a[1]);
    const selBarMax = Math.max(selM.mrv + 4, selM.weeklySets);
    const selFillPct = Math.min(100, Math.round((selM.weeklySets / selBarMax) * 100));
    html += '<div class="hm-detail-panel">'
      + '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px">'
        + '<strong style="font-size:0.92rem;color:var(--text)">' + selM.name + '</strong>'
        + '<span class="hm-zone-badge" style="background:' + selM.status.badgeBg + ';color:' + selM.status.textColor + '">' + selM.status.label + '</span>'
      + '</div>'
      + '<div style="font-size:0.75rem;color:var(--text2);margin-bottom:8px;font-variant-numeric:tabular-nums">'
        + (tf === '30d'
            ? 'Gesamt (30T): <strong>' + selM.totalSets + ' Sätze</strong> · Ø <strong>' + selM.weeklySets + ' / Woche</strong>'
            : 'Effektive Arbeitssätze: <strong>' + selM.weeklySets + '</strong> (Warm-ups ausgeschlossen)')
        + ' · Ziel: MEV ' + selM.mev + ' / MAV ' + selM.mav + ' / MRV ' + selM.mrv
      + '</div>'
      + '<div class="hm-mrv-bar-track" style="margin-bottom:4px">'
        + '<div class="hm-mrv-bar-fill" style="width:' + selFillPct + '%;background:' + (selM.weeklySets > 0 ? selM.status.color : 'transparent') + '"></div>'
      + '</div>'
      + '<div class="hm-mrv-markers" style="margin-bottom:8px">'
        + '<span>0</span><span>MEV ' + selM.mev + '</span><span>MAV ' + selM.mav + '</span><span>MRV ' + selM.mrv + '</span>'
      + '</div>'
      + (exEntries.length
          ? '<div style="display:flex;flex-wrap:wrap;gap:5px">' + exEntries.map(([exN, cnt]) =>
              '<span style="background:var(--card);border:1px solid var(--border);border-radius:7px;padding:3px 8px;font-size:0.72rem;color:var(--text2);font-variant-numeric:tabular-nums">' + escapeHtmlIt2(exN) + ' · <strong>' + cnt + '</strong></span>'
            ).join('') + '</div>'
          : '<div style="font-size:0.75rem;color:var(--muted)">Noch keine Arbeitssätze in diesem Zeitraum.</div>')
      + '</div>';
  }

  // Weekly Volume Traffic-Light (MEV/MAV/MRV) rows
  html += '<div style="font-size:0.66rem;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:var(--muted);margin:4px 0 8px">'
    + 'WOCHENVOLUMEN-AMPEL ' + (tf === '30d' ? '(Ø SÄTZE / WOCHE)' : '(EFFEKTIVE ARBEITSSÄTZE)')
    + '</div>';

  MUSCLE_GROUPS_IT2.forEach(mg => {
    const m = data.muscles[mg.id];
    const barMax = Math.max(m.mrv + 4, m.weeklySets);
    const fillPct = Math.min(100, Math.round((m.weeklySets / barMax) * 100));
    const isSel = selId === mg.id;
    html += '<div class="hm-mrv-row ' + (isSel ? 'selected' : '') + '" id="it2-hm-row-' + mg.id + '" onclick="selectHeatmapMuscle(\'' + mg.id + '\')">'
      + '<div class="hm-mrv-top">'
        + '<span class="hm-mrv-name">' + m.name + '</span>'
        + '<div class="hm-mrv-meta">'
          + '<span class="hm-zone-badge" style="background:' + m.status.badgeBg + ';color:' + m.status.textColor + '">' + m.status.label + '</span>'
          + '<span style="font-size:0.84rem;font-weight:800;color:' + m.status.textColor + ';min-width:28px;text-align:right">' + m.weeklySets + '</span>'
        + '</div>'
      + '</div>'
      + '<div class="hm-mrv-bar-track">'
        + '<div class="hm-mrv-bar-fill" style="width:' + fillPct + '%;background:' + (m.weeklySets > 0 ? m.status.color : 'transparent') + '"></div>'
      + '</div>'
      + '<div class="hm-mrv-markers">'
        + '<span>0</span>'
        + '<span>MEV ' + m.mev + '</span>'
        + '<span>MAV ' + m.mav + '</span>'
        + '<span>MRV ' + m.mrv + '</span>'
      + '</div>'
    + '</div>';
  });

  html += '</div>';
  return html;
}

function setHeatmapTimeframe(tf) {
  window._it2HmTimeframe = tf;
  const root = document.getElementById('it2-heatmap-root');
  if (root) root.innerHTML = renderMuscleHeatmapHTML();
}

function selectHeatmapMuscle(mid) {
  window._it2HmSelected = (window._it2HmSelected === mid) ? null : mid;
  const root = document.getElementById('it2-heatmap-root');
  if (root) root.innerHTML = renderMuscleHeatmapHTML();
}

// ── 6. SHAREABLE WORKOUT-RECAP-CARD (1080×1350 PNG EXPORT) ───────────────────
let _it2RecapDataUrl = null;
let _it2RecapFilename = 'StrengthIQ-Recap.png';
let _it2RecapTitle = 'StrengthIQ Workout';

function computeWorkoutRecapData(wid) {
  const w = WKS.find(x => x.id == wid);
  if (!w) return null;

  let workingSets = 0;
  let workingVol = 0;
  const topExercises = [];
  const muscleSet = new Set();
  const prs = [];

  (w.exercises || []).forEach(e => {
    if (!e || !e.name) return;
    const ws = (e.sets || []).filter(s => s && (s.done || w.finished) && isWorkingSet(s));
    const validWs = ws.filter(s => (parseFloat(s.kg) || 0) > 0 && (parseInt(s.reps) || 0) > 0);
    workingSets += ws.length;
    validWs.forEach(s => { workingVol += (parseFloat(s.kg) || 0) * (parseInt(s.reps) || 0); });

    if (validWs.length) {
      const bestSet = validWs.reduce((b, s) =>
        calcE1RM(parseFloat(s.kg), parseInt(s.reps)) > calcE1RM(parseFloat(b.kg), parseInt(b.reps)) ? s : b, validWs[0]);
      const bestToday = calcE1RM(parseFloat(bestSet.kg), parseInt(bestSet.reps));
      topExercises.push({ name: e.name, sets: validWs.length, kg: bestSet.kg, reps: bestSet.reps, e1rm: bestToday });

      // PR check against earlier finished workouts
      const prevBest = WKS.filter(x => x.id !== w.id && x.finished && x.date <= w.date).reduce((best, wk) => {
        const pex = (wk.exercises || []).find(ex => ex && ex.name === e.name);
        if (!pex) return best;
        const pws = (pex.sets || []).filter(isWorkingSet);
        const b = pws.length ? Math.max(...pws.map(s => calcE1RM(parseFloat(s.kg) || 0, parseInt(s.reps) || 0))) : 0;
        return b > best ? b : best;
      }, 0);
      if (bestToday > 0 && prevBest > 0 && bestToday > prevBest * 1.005) {
        prs.push({ name: e.name, kg: bestSet.kg, reps: bestSet.reps, e1rm: Math.round(bestToday) });
      }
    }

    const mapped = mapExerciseToMuscles(e.name);
    mapped.primary.forEach(mid => {
      const mg = MUSCLE_GROUPS_IT2.find(x => x.id === mid);
      if (mg) muscleSet.add(mg.name.split(' / ')[0]);
    });
  });

  // Duration
  let durationStr = '—';
  if (w.startedAt && w.finishedAt) {
    const mins = Math.max(1, Math.round((new Date(w.finishedAt) - new Date(w.startedAt)) / 60000));
    durationStr = mins >= 60 ? (Math.floor(mins / 60) + 'h ' + (mins % 60) + 'm') : (mins + ' min');
  } else if (workingSets > 0) {
    const estMins = Math.max(15, Math.round(workingSets * 3.2));
    durationStr = '~' + estMins + ' min';
  }

  let score = null;
  try { score = scoreWorkout(w); } catch (e) {}

  return {
    id: w.id,
    name: w.name || 'Training',
    date: w.date || new Date().toISOString().split('T')[0],
    dateFormatted: fd(w.date || new Date().toISOString().split('T')[0]),
    durationStr,
    workingSets,
    workingVol: Math.round(workingVol),
    exerciseCount: (w.exercises || []).length,
    prs,
    muscles: Array.from(muscleSet).slice(0, 6),
    topExercises: topExercises.slice(0, 4),
    score
  };
}

function _roundRectIt2(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function renderRecapCardCanvas(wid) {
  const d = computeWorkoutRecapData(wid);
  if (!d) return null;

  const W = 1080, H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Background dark gradient
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, '#090A0C');
  bgGrad.addColorStop(0.55, '#111318');
  bgGrad.addColorStop(1, '#090A0C');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle Brand Orange glow top-right
  const glow = ctx.createRadialGradient(W - 140, 140, 20, W - 140, 140, 520);
  glow.addColorStop(0, 'rgba(255, 90, 0, 0.24)');
  glow.addColorStop(1, 'rgba(255, 90, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Outer subtle border frame
  _roundRectIt2(ctx, 36, 36, W - 72, H - 72, 34);
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Top Brand Accent Bar
  _roundRectIt2(ctx, 84, 84, 180, 44, 22);
  ctx.fillStyle = 'rgba(255, 90, 0, 0.16)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 90, 0, 0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#FF5A00';
  ctx.font = '800 22px "DM Sans", system-ui, sans-serif';
  ctx.fillText('STRENGTHIQ', 108, 114);

  // Date top-right
  ctx.fillStyle = '#9A9DA3';
  ctx.font = '600 24px "DM Sans", system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(d.dateFormatted.toUpperCase(), W - 84, 114);
  ctx.textAlign = 'left';

  // Workout Title
  ctx.fillStyle = '#F5F5F2';
  ctx.font = '800 64px "Bebas Neue", "DM Sans", system-ui, sans-serif';
  const titleTxt = d.name.length > 26 ? d.name.slice(0, 24) + '…' : d.name;
  ctx.fillText(titleTxt.toUpperCase(), 84, 212);

  // Score badge if present
  if (d.score && d.score.grade) {
    _roundRectIt2(ctx, 84, 232, 230, 42, 12);
    ctx.fillStyle = 'rgba(65, 214, 108, 0.14)';
    ctx.fill();
    ctx.fillStyle = '#41D66C';
    ctx.font = '700 22px "DM Sans", system-ui, sans-serif';
    ctx.fillText('SCORE ' + d.score.grade + ' · ' + d.score.score + '%', 104, 260);
  }

  // 4-Stat Grid (2x2)
  const volText = d.workingVol >= 1000 ? (d.workingVol / 1000).toFixed(1) + ' t' : d.workingVol + ' kg';
  const stats = [
    { val: volText, label: 'ARBEITSVOLUMEN', accent: true },
    { val: String(d.workingSets), label: 'ARBEITSSÄTZE', accent: false },
    { val: d.durationStr, label: 'DAUER', accent: false },
    { val: String(d.exerciseCount), label: 'ÜBUNGEN', accent: false }
  ];
  const cardW = 442, cardH = 154, gap = 28, startY = 310;
  stats.forEach((st, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const cx = 84 + col * (cardW + gap);
    const cy = startY + row * (cardH + gap);
    _roundRectIt2(ctx, cx, cy, cardW, cardH, 22);
    ctx.fillStyle = '#181B20';
    ctx.fill();
    ctx.strokeStyle = st.accent ? 'rgba(255, 90, 0, 0.45)' : 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = st.accent ? '#FF5A00' : '#F5F5F2';
    ctx.font = '800 54px "DM Sans", system-ui, sans-serif';
    ctx.fillText(st.val, cx + 28, cy + 84);

    ctx.fillStyle = '#9A9DA3';
    ctx.font = '700 18px "DM Sans", system-ui, sans-serif';
    ctx.fillText(st.label, cx + 28, cy + 124);
  });

  let curY = startY + 2 * (cardH + gap) + 18;

  // PR Box (if any)
  if (d.prs.length) {
    const prH = 62 + Math.min(2, d.prs.length) * 40;
    _roundRectIt2(ctx, 84, curY, W - 168, prH, 20);
    ctx.fillStyle = 'rgba(65, 214, 108, 0.10)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(65, 214, 108, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#41D66C';
    ctx.font = '800 22px "DM Sans", system-ui, sans-serif';
    ctx.fillText('🏆 NEUE BESTLEISTUNG' + (d.prs.length > 1 ? 'EN' : ''), 112, curY + 38);

    d.prs.slice(0, 2).forEach((p, i) => {
      ctx.fillStyle = '#F5F5F2';
      ctx.font = '700 24px "DM Sans", system-ui, sans-serif';
      ctx.fillText(p.name + ' — ' + p.kg + ' kg × ' + p.reps + ' (e1RM ' + p.e1rm + ' kg)', 112, curY + 78 + i * 38);
    });
    curY += prH + 26;
  }

  // Trained Muscles Pills
  if (d.muscles.length) {
    ctx.fillStyle = '#9A9DA3';
    ctx.font = '800 18px "DM Sans", system-ui, sans-serif';
    ctx.fillText('TRAINIERTE MUSKELGRUPPEN', 84, curY + 18);
    curY += 36;
    let px = 84;
    ctx.font = '700 22px "DM Sans", system-ui, sans-serif';
    d.muscles.forEach(m => {
      const tw = ctx.measureText(m).width + 36;
      if (px + tw > W - 84) { px = 84; curY += 54; }
      _roundRectIt2(ctx, px, curY, tw, 42, 12);
      ctx.fillStyle = 'rgba(255, 90, 0, 0.14)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 90, 0, 0.38)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#FF7A00';
      ctx.fillText(m, px + 18, curY + 29);
      px += tw + 12;
    });
    curY += 72;
  }

  // Top Exercises
  if (d.topExercises.length && curY < H - 240) {
    ctx.fillStyle = '#9A9DA3';
    ctx.font = '800 18px "DM Sans", system-ui, sans-serif';
    ctx.fillText('TOP-ÜBUNGEN', 84, curY + 12);
    curY += 28;
    d.topExercises.forEach((ex, i) => {
      if (curY > H - 150) return;
      _roundRectIt2(ctx, 84, curY, W - 168, 56, 14);
      ctx.fillStyle = '#14171C';
      ctx.fill();
      ctx.fillStyle = '#F5F5F2';
      ctx.font = '700 24px "DM Sans", system-ui, sans-serif';
      const exLabel = ex.name.length > 28 ? ex.name.slice(0, 26) + '…' : ex.name;
      ctx.fillText(exLabel, 108, curY + 37);

      ctx.fillStyle = '#FF5A00';
      ctx.textAlign = 'right';
      ctx.fillText(ex.sets + '× · Best ' + ex.kg + ' kg × ' + ex.reps, W - 108, curY + 37);
      ctx.textAlign = 'left';
      curY += 66;
    });
  }

  // Footer
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(84, H - 112);
  ctx.lineTo(W - 84, H - 112);
  ctx.stroke();

  ctx.fillStyle = '#FF5A00';
  ctx.font = '800 24px "DM Sans", system-ui, sans-serif';
  ctx.fillText('StrengthIQ', 84, H - 68);
  ctx.fillStyle = '#616672';
  ctx.font = '600 22px "DM Sans", system-ui, sans-serif';
  ctx.fillText('· Smart AI Trainer', 228, H - 68);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#616672';
  ctx.fillText('WORKOUT RECAP', W - 84, H - 68);
  ctx.textAlign = 'left';

  return { canvas, data: d };
}

function openRecapCardModal(wid) {
  const prev = document.getElementById('it2-recap-preview');
  const mo = document.getElementById('mo-recap-card');
  if (mo) mo.classList.add('open');
  const built = renderRecapCardCanvas(wid);
  if (!built) {
    if (prev) prev.innerHTML = '<div style="padding:20px;color:var(--danger)">Training nicht gefunden.</div>';
    return;
  }
  _it2RecapDataUrl = built.canvas.toDataURL('image/png');
  _it2RecapFilename = 'StrengthIQ-Recap-' + built.data.date + '.png';
  _it2RecapTitle = 'StrengthIQ · ' + built.data.name;
  if (prev) {
    prev.innerHTML = '<img class="recap-preview-img" src="' + _it2RecapDataUrl + '" alt="Workout Recap Card">';
  }
}

function _dataUrlToBlobIt2(dataUrl) {
  const parts = dataUrl.split(',');
  const mime = parts[0].match(/:(.*?);/)[1];
  const bin = atob(parts[1]);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

async function shareRecapCardPng() {
  if (!_it2RecapDataUrl) return;
  try {
    const blob = _dataUrlToBlobIt2(_it2RecapDataUrl);
    const file = new File([blob], _it2RecapFilename, { type: 'image/png' });
    if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        title: _it2RecapTitle,
        text: 'Mein Workout Recap mit StrengthIQ 💪',
        files: [file]
      });
      return;
    }
  } catch (err) {
    if (err && err.name === 'AbortError') return;
  }
  // Clean PNG download fallback
  downloadRecapCardPng();
}

function downloadRecapCardPng() {
  if (!_it2RecapDataUrl) return;
  const a = document.createElement('a');
  a.href = _it2RecapDataUrl;
  a.download = _it2RecapFilename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  if (typeof showToast === 'function') showToast('📸 Recap-Card als PNG gespeichert');
}

