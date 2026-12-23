// ═══════════════════════════════════════════════════════════════
// SUPABASE BACKEND INTEGRATION
// ═══════════════════════════════════════════════════════════════

var SUPA_URL = 'https://ifhjzshsdyiliypoiddo.supabase.co';
var SUPA_KEY = 'sb_publishable_CvGm5yG5A5oIZNzqakWGVg_zG3qAPhe';
var _supa = null;
var _supaUser = null;
var _syncPending = false;

// Init Supabase client
(function initSupabase() {
  try {
    if (typeof supabase !== 'undefined' && supabase.createClient) {
      _supa = supabase.createClient(SUPA_URL, SUPA_KEY);
      _supa.auth.onAuthStateChange(function(event, session) {
        _supaUser = session ? session.user : null;
        updateAuthUI();
        if (_supaUser && event === 'SIGNED_IN') {
          setTimeout(syncToCloud, 800); // Push local data to cloud
          setTimeout(syncFromCloud, 1200); // Pull from cloud
        }
      });
      _supa.auth.getSession().then(function(r) {
        _supaUser = r.data.session ? r.data.session.user : null;
        updateAuthUI();
        if (_supaUser) setTimeout(syncFromCloud, 1000);
      });
    }
  } catch(e) { console.error('Supabase init error:', e); }
})();

// ── Auth UI helpers ───────────────────────────────────────────
function updateAuthUI() {
  var chip = document.getElementById('auth-status-chip');
  if (!chip) return;
  if (_supaUser) {
    chip.innerHTML = '<div class="auth-chip"><div class="auth-chip-dot"></div>'
      + (_supaUser.email||'').split('@')[0] + '</div>';
    chip.onclick = function(){ showAuthMenu(); };
  } else {
    chip.innerHTML = '<div class="auth-chip" onclick="openAuthModal()">☁️ Anmelden</div>';
    chip.onclick = null;
  }
}

function openAuthModal() {
  var m = document.getElementById('auth-modal');
  if(m) m.classList.add('open');
  authShowLogin();
}

function closeAuthModal() {
  var m = document.getElementById('auth-modal');
  if(m) m.classList.remove('open');
}

function authShowLogin() {
  var l = document.getElementById('auth-login-view');
  var r = document.getElementById('auth-register-view');
  if(l) l.style.display=''; if(r) r.style.display='none';
}

function authShowRegister() {
  var l = document.getElementById('auth-login-view');
  var r = document.getElementById('auth-register-view');
  if(l) l.style.display='none'; if(r) r.style.display='';
}

function showAuthErr(id, msg) {
  var el = document.getElementById(id);
  if(el) { el.textContent=msg; el.classList.add('show'); }
}

function clearAuthErr(id) {
  var el = document.getElementById(id);
  if(el) el.classList.remove('show');
}

// ── Auth actions ──────────────────────────────────────────────
async function authLogin() {
  if(!_supa) return showToast('Cloud nicht verfügbar');
  clearAuthErr('auth-err-login');
  var email = document.getElementById('auth-email').value.trim();
  var pw    = document.getElementById('auth-pw').value;
  if(!email||!pw) return showAuthErr('auth-err-login','E-Mail und Passwort eingeben');
  var btn = document.querySelector('#auth-login-view .auth-btn');
  if(btn) btn.textContent = 'Anmelden...';
  var {data,error} = await _supa.auth.signInWithPassword({email,password:pw});
  if(btn) btn.textContent = 'Anmelden';
  if(error) return showAuthErr('auth-err-login', error.message);
  closeAuthModal();
  showToast('✓ Angemeldet — Sync läuft...');
}

async function authRegister() {
  if(!_supa) return showToast('Cloud nicht verfügbar');
  clearAuthErr('auth-err-reg');
  var email = document.getElementById('auth-email-reg').value.trim();
  var pw    = document.getElementById('auth-pw-reg').value;
  if(!email||!pw||pw.length<6) return showAuthErr('auth-err-reg','Gültige E-Mail + Passwort (min. 6 Zeichen)');
  var btn = document.querySelector('#auth-register-view .auth-btn');
  if(btn) btn.textContent = 'Erstellen...';
  var {data,error} = await _supa.auth.signUp({email,password:pw});
  if(btn) btn.textContent = 'Konto erstellen';
  if(error) return showAuthErr('auth-err-reg', error.message);
  closeAuthModal();
  showToast('✓ Konto erstellt — Bitte E-Mail bestätigen');
}

async function authLogout() {
  if(!_supa) return;
  await _supa.auth.signOut();
  _supaUser = null;
  updateAuthUI();
  showToast('Abgemeldet');
}

function showAuthMenu() {
  showConfirm('Cloud-Konto', _supaUser.email + '\n\nAbmelden?', function(){ authLogout(); });
}

// ── Sync: Local → Cloud ────────────────────────────────────────
async function syncToCloud() {
  if(!_supa||!_supaUser) return;
  var uid = _supaUser.id;
  try {
    // Sync WKS
    if(WKS && WKS.length) {
      var rows = WKS.map(function(w){
        return { user_id:uid, local_id:String(w.id), data:w,
                 date:w.date||'', name:w.name||'', finished:!!w.finished };
      });
      await _supa.from('wks').upsert(rows, {onConflict:'user_id,local_id'});
    }
    // Sync Plans
    if(PLANS && PLANS.length) {
      var prows = PLANS.map(function(p){
        return { user_id:uid, local_id:String(p.id), data:p, name:p.name||'' };
      });
      await _supa.from('plans').upsert(prows, {onConflict:'user_id,local_id'});
    }
    // Sync key settings
    var settingKeys = ['tl_name','tl_profile','tl_gym','tl_period','tl_api_key','tl_mesocycles','tl_measurements'];
    var srows = settingKeys.map(function(k){
      var val = localStorage.getItem(k);
      return { user_id:uid, key:k, value:val?JSON.parse(val||'null'):null };
    }).filter(function(r){return r.value!==null;});
    if(srows.length) await _supa.from('settings').upsert(srows,{onConflict:'user_id,key'});
    console.log('Cloud sync ✓ (' + (WKS||[]).length + ' Workouts, ' + (PLANS||[]).length + ' Pläne)');
    showToast('☁️ Sync abgeschlossen');
  } catch(e) { console.error('syncToCloud error:', e); }
}

// ── Sync: Cloud → Local ────────────────────────────────────────
async function syncFromCloud() {
  if(!_supa||!_supaUser) return;
  try {
    // Load WKS from cloud
    var {data:wData} = await _supa.from('wks').select('data').eq('user_id',_supaUser.id);
    if(wData && wData.length) {
      var cloudWks = wData.map(function(r){return r.data;});
      // Merge: cloud wins on conflicts (newer updated_at)
      var localIds = new Set((WKS||[]).map(function(w){return String(w.id);}));
      var merged = (WKS||[]).slice();
      cloudWks.forEach(function(cw){
        if(!localIds.has(String(cw.id))) merged.push(cw);
      });
      WKS = merged;
      localStorage.setItem('tl_wks', JSON.stringify(WKS));
    }
    // Load Plans from cloud
    var {data:pData} = await _supa.from('plans').select('data').eq('user_id',_supaUser.id);
    if(pData && pData.length) {
      var cloudPlans = pData.map(function(r){return r.data;});
      var localPlanIds = new Set((PLANS||[]).map(function(p){return String(p.id);}));
      var mergedP = (PLANS||[]).slice();
      cloudPlans.forEach(function(cp){
        if(!localPlanIds.has(String(cp.id))) mergedP.push(cp);
      });
      PLANS = mergedP;
      localStorage.setItem('tl_plans', JSON.stringify(PLANS));
    }
    // Load settings
    var {data:sData} = await _supa.from('settings').select('key,value').eq('user_id',_supaUser.id);
    if(sData) {
      sData.forEach(function(s){
        if(s.value!==null && !localStorage.getItem(s.key)) {
          localStorage.setItem(s.key, JSON.stringify(s.value));
        }
      });
    }
    // Re-render
    try{renderLog();}catch(e){}
    console.log('Sync from cloud ✓');
  } catch(e) { console.error('syncFromCloud error:', e); }
}

// ── Auto-sync after each save ──────────────────────────────────
var _origSv = typeof sv !== 'undefined' ? sv : null;
function sv() {
  // Original localStorage save
  try{localStorage.setItem('tl_wks',JSON.stringify(WKS));}catch(e){}
  try{localStorage.setItem('tl_plans',JSON.stringify(PLANS));}catch(e){}
  // Cloud sync debounced
  if(_supaUser && _supa) {
    clearTimeout(window._syncTimer);
    window._syncTimer = setTimeout(syncToCloud, 3000);
  }
}


// copyPlan: see definition below

// ── WHY Message ───────────────────────────────────────────────
function getWhyMessage(nbw) {
  try {
    var fat = getSystemicFatigueStatus();
    if (fat && fat.ratio > 1.3) return 'Hohes Volumen diese Woche — heute etwas leichter.';
    var lastWk = WKS.filter(function(w){return w.finished;})
      .sort(function(a,b){return b.date.localeCompare(a.date);})[0];
    if (lastWk) {
      var today = new Date().toISOString().split('T')[0];
      var days = Math.round((new Date(today+'T12:00:00')-new Date(lastWk.date+'T12:00:00'))/86400000);
      if (days >= 3) return days+' Tage Pause — Körper voll bereit.';
      if (days === 2) return 'Gut erholt — bereit für die nächste Einheit.';
      if (days === 1) return 'Einen Tag Pause — bereit.';
      if (days === 0) return 'Heute schon trainiert — Erholung ist auch Training.';
    }
    if (!WKS.filter(function(w){return w.finished;}).length)
      return 'Erstes Training — starte leicht und lerne dich kennen.';
    return 'Bereit für dein Training.';
  } catch(e) { return 'Bereit für dein Training.'; }
}

// ── Start Direct ──────────────────────────────────────────────
function startWorkoutDirect(pid) {
  var date = new Date().toISOString().split('T')[0];
  var all = [...PRESETS,...PLANS];
  var plan = all.find(function(p){return String(p.id)===String(pid);});
  if (!plan) { openWkModal(); return; }
  var srcExs = (window._todayExOverride && window._todayExOverride.pid===String(pid))
    ? window._todayExOverride.exercises : plan.exercises;
  var mesoCtx = (typeof getActiveMesoContext === 'function') ? getActiveMesoContext() : null;
  var exercises = (typeof buildMesoWorkoutExercises === 'function')
    ? buildMesoWorkoutExercises(srcExs, mesoCtx)
    : srcExs.map(function(e){
        return {id:Date.now()+Math.random(), name:e.name, sets:buildSets(e.name,+e.sets||3,e.reps||'')};
      });
  var newWk = {id:Date.now(), name:plan.name, date:date, exercises:exercises, planId:pid, startedAt:new Date().toISOString()};
  if (typeof attachMesoMetaToWorkout === 'function') attachMesoMetaToWorkout(newWk, mesoCtx);
  WKS.unshift(newWk);
  sv(); window._todayExOverride=null;
  switchTab('log');
}

// ── Plan Picker Today ─────────────────────────────────────────
function openTodayPlanPicker() {
  var ex = document.getElementById('mo-today-plan');
  if (ex) ex.parentNode.removeChild(ex);
  var el = document.createElement('div');
  el.className='mo open'; el.id='mo-today-plan';
  el.addEventListener('click', function(ev){if(ev.target===el)closeModal('mo-today-plan');});
  var md = document.createElement('div'); md.className='md';
  md.style.cssText='max-height:82vh;overflow-y:auto';
  var h = document.createElement('h2'); h.textContent='Plan auswählen';
  md.appendChild(h);
  [{label:'Meine Pläne',items:PLANS},{label:'Vorlagen',items:PRESETS}].forEach(function(sec){
    if (!sec.items.length) return;
    var lbl=document.createElement('div');
    lbl.style.cssText='font-size:0.65rem;font-weight:800;text-transform:uppercase;letter-spacing:0.1em;color:var(--muted);margin:12px 0 8px';
    lbl.textContent=sec.label; md.appendChild(lbl);
    sec.items.forEach(function(p){
      var card=document.createElement('div');
      card.style.cssText='background:var(--card);border:2px solid var(--border);border-radius:12px;padding:12px 14px;cursor:pointer;touch-action:manipulation;margin-bottom:8px';
      card.innerHTML='<div style="font-weight:700;font-size:0.9rem;color:var(--text)">'+p.name+'</div>'
        +'<div style="font-size:0.72rem;color:var(--muted);margin-top:2px">'+p.exercises.length+' Übungen</div>';
      card.addEventListener('click', function(){
        closeModal('mo-today-plan');
        window._todayExOverride=null;
        startWorkoutDirect(p.id);
      });
      md.appendChild(card);
    });
  });
  var cancel=document.createElement('button');
  cancel.className='bc'; cancel.style.width='100%';
  cancel.textContent='Abbrechen';
  cancel.addEventListener('click', function(){closeModal('mo-today-plan');});
  md.appendChild(cancel); el.appendChild(md);
  document.body.appendChild(el);
}

// ── Exercise Swap Today ───────────────────────────────────────
function todaySwapEx(exName) {
  var nbw = getNextBestWorkout();
  if (!nbw||!nbw.plan) return;
  var planId = String(nbw.nextPlanId||nbw.planId||'');
  if (!planId) return;
  var all = [...PRESETS,...PLANS];
  var plan = all.find(function(p){return String(p.id)===planId;});
  if (!plan) return;
  if (!window._todayExOverride||window._todayExOverride.pid!==planId) {
    window._todayExOverride = {
      pid: planId,
      exercises: plan.exercises.map(function(e){
        return {name:e.name,sets:e.sets||3,reps:e.reps||''};
      })
    };
  }
  openPicker(function(names){
    if (!names.length) return;
    var exs = window._todayExOverride.exercises;
    var found = false;
    for (var i=0;i<exs.length;i++){
      if (exs[i].name===exName){exs[i].name=names[0];found=true;break;}
    }
    if (!found) exs.push({name:names[0],sets:3,reps:''});
    safeRenderToday();
  });
}

// ── Rename Workout ────────────────────────────────────────────
function renameWorkout(wid) {
  var wk = WKS.find(function(w){return w.id==wid;});
  if (!wk) return;
  var newName = prompt('Training umbenennen:', wk.name);
  if (newName&&newName.trim()&&newName.trim()!==wk.name) {
    wk.name=newName.trim(); sv();
    try{safeRenderToday();}catch(e){}
    try{renderHistory();}catch(e){}
    showToast('✓ Umbenannt: '+wk.name);
  }
}

// ── Auto-Advance after last set ───────────────────────────────
function cancelAutoAdvance() {
  if (window._autoAdvanceTimer) {
    clearTimeout(window._autoAdvanceTimer);
    window._autoAdvanceTimer = null;
  }
}

window.onerror=function(msg,src,line){
  var el=document.getElementById("app-loading");
  if(el)el.innerHTML='<div style="padding:32px;text-align:center;color:var(--text)"><div style="font-size:2.5rem;margin-bottom:12px">⚠️</div><div style="font-weight:700;font-size:1rem;margin-bottom:6px">App konnte nicht laden</div><button onclick="location.reload()" style="background:var(--accent);border:none;border-radius:10px;color:#fff;font-size:0.9rem;font-weight:700;padding:12px 24px;cursor:pointer">Neu laden</button></div>';
  try{var log=JSON.parse(localStorage.getItem("tl_errors")||"[]");log.push({ts:new Date().toISOString(),msg:String(msg).slice(0,200),src:String(src||"").split("/").pop()+":"+line});if(log.length>50)log=log.slice(-50);localStorage.setItem("tl_errors",JSON.stringify(log));}catch(e){}
  return false;
};
window.addEventListener("unhandledrejection",function(ev){try{var log=JSON.parse(localStorage.getItem("tl_errors")||"[]");log.push({ts:new Date().toISOString(),msg:"Promise: "+(ev.reason&&ev.reason.message||String(ev.reason)).slice(0,200),src:"promise"});localStorage.setItem("tl_errors",JSON.stringify(log));}catch(e){}});
document.body.style.display="";
(function(){["tl_wks","tl_plans","tl_sched","tl_custom_ex","tl_lw","tl_lr","tl_photos","tl_bw","tl_coach","tl_gym"].forEach(function(k){try{JSON.parse(localStorage.getItem(k)||"null");}catch(e){localStorage.removeItem(k);}});})();




