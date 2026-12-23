// ════════════════════════════════════════════════════════════════════════════
// STRENGTHIQ — ITERATION 4: MESOZYKLUS- & PERIODISIERUNGS-PLANER (RP-STYLE)
// 4–8 Wochen Trainingsblöcke mit MEV -> MAV -> MRV Volumen-Progression,
// automatischer Deload-Woche am Ende und Block-Vergleich (Start vs. Ende).
// ════════════════════════════════════════════════════════════════════════════

const LS_MESOCYCLES = 'tl_mesocycles';

const MESO_FOCUS_PRESETS = {
  hypertrophy: { label: 'Hypertrophie',    mev: 10, mav: 14, mrv: 18, icon: '💪' },
  strength:    { label: 'Kraft',           mev: 8,  mav: 11, mrv: 14, icon: '🏋️' },
  upper:       { label: 'Oberkörper-Fokus',mev: 10, mav: 15, mrv: 20, icon: '🔺' },
  lower:       { label: 'Unterkörper-Fokus',mev: 9, mav: 14, mrv: 18, icon: '🦵' },
  fullbody:    { label: 'Ganzkörper',      mev: 9,  mav: 13, mrv: 17, icon: '⚡' }
};

function _mesoEsc(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function loadMesoState() {
  try {
    var raw = localStorage.getItem(LS_MESOCYCLES);
    if (!raw) return { activeId: null, blocks: [] };
    var parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.blocks)) return { activeId: null, blocks: [] };
    return parsed;
  } catch (e) {
    return { activeId: null, blocks: [] };
  }
}

function saveMesoState(state) {
  try {
    localStorage.setItem(LS_MESOCYCLES, JSON.stringify(state));
  } catch (e) {}
  if (typeof sv === 'function') sv();
}

function generateMesoWeeks(length, focusKey, customMeV, customMrV) {
  var totalWeeks = Math.max(4, Math.min(8, parseInt(length, 10) || 6));
  var preset = MESO_FOCUS_PRESETS[focusKey] || MESO_FOCUS_PRESETS.hypertrophy;
  var mev = (customMeV && customMeV > 0) ? parseInt(customMeV, 10) : preset.mev;
  var mrv = (customMrV && customMrV >= mev) ? parseInt(customMrV, 10) : preset.mrv;
  var accumWeeks = totalWeeks - 1; // Final week is ALWAYS automatic Deload
  var weeks = [];

  for (var w = 1; w <= accumWeeks; w++) {
    var progress = accumWeeks > 1 ? (w - 1) / (accumWeeks - 1) : 1;
    var phase = progress < 0.34 ? 'MEV' : (progress < 0.78 ? 'MAV' : 'MRV');
    var targetSets = Math.round(mev + (mrv - mev) * progress);
    var volPct = Math.round(100 + 45 * progress);
    // RIR ramps down from 3 RIR (Week 1) to 0-1 RIR (Peak MRV week)
    var rirNum = Math.max(0, Math.round((3 - 2.5 * progress) * 2) / 2);
    var rirLabel = rirNum <= 0.5 ? '0–1 RIR' : (rirNum + ' RIR');
    var note = phase === 'MEV'
      ? 'Einstiegswoche: saubere Technik, moderate Ermüdung, Basis-Volumen setzen.'
      : phase === 'MAV'
        ? 'Aufbau-Phase: schrittweise +1–2 Sätze oder +2,5 % Last gegenüber Vorwoche.'
        : 'Peak-Woche (MRV): maximales produktives Volumen kurz vor dem Deload.';

    weeks.push({
      week: w,
      phase: phase,
      isDeload: false,
      targetSets: targetSets,
      volumePct: volPct,
      targetRIR: rirLabel,
      rirNum: rirNum,
      note: note
    });
  }

  // Final week: Automatic Deload
  weeks.push({
    week: totalWeeks,
    phase: 'DELOAD',
    isDeload: true,
    targetSets: Math.max(4, Math.round(mev * 0.55)),
    volumePct: 50,
    targetRIR: '4 RIR',
    rirNum: 4,
    note: 'Automatische Deload-Woche: ~50 % Volumen, ~75–80 % Gewicht, volle Regeneration für den nächsten Block.'
  });

  return weeks;
}

function createMesocycleBlock(cfg) {
  cfg = cfg || {};
  var name = String(cfg.name || '').trim() || 'Hypertrophie-Mesozyklus';
  var length = Math.max(4, Math.min(8, parseInt(cfg.length, 10) || 6));
  var focus = MESO_FOCUS_PRESETS[cfg.focus] ? cfg.focus : 'hypertrophy';
  var startDate = cfg.startDate || new Date().toISOString().split('T')[0];
  var weeks = generateMesoWeeks(length, focus, cfg.mev, cfg.mrv);

  var block = {
    id: 'meso-' + Date.now(),
    name: name,
    length: length,
    focus: focus,
    startDate: startDate,
    currentWeek: 1,
    completed: false,
    weeks: weeks,
    createdAt: new Date().toISOString()
  };

  var st = loadMesoState();
  st.blocks.unshift(block);
  st.activeId = block.id;
  saveMesoState(st);
  return block;
}

function getActiveMesoBlock() {
  var st = loadMesoState();
  if (!st.blocks.length) return null;
  var found = st.blocks.find(function(b) { return b.id === st.activeId; });
  return found || st.blocks[0];
}

function _addDaysYMD(ymd, days) {
  var d = new Date(String(ymd || new Date().toISOString().split('T')[0]) + 'T12:00:00');
  d.setDate(d.getDate() + days);
  var y = d.getFullYear();
  var m = String(d.getMonth() + 1).padStart(2, '0');
  var dy = String(d.getDate()).padStart(2, '0');
  return y + '-' + m + '-' + dy;
}

function _computeMesoWeekMetrics(block, weekNum) {
  var wks = (typeof WKS !== 'undefined' && Array.isArray(WKS)) ? WKS : [];
  var startYMD = _addDaysYMD(block.startDate, (weekNum - 1) * 7);
  var endYMD = _addDaysYMD(block.startDate, weekNum * 7 - 1);
  var wkDef = block.weeks[weekNum - 1] || block.weeks[0];
  var weekIsDeload = !!(wkDef && wkDef.isDeload);

  // Prefer explicit meso metadata (mesoId + mesoWeek); fall back to date range for legacy workouts
  var matching = wks.filter(function(w) {
    if (!w || !w.finished) return false;
    var wIsDeload = !!(w.isDeload || w.mesoPhase === 'DELOAD');
    if (w.mesoId) {
      if (w.mesoId !== block.id) return false;
      if (Number(w.mesoWeek) !== Number(weekNum)) return false;
      if (!weekIsDeload && wIsDeload) return false;
      return true;
    }
    // Legacy workout without mesoId: match by date range, excluding explicit deloads from working weeks
    if (!w.date) return false;
    if (!weekIsDeload && wIsDeload) return false;
    return w.date >= startYMD && w.date <= endYMD;
  });

  var totalVol = 0;
  var totalSets = 0;
  var rpeSum = 0;
  var rpeCount = 0;
  var exE1RM = {};

  matching.forEach(function(w) {
    (w.exercises || []).forEach(function(ex) {
      if (!ex || !Array.isArray(ex.sets)) return;
      ex.sets.forEach(function(s) {
        if (!s || !s.done || String(s.type || 'N').toUpperCase() === 'W') return;
        var kg = parseFloat(s.kg) || 0;
        var reps = parseInt(s.reps, 10) || 0;
        if (kg > 0 && reps > 0) {
          totalVol += kg * reps;
          totalSets++;
          var e1 = kg * (1 + reps / 30);
          if (!exE1RM[ex.name] || e1 > exE1RM[ex.name]) exE1RM[ex.name] = e1;
        }
        var rpe = parseFloat(s.rpe);
        if (!(rpe >= 5 && rpe <= 10) && s.rir !== '' && s.rir != null) {
          var rirNum = parseFloat(s.rir);
          if (!isNaN(rirNum) && rirNum >= 0 && rirNum <= 5) rpe = 10 - rirNum;
        }
        if (rpe >= 5 && rpe <= 10) {
          rpeSum += rpe;
          rpeCount++;
        }
      });
    });
  });

  var e1Vals = Object.keys(exE1RM).map(function(k) { return exE1RM[k]; });
  var avgE1RM = e1Vals.length ? Math.round(e1Vals.reduce(function(a, b) { return a + b; }, 0) / e1Vals.length) : 0;

  return {
    week: weekNum,
    startYMD: startYMD,
    endYMD: endYMD,
    sessions: matching.length,
    volume: Math.round(totalVol),
    sets: totalSets,
    avgE1RM: avgE1RM,
    exE1RM: exE1RM,
    avgRPE: rpeCount ? Math.round((rpeSum / rpeCount) * 10) / 10 : null,
    plannedRIR: wkDef ? wkDef.targetRIR : '2 RIR',
    isDeload: weekIsDeload
  };
}

function computeMesoComparison(block) {
  if (!block || !Array.isArray(block.weeks) || !block.weeks.length) return null;
  var startWeek = 1;
  // Compare Week 1 vs. either final accumulation week (if block finished or in deload) or current week (min week 2)
  var endWeek = block.completed
    ? Math.max(2, block.length - 1)
    : Math.min(block.length - 1, Math.max(2, block.currentWeek));

  var mStart = _computeMesoWeekMetrics(block, startWeek);
  var mEnd = _computeMesoWeekMetrics(block, endWeek);

  // Common exercises e1RM progression (most accurate strength delta)
  var commonStart = 0, commonEnd = 0, commonCount = 0;
  Object.keys(mStart.exE1RM).forEach(function(name) {
    if (mEnd.exE1RM[name]) {
      commonStart += mStart.exE1RM[name];
      commonEnd += mEnd.exE1RM[name];
      commonCount++;
    }
  });

  var e1Start = commonCount ? Math.round(commonStart / commonCount) : mStart.avgE1RM;
  var e1End = commonCount ? Math.round(commonEnd / commonCount) : mEnd.avgE1RM;
  var e1DeltaPct = (e1Start > 0 && e1End > 0) ? Math.round(((e1End - e1Start) / e1Start) * 1000) / 10 : null;
  var volDeltaPct = (mStart.volume > 0 && mEnd.volume > 0) ? Math.round(((mEnd.volume - mStart.volume) / mStart.volume) * 1000) / 10 : null;

  return {
    startWeek: startWeek,
    endWeek: endWeek,
    start: mStart,
    end: mEnd,
    e1Start: e1Start,
    e1End: e1End,
    e1DeltaPct: e1DeltaPct,
    volDeltaPct: volDeltaPct,
    commonExCount: commonCount
  };
}

function setMesoWeek(weekNum) {
  var st = loadMesoState();
  var b = st.blocks.find(function(x) { return x.id === st.activeId; }) || st.blocks[0];
  if (!b) return;
  b.currentWeek = Math.max(1, Math.min(b.length, parseInt(weekNum, 10) || 1));
  saveMesoState(st);
  refreshMesocycleUI();
}

function advanceMesoWeek(delta) {
  var b = getActiveMesoBlock();
  if (!b) return;
  setMesoWeek(b.currentWeek + delta);
}

function toggleMesoComplete() {
  var st = loadMesoState();
  var b = st.blocks.find(function(x) { return x.id === st.activeId; }) || st.blocks[0];
  if (!b) return;
  b.completed = !b.completed;
  if (b.completed) b.currentWeek = b.length;
  saveMesoState(st);
  refreshMesocycleUI();
  if (typeof showToast === 'function') {
    showToast(b.completed ? '🏁 Mesozyklus abgeschlossen! Block-Vergleich aktualisiert.' : 'Mesozyklus wieder aktiviert');
  }
}

function selectMesoBlock(id) {
  var st = loadMesoState();
  if (st.blocks.some(function(b) { return b.id === id; })) {
    st.activeId = id;
    saveMesoState(st);
    refreshMesocycleUI();
  }
}

function deleteMesoBlock(id) {
  var doDelete = function() {
    var st = loadMesoState();
    st.blocks = st.blocks.filter(function(b) { return b.id !== id; });
    if (st.activeId === id) st.activeId = st.blocks.length ? st.blocks[0].id : null;
    saveMesoState(st);
    refreshMesocycleUI();
    if (typeof showToast === 'function') showToast('Mesozyklus gelöscht');
  };
  if (typeof showConfirm === 'function') {
    showConfirm('Mesozyklus löschen?', 'Dieser Trainingsblock wird entfernt. Deine geloggten Workouts bleiben erhalten.', doDelete);
  } else {
    doDelete();
  }
}

function refreshMesocycleUI() {
  var root = document.getElementById('it4-mesocycle-root');
  if (root) root.innerHTML = renderMesocycleSectionHTML();
}

function openMesoModal() {
  var mo = document.getElementById('mo-meso');
  if (!mo) return;
  var today = new Date().toISOString().split('T')[0];
  var nameEl = document.getElementById('meso-name');
  var lenEl = document.getElementById('meso-length');
  var focusEl = document.getElementById('meso-focus');
  var dateEl = document.getElementById('meso-start');
  if (nameEl) nameEl.value = '';
  if (lenEl) lenEl.value = '6';
  if (focusEl) focusEl.value = 'hypertrophy';
  if (dateEl) dateEl.value = today;
  updateMesoPreview();
  mo.classList.add('open');
}

function closeMesoModal() {
  var mo = document.getElementById('mo-meso');
  if (mo) mo.classList.remove('open');
}

function updateMesoPreview() {
  var prevEl = document.getElementById('meso-preview');
  if (!prevEl) return;
  var len = parseInt((document.getElementById('meso-length') || {}).value, 10) || 6;
  var focus = (document.getElementById('meso-focus') || {}).value || 'hypertrophy';
  var weeks = generateMesoWeeks(len, focus);
  var maxSets = Math.max.apply(null, weeks.map(function(w) { return w.targetSets; }));

  prevEl.innerHTML =
    '<div class="meso-ramp-bars">' +
      weeks.map(function(w) {
        var hPct = Math.max(22, Math.round((w.targetSets / maxSets) * 100));
        return (
          '<div class="meso-bar-col">' +
            '<div class="meso-bar-val">' + w.targetSets + '</div>' +
            '<div class="meso-bar-track">' +
              '<div class="meso-bar-fill phase-' + w.phase.toLowerCase() + '" style="height:' + hPct + '%"></div>' +
            '</div>' +
            '<div class="meso-bar-lbl">W' + w.week + '</div>' +
            '<div class="meso-bar-phase">' + (w.isDeload ? 'DL' : w.phase) + '</div>' +
          '</div>'
        );
      }).join('') +
    '</div>' +
    '<div class="meso-preview-hint">' + (len - 1) + ' Aufbauwochen (MEV → MAV → MRV) + Woche ' + len + ' automatischer Deload</div>';
}

function submitMesoModal() {
  var name = ((document.getElementById('meso-name') || {}).value || '').trim();
  var len = parseInt((document.getElementById('meso-length') || {}).value, 10) || 6;
  var focus = (document.getElementById('meso-focus') || {}).value || 'hypertrophy';
  var startDate = (document.getElementById('meso-start') || {}).value || new Date().toISOString().split('T')[0];

  var preset = MESO_FOCUS_PRESETS[focus] || MESO_FOCUS_PRESETS.hypertrophy;
  createMesocycleBlock({
    name: name || (preset.label + '-Block (' + len + ' Wo.)'),
    length: len,
    focus: focus,
    startDate: startDate
  });
  closeMesoModal();
  refreshMesocycleUI();
  if (typeof showToast === 'function') showToast('✓ Mesozyklus erstellt (' + len + ' Wochen inkl. Deload)');
}

function renderMesocycleSectionHTML() {
  var st = loadMesoState();
  var b = getActiveMesoBlock();

  if (!b) {
    return (
      '<div class="it4-meso-card it4-meso-empty">' +
        '<div class="it4-meso-top">' +
          '<div>' +
            '<div class="it4-kicker">MESOZYKLUS &amp; PERIODISIERUNG</div>' +
            '<div class="it4-meso-title">Trainingsblock planen (4–8 Wochen)</div>' +
            '<div class="it4-meso-sub">Volumen-Ramp von MEV → MAV → MRV mit automatischer Deload-Woche &amp; Start-vs.-Ende-Vergleich.</div>' +
          '</div>' +
        '</div>' +
        '<button type="button" class="it4-btn-primary" onclick="openMesoModal()">＋ Mesozyklus starten</button>' +
      '</div>'
    );
  }

  var curWk = b.weeks[b.currentWeek - 1] || b.weeks[0];
  var preset = MESO_FOCUS_PRESETS[b.focus] || MESO_FOCUS_PRESETS.hypertrophy;
  var maxSets = Math.max.apply(null, b.weeks.map(function(w) { return w.targetSets; }));
  var cmp = computeMesoComparison(b);

  var fmtVol = function(v) { return v >= 1000 ? (v / 1000).toFixed(1) + ' t' : v + ' kg'; };
  var fmtDelta = function(pct) {
    if (pct === null || isNaN(pct)) return '<span class="meso-delta neutral">—</span>';
    var cls = pct > 0 ? 'pos' : (pct < 0 ? 'neg' : 'neutral');
    return '<span class="meso-delta ' + cls + '">' + (pct > 0 ? '+' : '') + pct + '%</span>';
  };

  var blockSwitcher = st.blocks.length > 1
    ? '<select class="meso-select" onchange="selectMesoBlock(this.value)">' +
        st.blocks.map(function(x) {
          return '<option value="' + _mesoEsc(x.id) + '" ' + (x.id === b.id ? 'selected' : '') + '>' + _mesoEsc(x.name) + (x.completed ? ' ✓' : '') + '</option>';
        }).join('') +
      '</select>'
    : '';

  return (
    '<div class="it4-meso-card">' +
      '<div class="it4-meso-header">' +
        '<div style="flex:1;min-width:0">' +
          '<div class="it4-kicker">MESOZYKLUS-PLANER ' + (b.completed ? '· ABGESCHLOSSEN' : '· AKTIV') + '</div>' +
          '<div class="it4-meso-title">' + _mesoEsc(preset.icon + ' ' + b.name) + '</div>' +
          '<div class="it4-meso-meta">' + _mesoEsc(preset.label) + ' · ' + b.length + ' Wochen · Start ' + _mesoEsc(b.startDate) + '</div>' +
        '</div>' +
        '<button type="button" class="it4-btn-mini" onclick="openMesoModal()" title="Neuer Mesozyklus">＋ Neu</button>' +
      '</div>' +

      (blockSwitcher ? '<div style="margin-bottom:10px">' + blockSwitcher + '</div>' : '') +

      // Current Week Highlight
      '<div class="meso-cur-strip phase-border-' + curWk.phase.toLowerCase() + '">' +
        '<div class="meso-cur-left">' +
          '<span class="meso-phase-badge phase-' + curWk.phase.toLowerCase() + '">' + curWk.phase + '</span>' +
          '<div>' +
            '<div class="meso-cur-wk">Woche ' + curWk.week + ' von ' + b.length + (curWk.isDeload ? ' (Deload)' : '') + '</div>' +
            '<div class="meso-cur-targets">Ziel: <strong>' + curWk.targetSets + ' Sätze/Muskel</strong> · <strong>' + curWk.targetRIR + '</strong> · ' + curWk.volumePct + '% Vol.</div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="meso-week-note">' + _mesoEsc(curWk.note) + '</div>' +

      // Visual Volume Ramp
      '<div class="meso-ramp-bars interactive">' +
        b.weeks.map(function(w) {
          var hPct = Math.max(22, Math.round((w.targetSets / maxSets) * 100));
          var isCur = w.week === b.currentWeek;
          return (
            '<button type="button" class="meso-bar-col ' + (isCur ? 'current' : '') + '" onclick="setMesoWeek(' + w.week + ')" title="Woche ' + w.week + ': ' + w.phase + ' (' + w.targetSets + ' Sätze, ' + w.targetRIR + ')">' +
              '<div class="meso-bar-val">' + w.targetSets + '</div>' +
              '<div class="meso-bar-track">' +
                '<div class="meso-bar-fill phase-' + w.phase.toLowerCase() + '" style="height:' + hPct + '%"></div>' +
              '</div>' +
              '<div class="meso-bar-lbl">W' + w.week + '</div>' +
              '<div class="meso-bar-phase">' + (w.isDeload ? 'DL' : w.phase) + '</div>' +
            '</button>'
          );
        }).join('') +
      '</div>' +

      // Progression Controls
      '<div class="meso-controls">' +
        '<button type="button" class="it4-btn-ghost" onclick="advanceMesoWeek(-1)" ' + (b.currentWeek <= 1 ? 'disabled' : '') + '>◀ Vorherige</button>' +
        '<button type="button" class="it4-btn-ghost" onclick="advanceMesoWeek(1)" ' + (b.currentWeek >= b.length ? 'disabled' : '') + '>Nächste ▶</button>' +
        '<button type="button" class="it4-btn-ghost" onclick="toggleMesoComplete()">' + (b.completed ? '↺ Reaktivieren' : '✓ Abschließen') + '</button>' +
        '<button type="button" class="it4-btn-ghost danger" onclick="deleteMesoBlock(\'' + _mesoEsc(b.id) + '\')" title="Block löschen">✕</button>' +
      '</div>' +

      // Block-Vergleich (Start vs. Ende)
      (cmp ? (
        '<div class="meso-compare">' +
          '<div class="meso-compare-hdr">' +
            '<span>📊 BLOCK-VERGLEICH (START VS. ENDE)</span>' +
            '<span class="meso-compare-sub">W' + cmp.startWeek + ' vs. W' + cmp.endWeek + '</span>' +
          '</div>' +
          '<div class="meso-compare-grid">' +
            '<div class="meso-cmp-cell">' +
              '<div class="meso-cmp-lbl">Volumen</div>' +
              '<div class="meso-cmp-vals">' + fmtVol(cmp.start.volume) + ' → <strong>' + fmtVol(cmp.end.volume) + '</strong></div>' +
              fmtDelta(cmp.volDeltaPct) +
            '</div>' +
            '<div class="meso-cmp-cell">' +
              '<div class="meso-cmp-lbl">Einheiten</div>' +
              '<div class="meso-cmp-vals">' + cmp.start.sessions + ' → <strong>' + cmp.end.sessions + '</strong></div>' +
              '<span class="meso-delta neutral">' + cmp.start.sets + ' → ' + cmp.end.sets + ' Sätze</span>' +
            '</div>' +
            '<div class="meso-cmp-cell">' +
              '<div class="meso-cmp-lbl">Ø Kraft (e1RM)</div>' +
              '<div class="meso-cmp-vals">' + (cmp.e1Start ? cmp.e1Start + ' kg' : '—') + ' → <strong>' + (cmp.e1End ? cmp.e1End + ' kg' : '—') + '</strong></div>' +
              fmtDelta(cmp.e1DeltaPct) +
            '</div>' +
            '<div class="meso-cmp-cell">' +
              '<div class="meso-cmp-lbl">Ø RPE / Ziel-RIR</div>' +
              '<div class="meso-cmp-vals">' +
                (cmp.start.avgRPE ? 'RPE ' + cmp.start.avgRPE : cmp.start.plannedRIR) + ' → <strong>' +
                (cmp.end.avgRPE ? 'RPE ' + cmp.end.avgRPE : cmp.end.plannedRIR) + '</strong>' +
              '</div>' +
              '<span class="meso-delta neutral">' + (cmp.commonExCount ? cmp.commonExCount + ' gem. Übungen' : 'Soll-Steuerung') + '</span>' +
            '</div>' +
          '</div>' +
        '</div>'
      ) : '') +
    '</div>'
  );
}


// ════════════════════════════════════════════════════════════════════════════
// STRENGTHIQ — ITERATION 5: MESOCYCLE-TO-WORKOUT COUPLING
// ════════════════════════════════════════════════════════════════════════════

var _MESO_UPPER_MUSCLES = ['Brust', 'Rücken', 'Schulter', 'Bizeps', 'Trizeps', 'Unterarm'];
var _MESO_LOWER_MUSCLES = ['Beine', 'Gesäß'];

function getActiveMesoContext() {
  var block = getActiveMesoBlock();
  if (!block || block.completed || !Array.isArray(block.weeks) || !block.weeks.length) return null;
  var idx = Math.max(0, Math.min(block.weeks.length - 1, (parseInt(block.currentWeek, 10) || 1) - 1));
  var wk = block.weeks[idx];
  if (!wk) return null;
  var preset = MESO_FOCUS_PRESETS[block.focus] || MESO_FOCUS_PRESETS.hypertrophy;
  return {
    block: block,
    week: wk,
    weekNum: wk.week,
    totalWeeks: block.length,
    phase: wk.phase,
    isDeload: !!wk.isDeload || wk.phase === 'DELOAD',
    targetRIR: wk.targetRIR || '2 RIR',
    rirNum: typeof wk.rirNum === 'number' ? wk.rirNum : 2,
    note: wk.note || '',
    focus: block.focus || 'hypertrophy',
    focusLabel: preset.label
  };
}

function isWorkoutDeload(w) {
  return !!(w && (w.isDeload || w.mesoPhase === 'DELOAD'));
}

function formatMesoRirLabel(rirStr) {
  return String(rirStr || '').replace(/\./g, ',');
}

function _getExerciseMuscleForMeso(exName) {
  if (typeof EX_DB !== 'undefined' && Array.isArray(EX_DB)) {
    var found = EX_DB.find(function(x) { return x && x.n === exName; });
    if (found && found.m) return found.m;
  }
  return null;
}

function _isMesoFocusMatch(exName, focus) {
  if (!focus || focus === 'hypertrophy' || focus === 'strength' || focus === 'fullbody') return true;
  var m = _getExerciseMuscleForMeso(exName);
  if (!m) return true;
  if (focus === 'upper') return _MESO_UPPER_MUSCLES.indexOf(m) !== -1;
  if (focus === 'lower') return _MESO_LOWER_MUSCLES.indexOf(m) !== -1;
  return true;
}

function calcMesoScaledSets(exName, baseSets, mesoCtx) {
  var base = Math.max(1, parseInt(baseSets, 10) || 3);
  if (!mesoCtx) {
    return { sets: base, baseSets: base, delta: 0, phase: null, badgeText: '' };
  }
  var phase = mesoCtx.phase;
  var isDeload = !!mesoCtx.isDeload || phase === 'DELOAD';
  var compound = (typeof isCompound === 'function') ? isCompound(exName) : true;
  var focusMatch = _isMesoFocusMatch(exName, mesoCtx.focus);
  var scaled = base;

  if (isDeload) {
    // Halve sets: 4->2, 3->2, 2->1, 1->1 (minimum 1, and >=2 when base >= 3)
    scaled = base >= 3 ? Math.max(2, Math.floor(base / 2)) : 1;
  } else if (phase === 'MEV') {
    // Intro week: base set count from plan
    scaled = base;
  } else if (phase === 'MAV') {
    // Moderate +1 set primarily on compound exercises matching focus; do not inflate small isolations
    if (compound && focusMatch) {
      scaled = Math.min(5, base + 1);
    } else {
      scaled = base;
    }
  } else if (phase === 'MRV') {
    // Peak week: +1 to max +2 sets on focus compounds (capped at 5–6), conservative on isolations
    var maxCap = mesoCtx.focus === 'strength' ? 5 : 6;
    if (compound && focusMatch) {
      var add = base <= 3 ? 2 : 1;
      scaled = Math.min(maxCap, base + add);
    } else if (compound) {
      scaled = Math.min(5, base + 1);
    } else {
      // Small isolation: conservative max +1 only if focus matches and base <= 3 (cap at 4)
      scaled = (focusMatch && base <= 3) ? Math.min(4, base + 1) : base;
    }
  }

  var delta = scaled - base;
  var badgeText = '';
  if (isDeload && delta < 0) {
    badgeText = '−50 % · Deload';
  } else if (delta > 0) {
    badgeText = '+' + delta + ' ' + (delta === 1 ? 'Satz' : 'Sätze') + ' · ' + phase;
  } else if (delta < 0) {
    badgeText = delta + ' ' + (delta === -1 ? 'Satz' : 'Sätze') + ' · ' + phase;
  }

  return {
    sets: scaled,
    baseSets: base,
    delta: delta,
    phase: phase,
    badgeText: badgeText
  };
}

function calcMesoDeloadKg(kg) {
  var num = parseFloat(kg);
  if (!num || num <= 0) return 0;
  var target = num * 0.80;
  var rounded;
  if (num <= 20) {
    rounded = Math.round(target * 2) / 2; // 0.5 kg increments for light weights
  } else {
    rounded = Math.round(target / 2.5) * 2.5; // 2.5 kg gym increments
  }
  if (rounded <= 0 || rounded >= num) {
    rounded = Math.max(0.5, Math.round(target * 4) / 4);
  }
  return rounded;
}

function buildMesoWorkoutExercises(planExercises, mesoCtx) {
  if (!Array.isArray(planExercises)) return [];
  var ctx = (mesoCtx !== undefined) ? mesoCtx : getActiveMesoContext();
  return planExercises.map(function(e) {
    var baseSets = Math.max(1, parseInt(e.sets, 10) || 3);
    var scaled = calcMesoScaledSets(e.name, baseSets, ctx);
    var setsArr = (typeof buildSets === 'function')
      ? buildSets(e.name, scaled.sets, e.reps || '')
      : [];
    var exObj = {
      id: Date.now() + Math.random(),
      name: e.name,
      sets: setsArr
    };
    if (ctx) {
      exObj.mesoBaseSets = scaled.baseSets;
      exObj.mesoSetDelta = scaled.delta;
      exObj.mesoPhase = ctx.phase;
    }
    return exObj;
  });
}

function attachMesoMetaToWorkout(wk, mesoCtx) {
  if (!wk) return wk;
  var ctx = (mesoCtx !== undefined) ? mesoCtx : getActiveMesoContext();
  if (!ctx) return wk;
  wk.mesoId = ctx.block.id;
  wk.mesoName = ctx.block.name;
  wk.mesoWeek = ctx.weekNum;
  wk.mesoTotalWeeks = ctx.totalWeeks;
  wk.mesoPhase = ctx.phase;
  wk.mesoTargetRIR = ctx.targetRIR;
  wk.isDeload = !!ctx.isDeload;
  return wk;
}

function getWorkoutMesoInfo(w) {
  var activeCtx = getActiveMesoContext();
  if (w && w.mesoPhase) {
    var st = loadMesoState();
    var blk = (st.blocks || []).find(function(b) { return b.id === w.mesoId; });
    var wkObj = blk && Array.isArray(blk.weeks)
      ? blk.weeks.find(function(x) { return Number(x.week) === Number(w.mesoWeek); })
      : null;
    return {
      blockId: w.mesoId || (blk ? blk.id : null),
      blockName: w.mesoName || (blk ? blk.name : 'Mesozyklus'),
      weekNum: w.mesoWeek || (wkObj ? wkObj.week : 1),
      totalWeeks: w.mesoTotalWeeks || (blk ? blk.length : 6),
      phase: w.mesoPhase,
      isDeload: !!(w.isDeload || w.mesoPhase === 'DELOAD'),
      targetRIR: w.mesoTargetRIR || (wkObj ? wkObj.targetRIR : '2 RIR'),
      note: wkObj ? wkObj.note : (activeCtx ? activeCtx.note : ''),
      focusLabel: blk && MESO_FOCUS_PRESETS[blk.focus] ? MESO_FOCUS_PRESETS[blk.focus].label : ''
    };
  }
  if (activeCtx) {
    return {
      blockId: activeCtx.block.id,
      blockName: activeCtx.block.name,
      weekNum: activeCtx.weekNum,
      totalWeeks: activeCtx.totalWeeks,
      phase: activeCtx.phase,
      isDeload: activeCtx.isDeload,
      targetRIR: activeCtx.targetRIR,
      note: activeCtx.note,
      focusLabel: activeCtx.focusLabel
    };
  }
  return null;
}

function getMesoSetBadgeText(ex) {
  if (!ex || !ex.mesoSetDelta || ex.mesoSetDelta === 0) return '';
  var ph = ex.mesoPhase || '';
  if (ph === 'DELOAD' && ex.mesoSetDelta < 0) return '−50 % · Deload';
  if (ex.mesoSetDelta > 0) return '+' + ex.mesoSetDelta + ' ' + (ex.mesoSetDelta === 1 ? 'Satz' : 'Sätze') + (ph ? ' · ' + ph : '');
  return ex.mesoSetDelta + ' ' + (ex.mesoSetDelta === -1 ? 'Satz' : 'Sätze') + (ph ? ' · ' + ph : '');
}

function toggleWmMesoNote(elId) {
  var el = document.getElementById(elId);
  if (!el) return;
  el.classList.toggle('open');
}

// ── Post-Workout Optional Week-Advance Prompt (never auto-advances silently) ──
var _mesoAdvancePending = null;

function maybePromptMesoWeekAdvance(wid) {
  var ctx = getActiveMesoContext();
  if (!ctx) return null;
  var isLastWeek = ctx.weekNum >= ctx.totalWeeks;
  var nextWeek = isLastWeek ? null : ctx.weekNum + 1;
  var nextWkObj = nextWeek && ctx.block.weeks ? ctx.block.weeks[nextWeek - 1] : null;
  _mesoAdvancePending = {
    wid: wid,
    blockId: ctx.block.id,
    blockName: ctx.block.name,
    currentWeek: ctx.weekNum,
    totalWeeks: ctx.totalWeeks,
    phase: ctx.phase,
    isLastWeek: isLastWeek,
    nextWeek: nextWeek,
    nextPhase: nextWkObj ? nextWkObj.phase : null
  };
  openMesoAdvancePrompt(_mesoAdvancePending);
  return _mesoAdvancePending;
}

function openMesoAdvancePrompt(info) {
  if (!info || typeof document === 'undefined' || !document.body) return;
  var existing = document.getElementById('meso-advance-banner');
  if (existing && existing.parentNode) existing.parentNode.removeChild(existing);

  var title = info.isLastWeek
    ? 'Meso-Block abschließen?'
    : 'Woche ' + info.currentWeek + ' abschließen?';
  var msg = info.isLastWeek
    ? 'Du hast Woche ' + info.currentWeek + '/' + info.totalWeeks + ' (' + info.phase + ') von „' + info.blockName + '“ trainiert. Block jetzt als abgeschlossen markieren?'
    : '„' + info.blockName + '“ · Woche ' + info.currentWeek + ' (' + info.phase + ') abschließen und zu Woche ' + info.nextWeek + ' (' + info.nextPhase + ') wechseln?';
  var ctaLabel = info.isLastWeek
    ? '✓ Block abschließen'
    : 'Zu Woche ' + info.nextWeek + ' wechseln →';

  var banner = document.createElement('div');
  banner.id = 'meso-advance-banner';
  banner.className = 'meso-adv-banner';
  banner.innerHTML =
    '<div class="meso-adv-top">' +
      '<span class="meso-phase-badge phase-' + String(info.phase || 'mav').toLowerCase() + '">W' + info.currentWeek + '/' + info.totalWeeks + ' · ' + _mesoEsc(info.phase) + '</span>' +
      '<button type="button" class="meso-adv-close" onclick="closeMesoAdvancePrompt()" aria-label="Schließen">✕</button>' +
    '</div>' +
    '<div class="meso-adv-title">' + _mesoEsc(title) + '</div>' +
    '<div class="meso-adv-msg">' + _mesoEsc(msg) + '</div>' +
    '<div class="meso-adv-actions">' +
      '<button type="button" class="it4-btn-ghost" onclick="closeMesoAdvancePrompt()">Noch nicht</button>' +
      '<button type="button" class="it4-btn-primary meso-adv-confirm" onclick="confirmMesoAdvancePrompt()">' + _mesoEsc(ctaLabel) + '</button>' +
    '</div>';
  document.body.appendChild(banner);
}

function closeMesoAdvancePrompt() {
  _mesoAdvancePending = null;
  if (typeof document === 'undefined') return;
  var el = document.getElementById('meso-advance-banner');
  if (el && el.parentNode) el.parentNode.removeChild(el);
}

function confirmMesoAdvancePrompt() {
  var info = _mesoAdvancePending;
  closeMesoAdvancePrompt();
  if (!info) return;
  var st = loadMesoState();
  var b = (st.blocks || []).find(function(x) { return x.id === info.blockId; });
  if (!b) return;
  if (info.isLastWeek) {
    b.completed = true;
    b.currentWeek = b.length;
    saveMesoState(st);
    refreshMesocycleUI();
    if (typeof showToast === 'function') showToast('🏁 Meso-Block „' + b.name + '“ abgeschlossen!');
  } else {
    b.currentWeek = info.nextWeek;
    saveMesoState(st);
    refreshMesocycleUI();
    if (typeof showToast === 'function') showToast('✓ Gewechselt zu Woche ' + info.nextWeek + '/' + b.length + ' (' + info.nextPhase + ')');
  }
}
