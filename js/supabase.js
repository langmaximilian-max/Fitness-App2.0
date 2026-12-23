// ═══════════════════════════════════════════════════════════════
// SUPABASE BACKEND INTEGRATION — Iteration 6 (Full Sync, Timestamps, Offline Queue)
// ═══════════════════════════════════════════════════════════════

var SUPA_URL = 'https://ifhjzshsdyiliypoiddo.supabase.co';
var SUPA_KEY = 'sb_publishable_CvGm5yG5A5oIZNzqakWGVg_zG3qAPhe';
var _supa = null;
var _supaUser = null;
var _syncPending = false;
var _syncInFlight = false;
var _syncState = 'local'; // 'local' | 'synced' | 'syncing' | 'offline' | 'error'
var _lastSyncedAt = 0;

var LS_SYNC_QUEUE = 'tl_sync_queue';
var LS_SETTINGS_META = 'tl_settings_meta';
var SYNC_LEGACY_SETTING_KEYS = [
  'tl_name', 'tl_profile', 'tl_gym', 'tl_period',
  'tl_api_key', 'tl_mesocycles', 'tl_measurements'
];
var SYNC_EXTRA_SETTING_KEYS = [
  'tl_ex_notes', 'tl_ex_rest', 'tl_custom_ex', 'tl_sched',
  'tl_bw', 'tl_plate_cfg', 'strengthiq_body_gender', 'tl_readiness'
];
var SYNC_ALL_SETTING_KEYS = SYNC_LEGACY_SETTING_KEYS.concat(SYNC_EXTRA_SETTING_KEYS);
var SYNC_SETTINGS_BUNDLE_KEY = 'tl_settings_bundle_v6';

// ── Safe JSON / storage helpers ────────────────────────────────
function _safeParseJSON(raw, fallback) {
  if (raw === null || raw === undefined || raw === '') return fallback;
  try { return JSON.parse(raw); } catch (e) { return raw; }
}

function _stringifySettingVal(val) {
  if (typeof val === 'string') return val;
  try { return JSON.stringify(val); } catch (e) { return String(val); }
}

function _getSettingsMeta() {
  try {
    var m = JSON.parse(localStorage.getItem(LS_SETTINGS_META) || '{}');
    return (m && typeof m === 'object') ? m : {};
  } catch (e) { return {}; }
}

function _saveSettingsMeta(meta) {
  try { localStorage.setItem(LS_SETTINGS_META, JSON.stringify(meta || {})); } catch (e) {}
}

function touchSettingTimestamp(key, ts) {
  if (!key) return;
  var meta = _getSettingsMeta();
  meta[key] = ts || Date.now();
  _saveSettingsMeta(meta);
}

// Track localStorage writes to synced setting keys automatically (browser only)
(function hookSettingTimestamps() {
  try {
    if (typeof window === 'undefined' || !window.Storage || !Storage.prototype || Storage.prototype._siqHooked) return;
    var origSetItem = Storage.prototype.setItem;
    var tracked = {};
    SYNC_ALL_SETTING_KEYS.forEach(function(k) { tracked[k] = true; });
    Storage.prototype.setItem = function(k, v) {
      origSetItem.apply(this, arguments);
      if (this === window.localStorage && tracked[k] && !window._siqApplyingCloud) {
        try {
          var meta = _getSettingsMeta();
          meta[k] = Date.now();
          origSetItem.call(this, LS_SETTINGS_META, JSON.stringify(meta));
          if (_supaUser && _supa) {
            clearTimeout(window._syncTimer);
            window._syncTimer = setTimeout(function() { syncToCloud({ silent: true }); }, 3500);
          }
        } catch (e) {}
      }
    };
    Storage.prototype._siqHooked = true;
  } catch (e) {}
})();

// ── Timestamp extraction & conflict merging (pure, testable) ───
function getItemTimestamp(item) {
  if (!item || typeof item !== 'object') return 0;
  var candidates = [item._updatedAt, item.updated_at, item.updatedAt, item.finishedAt, item.startedAt];
  for (var i = 0; i < candidates.length; i++) {
    var v = candidates[i];
    if (typeof v === 'number' && isFinite(v) && v > 0) return v;
    if (typeof v === 'string' && v.trim()) {
      var num = Number(v);
      if (isFinite(num) && num > 0) return num;
      var parsed = Date.parse(v);
      if (!isNaN(parsed) && parsed > 0) return parsed;
    }
  }
  return 0;
}

function _workoutCompletenessScore(w) {
  if (!w) return 0;
  var score = w.finished ? 1000 : 0;
  if (Array.isArray(w.exercises)) {
    w.exercises.forEach(function(ex) {
      if (ex && Array.isArray(ex.sets)) {
        score += ex.sets.length;
        ex.sets.forEach(function(s) { if (s && s.done) score += 10; });
      }
    });
  }
  if (w.note) score += 5;
  if (w.readiness) score += 5;
  return score;
}

function mergeWorkoutsByTimestamp(localList, cloudList) {
  var map = {};
  var order = [];
  (localList || []).forEach(function(w) {
    if (!w || w.id === undefined || w.id === null) return;
    var id = String(w.id);
    map[id] = w;
    order.push(id);
  });
  (cloudList || []).forEach(function(cw) {
    if (!cw || cw.id === undefined || cw.id === null) return;
    var id = String(cw.id);
    var lw = map[id];
    if (!lw) {
      map[id] = cw;
      order.push(id);
      return;
    }
    var lTs = getItemTimestamp(lw);
    var cTs = getItemTimestamp(cw);
    if (cTs > lTs) {
      map[id] = cw;
    } else if (cTs === lTs) {
      // Legacy fallback when timestamps are missing or equal: keep more complete record
      if (_workoutCompletenessScore(cw) > _workoutCompletenessScore(lw)) {
        map[id] = cw;
      }
    }
  });
  return order.map(function(id) { return map[id]; }).sort(function(a, b) {
    var da = (a && a.date) ? String(a.date) : '';
    var db = (b && b.date) ? String(b.date) : '';
    if (db !== da) return db.localeCompare(da);
    return (Number(b.id) || 0) - (Number(a.id) || 0);
  });
}

function mergePlansByTimestamp(localList, cloudList) {
  var map = {};
  var order = [];
  (localList || []).forEach(function(p) {
    if (!p || p.id === undefined || p.id === null) return;
    var id = String(p.id);
    map[id] = p;
    order.push(id);
  });
  (cloudList || []).forEach(function(cp) {
    if (!cp || cp.id === undefined || cp.id === null) return;
    var id = String(cp.id);
    var lp = map[id];
    if (!lp) {
      map[id] = cp;
      order.push(id);
      return;
    }
    var lTs = getItemTimestamp(lp);
    var cTs = getItemTimestamp(cp);
    if (cTs > lTs) {
      map[id] = cp;
    } else if (cTs === lTs) {
      var cLen = (cp.exercises && cp.exercises.length) || 0;
      var lLen = (lp.exercises && lp.exercises.length) || 0;
      if (cLen > lLen) map[id] = cp;
    }
  });
  return order.map(function(id) { return map[id]; });
}

function mergeSettingsByTimestamp(localEntries, cloudEntries) {
  // localEntries / cloudEntries: { [key]: { value, updatedAt } }
  var result = {};
  var allKeys = {};
  Object.keys(localEntries || {}).forEach(function(k) { allKeys[k] = true; });
  Object.keys(cloudEntries || {}).forEach(function(k) { allKeys[k] = true; });

  Object.keys(allKeys).forEach(function(k) {
    var l = localEntries && localEntries[k];
    var c = cloudEntries && cloudEntries[k];
    var hasL = l && l.value !== null && l.value !== undefined;
    var hasC = c && c.value !== null && c.value !== undefined;
    if (hasL && !hasC) {
      result[k] = { value: l.value, updatedAt: l.updatedAt || 0, source: 'local' };
    } else if (!hasL && hasC) {
      result[k] = { value: c.value, updatedAt: c.updatedAt || 0, source: 'cloud' };
    } else if (hasL && hasC) {
      var lTs = Number(l.updatedAt) || 0;
      var cTs = Number(c.updatedAt) || 0;
      if (cTs > lTs) {
        result[k] = { value: c.value, updatedAt: cTs, source: 'cloud' };
      } else {
        result[k] = { value: l.value, updatedAt: lTs, source: 'local' };
      }
    }
  });
  return result;
}

// ── Offline Sync Queue (tl_sync_queue) ─────────────────────────
function getSyncQueue() {
  try {
    var q = JSON.parse(localStorage.getItem(LS_SYNC_QUEUE) || '[]');
    return Array.isArray(q) ? q : [];
  } catch (e) { return []; }
}

function _saveSyncQueue(q) {
  try { localStorage.setItem(LS_SYNC_QUEUE, JSON.stringify(q || [])); } catch (e) {}
}

function enqueueSyncOp(opType, meta) {
  var q = getSyncQueue();
  var now = Date.now();
  // Deduplicate by opType so repeated offline edits merge cleanly into 1 queued sync per type
  var idx = q.findIndex(function(item) { return item && item.type === opType; });
  var entry = {
    id: opType + '_' + now,
    type: opType || 'full_sync',
    ts: now,
    meta: meta || {}
  };
  if (idx >= 0) q[idx] = entry;
  else q.push(entry);
  _saveSyncQueue(q);
  updateSyncStatusUI();
  return q;
}

function clearSyncQueue() {
  _saveSyncQueue([]);
  updateSyncStatusUI();
}

async function flushSyncQueue(opts) {
  opts = opts || {};
  var q = getSyncQueue();
  if (!q.length) {
    updateSyncStatusUI();
    return { flushed: 0, ok: true };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    _syncState = 'offline';
    updateSyncStatusUI();
    return { flushed: 0, ok: false, reason: 'offline' };
  }
  if (!_supa || !_supaUser) {
    updateSyncStatusUI();
    return { flushed: 0, ok: false, reason: 'no_auth' };
  }
  var ok = await syncToCloud({ silent: !!opts.silent, fromQueue: true });
  if (ok) {
    clearSyncQueue();
    return { flushed: q.length, ok: true };
  }
  return { flushed: 0, ok: false, reason: 'error' };
}

// ── Header Sync-Status Pill UI ─────────────────────────────────
function updateSyncStatusUI() {
  if (typeof document === 'undefined') return;
  var pill = document.getElementById('sync-status-pill');
  if (!pill) return;
  var q = getSyncQueue();
  var isOffline = (typeof navigator !== 'undefined' && navigator.onLine === false);

  pill.classList.remove('sync-local', 'sync-synced', 'sync-syncing', 'sync-offline', 'sync-pending');

  if (!_supaUser) {
    pill.classList.add('sync-local');
    pill.innerHTML = '<span class="sync-dot"></span><span class="sync-lbl">Lokal</span>';
    pill.title = 'Nur lokal gespeichert — tippen für Cloud-Sync';
    return;
  }
  if (_syncInFlight || _syncState === 'syncing') {
    pill.classList.add('sync-syncing');
    pill.innerHTML = '<span class="sync-dot"></span><span class="sync-lbl">Sync…</span>';
    pill.title = 'Synchronisierung läuft…';
    return;
  }
  if (isOffline) {
    pill.classList.add('sync-offline');
    pill.innerHTML = '<span class="sync-dot"></span><span class="sync-lbl">' + (q.length ? 'Offline · ' + q.length : 'Offline') + '</span>';
    pill.title = q.length ? ('Offline — ' + q.length + ' ausstehende Änderungen') : 'Offline-Modus';
    return;
  }
  if (q.length > 0 || _syncState === 'error') {
    pill.classList.add('sync-pending');
    pill.innerHTML = '<span class="sync-dot"></span><span class="sync-lbl">Sync · ' + (q.length || '!') + '</span>';
    pill.title = 'Tippen zum sofortigen Synchronisieren';
    return;
  }
  pill.classList.add('sync-synced');
  pill.innerHTML = '<span class="sync-dot"></span><span class="sync-lbl">Synced</span>';
  pill.title = _lastSyncedAt
    ? ('Synchronisiert · ' + new Date(_lastSyncedAt).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }))
    : 'Cloud synchronisiert — tippen für manuellen Sync';
}

async function triggerManualSync() {
  if (!_supa || !_supaUser) {
    if (typeof openAuthModal === 'function') openAuthModal();
    else if (typeof showToast === 'function') showToast('☁️ Zum Synchronisieren bitte anmelden');
    return;
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    _syncState = 'offline';
    updateSyncStatusUI();
    if (typeof showToast === 'function') showToast('📡 Offline — Sync erfolgt automatisch bei Verbindung');
    return;
  }
  if (typeof showToast === 'function') showToast('☁️ Synchronisiere…');
  var pushOk = await syncToCloud({ silent: true });
  await syncFromCloud({ silent: true });
  if (pushOk) {
    clearSyncQueue();
    if (typeof showToast === 'function') showToast('☁️ Sync abgeschlossen');
  } else {
    if (typeof showToast === 'function') showToast('⚠️ Sync fehlgeschlagen — in Warteschlange gespeichert');
  }
}

// ── Init Supabase client & network listeners ───────────────────
(function initSupabase() {
  try {
    if (typeof supabase !== 'undefined' && supabase.createClient) {
      _supa = supabase.createClient(SUPA_URL, SUPA_KEY);
      _supa.auth.onAuthStateChange(function(event, session) {
        _supaUser = session ? session.user : null;
        updateAuthUI();
        updateSyncStatusUI();
        if (_supaUser && event === 'SIGNED_IN') {
          setTimeout(function() { syncToCloud({ silent: true }); }, 600);
          setTimeout(function() { syncFromCloud({ silent: true }); }, 1300);
        }
      });
      _supa.auth.getSession().then(function(r) {
        _supaUser = r.data.session ? r.data.session.user : null;
        updateAuthUI();
        updateSyncStatusUI();
        if (_supaUser) {
          setTimeout(function() {
            if (getSyncQueue().length) flushSyncQueue({ silent: true }).then(function() { syncFromCloud({ silent: true }); });
            else syncFromCloud({ silent: true });
          }, 900);
        }
      });
    }
  } catch (e) { console.error('Supabase init error:', e); }

  if (typeof window !== 'undefined') {
    window.addEventListener('online', function() {
      updateSyncStatusUI();
      if (_supaUser && _supa) {
        flushSyncQueue({ silent: false }).then(function() {
          syncFromCloud({ silent: true });
        });
      }
    });
    window.addEventListener('offline', function() {
      _syncState = 'offline';
      updateSyncStatusUI();
    });
    document.addEventListener('visibilitychange', function() {
      if (document.visibilityState === 'visible' && _supaUser && _supa && navigator.onLine !== false) {
        if (getSyncQueue().length) flushSyncQueue({ silent: true });
      }
    });
    window.addEventListener('focus', function() {
      if (_supaUser && _supa && navigator.onLine !== false && getSyncQueue().length) {
        flushSyncQueue({ silent: true });
      }
    });
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', updateSyncStatusUI);
    } else {
      setTimeout(updateSyncStatusUI, 0);
    }
  }
})();

// ── Auth UI helpers ───────────────────────────────────────────
function updateAuthUI() {
  var chip = document.getElementById('auth-status-chip');
  if (!chip) return;
  if (_supaUser) {
    chip.innerHTML = '<div class="auth-chip"><div class="auth-chip-dot"></div>'
      + (_supaUser.email || '').split('@')[0] + '</div>';
    chip.onclick = function() { showAuthMenu(); };
  } else {
    chip.innerHTML = '<div class="auth-chip" onclick="openAuthModal()">☁️ Anmelden</div>';
    chip.onclick = null;
  }
  updateSyncStatusUI();
}

function openAuthModal() {
  var m = document.getElementById('auth-modal');
  if (m) m.classList.add('open');
  authShowLogin();
}

function closeAuthModal() {
  var m = document.getElementById('auth-modal');
  if (m) m.classList.remove('open');
}

function authShowLogin() {
  var l = document.getElementById('auth-login-view');
  var r = document.getElementById('auth-register-view');
  if (l) l.style.display = ''; if (r) r.style.display = 'none';
}

function authShowRegister() {
  var l = document.getElementById('auth-login-view');
  var r = document.getElementById('auth-register-view');
  if (l) l.style.display = 'none'; if (r) r.style.display = '';
}

function showAuthErr(id, msg) {
  var el = document.getElementById(id);
  if (el) { el.textContent = msg; el.classList.add('show'); }
}

function clearAuthErr(id) {
  var el = document.getElementById(id);
  if (el) el.classList.remove('show');
}

// ── Auth actions ──────────────────────────────────────────────
async function authLogin() {
  if (!_supa) return showToast('Cloud nicht verfügbar');
  clearAuthErr('auth-err-login');
  var email = document.getElementById('auth-email').value.trim();
  var pw = document.getElementById('auth-pw').value;
  if (!email || !pw) return showAuthErr('auth-err-login', 'E-Mail und Passwort eingeben');
  var btn = document.querySelector('#auth-login-view .auth-btn');
  if (btn) btn.textContent = 'Anmelden...';
  var res = await _supa.auth.signInWithPassword({ email: email, password: pw });
  if (btn) btn.textContent = 'Anmelden';
  if (res.error) return showAuthErr('auth-err-login', res.error.message);
  closeAuthModal();
  showToast('✓ Angemeldet — Sync läuft...');
}

async function authRegister() {
  if (!_supa) return showToast('Cloud nicht verfügbar');
  clearAuthErr('auth-err-reg');
  var email = document.getElementById('auth-email-reg').value.trim();
  var pw = document.getElementById('auth-pw-reg').value;
  if (!email || !pw || pw.length < 6) return showAuthErr('auth-err-reg', 'Gültige E-Mail + Passwort (min. 6 Zeichen)');
  var btn = document.querySelector('#auth-register-view .auth-btn');
  if (btn) btn.textContent = 'Erstellen...';
  var res = await _supa.auth.signUp({ email: email, password: pw });
  if (btn) btn.textContent = 'Konto erstellen';
  if (res.error) return showAuthErr('auth-err-reg', res.error.message);
  closeAuthModal();
  showToast('✓ Konto erstellt — Bitte E-Mail bestätigen');
}

async function authLogout() {
  if (!_supa) return;
  await _supa.auth.signOut();
  _supaUser = null;
  _syncState = 'local';
  updateAuthUI();
  updateSyncStatusUI();
  showToast('Abgemeldet');
}

function showAuthMenu() {
  showConfirm('Cloud-Konto', _supaUser.email + '\n\nAbmelden?', function() { authLogout(); });
}

// ── Build local settings map with timestamps ───────────────────
function _collectLocalSettingsMap() {
  var meta = _getSettingsMeta();
  var out = {};
  SYNC_ALL_SETTING_KEYS.forEach(function(k) {
    var raw = localStorage.getItem(k);
    if (raw !== null && raw !== undefined) {
      out[k] = {
        value: _safeParseJSON(raw, raw),
        updatedAt: meta[k] || 0
      };
    }
  });
  return out;
}

// ── Sync: Local → Cloud ────────────────────────────────────────
async function syncToCloud(opts) {
  opts = opts || {};
  if (!_supa || !_supaUser) {
    updateSyncStatusUI();
    return false;
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    enqueueSyncOp('full_sync', { workouts: (typeof WKS !== 'undefined' && WKS) ? WKS.length : 0 });
    _syncState = 'offline';
    updateSyncStatusUI();
    return false;
  }
  var uid = _supaUser.id;
  _syncInFlight = true;
  _syncState = 'syncing';
  updateSyncStatusUI();
  try {
    // Sync WKS (with _updatedAt preserved inside JSON data payload)
    if (typeof WKS !== 'undefined' && WKS && WKS.length) {
      var rows = WKS.map(function(w) {
        if (!w._updatedAt) w._updatedAt = getItemTimestamp(w) || Date.now();
        return {
          user_id: uid,
          local_id: String(w.id),
          data: w,
          date: w.date || '',
          name: w.name || '',
          finished: !!w.finished
        };
      });
      var wRes = await _supa.from('wks').upsert(rows, { onConflict: 'user_id,local_id' });
      if (wRes && wRes.error) throw wRes.error;
    }
    // Sync Plans
    if (typeof PLANS !== 'undefined' && PLANS && PLANS.length) {
      var prows = PLANS.map(function(p) {
        if (!p._updatedAt) p._updatedAt = getItemTimestamp(p) || Date.now();
        return {
          user_id: uid,
          local_id: String(p.id),
          data: p,
          name: p.name || ''
        };
      });
      var pRes = await _supa.from('plans').upsert(prows, { onConflict: 'user_id,local_id' });
      if (pRes && pRes.error) throw pRes.error;
    }
    // Sync ALL settings: keep legacy individual keys + store full bundle in settings table (no DB migration!)
    var localSettings = _collectLocalSettingsMap();
    var srows = [];
    SYNC_LEGACY_SETTING_KEYS.forEach(function(k) {
      if (localSettings[k] && localSettings[k].value !== null) {
        srows.push({ user_id: uid, key: k, value: localSettings[k].value });
      }
    });
    // Store all extended + legacy keys with per-key updatedAt in one backward-compatible settings JSON row
    srows.push({
      user_id: uid,
      key: SYNC_SETTINGS_BUNDLE_KEY,
      value: {
        _updatedAt: Date.now(),
        keys: localSettings
      }
    });
    if (srows.length) {
      var sRes = await _supa.from('settings').upsert(srows, { onConflict: 'user_id,key' });
      if (sRes && sRes.error) throw sRes.error;
    }

    _syncInFlight = false;
    _syncState = 'synced';
    _lastSyncedAt = Date.now();
    if (!opts.fromQueue && getSyncQueue().length) clearSyncQueue();
    updateSyncStatusUI();
    console.log('Cloud sync ✓ (' + ((typeof WKS !== 'undefined' && WKS) ? WKS.length : 0) + ' Workouts, ' + ((typeof PLANS !== 'undefined' && PLANS) ? PLANS.length : 0) + ' Pläne)');
    if (!opts.silent && typeof showToast === 'function') showToast('☁️ Sync abgeschlossen');
    return true;
  } catch (e) {
    console.error('syncToCloud error:', e);
    _syncInFlight = false;
    _syncState = (typeof navigator !== 'undefined' && navigator.onLine === false) ? 'offline' : 'error';
    enqueueSyncOp('full_sync', { error: String(e && e.message || e).slice(0, 80) });
    updateSyncStatusUI();
    return false;
  }
}

// ── Sync: Cloud → Local (Timestamp-based conflict merge) ───────
async function syncFromCloud(opts) {
  opts = opts || {};
  if (!_supa || !_supaUser) return false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    _syncState = 'offline';
    updateSyncStatusUI();
    return false;
  }
  _syncInFlight = true;
  _syncState = 'syncing';
  updateSyncStatusUI();
  try {
    // 1. Load & merge WKS by timestamp
    var wRes = await _supa.from('wks').select('data,updated_at').eq('user_id', _supaUser.id);
    if (wRes && wRes.error) throw wRes.error;
    var wData = wRes ? wRes.data : null;
    if (wData && wData.length) {
      var cloudWks = wData.map(function(r) {
        var d = r.data || {};
        if (!d._updatedAt && r.updated_at) d.updated_at = r.updated_at;
        return d;
      });
      WKS = mergeWorkoutsByTimestamp(typeof WKS !== 'undefined' ? WKS : [], cloudWks);
      localStorage.setItem('tl_wks', JSON.stringify(WKS));
    }

    // 2. Load & merge Plans by timestamp
    var pRes = await _supa.from('plans').select('data,updated_at').eq('user_id', _supaUser.id);
    if (pRes && pRes.error) throw pRes.error;
    var pData = pRes ? pRes.data : null;
    if (pData && pData.length) {
      var cloudPlans = pData.map(function(r) {
        var d = r.data || {};
        if (!d._updatedAt && r.updated_at) d.updated_at = r.updated_at;
        return d;
      });
      PLANS = mergePlansByTimestamp(typeof PLANS !== 'undefined' ? PLANS : [], cloudPlans);
      localStorage.setItem('tl_plans', JSON.stringify(PLANS));
    }

    // 3. Load & merge ALL settings (bundle + legacy keys) by timestamp
    var sRes = await _supa.from('settings').select('key,value,updated_at').eq('user_id', _supaUser.id);
    if (sRes && sRes.error) throw sRes.error;
    var sData = sRes ? sRes.data : null;
    if (sData && sData.length) {
      var cloudEntries = {};
      sData.forEach(function(row) {
        if (!row || row.value === null || row.value === undefined) return;
        var rowTs = row.updated_at ? (Date.parse(row.updated_at) || 0) : 0;
        if (row.key === SYNC_SETTINGS_BUNDLE_KEY && row.value && typeof row.value === 'object' && row.value.keys) {
          Object.keys(row.value.keys).forEach(function(k) {
            var entry = row.value.keys[k];
            if (entry && entry.value !== null && entry.value !== undefined) {
              cloudEntries[k] = {
                value: entry.value,
                updatedAt: Number(entry.updatedAt) || Number(row.value._updatedAt) || rowTs
              };
            }
          });
        } else if (SYNC_ALL_SETTING_KEYS.indexOf(row.key) >= 0) {
          if (!cloudEntries[row.key] || rowTs > (cloudEntries[row.key].updatedAt || 0)) {
            cloudEntries[row.key] = { value: row.value, updatedAt: rowTs };
          }
        }
      });

      var localEntries = _collectLocalSettingsMap();
      var mergedSettings = mergeSettingsByTimestamp(localEntries, cloudEntries);
      var meta = _getSettingsMeta();
      window._siqApplyingCloud = true;
      try {
        Object.keys(mergedSettings).forEach(function(k) {
          var m = mergedSettings[k];
          if (m.source === 'cloud') {
            var isStringKey = (k === 'tl_name' || k === 'tl_profile' || k === 'tl_api_key' || k === 'strengthiq_body_gender');
            localStorage.setItem(k, isStringKey ? _stringifySettingVal(m.value) : JSON.stringify(m.value));
            meta[k] = m.updatedAt || Date.now();
          }
        });
        _saveSettingsMeta(meta);
      } finally {
        window._siqApplyingCloud = false;
      }
    }

    _syncInFlight = false;
    _syncState = 'synced';
    _lastSyncedAt = Date.now();
    updateSyncStatusUI();

    // Re-render current view
    try { if (typeof renderLog === 'function') renderLog(); } catch (e) {}
    console.log('Sync from cloud ✓');
    return true;
  } catch (e) {
    console.error('syncFromCloud error:', e);
    _syncInFlight = false;
    _syncState = (typeof navigator !== 'undefined' && navigator.onLine === false) ? 'offline' : 'error';
    updateSyncStatusUI();
    return false;
  }
}

// ── Auto-sync after each save ──────────────────────────────────
var _origSv = typeof sv !== 'undefined' ? sv : null;
function sv() {
  var now = Date.now();
  try {
    if (typeof WKS !== 'undefined' && Array.isArray(WKS)) {
      // Stamp _updatedAt on active / most recent workout & backfill missing timestamps
      var today = new Date().toISOString().split('T')[0];
      WKS.forEach(function(w, idx) {
        if (!w) return;
        if (!w.finished && w.date === today) {
          w._updatedAt = now;
        } else if (idx === 0 && !w._updatedAt) {
          w._updatedAt = now;
        } else if (!w._updatedAt) {
          w._updatedAt = getItemTimestamp(w) || now;
        }
      });
      localStorage.setItem('tl_wks', JSON.stringify(WKS));
    }
  } catch (e) {}
  try {
    if (typeof PLANS !== 'undefined' && Array.isArray(PLANS)) {
      PLANS.forEach(function(p) {
        if (p && !p._updatedAt) p._updatedAt = now;
      });
      localStorage.setItem('tl_plans', JSON.stringify(PLANS));
    }
  } catch (e) {}
  // Cloud sync debounced (or enqueue if offline)
  if (_supaUser && _supa) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      enqueueSyncOp('full_sync', { ts: now });
      _syncState = 'offline';
      updateSyncStatusUI();
    } else {
      clearTimeout(window._syncTimer);
      window._syncTimer = setTimeout(function() { syncToCloud({ silent: true }); }, 3000);
    }
  }
}

// ── WHY Message ───────────────────────────────────────────────
function getWhyMessage(nbw) {
  try {
    var fat = getSystemicFatigueStatus();
    if (fat && fat.ratio > 1.3) return 'Hohes Volumen diese Woche — heute etwas leichter.';
    var lastWk = WKS.filter(function(w) { return w.finished; })
      .sort(function(a, b) { return b.date.localeCompare(a.date); })[0];
    if (lastWk) {
      var today = new Date().toISOString().split('T')[0];
      var days = Math.round((new Date(today + 'T12:00:00') - new Date(lastWk.date + 'T12:00:00')) / 86400000);
      if (days >= 3) return days + ' Tage Pause — Körper voll bereit.';
      if (days === 2) return 'Gut erholt — bereit für die nächste Einheit.';
      if (days === 1) return 'Einen Tag Pause — bereit.';
      if (days === 0) return 'Heute schon trainiert — Erholung ist auch Training.';
    }
    if (!WKS.filter(function(w) { return w.finished; }).length)
      return 'Erstes Training — starte leicht und lerne dich kennen.';
    return 'Bereit für dein Training.';
  } catch (e) { return 'Bereit für dein Training.'; }
}

// ── Start Direct ──────────────────────────────────────────────
function startWorkoutDirect(pid) {
  var date = new Date().toISOString().split('T')[0];
  var all = [...PRESETS, ...PLANS];
  var plan = all.find(function(p) { return String(p.id) === String(pid); });
  if (!plan) { openWkModal(); return; }
  var srcExs = (window._todayExOverride && window._todayExOverride.pid === String(pid))
    ? window._todayExOverride.exercises : plan.exercises;
  var mesoCtx = (typeof getActiveMesoContext === 'function') ? getActiveMesoContext() : null;
  var exercises = (typeof buildMesoWorkoutExercises === 'function')
    ? buildMesoWorkoutExercises(srcExs, mesoCtx)
    : srcExs.map(function(e) {
        return { id: Date.now() + Math.random(), name: e.name, sets: buildSets(e.name, +e.sets || 3, e.reps || '') };
      });
  var newWk = {
    id: Date.now(),
    name: plan.name,
    date: date,
    exercises: exercises,
    planId: pid,
    startedAt: new Date().toISOString(),
    _updatedAt: Date.now()
  };
  if (typeof attachMesoMetaToWorkout === 'function') attachMesoMetaToWorkout(newWk, mesoCtx);
  WKS.unshift(newWk);
  sv(); window._todayExOverride = null;
  switchTab('log');
  if (typeof maybeOpenReadinessCheck === 'function') {
    setTimeout(function() { maybeOpenReadinessCheck(newWk.id); }, 180);
  }
}

// ── Plan Picker Today ─────────────────────────────────────────
function openTodayPlanPicker() {
  var ex = document.getElementById('mo-today-plan');
  if (ex) ex.parentNode.removeChild(ex);
  var el = document.createElement('div');
  el.className = 'mo open'; el.id = 'mo-today-plan';
  el.addEventListener('click', function(ev) { if (ev.target === el) closeModal('mo-today-plan'); });
  var md = document.createElement('div'); md.className = 'md';
  md.style.cssText = 'max-height:82vh;overflow-y:auto';
  var h = document.createElement('h2'); h.textContent = 'Plan auswählen';
  md.appendChild(h);
  [{ label: 'Meine Pläne', items: PLANS }, { label: 'Vorlagen', items: PRESETS }].forEach(function(sec) {
    if (!sec.items.length) return;
    var lbl = document.createElement('div');
    lbl.style.cssText = 'font-size:0.65rem;font-weight:800;text-transform:uppercase;letter-spacing:0.1em;color:var(--muted);margin:12px 0 8px';
    lbl.textContent = sec.label; md.appendChild(lbl);
    sec.items.forEach(function(p) {
      var card = document.createElement('div');
      card.style.cssText = 'background:var(--card);border:2px solid var(--border);border-radius:12px;padding:12px 14px;cursor:pointer;touch-action:manipulation;margin-bottom:8px';
      card.innerHTML = '<div style="font-weight:700;font-size:0.9rem;color:var(--text)">' + p.name + '</div>'
        + '<div style="font-size:0.72rem;color:var(--muted);margin-top:2px">' + p.exercises.length + ' Übungen</div>';
      card.addEventListener('click', function() {
        closeModal('mo-today-plan');
        window._todayExOverride = null;
        startWorkoutDirect(p.id);
      });
      md.appendChild(card);
    });
  });
  var cancel = document.createElement('button');
  cancel.className = 'bc'; cancel.style.width = '100%';
  cancel.textContent = 'Abbrechen';
  cancel.addEventListener('click', function() { closeModal('mo-today-plan'); });
  md.appendChild(cancel); el.appendChild(md);
  document.body.appendChild(el);
}

// ── Exercise Swap Today ───────────────────────────────────────
function todaySwapEx(exName) {
  var nbw = getNextBestWorkout();
  if (!nbw || !nbw.plan) return;
  var planId = String(nbw.nextPlanId || nbw.planId || '');
  if (!planId) return;
  var all = [...PRESETS, ...PLANS];
  var plan = all.find(function(p) { return String(p.id) === planId; });
  if (!plan) return;
  if (!window._todayExOverride || window._todayExOverride.pid !== planId) {
    window._todayExOverride = {
      pid: planId,
      exercises: plan.exercises.map(function(e) {
        return { name: e.name, sets: e.sets || 3, reps: e.reps || '' };
      })
    };
  }
  openPicker(function(names) {
    if (!names.length) return;
    var exs = window._todayExOverride.exercises;
    var found = false;
    for (var i = 0; i < exs.length; i++) {
      if (exs[i].name === exName) { exs[i].name = names[0]; found = true; break; }
    }
    if (!found) exs.push({ name: names[0], sets: 3, reps: '' });
    safeRenderToday();
  });
}

// ── Rename Workout ────────────────────────────────────────────
function renameWorkout(wid) {
  var wk = WKS.find(function(w) { return w.id == wid; });
  if (!wk) return;
  var newName = prompt('Training umbenennen:', wk.name);
  if (newName && newName.trim() && newName.trim() !== wk.name) {
    wk.name = newName.trim();
    wk._updatedAt = Date.now();
    sv();
    try { safeRenderToday(); } catch (e) {}
    try { renderHistory(); } catch (e) {}
    showToast('✓ Umbenannt: ' + wk.name);
  }
}

// ── Auto-Advance after last set ───────────────────────────────
function cancelAutoAdvance() {
  if (window._autoAdvanceTimer) {
    clearTimeout(window._autoAdvanceTimer);
    window._autoAdvanceTimer = null;
  }
}

// Expose sync helpers for tests & external modules
if (typeof window !== 'undefined') {
  window.StrengthIQSync = {
    SYNC_LEGACY_SETTING_KEYS: SYNC_LEGACY_SETTING_KEYS,
    SYNC_EXTRA_SETTING_KEYS: SYNC_EXTRA_SETTING_KEYS,
    SYNC_ALL_SETTING_KEYS: SYNC_ALL_SETTING_KEYS,
    SYNC_SETTINGS_BUNDLE_KEY: SYNC_SETTINGS_BUNDLE_KEY,
    LS_SYNC_QUEUE: LS_SYNC_QUEUE,
    getItemTimestamp: getItemTimestamp,
    mergeWorkoutsByTimestamp: mergeWorkoutsByTimestamp,
    mergePlansByTimestamp: mergePlansByTimestamp,
    mergeSettingsByTimestamp: mergeSettingsByTimestamp,
    getSyncQueue: getSyncQueue,
    enqueueSyncOp: enqueueSyncOp,
    clearSyncQueue: clearSyncQueue,
    flushSyncQueue: flushSyncQueue,
    touchSettingTimestamp: touchSettingTimestamp,
    updateSyncStatusUI: updateSyncStatusUI,
    triggerManualSync: triggerManualSync
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    SYNC_LEGACY_SETTING_KEYS: SYNC_LEGACY_SETTING_KEYS,
    SYNC_EXTRA_SETTING_KEYS: SYNC_EXTRA_SETTING_KEYS,
    SYNC_ALL_SETTING_KEYS: SYNC_ALL_SETTING_KEYS,
    SYNC_SETTINGS_BUNDLE_KEY: SYNC_SETTINGS_BUNDLE_KEY,
    LS_SYNC_QUEUE: LS_SYNC_QUEUE,
    getItemTimestamp: getItemTimestamp,
    mergeWorkoutsByTimestamp: mergeWorkoutsByTimestamp,
    mergePlansByTimestamp: mergePlansByTimestamp,
    mergeSettingsByTimestamp: mergeSettingsByTimestamp,
    getSyncQueue: getSyncQueue,
    enqueueSyncOp: enqueueSyncOp,
    clearSyncQueue: clearSyncQueue,
    touchSettingTimestamp: touchSettingTimestamp
  };
}

if (typeof window !== 'undefined') {
  window.onerror = function(msg, src, line) {
    var el = document.getElementById('app-loading');
    if (el) el.innerHTML = '<div style="padding:32px;text-align:center;color:var(--text)"><div style="font-size:2.5rem;margin-bottom:12px">⚠️</div><div style="font-weight:700;font-size:1rem;margin-bottom:6px">App konnte nicht laden</div><button onclick="location.reload()" style="background:var(--accent);border:none;border-radius:10px;color:#fff;font-size:0.9rem;font-weight:700;padding:12px 24px;cursor:pointer">Neu laden</button></div>';
    try {
      var log = JSON.parse(localStorage.getItem('tl_errors') || '[]');
      log.push({ ts: new Date().toISOString(), msg: String(msg).slice(0, 200), src: String(src || '').split('/').pop() + ':' + line });
      if (log.length > 50) log = log.slice(-50);
      localStorage.setItem('tl_errors', JSON.stringify(log));
    } catch (e) {}
    return false;
  };
  window.addEventListener('unhandledrejection', function(ev) {
    try {
      var log = JSON.parse(localStorage.getItem('tl_errors') || '[]');
      log.push({ ts: new Date().toISOString(), msg: 'Promise: ' + (ev.reason && ev.reason.message || String(ev.reason)).slice(0, 200), src: 'promise' });
      localStorage.setItem('tl_errors', JSON.stringify(log));
    } catch (e) {}
  });
  if (document.body) document.body.style.display = '';
  (function() {
    ['tl_wks', 'tl_plans', 'tl_sched', 'tl_custom_ex', 'tl_lw', 'tl_lr', 'tl_photos', 'tl_bw', 'tl_coach', 'tl_gym', 'tl_readiness', 'tl_sync_queue'].forEach(function(k) {
      try { JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { localStorage.removeItem(k); }
    });
  })();
}
