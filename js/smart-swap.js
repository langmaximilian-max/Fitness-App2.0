// ════════════════════════════════════════════════════════════════════════════
// STRENGTHIQ — ITERATION 4: „GERÄT BESETZT?“-SMART-SWAP IM GYM
// Ermöglicht 1-Tap-Tausch auf eine passende Alternative für dieselbe Muskelgruppe,
// gefiltert nach dem aktiven Gym-Equipment-Profil (+ Toggle „Alle Geräte anzeigen“),
// inkl. Übernahme von Sätzen & Ziel-Wdh. sowie historischer Gewichts-/e1RM-Referenz.
// ════════════════════════════════════════════════════════════════════════════

var _swapCtx = {
  mode: 'workout',   // 'workout' | 'plan'
  parentId: null,    // workout id or plan id
  exId: null,        // exercise id
  exName: '',
  muscle: '',
  showAllEq: false,
  search: ''
};

function _swapEsc(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getSmartSwapHistoryRef(exName) {
  var wks = (typeof WKS !== 'undefined' && Array.isArray(WKS)) ? WKS : [];
  var bestE1RM = 0;
  var lastTop = null;
  var lastDate = null;
  var sessions = 0;

  var finished = wks
    .filter(function(w) { return w && w.finished && Array.isArray(w.exercises); })
    .slice()
    .sort(function(a, b) { return String(b.date || '').localeCompare(String(a.date || '')); });

  for (var i = 0; i < finished.length; i++) {
    var w = finished[i];
    for (var j = 0; j < w.exercises.length; j++) {
      var ex = w.exercises[j];
      if (!ex || ex.name !== exName || !Array.isArray(ex.sets)) continue;
      var valid = ex.sets.filter(function(s) {
        return s && s.done && String(s.type || 'N').toUpperCase() !== 'W' && parseFloat(s.kg) > 0 && parseInt(s.reps, 10) > 0;
      });
      if (!valid.length) continue;
      sessions++;
      var top = valid.reduce(function(best, cur) {
        var e1 = parseFloat(cur.kg) * (1 + parseInt(cur.reps, 10) / 30);
        var b1 = parseFloat(best.kg) * (1 + parseInt(best.reps, 10) / 30);
        return e1 > b1 ? cur : best;
      }, valid[0]);
      var topE1 = Math.round(parseFloat(top.kg) * (1 + parseInt(top.reps, 10) / 30));
      if (topE1 > bestE1RM) bestE1RM = topE1;
      if (!lastTop) {
        lastTop = { kg: parseFloat(top.kg), reps: parseInt(top.reps, 10) };
        lastDate = w.date || '';
      }
    }
  }

  return {
    hasHistory: !!lastTop,
    lastTop: lastTop,
    lastDate: lastDate,
    bestE1RM: bestE1RM,
    sessions: sessions
  };
}

function getSmartSwapAlternatives(exName, opts) {
  opts = opts || {};
  var showAllEq = !!opts.showAllEq;
  var search = String(opts.search || '').toLowerCase().trim();
  var allEx = typeof getAllExercises === 'function'
    ? getAllExercises()
    : (typeof EX_DB !== 'undefined' ? EX_DB : []);
  var gymEq = typeof getGymEq === 'function'
    ? getGymEq()
    : (typeof GYM_PROFILE !== 'undefined' && GYM_PROFILE && Array.isArray(GYM_PROFILE.eq) ? GYM_PROFILE.eq : ['LH','KH','KA','MA','KG']);

  var src = allEx.find(function(x) { return x && x.n === exName; });
  var targetMuscle = src ? src.m : (opts.muscle || '');

  // If custom exercise not found in EX_DB, infer muscle group from mapExerciseToMuscles
  if (!targetMuscle && typeof mapExerciseToMuscles === 'function') {
    var mapped = mapExerciseToMuscles(exName);
    var revMap = {
      chest: 'Brust', lats: 'Rücken', upper_back: 'Rücken', shoulders: 'Schulter',
      biceps: 'Bizeps', triceps: 'Trizeps', quads: 'Beine', hamstrings: 'Beine',
      calves: 'Beine', glutes: 'Gesäß', core: 'Core', forearms: 'Unterarm'
    };
    if (mapped && mapped.primary && mapped.primary.length && revMap[mapped.primary[0]]) {
      targetMuscle = revMap[mapped.primary[0]];
    }
  }

  var candidates = allEx.filter(function(x) {
    if (!x || !x.n || x.n === exName) return false;
    if (targetMuscle && x.m !== targetMuscle) return false;
    var eq = x.eq || 'KG';
    var eqAvail = gymEq.indexOf(eq) >= 0 || !!x.custom;
    if (!showAllEq && !eqAvail) return false;
    if (search) {
      var eqLabel = (typeof EQ_LABELS !== 'undefined' && EQ_LABELS[eq]) ? EQ_LABELS[eq].toLowerCase() : '';
      var match = x.n.toLowerCase().indexOf(search) >= 0 || eqLabel.indexOf(search) >= 0;
      if (!match) return false;
    }
    return true;
  });

  return candidates.map(function(x) {
    var eq = x.eq || 'KG';
    var eqAvail = gymEq.indexOf(eq) >= 0 || !!x.custom;
    var hist = getSmartSwapHistoryRef(x.n);
    var score = 0;
    if (eqAvail) score += 10;
    if (src && x.type && src.type && x.type === src.type) score += 4;
    if (src && x.eq && src.eq && x.eq !== src.eq) score += 2; // different apparatus preferred when machine is occupied!
    if (hist.hasHistory) score += 3;
    return {
      n: x.n,
      m: x.m,
      s: x.s || [],
      eq: eq,
      eqLabel: (typeof EQ_LABELS !== 'undefined' && EQ_LABELS[eq]) ? EQ_LABELS[eq] : eq,
      type: x.type || '',
      custom: !!x.custom,
      eqAvail: eqAvail,
      hist: hist,
      score: score
    };
  }).sort(function(a, b) {
    if (b.score !== a.score) return b.score - a.score;
    return a.n.localeCompare(b.n, 'de');
  });
}

function openSmartSwapModal(mode, parentId, exId) {
  var exObj = null;
  if (mode === 'workout') {
    var w = (typeof WKS !== 'undefined') ? WKS.find(function(x) { return String(x.id) === String(parentId); }) : null;
    exObj = w && w.exercises ? w.exercises.find(function(e) { return String(e.id) === String(exId); }) : null;
  } else if (mode === 'plan') {
    var p = (typeof PLANS !== 'undefined') ? PLANS.find(function(x) { return String(x.id) === String(parentId); }) : null;
    exObj = p && p.exercises ? p.exercises.find(function(e) { return String(e.id) === String(exId); }) : null;
  }
  if (!exObj) return;

  var allEx = typeof getAllExercises === 'function' ? getAllExercises() : (typeof EX_DB !== 'undefined' ? EX_DB : []);
  var src = allEx.find(function(x) { return x && x.n === exObj.name; });

  _swapCtx = {
    mode: mode,
    parentId: parentId,
    exId: exId,
    exName: exObj.name,
    muscle: src ? src.m : '',
    showAllEq: false,
    search: ''
  };

  var ro = document.getElementById('rest-overlay');
  if (ro) ro.style.display = 'none';

  renderSmartSwapModal();
  var mo = document.getElementById('mo-smart-swap');
  if (mo) mo.classList.add('open');
}

function closeSmartSwapModal() {
  var mo = document.getElementById('mo-smart-swap');
  if (mo) mo.classList.remove('open');
}

function toggleSmartSwapAllEq(checked) {
  _swapCtx.showAllEq = typeof checked === 'boolean' ? checked : !_swapCtx.showAllEq;
  renderSmartSwapModal();
}

function setSmartSwapSearch(val) {
  _swapCtx.search = String(val || '');
  renderSmartSwapListOnly();
}

function _buildSmartSwapListHTML() {
  var alts = getSmartSwapAlternatives(_swapCtx.exName, {
    muscle: _swapCtx.muscle,
    showAllEq: _swapCtx.showAllEq,
    search: _swapCtx.search
  });

  if (!alts.length) {
    return (
      '<div class="it4-empty-box">' +
        '<div style="font-size:1.3rem;margin-bottom:6px">🏋️</div>' +
        '<div style="font-weight:700;color:var(--text);margin-bottom:4px">Keine Alternative im aktuellen Gym-Profil gefunden</div>' +
        '<div style="font-size:0.78rem;color:var(--muted);margin-bottom:10px">Aktiviere „Alle Geräte anzeigen“, um sämtliche Übungen für diese Muskelgruppe zu sehen.</div>' +
        (!_swapCtx.showAllEq ? '<button type="button" class="it4-btn-ghost" onclick="toggleSmartSwapAllEq(true)">Alle Geräte anzeigen</button>' : '') +
      '</div>'
    );
  }

  return alts.map(function(alt) {
    var safeName = alt.n.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    var histHtml = alt.hist.hasHistory
      ? '<span class="swap-hist-pill">Letzte: ' + alt.hist.lastTop.kg + ' kg × ' + alt.hist.lastTop.reps + ' · e1RM ' + alt.hist.bestE1RM + ' kg</span>'
      : '<span class="swap-hist-pill muted">Noch nicht geloggt</span>';
    return (
      '<div class="swap-item ' + (alt.eqAvail ? '' : 'swap-unavail') + '" onclick="applySmartSwap(\'' + safeName + '\')">' +
        '<div class="swap-item-main">' +
          '<div class="swap-item-top">' +
            '<span class="swap-item-name">' + _swapEsc(alt.n) + '</span>' +
            '<span class="swap-eq-badge">' + _swapEsc(alt.eqLabel) + '</span>' +
            (!alt.eqAvail ? '<span class="swap-warn-badge">Nicht im Profil</span>' : '') +
          '</div>' +
          '<div class="swap-item-meta">' +
            '<span>' + _swapEsc(alt.m) + '</span>' +
            histHtml +
          '</div>' +
        '</div>' +
        '<div class="swap-item-actions">' +
          '<button type="button" class="epi-cue-btn" onclick="event.stopPropagation();togglePickerCues(\'' + safeName + '\', this)" title="Technik-Cues">📖</button>' +
          '<span class="swap-go-arrow">⇄</span>' +
        '</div>' +
      '</div>' +
      (typeof renderPickerCuesDrawerHTML === 'function' ? renderPickerCuesDrawerHTML(alt.n) : '')
    );
  }).join('');
}

function renderSmartSwapListOnly() {
  var listEl = document.getElementById('smart-swap-list');
  if (listEl) listEl.innerHTML = _buildSmartSwapListHTML();
}

function renderSmartSwapModal() {
  var body = document.getElementById('smart-swap-body');
  if (!body) return;

  var gymName = 'Standard Gym';
  if (typeof GYM_PROFILE !== 'undefined' && GYM_PROFILE && typeof GYM_PROFILES !== 'undefined') {
    var gp = GYM_PROFILES[GYM_PROFILE.profileId];
    if (gp) gymName = (gp.icon ? gp.icon + ' ' : '') + gp.name;
  }

  body.innerHTML =
    '<div class="swap-current-card">' +
      '<div class="swap-current-label">GERÄT BESETZT? AKTUELLE ÜBUNG</div>' +
      '<div class="swap-current-name">' + _swapEsc(_swapCtx.exName) + '</div>' +
      '<div class="swap-current-badges">' +
        (_swapCtx.muscle ? '<span class="swap-muscle-badge">' + _swapEsc(_swapCtx.muscle) + '</span>' : '') +
        '<span class="swap-gym-badge">' + _swapEsc(gymName) + '</span>' +
      '</div>' +
    '</div>' +
    '<div class="swap-controls">' +
      '<input type="search" class="swap-search" placeholder="Alternative filtern..." value="' + _swapEsc(_swapCtx.search) + '" oninput="setSmartSwapSearch(this.value)">' +
      '<label class="swap-toggle">' +
        '<input type="checkbox" ' + (_swapCtx.showAllEq ? 'checked' : '') + ' onchange="toggleSmartSwapAllEq(this.checked)">' +
        '<span>Alle Geräte anzeigen</span>' +
      '</label>' +
    '</div>' +
    '<div class="swap-list" id="smart-swap-list">' + _buildSmartSwapListHTML() + '</div>';
}

function applySmartSwap(newName) {
  if (!newName) return;

  if (_swapCtx.mode === 'workout') {
    var w = (typeof WKS !== 'undefined') ? WKS.find(function(x) { return String(x.id) === String(_swapCtx.parentId); }) : null;
    if (!w || !Array.isArray(w.exercises)) return;
    var exIdx = w.exercises.findIndex(function(e) { return String(e.id) === String(_swapCtx.exId); });
    if (exIdx < 0) return;
    var ex = w.exercises[exIdx];
    var oldName = ex.name;
    var oldSets = Array.isArray(ex.sets) ? ex.sets : [];
    var hist = getSmartSwapHistoryRef(newName);
    var refKg = hist.hasHistory ? String(hist.lastTop.kg) : '';

    // Carry over exact set count, set types, and target reps; load historical weight for uncompleted sets
    var newSets = oldSets.map(function(s) {
      if (s && s.done) {
        return Object.assign({}, s);
      }
      return {
        kg: refKg,
        reps: (s && (s.targetReps || s.reps)) ? String(s.targetReps || s.reps) : '',
        targetReps: (s && (s.targetReps || s.reps)) ? String(s.targetReps || s.reps) : '',
        done: false,
        type: (s && s.type) ? s.type : 'N',
        rpe: ''
      };
    });

    if (!newSets.length) {
      newSets = [{ kg: refKg, reps: '8', targetReps: '8', done: false, type: 'N', rpe: '' }];
    }

    ex.replacedFrom = ex.replacedFrom || oldName;
    ex.name = newName;
    ex.sets = newSets;

    if (typeof sv === 'function') sv();
    if (!window._wmIdx) window._wmIdx = {};
    window._wmIdx[w.id] = exIdx;
    closeSmartSwapModal();
    if (typeof renderToday === 'function') renderToday();
    if (typeof showToast === 'function') {
      showToast('⇄ Gewechselt zu ' + newName + (hist.hasHistory ? ' (Ref: ' + hist.lastTop.kg + ' kg)' : ' (Sätze & Wdh. übernommen)'));
    }
    return;
  }

  if (_swapCtx.mode === 'plan') {
    var p = (typeof PLANS !== 'undefined') ? PLANS.find(function(x) { return String(x.id) === String(_swapCtx.parentId); }) : null;
    if (!p || !Array.isArray(p.exercises)) return;
    var pex = p.exercises.find(function(e) { return String(e.id) === String(_swapCtx.exId); });
    if (!pex) return;
    pex.name = newName;
    if (typeof sv === 'function') sv();
    closeSmartSwapModal();
    if (typeof renderPlans === 'function') renderPlans();
    if (typeof showToast === 'function') {
      showToast('⇄ Im Plan gewechselt zu ' + newName + ' (' + pex.sets + '×' + pex.reps + ' übernommen)');
    }
  }
}
