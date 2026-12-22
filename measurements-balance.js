// ════════════════════════════════════════════════════════════════════════════
// STRENGTHIQ — ITERATION 4: KRAFT-BALANCE-CHECK & KÖRPERMAẞE
// 1) Automatischer Balance-Check (Push/Pull, Quad/Hamstring, Ober-/Unterkörper)
// 2) Körpermaße-Tracking (Brust, Arm, Taille, Oberschenkel in cm + Verlaufskurve)
// ════════════════════════════════════════════════════════════════════════════

const LS_MEASUREMENTS = 'tl_measurements';

const MEAS_FIELDS = [
  { key: 'chest', label: 'Brust',        color: '#FF5A00' },
  { key: 'arm',   label: 'Arm',          color: '#3B82F6' },
  { key: 'waist', label: 'Taille',       color: '#10B981' },
  { key: 'thigh', label: 'Oberschenkel', color: '#A855F7' }
];

var _balTimeframe = 28; // 7 | 28 | 0 (all)
var _measMetric = 'chest';
var _bodyTab = 'meas'; // 'meas' | 'bw'
var _measChart = null;

function _mbEsc(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// ── 1. AUTOMATISCHER KRAFT-BALANCE-CHECK ─────────────────────────────────────

function computeStrengthBalance(days) {
  var wks = (typeof WKS !== 'undefined' && Array.isArray(WKS)) ? WKS : [];
  var cutoff = null;
  if (days && days > 0) {
    var d = new Date();
    d.setDate(d.getDate() - days);
    cutoff = d.toISOString().split('T')[0];
  }

  var pushSets = 0;
  var pullSets = 0;
  var quadSets = 0;
  var hamSets = 0;
  var upperSets = 0;
  var lowerSets = 0;
  var workoutCount = 0;

  var allEx = typeof getAllExercises === 'function'
    ? getAllExercises()
    : (typeof EX_DB !== 'undefined' ? EX_DB : []);

  wks.forEach(function(w) {
    if (!w || !w.finished || !Array.isArray(w.exercises)) return;
    if (cutoff && w.date && w.date < cutoff) return;
    workoutCount++;

    w.exercises.forEach(function(ex) {
      if (!ex || !ex.name || !Array.isArray(ex.sets)) return;
      var workSets = ex.sets.filter(function(s) {
        return s && s.done && String(s.type || 'N').toUpperCase() !== 'W';
      }).length;
      if (!workSets) return;

      var dbEx = allEx.find(function(x) { return x && x.n === ex.name; });
      var mapped = typeof mapExerciseToMuscles === 'function'
        ? mapExerciseToMuscles(ex.name)
        : { primary: [], secondary: [] };
      var prim = mapped.primary || [];
      var sec = mapped.secondary || [];
      var low = String(ex.name).toLowerCase();

      // Push vs Pull
      var isRearDelt = /face pull|reverse pec|reverse fly|vorgebeugtes seitheben|band pull|rear delt/.test(low);
      var isPush = false;
      var isPull = false;

      if (isRearDelt) {
        isPull = true;
      } else if (dbEx && dbEx.type === 'push') {
        isPush = true;
      } else if (dbEx && dbEx.type === 'pull') {
        isPull = true;
      } else if (prim.indexOf('chest') >= 0 || prim.indexOf('triceps') >= 0 || prim.indexOf('shoulders') >= 0) {
        isPush = true;
      } else if (prim.indexOf('lats') >= 0 || prim.indexOf('upper_back') >= 0 || prim.indexOf('biceps') >= 0) {
        isPull = true;
      }

      if (isPush) pushSets += workSets;
      if (isPull) pullSets += workSets;

      // Quad vs Hamstring
      if (prim.indexOf('quads') >= 0) quadSets += workSets;
      if (prim.indexOf('hamstrings') >= 0) hamSets += workSets;
      else if (prim.indexOf('glutes') >= 0) hamSets += workSets * 0.5;
      else if (sec.indexOf('hamstrings') >= 0) hamSets += workSets * 0.5;

      // Upper vs Lower
      var hasUpper = prim.some(function(m) {
        return m === 'chest' || m === 'shoulders' || m === 'lats' || m === 'upper_back' || m === 'biceps' || m === 'triceps' || m === 'forearms';
      });
      var hasLower = prim.some(function(m) {
        return m === 'quads' || m === 'hamstrings' || m === 'glutes' || m === 'calves';
      });

      if (hasUpper) upperSets += workSets;
      if (hasLower) lowerSets += workSets;
    });
  });

  var pushPullRatio = pullSets > 0 ? Math.round((pushSets / pullSets) * 100) / 100 : (pushSets > 0 ? 9.99 : null);
  var quadHamRatio = hamSets > 0 ? Math.round((quadSets / hamSets) * 100) / 100 : (quadSets > 0 ? 9.99 : null);
  var ulTotal = upperSets + lowerSets;
  var upperPct = ulTotal > 0 ? Math.round((upperSets / ulTotal) * 100) : null;
  var lowerPct = ulTotal > 0 ? (100 - upperPct) : null;

  var recs = [];

  // Push / Pull assessment (ideal 0.80 - 1.20)
  var ppStatus = 'nodata', ppLabel = 'Zu wenig Daten';
  if (pushSets + pullSets >= 2) {
    if (pushPullRatio > 1.25) {
      ppStatus = pushPullRatio > 1.55 ? 'alert' : 'warn';
      ppLabel = 'Push-dominant';
      recs.push({
        type: ppStatus,
        title: 'Push / Pull ausgleichen',
        text: 'Du trainierst aktuell deutlich mehr Push- als Pull-Sätze (' + pushSets + ' vs. ' + pullSets + '). Ergänze 2–4 Sätze Rudern, Latzug oder Face Pulls pro Woche für gesunde Schultern.'
      });
    } else if (pushPullRatio < 0.75) {
      ppStatus = pushPullRatio < 0.55 ? 'alert' : 'warn';
      ppLabel = 'Pull-dominant';
      recs.push({
        type: ppStatus,
        title: 'Mehr Druckvolumen einbauen',
        text: 'Dein Pull-Volumen überwiegt klar (' + pullSets + ' Pull vs. ' + pushSets + ' Push). Plane 2–3 zusätzliche Sätze Bankdrücken, Dips oder Schulterdrücken ein.'
      });
    } else {
      ppStatus = 'good';
      ppLabel = 'Ausgewogen';
    }
  }

  // Quad / Hamstring assessment (ideal 0.85 - 1.40)
  var qhStatus = 'nodata', qhLabel = 'Zu wenig Daten';
  if (quadSets + hamSets >= 2) {
    if (quadHamRatio > 1.45) {
      qhStatus = quadHamRatio > 1.85 ? 'alert' : 'warn';
      qhLabel = 'Quad-dominant';
      recs.push({
        type: qhStatus,
        title: 'Beinrückseite stärken',
        text: 'Deine Quads bekommen deutlich mehr Sätze als die Beinbeuger (' + Math.round(quadSets * 10) / 10 + ' vs. ' + Math.round(hamSets * 10) / 10 + '). Ergänze Rumänisches Kreuzheben, Seated/Lying Leg Curls oder Hip Thrusts.'
      });
    } else if (quadHamRatio < 0.75) {
      qhStatus = quadHamRatio < 0.55 ? 'alert' : 'warn';
      qhLabel = 'Posterior-dominant';
      recs.push({
        type: qhStatus,
        title: 'Mehr Quad-Fokus',
        text: 'Deine Beinrückseite dominiert das Beinvolumen. Baue 2–3 Sätze Kniebeugen, Hack Squat, Beinpresse oder Beinstrecker ein.'
      });
    } else {
      qhStatus = 'good';
      qhLabel = 'Ausgewogen';
    }
  }

  // Upper / Lower assessment (ideal 50% - 65% Upper)
  var ulStatus = 'nodata', ulLabel = 'Zu wenig Daten';
  if (ulTotal >= 2) {
    if (upperPct > 72) {
      ulStatus = upperPct > 82 ? 'alert' : 'warn';
      ulLabel = 'Oberkörper-lastig';
      recs.push({
        type: ulStatus,
        title: 'Unterkörper-Volumen anheben',
        text: 'Aktuell entfallen ' + upperPct + ' % deiner Sätze auf den Oberkörper und nur ' + lowerPct + ' % auf die Beine. Zielbereich für ausgewogene Entwicklung: 35–50 % Unterkörper.'
      });
    } else if (upperPct < 42) {
      ulStatus = upperPct < 32 ? 'alert' : 'warn';
      ulLabel = 'Unterkörper-lastig';
      recs.push({
        type: ulStatus,
        title: 'Oberkörper-Volumen ergänzen',
        text: 'Der Unterkörper macht aktuell ' + lowerPct + ' % deines Volumens aus. Für ein ausgeglichenes Verhältnis plane mehr Druck- und Zugübungen für den Oberkörper ein.'
      });
    } else {
      ulStatus = 'good';
      ulLabel = 'Ausgewogen';
    }
  }

  return {
    days: days,
    workoutCount: workoutCount,
    pushSets: Math.round(pushSets * 10) / 10,
    pullSets: Math.round(pullSets * 10) / 10,
    quadSets: Math.round(quadSets * 10) / 10,
    hamSets: Math.round(hamSets * 10) / 10,
    upperSets: Math.round(upperSets * 10) / 10,
    lowerSets: Math.round(lowerSets * 10) / 10,
    pushPullRatio: pushPullRatio,
    quadHamRatio: quadHamRatio,
    upperPct: upperPct,
    lowerPct: lowerPct,
    ppStatus: ppStatus, ppLabel: ppLabel,
    qhStatus: qhStatus, qhLabel: qhLabel,
    ulStatus: ulStatus, ulLabel: ulLabel,
    recommendations: recs
  };
}

function setBalanceTimeframe(days) {
  _balTimeframe = days;
  var root = document.getElementById('it4-balance-root');
  if (root) root.innerHTML = renderBalanceCheckHTML();
}

function _renderBalanceRow(title, leftLbl, rightLbl, leftVal, rightVal, badgeText, statusCls) {
  var total = leftVal + rightVal;
  var leftPct = total > 0 ? Math.round((leftVal / total) * 100) : 50;
  var rightPct = total > 0 ? (100 - leftPct) : 50;
  return (
    '<div class="bal-row">' +
      '<div class="bal-row-top">' +
        '<span class="bal-title">' + _mbEsc(title) + '</span>' +
        '<span class="bal-badge bal-' + statusCls + '">' + _mbEsc(badgeText) + '</span>' +
      '</div>' +
      '<div class="bal-bar">' +
        '<div class="bal-bar-left" style="width:' + leftPct + '%"></div>' +
        '<div class="bal-bar-right" style="width:' + rightPct + '%"></div>' +
        '<div class="bal-bar-mid"></div>' +
      '</div>' +
      '<div class="bal-row-foot">' +
        '<span>' + _mbEsc(leftLbl) + ': <strong>' + leftVal + '</strong> (' + leftPct + '%)</span>' +
        '<span>' + _mbEsc(rightLbl) + ': <strong>' + rightVal + '</strong> (' + rightPct + '%)</span>' +
      '</div>' +
    '</div>'
  );
}

function renderBalanceCheckHTML() {
  var b = computeStrengthBalance(_balTimeframe);

  var tabs =
    '<div class="it4-seg-tabs">' +
      '<button type="button" class="it4-seg-btn ' + (_balTimeframe === 7 ? 'active' : '') + '" onclick="setBalanceTimeframe(7)">7 Tage</button>' +
      '<button type="button" class="it4-seg-btn ' + (_balTimeframe === 28 ? 'active' : '') + '" onclick="setBalanceTimeframe(28)">28 Tage</button>' +
      '<button type="button" class="it4-seg-btn ' + (_balTimeframe === 0 ? 'active' : '') + '" onclick="setBalanceTimeframe(0)">Gesamt</button>' +
    '</div>';

  if (!b.workoutCount) {
    return (
      '<div class="it4-card">' +
        '<div class="it4-card-head">' +
          '<span class="it4-card-sub">Muskuläre Balance aus deinen Workouts</span>' +
          tabs +
        '</div>' +
        '<div class="it4-empty-box" style="margin-top:8px">Logge mindestens 1 abgeschlossenes Training in diesem Zeitraum, um deine Kraft-Balance automatisch zu analysieren.</div>' +
      '</div>'
    );
  }

  var ppBadge = b.pushPullRatio !== null
    ? (b.pushPullRatio >= 9.99 ? '∞ : 1' : b.pushPullRatio.toFixed(2) + ' : 1') + ' · ' + b.ppLabel
    : b.ppLabel;
  var qhBadge = b.quadHamRatio !== null
    ? (b.quadHamRatio >= 9.99 ? '∞ : 1' : b.quadHamRatio.toFixed(2) + ' : 1') + ' · ' + b.qhLabel
    : b.qhLabel;
  var ulBadge = b.upperPct !== null
    ? b.upperPct + '% / ' + b.lowerPct + '% · ' + b.ulLabel
    : b.ulLabel;

  var recHtml = b.recommendations.length
    ? '<div class="bal-recs">' +
        b.recommendations.map(function(r) {
          return (
            '<div class="bal-rec-item bal-rec-' + r.type + '">' +
              '<div class="bal-rec-title">' + (r.type === 'alert' ? '⚠️ ' : '💡 ') + _mbEsc(r.title) + '</div>' +
              '<div class="bal-rec-text">' + _mbEsc(r.text) + '</div>' +
            '</div>'
          );
        }).join('') +
      '</div>'
    : '<div class="bal-rec-item bal-rec-good"><div class="bal-rec-title">✅ Starke Balance!</div><div class="bal-rec-text">Alle gemessenen Muskelverhältnisse liegen im optimalen Bereich. Weiter so!</div></div>';

  return (
    '<div class="it4-card">' +
      '<div class="it4-card-head">' +
        '<span class="it4-card-sub">' + b.workoutCount + ' ' + (b.workoutCount === 1 ? 'Training' : 'Trainings') + ' ausgewertet</span>' +
        tabs +
      '</div>' +
      _renderBalanceRow('Push / Pull-Verhältnis', 'Push', 'Pull', b.pushSets, b.pullSets, ppBadge, b.ppStatus) +
      _renderBalanceRow('Quad / Hamstring-Verhältnis', 'Quads', 'Beinbeuger', b.quadSets, b.hamSets, qhBadge, b.qhStatus) +
      _renderBalanceRow('Oberkörper / Unterkörper', 'Oberkörper', 'Unterkörper', b.upperSets, b.lowerSets, ulBadge, b.ulStatus) +
      recHtml +
    '</div>'
  );
}

// ── 2. KÖRPERMAẞE & KÖRPERGEWICHT ────────────────────────────────────────────

function loadMeasurements() {
  try {
    var raw = localStorage.getItem(LS_MEASUREMENTS);
    var arr = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(arr)) return [];
    return arr.sort(function(a, b) { return String(a.date || '').localeCompare(String(b.date || '')); });
  } catch (e) {
    return [];
  }
}

function saveMeasurements(list) {
  try {
    list.sort(function(a, b) { return String(a.date || '').localeCompare(String(b.date || '')); });
    localStorage.setItem(LS_MEASUREMENTS, JSON.stringify(list));
  } catch (e) {}
  if (typeof sv === 'function') sv();
}

function addMeasurementEntry(entry) {
  var date = (entry && entry.date) || new Date().toISOString().split('T')[0];
  var parseNum = function(v) {
    var n = parseFloat(String(v || '').replace(',', '.'));
    return (isFinite(n) && n > 10 && n < 250) ? Math.round(n * 10) / 10 : null;
  };
  var chest = parseNum(entry.chest);
  var arm   = parseNum(entry.arm);
  var waist = parseNum(entry.waist);
  var thigh = parseNum(entry.thigh);

  if (chest === null && arm === null && waist === null && thigh === null) return null;

  var list = loadMeasurements();
  var existingIdx = list.findIndex(function(x) { return x.date === date; });
  var rec = {
    id: existingIdx >= 0 ? list[existingIdx].id : ('m-' + Date.now()),
    date: date,
    chest: chest !== null ? chest : (existingIdx >= 0 ? list[existingIdx].chest : null),
    arm:   arm   !== null ? arm   : (existingIdx >= 0 ? list[existingIdx].arm   : null),
    waist: waist !== null ? waist : (existingIdx >= 0 ? list[existingIdx].waist : null),
    thigh: thigh !== null ? thigh : (existingIdx >= 0 ? list[existingIdx].thigh : null)
  };
  if (existingIdx >= 0) list[existingIdx] = rec;
  else list.push(rec);
  saveMeasurements(list);
  return rec;
}

function submitMeasurementForm() {
  var date  = (document.getElementById('meas-date')  || {}).value || new Date().toISOString().split('T')[0];
  var chest = (document.getElementById('meas-chest') || {}).value;
  var arm   = (document.getElementById('meas-arm')   || {}).value;
  var waist = (document.getElementById('meas-waist') || {}).value;
  var thigh = (document.getElementById('meas-thigh') || {}).value;

  var saved = addMeasurementEntry({ date: date, chest: chest, arm: arm, waist: waist, thigh: thigh });
  if (!saved) {
    if (typeof showToast === 'function') showToast('Bitte mindestens ein Körpermaß (in cm) eingeben');
    return;
  }
  refreshMeasurementsUI();
  if (typeof showToast === 'function') showToast('✓ Körpermaße für ' + date + ' gespeichert');
}

function deleteMeasurementEntry(id) {
  var list = loadMeasurements().filter(function(x) { return x.id !== id; });
  saveMeasurements(list);
  refreshMeasurementsUI();
  if (typeof showToast === 'function') showToast('Eintrag gelöscht');
}

function setBodyTrackingTab(tab) {
  _bodyTab = tab === 'bw' ? 'bw' : 'meas';
  refreshMeasurementsUI();
}

function setMeasurementMetric(key) {
  _measMetric = key;
  refreshMeasurementsUI();
}

function refreshMeasurementsUI() {
  var root = document.getElementById('it4-measurements-root');
  if (root) {
    root.innerHTML = renderMeasurementsSectionHTML();
    if (_bodyTab === 'bw') {
      if (typeof renderBWSection === 'function') renderBWSection();
    } else {
      drawMeasurementChart();
    }
  }
}

function drawMeasurementChart() {
  var canvas = document.getElementById('meas-chart');
  if (!canvas || typeof Chart === 'undefined') return;

  if (_measChart) {
    try { _measChart.destroy(); } catch (e) {}
    _measChart = null;
  }

  var list = loadMeasurements();
  var field = MEAS_FIELDS.find(function(f) { return f.key === _measMetric; }) || MEAS_FIELDS[0];
  var pts = list.filter(function(x) { return typeof x[field.key] === 'number' && x[field.key] > 0; });
  if (pts.length < 1) return;

  var labels = pts.map(function(p) {
    var parts = String(p.date || '').split('-');
    return parts.length === 3 ? (parts[2] + '.' + parts[1] + '.') : p.date;
  });
  var values = pts.map(function(p) { return p[field.key]; });

  var ctx = canvas.getContext('2d');
  var grad = ctx.createLinearGradient(0, 0, 0, 170);
  grad.addColorStop(0, field.color + '44');
  grad.addColorStop(1, field.color + '00');

  _measChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: labels,
      datasets: [{
        label: field.label + ' (cm)',
        data: values,
        borderColor: field.color,
        backgroundColor: grad,
        fill: true,
        tension: 0.3,
        pointRadius: 4,
        pointBackgroundColor: field.color,
        pointBorderColor: '#181B20',
        pointBorderWidth: 2
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#121418',
          borderColor: 'rgba(255,255,255,0.1)',
          borderWidth: 1,
          titleColor: '#F4F6FA',
          bodyColor: '#F4F6FA',
          callbacks: {
            label: function(c) { return field.label + ': ' + c.parsed.y + ' cm'; }
          }
        }
      },
      scales: {
        x: {
          grid: { color: 'rgba(255,255,255,0.04)' },
          ticks: { color: '#8A8F98', font: { size: 10 } }
        },
        y: {
          grid: { color: 'rgba(255,255,255,0.05)' },
          ticks: {
            color: '#8A8F98',
            font: { size: 10 },
            callback: function(v) { return v + ' cm'; }
          }
        }
      }
    }
  });
}

function renderMeasurementsSectionHTML() {
  var list = loadMeasurements();
  var today = new Date().toISOString().split('T')[0];
  var field = MEAS_FIELDS.find(function(f) { return f.key === _measMetric; }) || MEAS_FIELDS[0];

  var tabBar =
    '<div class="it4-seg-tabs" style="margin-bottom:12px">' +
      '<button type="button" class="it4-seg-btn ' + (_bodyTab === 'meas' ? 'active' : '') + '" onclick="setBodyTrackingTab(\'meas\')">📏 Körpermaße (cm)</button>' +
      '<button type="button" class="it4-seg-btn ' + (_bodyTab === 'bw' ? 'active' : '') + '" onclick="setBodyTrackingTab(\'bw\')">⚖️ Körpergewicht</button>' +
    '</div>';

  if (_bodyTab === 'bw') {
    return (
      '<div class="it4-card">' +
        tabBar +
        '<div id="bw-section"></div>' +
      '</div>'
    );
  }

  // Latest values per metric for summary KPI strip
  var latestFor = function(k) {
    for (var i = list.length - 1; i >= 0; i--) {
      if (typeof list[i][k] === 'number') return list[i][k];
    }
    return null;
  };
  var pts = list.filter(function(x) { return typeof x[field.key] === 'number'; });
  var deltaHtml = '';
  if (pts.length >= 2) {
    var diff = Math.round((pts[pts.length - 1][field.key] - pts[0][field.key]) * 10) / 10;
    deltaHtml = '<span class="meas-delta ' + (diff > 0 ? 'pos' : (diff < 0 ? 'neg' : 'neutral')) + '">' +
      (diff > 0 ? '+' : '') + diff + ' cm seit Start</span>';
  }

  var metricPills = MEAS_FIELDS.map(function(f) {
    var v = latestFor(f.key);
    return (
      '<button type="button" class="meas-pill ' + (f.key === _measMetric ? 'active' : '') + '" onclick="setMeasurementMetric(\'' + f.key + '\')">' +
        '<span>' + f.label + '</span>' +
        '<strong>' + (v !== null ? v + ' cm' : '—') + '</strong>' +
      '</button>'
    );
  }).join('');

  var entriesHtml = list.length
    ? '<div class="meas-history">' +
        list.slice().reverse().slice(0, 8).map(function(item) {
          var parts = [];
          if (typeof item.chest === 'number') parts.push('Brust ' + item.chest);
          if (typeof item.arm   === 'number') parts.push('Arm ' + item.arm);
          if (typeof item.waist === 'number') parts.push('Taille ' + item.waist);
          if (typeof item.thigh === 'number') parts.push('Obersch. ' + item.thigh);
          return (
            '<div class="meas-hist-row">' +
              '<div class="meas-hist-date">' + _mbEsc(item.date) + '</div>' +
              '<div class="meas-hist-vals">' + _mbEsc(parts.join(' · ')) + ' cm</div>' +
              '<button type="button" class="meas-del-btn" onclick="deleteMeasurementEntry(\'' + _mbEsc(item.id) + '\')" title="Eintrag löschen">✕</button>' +
            '</div>'
          );
        }).join('') +
      '</div>'
    : '';

  return (
    '<div class="it4-card">' +
      tabBar +
      '<div class="meas-pills-grid">' + metricPills + '</div>' +

      // Trend Chart
      '<div class="meas-chart-box">' +
        '<div class="meas-chart-head">' +
          '<span style="font-weight:700;font-size:0.82rem;color:var(--text)">Verlauf: ' + _mbEsc(field.label) + '</span>' +
          deltaHtml +
        '</div>' +
        (pts.length >= 1
          ? '<div style="height:165px;position:relative"><canvas id="meas-chart"></canvas></div>'
          : '<div class="it4-empty-box" style="padding:14px">Noch keine Messwerte für ' + _mbEsc(field.label) + ' — trage unten deine erste Messung ein.</div>'
        ) +
      '</div>' +

      // Input Form
      '<div class="meas-form">' +
        '<div class="meas-form-row">' +
          '<label class="meas-field"><span>Datum</span><input type="date" id="meas-date" value="' + today + '"></label>' +
          '<label class="meas-field"><span>Brust (cm)</span><input type="number" step="0.1" inputmode="decimal" id="meas-chest" placeholder="z.B. 104"></label>' +
        '</div>' +
        '<div class="meas-form-row">' +
          '<label class="meas-field"><span>Arm (cm)</span><input type="number" step="0.1" inputmode="decimal" id="meas-arm" placeholder="z.B. 38.5"></label>' +
          '<label class="meas-field"><span>Taille (cm)</span><input type="number" step="0.1" inputmode="decimal" id="meas-waist" placeholder="z.B. 82"></label>' +
          '<label class="meas-field"><span>Obersch. (cm)</span><input type="number" step="0.1" inputmode="decimal" id="meas-thigh" placeholder="z.B. 60"></label>' +
        '</div>' +
        '<button type="button" class="it4-btn-primary" onclick="submitMeasurementForm()">📏 Messung speichern</button>' +
      '</div>' +

      entriesHtml +
    '</div>'
  );
}
