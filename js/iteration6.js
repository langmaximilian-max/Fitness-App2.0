// ═══════════════════════════════════════════════════════════════
// STRENGTHIQ — ITERATION 6 MODULE
// PWA Update-Banner, Mini-Workout-Bar, Inline History Drawer,
// 5s Readiness Check + Coach Integration, Undo-Toast,
// Exercise Deep-Dive (SVG Charts, Rep-Range PRs, Meso Comparison),
// 1080x1350 Graphical Share-Card with Mini Muscle Heatmap
// ═══════════════════════════════════════════════════════════════

(function() {
  'use strict';

  var LS_READINESS = 'tl_readiness';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function isWorkSet(s) {
    if (!s) return false;
    if (typeof isWorkingSet === 'function') return isWorkingSet(s);
    return (s.type || 'N') !== 'W';
  }

  function calcE1RM(kg, reps) {
    var w = parseFloat(kg) || 0;
    var r = parseInt(reps, 10) || 0;
    if (w <= 0 || r <= 0) return 0;
    if (r === 1) return Math.round(w * 10) / 10;
    return Math.round(w * (1 + r / 30) * 10) / 10;
  }

  function formatDurationMMSS(ms) {
    var sec = Math.max(0, Math.floor(ms / 1000));
    var h = Math.floor(sec / 3600);
    var m = Math.floor((sec % 3600) / 60);
    var s = sec % 60;
    var pad = function(n) { return n < 10 ? '0' + n : String(n); };
    return h > 0 ? (h + ':' + pad(m) + ':' + pad(s)) : (pad(m) + ':' + pad(s));
  }

  function getActiveWorkout() {
    if (typeof WKS === 'undefined' || !Array.isArray(WKS)) return null;
    var today = new Date().toISOString().split('T')[0];
    var active = WKS.find(function(w) { return w && w.date === today && !w.finished && w.exercises; }) || null;
    window.CW = active;
    return active;
  }

  // ═══════════════════════════════════════════════════════════
  // 1. PWA UPDATE-BANNER & SERVICE WORKER REGISTRATION
  // ═══════════════════════════════════════════════════════════
  var _waitingSW = null;
  var _swRefreshing = false;

  function showPwaUpdateBanner(waitingWorker) {
    _waitingSW = waitingWorker || _waitingSW;
    var existing = document.getElementById('pwa-update-banner');
    if (existing) {
      existing.classList.add('show');
      return;
    }
    var banner = document.createElement('div');
    banner.id = 'pwa-update-banner';
    banner.className = 'pwa-update-banner show';
    banner.innerHTML =
      '<div class="pwa-ub-text"><strong>Neue App-Version verfügbar</strong><span>Tippe zum sofortigen Aktualisieren</span></div>' +
      '<button type="button" class="pwa-ub-btn" id="pwa-ub-reload">Jetzt laden</button>' +
      '<button type="button" class="pwa-ub-close" id="pwa-ub-close" aria-label="Schließen">×</button>';
    document.body.appendChild(banner);

    var reloadBtn = document.getElementById('pwa-ub-reload');
    if (reloadBtn) {
      reloadBtn.onclick = function() {
        reloadBtn.textContent = 'Lädt…';
        reloadBtn.disabled = true;
        if (_waitingSW) {
          try { _waitingSW.postMessage({ type: 'SKIP_WAITING' }); } catch (e) { window.location.reload(); }
          setTimeout(function() { if (!_swRefreshing) window.location.reload(); }, 1500);
        } else {
          window.location.reload();
        }
      };
    }
    var closeBtn = document.getElementById('pwa-ub-close');
    if (closeBtn) {
      closeBtn.onclick = function() { banner.classList.remove('show'); };
    }
  }

  function initPwaUpdateBanner() {
    if (!('serviceWorker' in navigator)) return;
    if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') return;
    navigator.serviceWorker.register('./sw.js').then(function(reg) {
      if (reg.waiting && navigator.serviceWorker.controller) {
        showPwaUpdateBanner(reg.waiting);
      }
      reg.addEventListener('updatefound', function() {
        var newWorker = reg.installing;
        if (!newWorker) return;
        newWorker.addEventListener('statechange', function() {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            showPwaUpdateBanner(newWorker);
          }
        });
      });
      // Periodically check for updates when app returns to foreground
      document.addEventListener('visibilitychange', function() {
        if (document.visibilityState === 'visible') {
          try { reg.update(); } catch (e) {}
        }
      });
    }).catch(function(err) {
      console.warn('SW register warning:', err);
    });

    navigator.serviceWorker.addEventListener('controllerchange', function() {
      if (_swRefreshing) return;
      _swRefreshing = true;
      window.location.reload();
    });
  }

  // ═══════════════════════════════════════════════════════════
  // 2. FLOATING MINI-WORKOUT-BAR
  // ═══════════════════════════════════════════════════════════
  var _miniBarTimer = null;

  function _ensureMiniWorkoutBar() {
    var bar = document.getElementById('mini-workout-bar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'mini-workout-bar';
      bar.className = 'mini-wk-bar';
      bar.onclick = function() { returnToActiveWorkout(); };
      document.body.appendChild(bar);
    }
    return bar;
  }

  function _isWorkoutScreenVisible() {
    var logPage = document.getElementById('page-log');
    var todayPanel = document.getElementById('stab-today');
    var onLog = !!(logPage && logPage.classList.contains('active'));
    var onToday = !todayPanel || todayPanel.classList.contains('active');
    return onLog && onToday && document.body.classList.contains('workout-active');
  }

  function updateMiniWorkoutBar() {
    var w = getActiveWorkout();
    var bar = document.getElementById('mini-workout-bar');
    if (!w || _isWorkoutScreenVisible()) {
      if (bar) bar.classList.remove('show');
      if (_miniBarTimer) { clearInterval(_miniBarTimer); _miniBarTimer = null; }
      return;
    }

    bar = _ensureMiniWorkoutBar();
    var curIdx = (window._wmIdx && window._wmIdx[w.id] !== undefined) ? window._wmIdx[w.id] : 0;
    var curEx = (w.exercises && w.exercises[curIdx]) || (w.exercises && w.exercises[0]) || null;
    var exName = curEx ? curEx.name : (w.name || 'Aktives Training');

    var startMs = w.startedAt ? Date.parse(w.startedAt) : Date.now();
    if (isNaN(startMs)) startMs = Date.now();
    var elapsedStr = formatDurationMMSS(Date.now() - startMs);

    var restRem = 0;
    if (typeof _restEndTime !== 'undefined' && _restEndTime && _restEndTime > Date.now()) {
      restRem = Math.ceil((_restEndTime - Date.now()) / 1000);
    }
    var restHtml = restRem > 0
      ? '<span class="mini-wk-rest">⏱ ' + formatDurationMMSS(restRem * 1000) + '</span>'
      : '';

    bar.innerHTML =
      '<div class="mini-wk-left">' +
        '<span class="mini-wk-dot"></span>' +
        '<div class="mini-wk-info">' +
          '<div class="mini-wk-title">' + esc(exName) + '</div>' +
          '<div class="mini-wk-meta">' + esc(w.name || 'Training') + ' · <span id="mini-wk-elapsed">' + elapsedStr + '</span></div>' +
        '</div>' +
      '</div>' +
      restHtml +
      '<button type="button" class="mini-wk-btn" onclick="event.stopPropagation();returnToActiveWorkout()">Zurück</button>';
    bar.classList.add('show');

    if (!_miniBarTimer) {
      _miniBarTimer = setInterval(function() {
        if (!document.getElementById('mini-workout-bar') || !document.getElementById('mini-workout-bar').classList.contains('show')) {
          clearInterval(_miniBarTimer);
          _miniBarTimer = null;
          return;
        }
        updateMiniWorkoutBar();
      }, 1000);
    }
  }

  function minimizeActiveWorkout(targetTab) {
    document.body.classList.remove('workout-active');
    if (typeof switchTab === 'function') {
      switchTab(targetTab || 'stats');
    }
    setTimeout(updateMiniWorkoutBar, 40);
  }

  function returnToActiveWorkout() {
    if (typeof switchTab === 'function') switchTab('log');
    if (typeof switchLogTab === 'function') switchLogTab('today');
    if (typeof renderToday === 'function') renderToday();
    setTimeout(updateMiniWorkoutBar, 40);
  }

  // ═══════════════════════════════════════════════════════════
  // 3. INLINE EXERCISE HISTORY DRAWER (Last 5 Sessions)
  // ═══════════════════════════════════════════════════════════
  function getExerciseSessionHistory(exName, limit) {
    if (typeof WKS === 'undefined' || !Array.isArray(WKS)) return [];
    var target = String(exName || '').trim().toLowerCase();
    var sessions = [];

    var sorted = WKS.slice().sort(function(a, b) {
      var da = (a && a.date) || '';
      var db = (b && b.date) || '';
      if (db !== da) return db.localeCompare(da);
      return (Number(b.id) || 0) - (Number(a.id) || 0);
    });

    for (var i = 0; i < sorted.length; i++) {
      var w = sorted[i];
      if (!w || !w.finished || !Array.isArray(w.exercises)) continue;
      var ex = w.exercises.find(function(e) { return e && String(e.name || '').trim().toLowerCase() === target; });
      if (!ex || !Array.isArray(ex.sets)) continue;
      var validSets = ex.sets.filter(function(s) {
        return s && isWorkSet(s) && ((parseFloat(s.kg) || 0) > 0 || (parseInt(s.reps, 10) || 0) > 0);
      });
      if (!validSets.length) continue;

      var bestE1rm = 0;
      var sessionVol = 0;
      var topSet = null;
      validSets.forEach(function(s) {
        var kg = parseFloat(s.kg) || 0;
        var reps = parseInt(s.reps, 10) || 0;
        var e1 = calcE1RM(kg, reps);
        sessionVol += kg * reps;
        if (e1 > bestE1rm) {
          bestE1rm = e1;
          topSet = s;
        }
      });

      sessions.push({
        wid: w.id,
        date: w.date || '',
        workoutName: w.name || '',
        mesoId: w.mesoId || null,
        mesoName: w.mesoName || null,
        mesoWeek: w.mesoWeek || null,
        sets: validSets,
        bestE1rm: bestE1rm,
        volume: Math.round(sessionVol),
        topSet: topSet
      });
      if (limit && sessions.length >= limit) break;
    }
    return sessions;
  }

  function openInlineExHistoryDrawer(exName) {
    var old = document.getElementById('mo-ex-hist-drawer');
    if (old) old.remove();

    var sessions = getExerciseSessionHistory(exName, 5);
    var rowsHtml = '';
    if (!sessions.length) {
      rowsHtml = '<div class="it6-empty">Noch keine abgeschlossenen Sessions für <strong>' + esc(exName) + '</strong>. Nach deinem ersten abgeschlossenen Training erscheint hier dein Verlauf.</div>';
    } else {
      rowsHtml = sessions.map(function(sess, idx) {
        var prev = sessions[idx + 1] || null;
        var trendHtml = '<span class="it6-trend flat">Baseline</span>';
        if (prev && prev.bestE1rm > 0 && sess.bestE1rm > 0) {
          var diffPct = ((sess.bestE1rm - prev.bestE1rm) / prev.bestE1rm) * 100;
          if (diffPct >= 0.8) {
            trendHtml = '<span class="it6-trend up">↑ +' + diffPct.toFixed(1) + '%</span>';
          } else if (diffPct <= -0.8) {
            trendHtml = '<span class="it6-trend down">↓ ' + diffPct.toFixed(1) + '%</span>';
          } else {
            trendHtml = '<span class="it6-trend flat">→ stabil</span>';
          }
        }
        var dateLabel = (typeof fd === 'function' && sess.date) ? fd(sess.date) : sess.date;
        var setsHtml = sess.sets.map(function(s, si) {
          var rirTag = (s.rir !== undefined && s.rir !== '' && s.rir !== null)
            ? '<span class="it6-rir-tag">RIR ' + esc(s.rir) + '</span>'
            : '';
          return '<span class="it6-set-chip">' + (si + 1) + ': ' + esc(s.kg || '0') + ' kg × ' + esc(s.reps || '0') + rirTag + '</span>';
        }).join('');

        return '<div class="it6-hist-card">' +
          '<div class="it6-hist-card-top">' +
            '<div><div class="it6-hist-date">' + esc(dateLabel) + '</div><div class="it6-hist-wk">' + esc(sess.workoutName) + '</div></div>' +
            '<div class="it6-hist-right">' +
              '<div class="it6-e1rm-badge">e1RM ' + (sess.bestE1rm ? sess.bestE1rm + ' kg' : '—') + '</div>' +
              trendHtml +
            '</div>' +
          '</div>' +
          '<div class="it6-sets-wrap">' + setsHtml + '</div>' +
        '</div>';
      }).join('');
    }

    var mo = document.createElement('div');
    mo.id = 'mo-ex-hist-drawer';
    mo.className = 'mo open it6-sheet-mo';
    mo.onclick = function(ev) { if (ev.target === mo) mo.remove(); };
    mo.innerHTML =
      '<div class="md it6-sheet-md">' +
        '<div class="it6-sheet-handle"></div>' +
        '<div class="it6-sheet-hdr">' +
          '<div><div class="it6-sheet-kicker">LETZTE 5 SESSIONS</div><h3>' + esc(exName) + '</h3></div>' +
          '<button type="button" class="it6-close-btn" onclick="var el=document.getElementById(\'mo-ex-hist-drawer\');if(el)el.remove()">✕</button>' +
        '</div>' +
        '<div class="it6-sheet-body">' + rowsHtml + '</div>' +
        '<div class="it6-sheet-foot">' +
          '<button type="button" class="it6-btn-sec" id="it6-hist-dd-btn">📈 Deep-Dive</button>' +
          '<button type="button" class="it6-btn-pri" onclick="var el=document.getElementById(\'mo-ex-hist-drawer\');if(el)el.remove()">Zurück zum Satz</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(mo);
    var ddBtn = document.getElementById('it6-hist-dd-btn');
    if (ddBtn) ddBtn.onclick = function() { mo.remove(); openExerciseDeepDive(exName); };
  }

  // ═══════════════════════════════════════════════════════════
  // 4. 5-SECOND READINESS CHECK + COACH STRIP INTEGRATION
  // ═══════════════════════════════════════════════════════════
  function _loadReadinessHistory() {
    try {
      var list = JSON.parse(localStorage.getItem(LS_READINESS) || '[]');
      return Array.isArray(list) ? list : [];
    } catch (e) { return []; }
  }

  function _saveReadinessEntry(entry) {
    var list = _loadReadinessHistory();
    var idx = list.findIndex(function(x) { return String(x.workoutId) === String(entry.workoutId); });
    if (idx >= 0) list[idx] = entry;
    else list.unshift(entry);
    if (list.length > 180) list = list.slice(0, 180);
    try { localStorage.setItem(LS_READINESS, JSON.stringify(list)); } catch (e) {}
  }

  function calcReadinessScore(sleep, energy, freshness) {
    var s = Math.max(1, Math.min(5, Number(sleep) || 3));
    var en = Math.max(1, Math.min(5, Number(energy) || 3));
    var fr = Math.max(1, Math.min(5, Number(freshness) || 3));
    return Math.round(((s + en + fr) / 15) * 100);
  }

  function maybeOpenReadinessCheck(wid) {
    if (typeof WKS === 'undefined' || !Array.isArray(WKS)) return;
    var w = WKS.find(function(x) { return String(x.id) === String(wid); });
    if (!w || w.finished || w.readiness) return;
    openReadinessCheckModal(wid);
  }

  function openReadinessCheckModal(wid) {
    if (typeof WKS === 'undefined' || !Array.isArray(WKS)) return;
    var w = WKS.find(function(x) { return String(x.id) === String(wid); });
    if (!w) return;
    var old = document.getElementById('mo-readiness');
    if (old) old.remove();

    var state = {
      sleep: (w.readiness && w.readiness.sleep) || 4,
      energy: (w.readiness && w.readiness.energy) || 4,
      freshness: (w.readiness && w.readiness.freshness) || 4
    };

    var mo = document.createElement('div');
    mo.id = 'mo-readiness';
    mo.className = 'mo open it6-sheet-mo';
    mo.onclick = function(ev) { if (ev.target === mo) mo.remove(); };

    function renderInner() {
      var score = calcReadinessScore(state.sleep, state.energy, state.freshness);
      var tone = score >= 85 ? 'high' : (score < 55 ? 'low' : 'mid');
      var msg = score >= 85
        ? 'Top-Verfassung — grünes Licht für volle Progression!'
        : (score < 55
          ? 'Erhöhte Ermüdung — Coach schlägt heute −5 bis −10 % oder +1 RIR Reserve vor.'
          : 'Solide Tagesform — normal nach Plan trainieren.');

      var buildRow = function(key, icon, label, lowLbl, highLbl) {
        var btns = [1, 2, 3, 4, 5].map(function(n) {
          return '<button type="button" class="rd-num-btn ' + (state[key] === n ? 'active' : '') + '" data-rd-key="' + key + '" data-rd-val="' + n + '">' + n + '</button>';
        }).join('');
        return '<div class="rd-row">' +
          '<div class="rd-row-hdr"><span>' + icon + ' ' + label + '</span><small>' + lowLbl + ' → ' + highLbl + '</small></div>' +
          '<div class="rd-num-grid">' + btns + '</div>' +
        '</div>';
      };

      mo.innerHTML =
        '<div class="md it6-sheet-md rd-md">' +
          '<div class="it6-sheet-handle"></div>' +
          '<div class="rd-top">' +
            '<div>' +
              '<div class="it6-sheet-kicker">5-SEKUNDEN CHECK-IN</div>' +
              '<h3>Readiness-Check</h3>' +
            '</div>' +
            '<div class="rd-score-badge tone-' + tone + '">' + score + '%</div>' +
          '</div>' +
          '<div class="rd-hint tone-' + tone + '">' + msg + '</div>' +
          buildRow('sleep', '😴', 'Schlaf', 'schlecht', 'erholsam') +
          buildRow('energy', '⚡', 'Energie', 'müde', 'voll fokussiert') +
          buildRow('freshness', '💪', 'Frische', 'Muskelkater', 'frisch') +
          '<div class="it6-sheet-foot">' +
            '<button type="button" class="it6-btn-sec" id="rd-skip-btn">Überspringen</button>' +
            '<button type="button" class="it6-btn-pri" id="rd-save-btn">Übernehmen (' + score + '%)</button>' +
          '</div>' +
        '</div>';

      mo.querySelectorAll('[data-rd-key]').forEach(function(btn) {
        btn.onclick = function() {
          state[btn.getAttribute('data-rd-key')] = parseInt(btn.getAttribute('data-rd-val'), 10);
          renderInner();
        };
      });
      var skipBtn = document.getElementById('rd-skip-btn');
      if (skipBtn) skipBtn.onclick = function() { mo.remove(); };
      var saveBtn = document.getElementById('rd-save-btn');
      if (saveBtn) {
        saveBtn.onclick = function() {
          var finalScore = calcReadinessScore(state.sleep, state.energy, state.freshness);
          w.readiness = {
            sleep: state.sleep,
            energy: state.energy,
            freshness: state.freshness,
            score: finalScore,
            ts: Date.now()
          };
          w._updatedAt = Date.now();
          _saveReadinessEntry({
            workoutId: w.id,
            date: w.date || new Date().toISOString().split('T')[0],
            sleep: state.sleep,
            energy: state.energy,
            freshness: state.freshness,
            score: finalScore,
            ts: w.readiness.ts
          });
          if (typeof sv === 'function') sv();
          mo.remove();
          if (typeof renderToday === 'function') renderToday();
          if (typeof showToast === 'function') showToast('⚡ Readiness ' + finalScore + '% gespeichert');
        };
      }
    }

    renderInner();
    document.body.appendChild(mo);
  }

  function renderReadinessCoachHTML(w, e, rec) {
    if (!w) return '';
    if (!w.readiness) {
      return '<div class="rd-inline-prompt">' +
        '<button type="button" class="rd-inline-btn" onclick="openReadinessCheckModal(' + w.id + ')">⚡ Readiness-Check (5 Sek.) für Coach-Anpassung</button>' +
      '</div>';
    }
    var score = w.readiness.score;
    var mesoInfo = (typeof getWorkoutMesoInfo === 'function') ? getWorkoutMesoInfo(w) : null;
    var mesoTag = mesoInfo ? (' · Meso W' + mesoInfo.weekNum + '/' + mesoInfo.totalWeeks) : '';

    if (score < 55) {
      var adjHint = 'Heute ca. −5 bis −10 % Gewicht oder +1 RIR Reserve einplanen.';
      if (rec && rec.kg > 0) {
        var consKg = Math.max(2.5, Math.round((rec.kg * 0.925) / 2.5) * 2.5);
        adjHint = 'Konservativer Vorschlag: ' + consKg + ' kg (statt ' + rec.kg + ' kg) oder +1 RIR Reserve.';
      }
      return '<div class="rd-coach-strip tone-low" onclick="openReadinessCheckModal(' + w.id + ')">' +
        '<div class="rd-coach-top"><span class="rd-coach-kicker">COACH · READINESS ' + score + '%' + esc(mesoTag) + '</span><span class="rd-coach-edit">✎</span></div>' +
        '<div class="rd-coach-msg">' + esc(adjHint) + '</div>' +
      '</div>';
    }
    if (score >= 85) {
      return '<div class="rd-coach-strip tone-high" onclick="openReadinessCheckModal(' + w.id + ')">' +
        '<div class="rd-coach-top"><span class="rd-coach-kicker">COACH · READINESS ' + score + '%' + esc(mesoTag) + '</span><span class="rd-coach-edit">✎</span></div>' +
        '<div class="rd-coach-msg">Top-Verfassung! Grünes Licht für volle Progression &amp; starke Top-Sätze.</div>' +
      '</div>';
    }
    return '<div class="rd-coach-strip tone-mid" onclick="openReadinessCheckModal(' + w.id + ')">' +
      '<div class="rd-coach-top"><span class="rd-coach-kicker">READINESS ' + score + '%' + esc(mesoTag) + '</span><span class="rd-coach-edit">Schlaf ' + w.readiness.sleep + ' · Energie ' + w.readiness.energy + ' · Frische ' + w.readiness.freshness + '</span></div>' +
    '</div>';
  }

  // ═══════════════════════════════════════════════════════════
  // 5. UNDO-TOAST FOR DELETING SETS OR EXERCISES
  // ═══════════════════════════════════════════════════════════
  var _undoAction = null;
  var _undoTimeout = null;

  function showUndoToast(label, payload) {
    _undoAction = payload;
    if (_undoTimeout) clearTimeout(_undoTimeout);

    var el = document.getElementById('it6-undo-toast');
    if (el) el.remove();

    el = document.createElement('div');
    el.id = 'it6-undo-toast';
    el.className = 'it6-undo-toast show';
    el.innerHTML =
      '<span class="it6-undo-lbl">' + esc(label) + '</span>' +
      '<button type="button" class="it6-undo-btn" id="it6-undo-trigger">Rückgängig</button>' +
      '<div class="it6-undo-bar"></div>';
    document.body.appendChild(el);

    var btn = document.getElementById('it6-undo-trigger');
    if (btn) btn.onclick = function() { undoLastWorkoutDelete(); };

    _undoTimeout = setTimeout(function() {
      if (el && el.parentNode) el.remove();
      _undoAction = null;
      _undoTimeout = null;
    }, 5000);
  }

  function undoLastWorkoutDelete() {
    if (!_undoAction) return;
    var act = _undoAction;
    _undoAction = null;
    if (_undoTimeout) { clearTimeout(_undoTimeout); _undoTimeout = null; }
    var toastEl = document.getElementById('it6-undo-toast');
    if (toastEl) toastEl.remove();

    var w = (typeof WKS !== 'undefined' && Array.isArray(WKS))
      ? WKS.find(function(x) { return String(x.id) === String(act.wid); })
      : null;
    if (!w) return;

    if (act.type === 'set') {
      var ex = w.exercises && w.exercises.find(function(e) { return String(e.id) === String(act.eid); });
      if (!ex || !Array.isArray(ex.sets)) return;
      var pos = Math.max(0, Math.min(act.index, ex.sets.length));
      ex.sets.splice(pos, 0, act.data);
      w._updatedAt = Date.now();
      if (typeof sv === 'function') sv();
      if (typeof refreshExBlock === 'function') refreshExBlock(w.id, ex.id, ex);
      else if (typeof renderToday === 'function') renderToday();
      if (typeof showToast === 'function') showToast('↩ Satz wiederhergestellt');
    } else if (act.type === 'exercise') {
      if (!Array.isArray(w.exercises)) w.exercises = [];
      var exPos = Math.max(0, Math.min(act.index, w.exercises.length));
      w.exercises.splice(exPos, 0, act.data);
      if (!window._wmIdx) window._wmIdx = {};
      window._wmIdx[w.id] = exPos;
      w._updatedAt = Date.now();
      if (typeof sv === 'function') sv();
      if (typeof renderToday === 'function') renderToday();
      if (typeof showToast === 'function') showToast('↩ ' + (act.data.name || 'Übung') + ' wiederhergestellt');
    }
  }

  // ═══════════════════════════════════════════════════════════
  // 6. EXERCISE DEEP-DIVE IN FORTSCHRITT TAB
  // ═══════════════════════════════════════════════════════════
  function _getAllTrainedExerciseSummaries() {
    if (typeof WKS === 'undefined' || !Array.isArray(WKS)) return [];
    var map = {};
    WKS.forEach(function(w) {
      if (!w || !w.finished || !Array.isArray(w.exercises)) return;
      w.exercises.forEach(function(ex) {
        if (!ex || !ex.name) return;
        var validSets = (ex.sets || []).filter(function(s) {
          return s && isWorkSet(s) && ((parseFloat(s.kg) || 0) > 0 || (parseInt(s.reps, 10) || 0) > 0);
        });
        if (!validSets.length) return;
        if (!map[ex.name]) {
          var db = (typeof EX_DB !== 'undefined') ? EX_DB.find(function(x) { return x && x.n === ex.name; }) : null;
          map[ex.name] = { name: ex.name, muscle: (db && db.m) || '', sessions: 0, bestE1rm: 0, lastDate: '' };
        }
        var rec = map[ex.name];
        rec.sessions += 1;
        if ((w.date || '') > rec.lastDate) rec.lastDate = w.date || '';
        validSets.forEach(function(s) {
          var e1 = calcE1RM(s.kg, s.reps);
          if (e1 > rec.bestE1rm) rec.bestE1rm = e1;
        });
      });
    });
    return Object.keys(map).map(function(k) { return map[k]; }).sort(function(a, b) {
      if (b.sessions !== a.sessions) return b.sessions - a.sessions;
      return b.lastDate.localeCompare(a.lastDate);
    });
  }

  function renderDeepDiveEntryHTML() {
    var list = _getAllTrainedExerciseSummaries();
    var itemsHtml = '';
    if (!list.length) {
      itemsHtml = '<div class="it6-empty">Schließe dein erstes Training ab, um hier detaillierte Übungs-Analysen (e1RM, Volumen, Rep-PRs &amp; Meso-Vergleich) zu sehen.</div>';
    } else {
      itemsHtml = list.map(function(item) {
        return '<button type="button" class="dd-ex-item" data-dd-name="' + esc(item.name.toLowerCase()) + '" onclick="openExerciseDeepDive(this.dataset.exName)" data-ex-name="' + esc(item.name) + '">' +
          '<div class="dd-ex-main">' +
            '<div class="dd-ex-name">' + esc(item.name) + '</div>' +
            '<div class="dd-ex-sub">' + (item.muscle ? esc(item.muscle) + ' · ' : '') + item.sessions + ' ' + (item.sessions === 1 ? 'Session' : 'Sessions') + '</div>' +
          '</div>' +
          '<div class="dd-ex-right">' +
            '<span class="dd-ex-e1rm">' + (item.bestE1rm ? item.bestE1rm + ' kg' : '—') + '</span>' +
            '<span class="dd-ex-arrow">›</span>' +
          '</div>' +
        '</button>';
      }).join('');
    }

    return '<div class="dd-entry-card">' +
      '<div class="dd-entry-hdr">' +
        '<div><div class="dd-kicker">ANALYSE · ITERATION 6</div><h3>Übungs-Deep-Dive</h3></div>' +
        '<span class="dd-count-pill">' + list.length + ' Übungen</span>' +
      '</div>' +
      (list.length ? '<input type="search" id="dd-ex-search" class="dd-search-input" placeholder="Übung suchen (z.B. Bankdrücken, Kniebeugen)…" oninput="filterDeepDiveExercises(this.value)">' : '') +
      '<div class="dd-ex-list" id="dd-ex-list">' + itemsHtml + '</div>' +
    '</div>';
  }

  function filterDeepDiveExercises(query) {
    var q = String(query || '').trim().toLowerCase();
    var list = document.getElementById('dd-ex-list');
    if (!list) return;
    list.querySelectorAll('.dd-ex-item').forEach(function(btn) {
      var name = btn.getAttribute('data-dd-name') || '';
      btn.style.display = (!q || name.indexOf(q) >= 0) ? '' : 'none';
    });
  }

  function _buildLineChartSVG(points, unit, accentColor) {
    // points: [{ label, val }]
    if (!points.length) return '<div class="it6-empty">Keine Datenpunkte</div>';
    var W = 340, H = 155, padL = 38, padR = 14, padT = 16, padB = 26;
    var vals = points.map(function(p) { return p.val; });
    var minV = Math.min.apply(null, vals);
    var maxV = Math.max.apply(null, vals);
    if (minV === maxV) { minV = Math.max(0, minV - 5); maxV = maxV + 5; }
    var span = (maxV - minV) || 1;
    var plotW = W - padL - padR;
    var plotH = H - padT - padB;

    var coords = points.map(function(p, i) {
      var x = points.length === 1 ? (padL + plotW / 2) : (padL + (i / (points.length - 1)) * plotW);
      var y = padT + plotH - ((p.val - minV) / span) * plotH;
      return { x: x, y: y, val: p.val, label: p.label };
    });

    var poly = coords.map(function(c) { return c.x.toFixed(1) + ',' + c.y.toFixed(1); }).join(' ');
    var area = poly + ' ' + coords[coords.length - 1].x.toFixed(1) + ',' + (padT + plotH) + ' ' + coords[0].x.toFixed(1) + ',' + (padT + plotH);

    var gridLines = [0, 0.5, 1].map(function(frac) {
      var y = padT + plotH * (1 - frac);
      var lbl = Math.round(minV + span * frac);
      return '<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + y.toFixed(1) + '" stroke="rgba(255,255,255,0.08)" stroke-dasharray="3,3"/>' +
        '<text x="' + (padL - 5) + '" y="' + (y + 3).toFixed(1) + '" text-anchor="end" fill="#8A92A6" font-size="9">' + lbl + '</text>';
    }).join('');

    var dots = coords.map(function(c, i) {
      var isLast = i === coords.length - 1;
      return '<circle cx="' + c.x.toFixed(1) + '" cy="' + c.y.toFixed(1) + '" r="' + (isLast ? 4.5 : 3) + '" fill="' + accentColor + '" stroke="#12151C" stroke-width="1.5"/>';
    }).join('');

    var firstLbl = points[0].label;
    var lastLbl = points[points.length - 1].label;
    var gradId = 'ddg_' + Math.random().toString(36).slice(2, 7);

    return '<svg viewBox="0 0 ' + W + ' ' + H + '" class="dd-svg-chart" preserveAspectRatio="none">' +
      '<defs><linearGradient id="' + gradId + '" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0%" stop-color="' + accentColor + '" stop-opacity="0.32"/>' +
        '<stop offset="100%" stop-color="' + accentColor + '" stop-opacity="0.02"/>' +
      '</linearGradient></defs>' +
      gridLines +
      '<polygon points="' + area + '" fill="url(#' + gradId + ')"/>' +
      '<polyline points="' + poly + '" fill="none" stroke="' + accentColor + '" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>' +
      dots +
      '<text x="' + padL + '" y="' + (H - 6) + '" fill="#8A92A6" font-size="9">' + esc(firstLbl) + '</text>' +
      (points.length > 1 ? '<text x="' + (W - padR) + '" y="' + (H - 6) + '" text-anchor="end" fill="#8A92A6" font-size="9">' + esc(lastLbl) + '</text>' : '') +
    '</svg>';
  }

  function _buildBarChartSVG(points, accentColor) {
    if (!points.length) return '<div class="it6-empty">Keine Datenpunkte</div>';
    var W = 340, H = 145, padL = 42, padR = 12, padT = 14, padB = 26;
    var maxV = Math.max.apply(null, points.map(function(p) { return p.val; })) || 1;
    var plotW = W - padL - padR;
    var plotH = H - padT - padB;
    var barGap = 4;
    var barW = Math.max(6, Math.min(28, (plotW / points.length) - barGap));
    var step = plotW / points.length;

    var grid = [0, 0.5, 1].map(function(frac) {
      var y = padT + plotH * (1 - frac);
      var v = Math.round(maxV * frac);
      var lbl = v >= 1000 ? (v / 1000).toFixed(1) + 'k' : String(v);
      return '<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + y.toFixed(1) + '" stroke="rgba(255,255,255,0.08)" stroke-dasharray="3,3"/>' +
        '<text x="' + (padL - 5) + '" y="' + (y + 3).toFixed(1) + '" text-anchor="end" fill="#8A92A6" font-size="9">' + lbl + '</text>';
    }).join('');

    var bars = points.map(function(p, i) {
      var h = Math.max(2, (p.val / maxV) * plotH);
      var x = padL + i * step + (step - barW) / 2;
      var y = padT + plotH - h;
      return '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="3" fill="' + accentColor + '" opacity="0.88"/>';
    }).join('');

    return '<svg viewBox="0 0 ' + W + ' ' + H + '" class="dd-svg-chart" preserveAspectRatio="none">' +
      grid + bars +
      '<text x="' + padL + '" y="' + (H - 6) + '" fill="#8A92A6" font-size="9">' + esc(points[0].label) + '</text>' +
      (points.length > 1 ? '<text x="' + (W - padR) + '" y="' + (H - 6) + '" text-anchor="end" fill="#8A92A6" font-size="9">' + esc(points[points.length - 1].label) + '</text>' : '') +
    '</svg>';
  }

  function _computeRepRangePRs(sessions) {
    var buckets = [1, 3, 5, 8, 10];
    var best = {};
    buckets.forEach(function(r) { best[r] = null; });
    var bestE1rmAll = { val: 0, date: '' };

    sessions.forEach(function(sess) {
      sess.sets.forEach(function(s) {
        var kg = parseFloat(s.kg) || 0;
        var reps = parseInt(s.reps, 10) || 0;
        if (kg <= 0 || reps <= 0) return;
        var e1 = calcE1RM(kg, reps);
        if (e1 > bestE1rmAll.val) bestE1rmAll = { val: e1, date: sess.date };
        buckets.forEach(function(req) {
          if (reps >= req) {
            if (!best[req] || kg > best[req].kg || (kg === best[req].kg && reps > best[req].reps)) {
              best[req] = { kg: kg, reps: reps, date: sess.date };
            }
          }
        });
      });
    });
    return { buckets: buckets, best: best, bestE1rmAll: bestE1rmAll };
  }

  function _computeMesoBlockComparison(sessions) {
    var mesoBlocks = [];
    try {
      var raw = JSON.parse(localStorage.getItem('tl_mesocycles') || 'null');
      if (raw && Array.isArray(raw.blocks)) mesoBlocks = raw.blocks;
      else if (Array.isArray(raw)) mesoBlocks = raw;
    } catch (e) {}

    var grouped = {};
    sessions.forEach(function(sess) {
      var blockId = sess.mesoId || null;
      var blockName = sess.mesoName || null;

      // Fallback: match by mesocycle block date range if workout wasn't explicitly tagged
      if (!blockId && mesoBlocks.length && sess.date) {
        for (var i = 0; i < mesoBlocks.length; i++) {
          var b = mesoBlocks[i];
          if (!b || !b.startDate) continue;
          var lenDays = ((Number(b.length) || 5) * 7);
          var startMs = Date.parse(b.startDate + 'T00:00:00');
          var sMs = Date.parse(sess.date + 'T12:00:00');
          if (!isNaN(startMs) && !isNaN(sMs) && sMs >= startMs && sMs <= startMs + lenDays * 86400000) {
            blockId = b.id;
            blockName = b.name || ('Meso ' + b.startDate);
            break;
          }
        }
      }
      if (!blockId) return;
      if (!grouped[blockId]) {
        var found = mesoBlocks.find(function(x) { return String(x.id) === String(blockId); });
        grouped[blockId] = {
          id: blockId,
          name: blockName || (found && found.name) || ('Mesozyklus'),
          focus: (found && found.focusLabel) || '',
          sessions: 0,
          sumE1rm: 0,
          bestE1rm: 0,
          totalVol: 0
        };
      }
      var g = grouped[blockId];
      g.sessions += 1;
      g.sumE1rm += sess.bestE1rm;
      if (sess.bestE1rm > g.bestE1rm) g.bestE1rm = sess.bestE1rm;
      g.totalVol += sess.volume;
    });

    return Object.keys(grouped).map(function(id) {
      var g = grouped[id];
      return {
        id: g.id,
        name: g.name,
        focus: g.focus,
        sessions: g.sessions,
        avgE1rm: g.sessions ? Math.round((g.sumE1rm / g.sessions) * 10) / 10 : 0,
        bestE1rm: g.bestE1rm,
        totalVol: Math.round(g.totalVol)
      };
    });
  }

  function openExerciseDeepDive(exName) {
    var old = document.getElementById('mo-ex-deep-dive');
    if (old) old.remove();

    var sessionsDesc = getExerciseSessionHistory(exName, 40);
    var sessionsAsc = sessionsDesc.slice().reverse();
    var db = (typeof EX_DB !== 'undefined') ? EX_DB.find(function(x) { return x && x.n === exName; }) : null;
    var muscleLbl = (db && db.m) ? db.m : 'Kraftübung';

    var e1Points = sessionsAsc.map(function(s) {
      return { label: s.date ? s.date.slice(5) : '', val: s.bestE1rm };
    }).filter(function(p) { return p.val > 0; });

    var volPoints = sessionsAsc.map(function(s) {
      return { label: s.date ? s.date.slice(5) : '', val: s.volume };
    }).filter(function(p) { return p.val > 0; });

    var latestE1 = e1Points.length ? e1Points[e1Points.length - 1].val : 0;
    var firstE1 = e1Points.length ? e1Points[0].val : 0;
    var deltaE1 = (e1Points.length >= 2) ? Math.round((latestE1 - firstE1) * 10) / 10 : 0;

    var prs = _computeRepRangePRs(sessionsDesc);
    var prCardsHtml = prs.buckets.map(function(rm) {
      var rec = prs.best[rm];
      var sub = rec
        ? (rec.date ? rec.date.slice(5) : '') + (rec.reps > rm ? ' (' + rec.reps + ' Wdh)' : '')
        : (rm === 1 && prs.bestE1rmAll.val ? 'e1RM ' + prs.bestE1rmAll.val + ' kg' : '—');
      return '<div class="dd-pr-card">' +
        '<div class="dd-pr-rm">' + rm + 'RM</div>' +
        '<div class="dd-pr-val">' + (rec ? rec.kg + ' kg' : '—') + '</div>' +
        '<div class="dd-pr-sub">' + esc(sub) + '</div>' +
      '</div>';
    }).join('');

    var mesoComp = _computeMesoBlockComparison(sessionsDesc);
    var mesoHtml = '';
    if (!mesoComp.length) {
      mesoHtml = '<div class="it6-empty">Noch keine Mesozyklus-Blöcke mit dieser Übung erfasst. Starte unter <strong>Pläne → Mesozyklus</strong> einen Trainingsblock für den direkten Block-Vergleich.</div>';
    } else {
      mesoHtml = '<div class="dd-meso-grid">' + mesoComp.map(function(b) {
        return '<div class="dd-meso-card">' +
          '<div class="dd-meso-name">' + esc(b.name) + '</div>' +
          '<div class="dd-meso-row"><span>Sessions</span><strong>' + b.sessions + '</strong></div>' +
          '<div class="dd-meso-row"><span>Ø e1RM</span><strong>' + b.avgE1rm + ' kg</strong></div>' +
          '<div class="dd-meso-row"><span>Best e1RM</span><strong style="color:var(--accent)">' + b.bestE1rm + ' kg</strong></div>' +
          '<div class="dd-meso-row"><span>Volumen</span><strong>' + b.totalVol.toLocaleString('de-DE') + ' kg</strong></div>' +
        '</div>';
      }).join('') + '</div>';
    }

    var mo = document.createElement('div');
    mo.id = 'mo-ex-deep-dive';
    mo.className = 'mo open it6-sheet-mo';
    mo.onclick = function(ev) { if (ev.target === mo) mo.remove(); };
    mo.innerHTML =
      '<div class="md it6-sheet-md dd-modal-md">' +
        '<div class="it6-sheet-handle"></div>' +
        '<div class="it6-sheet-hdr">' +
          '<div>' +
            '<div class="it6-sheet-kicker">' + esc(muscleLbl.toUpperCase()) + ' · ' + sessionsDesc.length + ' SESSIONS</div>' +
            '<h3>' + esc(exName) + '</h3>' +
          '</div>' +
          '<button type="button" class="it6-close-btn" onclick="var el=document.getElementById(\'mo-ex-deep-dive\');if(el)el.remove()">✕</button>' +
        '</div>' +
        '<div class="it6-sheet-body">' +
          '<div class="dd-kpi-strip">' +
            '<div class="dd-kpi"><div class="dd-kpi-lbl">Aktuelles e1RM</div><div class="dd-kpi-val">' + (latestE1 ? latestE1 + ' kg' : '—') + '</div></div>' +
            '<div class="dd-kpi"><div class="dd-kpi-lbl">Best e1RM</div><div class="dd-kpi-val" style="color:var(--accent)">' + (prs.bestE1rmAll.val ? prs.bestE1rmAll.val + ' kg' : '—') + '</div></div>' +
            '<div class="dd-kpi"><div class="dd-kpi-lbl">Entwicklung</div><div class="dd-kpi-val" style="color:' + (deltaE1 >= 0 ? 'var(--success)' : 'var(--danger)') + '">' + (deltaE1 >= 0 ? '+' : '') + deltaE1 + ' kg</div></div>' +
          '</div>' +

          '<div class="dd-section">' +
            '<div class="dd-sec-title">e1RM-Verlauf (kg)</div>' +
            _buildLineChartSVG(e1Points, 'kg', '#FF5A00') +
          '</div>' +

          '<div class="dd-section">' +
            '<div class="dd-sec-title">Session-Volumen (kg)</div>' +
            _buildBarChartSVG(volPoints, '#3B82F6') +
          '</div>' +

          '<div class="dd-section">' +
            '<div class="dd-sec-title">Personal Records nach Wdh.-Bereich</div>' +
            '<div class="dd-pr-grid">' + prCardsHtml + '</div>' +
          '</div>' +

          '<div class="dd-section">' +
            '<div class="dd-sec-title">Mesozyklus-Block-Vergleich</div>' +
            mesoHtml +
          '</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(mo);
  }

  // ═══════════════════════════════════════════════════════════
  // 7. GRAPHICAL WORKOUT SHARE-CARD (1080x1350 PNG + MUSCLE HEATMAP)
  // ═══════════════════════════════════════════════════════════
  var _shareCardDataUrl = null;
  var _shareCardFilename = 'StrengthIQ_ShareCard.png';
  var _shareCardTitle = 'StrengthIQ Workout';

  function _getTrainedMuscleGroupsForCard(w) {
    var set = {};
    (w.exercises || []).forEach(function(ex) {
      if (!ex || !ex.name) return;
      var db = (typeof EX_DB !== 'undefined') ? EX_DB.find(function(x) { return x && x.n === ex.name; }) : null;
      var m = (db && db.m) ? String(db.m).toLowerCase() : String(ex.name).toLowerCase();
      if (/brust|chest|bankdrück|fliegend/.test(m)) set.chest = true;
      if (/schulter|shoulder|seitheb|arnold|face pull/.test(m)) set.shoulders = true;
      if (/bizeps|curl/.test(m)) set.biceps = true;
      if (/trizeps|skull|dips|pushdown/.test(m)) set.triceps = true;
      if (/rücken|lat|rudern|klimmzug|back/.test(m)) set.back = true;
      if (/bauch|core|plank|crunch/.test(m)) set.abs = true;
      if (/quad|kniebeug|beinpresse|beinstrecker|ausfallschritt|beine/.test(m)) set.quads = true;
      if (/hamstring|beinbeuger|kreuzheb|rdl|rumänisch/.test(m)) set.hamstrings = true;
      if (/glute|gesäß|hip thrust|kniebeug|kreuzheb/.test(m)) set.glutes = true;
      if (/wade|calf/.test(m)) set.calves = true;
    });
    return set;
  }

  function _drawRoundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function _drawMiniMuscleHeatmap(ctx, ox, oy, muscles) {
    // Draw stylized Front + Back silhouettes side-by-side inside a 420x360 card region
    var activeFill = '#FF5A00';
    var activeGlow = 'rgba(255, 90, 0, 0.55)';
    var baseFill = '#232836';

    function drawPart(isActive, fn) {
      ctx.save();
      ctx.fillStyle = isActive ? activeFill : baseFill;
      if (isActive) {
        ctx.shadowColor = activeGlow;
        ctx.shadowBlur = 16;
      }
      fn();
      ctx.fill();
      ctx.restore();
    }

    function drawSilhouette(cx, isBack) {
      // Head
      drawPart(false, function() {
        ctx.beginPath(); ctx.arc(cx, oy + 46, 20, 0, Math.PI * 2);
      });
      // Neck
      drawPart(false, function() { _drawRoundRect(ctx, cx - 9, oy + 64, 18, 14, 4); });

      if (!isBack) {
        // FRONT: Shoulders
        drawPart(!!muscles.shoulders, function() {
          ctx.beginPath(); ctx.ellipse(cx - 44, oy + 96, 15, 19, 0.25, 0, Math.PI * 2);
          ctx.moveTo(cx + 59, oy + 96);
          ctx.ellipse(cx + 44, oy + 96, 15, 19, -0.25, 0, Math.PI * 2);
        });
        // Chest
        drawPart(!!muscles.chest, function() {
          _drawRoundRect(ctx, cx - 32, oy + 84, 30, 32, 10);
          _drawRoundRect(ctx, cx + 2, oy + 84, 30, 32, 10);
        });
        // Biceps / Arms
        drawPart(!!muscles.biceps, function() {
          _drawRoundRect(ctx, cx - 58, oy + 114, 17, 56, 8);
          _drawRoundRect(ctx, cx + 41, oy + 114, 17, 56, 8);
        });
        // Abs
        drawPart(!!muscles.abs, function() {
          _drawRoundRect(ctx, cx - 22, oy + 122, 44, 58, 10);
        });
        // Quads
        drawPart(!!muscles.quads, function() {
          _drawRoundRect(ctx, cx - 31, oy + 188, 27, 74, 12);
          _drawRoundRect(ctx, cx + 4, oy + 188, 27, 74, 12);
        });
        // Calves front
        drawPart(!!muscles.calves, function() {
          _drawRoundRect(ctx, cx - 27, oy + 268, 20, 56, 9);
          _drawRoundRect(ctx, cx + 7, oy + 268, 20, 56, 9);
        });
      } else {
        // BACK: Shoulders / Traps
        drawPart(!!muscles.shoulders, function() {
          ctx.beginPath(); ctx.ellipse(cx - 44, oy + 96, 15, 19, 0.25, 0, Math.PI * 2);
          ctx.moveTo(cx + 59, oy + 96);
          ctx.ellipse(cx + 44, oy + 96, 15, 19, -0.25, 0, Math.PI * 2);
        });
        // Upper Back / Lats
        drawPart(!!muscles.back, function() {
          _drawRoundRect(ctx, cx - 34, oy + 82, 68, 66, 14);
        });
        // Triceps
        drawPart(!!muscles.triceps, function() {
          _drawRoundRect(ctx, cx - 58, oy + 114, 17, 56, 8);
          _drawRoundRect(ctx, cx + 41, oy + 114, 17, 56, 8);
        });
        // Glutes
        drawPart(!!muscles.glutes, function() {
          _drawRoundRect(ctx, cx - 32, oy + 154, 30, 34, 14);
          _drawRoundRect(ctx, cx + 2, oy + 154, 30, 34, 14);
        });
        // Hamstrings
        drawPart(!!muscles.hamstrings, function() {
          _drawRoundRect(ctx, cx - 31, oy + 194, 27, 68, 12);
          _drawRoundRect(ctx, cx + 4, oy + 194, 27, 68, 12);
        });
        // Calves back
        drawPart(!!muscles.calves, function() {
          _drawRoundRect(ctx, cx - 27, oy + 268, 20, 56, 9);
          _drawRoundRect(ctx, cx + 7, oy + 268, 20, 56, 9);
        });
      }
    }

    drawSilhouette(ox + 105, false);
    drawSilhouette(ox + 295, true);

    ctx.fillStyle = '#8A92A6';
    ctx.font = '600 18px "DM Sans", -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FRONT', ox + 105, oy + 348);
    ctx.fillText('BACK', ox + 295, oy + 348);
    ctx.textAlign = 'left';
  }

  function _countNewPRsInWorkout(w) {
    if (!w || !Array.isArray(w.exercises)) return [];
    var prs = [];
    var priorWks = (typeof WKS !== 'undefined' && Array.isArray(WKS))
      ? WKS.filter(function(other) { return other && other.finished && String(other.id) !== String(w.id) && (other.date || '') <= (w.date || ''); })
      : [];
    w.exercises.forEach(function(ex) {
      var curBest = 0;
      (ex.sets || []).filter(isWorkSet).forEach(function(s) {
        var e1 = calcE1RM(s.kg, s.reps);
        if (e1 > curBest) curBest = e1;
      });
      if (curBest <= 0) return;
      var prevBest = 0;
      priorWks.forEach(function(pw) {
        var pex = (pw.exercises || []).find(function(x) { return x && x.name === ex.name; });
        if (!pex) return;
        (pex.sets || []).filter(isWorkSet).forEach(function(s) {
          var e1 = calcE1RM(s.kg, s.reps);
          if (e1 > prevBest) prevBest = e1;
        });
      });
      if (prevBest > 0 && curBest > prevBest) {
        prs.push({ name: ex.name, e1rm: curBest });
      }
    });
    return prs;
  }

  function renderShareCardCanvas(wid) {
    var list = (typeof WKS !== 'undefined' && Array.isArray(WKS)) ? WKS : [];
    var w = (typeof wid === 'object' && wid !== null)
      ? wid
      : list.find(function(x) { return String(x.id) === String(wid); });
    if (!w) return null;

    var canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    var ctx = canvas.getContext('2d');

    // Background gradient
    var bg = ctx.createLinearGradient(0, 0, 1080, 1350);
    bg.addColorStop(0, '#090A0C');
    bg.addColorStop(0.55, '#11141C');
    bg.addColorStop(1, '#0B0D12');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1080, 1350);

    // Subtle orange ambient glow top-right
    var glow = ctx.createRadialGradient(920, 140, 20, 920, 140, 460);
    glow.addColorStop(0, 'rgba(255, 90, 0, 0.28)');
    glow.addColorStop(1, 'rgba(255, 90, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 1080, 1350);

    // Top orange accent bar
    ctx.fillStyle = '#FF5A00';
    ctx.fillRect(68, 56, 84, 7);

    // Brand + Date row
    ctx.fillStyle = '#FF5A00';
    ctx.font = '800 30px "DM Sans", -apple-system, sans-serif';
    ctx.fillText('STRENGTHIQ', 68, 108);

    var dateStr = w.date ? new Date(w.date + 'T12:00:00').toLocaleDateString('de-DE', {
      weekday: 'short', day: '2-digit', month: 'short', year: 'numeric'
    }) : '';
    ctx.fillStyle = '#9CA3AF';
    ctx.font = '600 26px "DM Sans", -apple-system, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(dateStr.toUpperCase(), 1012, 108);
    ctx.textAlign = 'left';

    // Workout title
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 68px "DM Sans", -apple-system, sans-serif';
    var title = String(w.name || 'Training');
    if (title.length > 22) title = title.slice(0, 21) + '…';
    ctx.fillText(title, 68, 202);

    // Badges row (Meso Week + Readiness)
    var badgeX = 68;
    var mesoInfo = (typeof getWorkoutMesoInfo === 'function') ? getWorkoutMesoInfo(w) : null;
    if (mesoInfo) {
      var mText = 'MESO W' + mesoInfo.weekNum + '/' + mesoInfo.totalWeeks + ' · ' + (mesoInfo.isDeload ? 'DELOAD' : mesoInfo.phase);
      ctx.font = '700 22px "DM Sans", -apple-system, sans-serif';
      var mw = ctx.measureText(mText).width + 36;
      _drawRoundRect(ctx, badgeX, 228, mw, 44, 22);
      ctx.fillStyle = 'rgba(255, 90, 0, 0.16)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 90, 0, 0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#FF7A33';
      ctx.fillText(mText, badgeX + 18, 258);
      badgeX += mw + 16;
    }
    if (w.readiness && w.readiness.score) {
      var rText = 'READINESS ' + w.readiness.score + '%';
      ctx.font = '700 22px "DM Sans", -apple-system, sans-serif';
      var rw = ctx.measureText(rText).width + 36;
      _drawRoundRect(ctx, badgeX, 228, rw, 44, 22);
      ctx.fillStyle = 'rgba(34, 197, 94, 0.14)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(34, 197, 94, 0.45)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#4ADE80';
      ctx.fillText(rText, badgeX + 18, 258);
    }

    // Compute stats
    var totalSets = 0;
    var totalVol = 0;
    (w.exercises || []).forEach(function(ex) {
      (ex.sets || []).filter(isWorkSet).forEach(function(s) {
        if (s.done || (parseFloat(s.kg) || 0) > 0 || (parseInt(s.reps, 10) || 0) > 0) {
          totalSets += 1;
          totalVol += (parseFloat(s.kg) || 0) * (parseInt(s.reps, 10) || 0);
        }
      });
    });
    totalVol = Math.round(totalVol);

    var durMin = 0;
    if (w.startedAt && w.finishedAt) {
      var diff = Date.parse(w.finishedAt) - Date.parse(w.startedAt);
      if (diff > 60000 && diff < 5 * 3600000) durMin = Math.round(diff / 60000);
    }
    if (!durMin) durMin = Math.max(15, Math.round(totalSets * 2.2));

    var prs = _countNewPRsInWorkout(w);

    // 4-tile KPI grid
    var kpis = [
      { lbl: 'DAUER', val: durMin + ' min', accent: false },
      { lbl: 'VOLUMEN', val: totalVol.toLocaleString('de-DE') + ' kg', accent: true },
      { lbl: 'SÄTZE', val: String(totalSets), accent: false },
      { lbl: 'NEUE PRs', val: prs.length ? ('🏆 ' + prs.length) : '0', accent: prs.length > 0 }
    ];
    kpis.forEach(function(k, idx) {
      var col = idx % 2;
      var row = Math.floor(idx / 2);
      var x = 68 + col * 484;
      var y = 308 + row * 158;
      _drawRoundRect(ctx, x, y, 460, 138, 22);
      ctx.fillStyle = '#161A23';
      ctx.fill();
      ctx.strokeStyle = k.accent ? 'rgba(255, 90, 0, 0.45)' : 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#8A92A6';
      ctx.font = '700 22px "DM Sans", -apple-system, sans-serif';
      ctx.fillText(k.lbl, x + 28, y + 46);

      ctx.fillStyle = k.accent ? '#FF6B1A' : '#FFFFFF';
      ctx.font = '800 50px "DM Sans", -apple-system, sans-serif';
      ctx.fillText(k.val, x + 28, y + 108);
    });

    // Middle section: Left = Mini Muscle Heatmap, Right = Top Exercises
    var midY = 656;
    _drawRoundRect(ctx, 68, midY, 440, 440, 24);
    ctx.fillStyle = '#141821';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#8A92A6';
    ctx.font = '700 20px "DM Sans", -apple-system, sans-serif';
    ctx.fillText('TRAINIERTE MUSKELN', 96, midY + 42);
    _drawMiniMuscleHeatmap(ctx, 88, midY + 62, _getTrainedMuscleGroupsForCard(w));

    // Right panel: Top Exercises & PRs
    _drawRoundRect(ctx, 532, midY, 480, 440, 24);
    ctx.fillStyle = '#141821';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#8A92A6';
    ctx.font = '700 20px "DM Sans", -apple-system, sans-serif';
    ctx.fillText('TOP-ÜBUNGEN', 562, midY + 42);

    var topEx = (w.exercises || []).slice(0, 5);
    topEx.forEach(function(ex, idx) {
      var ey = midY + 92 + idx * 66;
      var bestSet = null;
      var bestScore = -1;
      (ex.sets || []).filter(isWorkSet).forEach(function(s) {
        var kg = parseFloat(s.kg) || 0;
        var reps = parseInt(s.reps, 10) || 0;
        var sc = kg * reps;
        if (sc > bestScore) { bestScore = sc; bestSet = s; }
      });
      var isPr = prs.some(function(p) { return p.name === ex.name; });
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 24px "DM Sans", -apple-system, sans-serif';
      var nm = String(ex.name || '');
      if (nm.length > 20) nm = nm.slice(0, 19) + '…';
      ctx.fillText((isPr ? '🏆 ' : '') + nm, 562, ey);

      ctx.fillStyle = isPr ? '#FF7A33' : '#9CA3AF';
      ctx.font = '600 22px "DM Sans", -apple-system, sans-serif';
      var setTxt = bestSet ? ((bestSet.kg || 0) + ' kg × ' + (bestSet.reps || 0)) : ((ex.sets || []).length + ' Sätze');
      ctx.fillText(setTxt, 562, ey + 28);
    });

    // Footer branding bar
    _drawRoundRect(ctx, 68, 1140, 944, 140, 24);
    ctx.fillStyle = '#141821';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 90, 0, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 34px "DM Sans", -apple-system, sans-serif';
    ctx.fillText('StrengthIQ', 106, 1204);
    ctx.fillStyle = '#9CA3AF';
    ctx.font = '500 22px "DM Sans", -apple-system, sans-serif';
    ctx.fillText('Smart AI Strength & Hypertrophy Tracker', 106, 1244);

    ctx.fillStyle = '#FF5A00';
    ctx.font = '800 26px "DM Sans", -apple-system, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('TRAIN SMARTER.', 974, 1222);
    ctx.textAlign = 'left';

    return { canvas: canvas, workout: w };
  }

  function _dataUrlToBlob(dataUrl) {
    var parts = dataUrl.split(',');
    var mime = parts[0].match(/:(.*?);/)[1];
    var bin = atob(parts[1]);
    var arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime });
  }

  function openShareCardModal(wid) {
    var old = document.getElementById('mo-share-card');
    if (old) old.remove();

    var built = renderShareCardCanvas(wid);
    if (!built) {
      if (typeof showToast === 'function') showToast('Training nicht gefunden');
      return;
    }
    _shareCardDataUrl = built.canvas.toDataURL('image/png');
    var cleanName = String(built.workout.name || 'Workout').replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 28);
    _shareCardFilename = 'StrengthIQ_' + (built.workout.date || 'Workout') + '_' + cleanName + '.png';
    _shareCardTitle = 'StrengthIQ · ' + (built.workout.name || 'Workout');

    var mo = document.createElement('div');
    mo.id = 'mo-share-card';
    mo.className = 'mo open it6-sheet-mo';
    mo.onclick = function(ev) { if (ev.target === mo) mo.remove(); };
    mo.innerHTML =
      '<div class="md it6-sheet-md share-card-md">' +
        '<div class="it6-sheet-handle"></div>' +
        '<div class="it6-sheet-hdr">' +
          '<div><div class="it6-sheet-kicker">1080 × 1350 PNG · PREMIUM SUMMARY</div><h3>Workout Share-Card</h3></div>' +
          '<button type="button" class="it6-close-btn" onclick="var el=document.getElementById(\'mo-share-card\');if(el)el.remove()">✕</button>' +
        '</div>' +
        '<div class="share-card-preview-wrap">' +
          '<img class="share-card-preview-img" src="' + _shareCardDataUrl + '" alt="StrengthIQ Share-Card">' +
        '</div>' +
        '<div class="it6-sheet-foot">' +
          '<button type="button" class="it6-btn-sec" onclick="downloadWorkoutCardPng()">💾 PNG speichern</button>' +
          '<button type="button" class="it6-btn-pri" onclick="shareWorkoutCardPng()">📤 Teilen</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(mo);
  }

  async function shareWorkoutCardPng() {
    if (!_shareCardDataUrl) return;
    try {
      var blob = _dataUrlToBlob(_shareCardDataUrl);
      var file = new File([blob], _shareCardFilename, { type: 'image/png' });
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: _shareCardTitle,
          text: 'Mein Training mit StrengthIQ 💪',
          files: [file]
        });
        return;
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
    downloadWorkoutCardPng();
  }

  function downloadWorkoutCardPng() {
    if (!_shareCardDataUrl) return;
    var a = document.createElement('a');
    a.href = _shareCardDataUrl;
    a.download = _shareCardFilename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    if (typeof showToast === 'function') showToast('📸 Share-Card als PNG gespeichert');
  }

  // Export globals
  window.initPwaUpdateBanner = initPwaUpdateBanner;
  window.showPwaUpdateBanner = showPwaUpdateBanner;
  window.getActiveWorkout = getActiveWorkout;
  window.updateMiniWorkoutBar = updateMiniWorkoutBar;
  window.minimizeActiveWorkout = minimizeActiveWorkout;
  window.returnToActiveWorkout = returnToActiveWorkout;
  window.openInlineExHistoryDrawer = openInlineExHistoryDrawer;
  window.maybeOpenReadinessCheck = maybeOpenReadinessCheck;
  window.openReadinessCheckModal = openReadinessCheckModal;
  window.renderReadinessCoachHTML = renderReadinessCoachHTML;
  window.showUndoToast = showUndoToast;
  window.undoLastWorkoutDelete = undoLastWorkoutDelete;
  window.renderDeepDiveEntryHTML = renderDeepDiveEntryHTML;
  window.filterDeepDiveExercises = filterDeepDiveExercises;
  window.openExerciseDeepDive = openExerciseDeepDive;
  window.openShareCardModal = openShareCardModal;
  window.renderShareCardCanvas = renderShareCardCanvas;
  window.shareWorkoutCardPng = shareWorkoutCardPng;
  window.downloadWorkoutCardPng = downloadWorkoutCardPng;

  // Boot PWA Update-Banner + mini-workout bar state once DOM is ready
  try { initPwaUpdateBanner(); } catch (e) {}
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function() {
      setTimeout(updateMiniWorkoutBar, 350);
    });
  } else {
    setTimeout(updateMiniWorkoutBar, 350);
  }
})();
