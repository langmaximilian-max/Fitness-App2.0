// ════════════════════════════════════════════════════════════
// USER LEVEL DETECTION
// ════════════════════════════════════════════════════════════
function getUserLevel(){
  const finished = WKS.filter(w=>w.finished).length;
  if(finished < 12)  return 'beginner';
  if(finished < 60)  return 'intermediate';
  return 'advanced';
}

function getLevelModifiers(level){
  if(level === 'beginner') return {
    consecFailsThreshold: 4,
    deloadPct: 0.05,
    plateauSessions: 3,
    microStepMax: 2.5,
    forgiveness: true
  };
  if(level === 'advanced') return {
    consecFailsThreshold: 2,
    deloadPct: 0.10,
    plateauSessions: 2,
    microStepMax: 5,
    forgiveness: false
  };
  return { // intermediate
    consecFailsThreshold: 3,
    deloadPct: 0.075,
    plateauSessions: 2,
    microStepMax: 5,
    forgiveness: false
  };
}

// ════════════════════════════════════════════════════════════
// WEEKLY VOLUME LOAD
// ════════════════════════════════════════════════════════════
function getWeeklyVolumeLoad(weeksBack){
  const now = new Date();
  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - (now.getDay()||7) + 1 - (weeksBack*7));
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 7);
  const ws = weekStart.toISOString().split('T')[0];
  const we = weekEnd.toISOString().split('T')[0];
  return WKS.filter(w=>w.finished && w.date>=ws && w.date<we)
    .reduce((sum,w)=>sum + w.exercises.reduce((s,e)=>
      // FIX: only count completed sets
      s + e.sets.filter(st=>st.done && isWorkingSet(st)).reduce((ss,st)=>ss + (parseFloat(st.kg)||0)*(parseInt(st.reps)||0),0)
    ,0),0);
}

function getSystemicFatigueStatus(){
  const thisWeek = getWeeklyVolumeLoad(0);
  const avg4w = [1,2,3,4].reduce((s,i)=>s+getWeeklyVolumeLoad(i),0)/4;
  if(!avg4w) return {status:'normal', ratio:1, thisWeek, avg4w};
  const ratio = thisWeek/avg4w;
  let status = 'normal';
  if(ratio > 1.2) status = 'high';
  if(ratio > 1.4) status = 'very_high';

  // Check 3+ consecutive weeks above 115%
  const highWeeks = avg4w>0 ? [1,2,3].filter(i=>getWeeklyVolumeLoad(i)/avg4w>1.15).length : 0;
  if(highWeeks>=3) status = 'overreaching';

  return {status, ratio:Math.round(ratio*100)/100, thisWeek, avg4w, highWeeks};
}

// ════════════════════════════════════════════════════════════
// GAP DETECTION
// ════════════════════════════════════════════════════════════
function getDaysSinceLastSession(exName){
  const hist = getHistory(exName, 2); // get 2 to skip today if training now
  if(!hist.length) return null;
  const today = new Date().toISOString().split('T')[0];
  // Skip today's session — compare against last PREVIOUS session
  const prev = hist.find(h=>h.date < today) || hist[0];
  if(prev.date === today) return 0; // training today, no gap
  const last = new Date(prev.date+'T12:00:00');
  const now  = new Date();
  return Math.floor((now-last)/(1000*60*60*24));
}

// ════════════════════════════════════════════════════════════
// REP QUALITY SCORE (for Stats tab)
// ════════════════════════════════════════════════════════════
function getRepQualityHistory(exName, sessions=8){
  const hist = getHistory(exName, sessions);
  const prof = getActiveProfile();
  const tMax = prof.tMax;
  return hist.map(h=>({
    date: h.date,
    quality: Math.min(1, h.avgReps / tMax),
    avgReps: h.avgReps,
    kg: h.topSet ? h.topSet.kg : 0
  })).reverse();
}

function getProfileForPlan(planId){ return getActiveProfile(); }
function getGymEq(){ return GYM_PROFILE.eq || ['LH','KH','KA','MA','KG']; }

function isExAvailable(exName){
  const ex = getAllExercises().find(e=>e.n===exName);
  if(!ex) return true; // custom exercise — always available
  return getGymEq().includes(ex.eq);
}

function getGymFallback(exName){
  const ex = getAllExercises().find(e=>e.n===exName);
  if(!ex) return null;
  const available = getGymEq();
  return getAllExercises().find(e=>
    e.m === ex.m &&
    e.n !== exName &&
    available.includes(e.eq) &&
    e.type === ex.type
  ) || getAllExercises().find(e=>
    e.m === ex.m && e.n !== exName && available.includes(e.eq)
  ) || null;
}

function setGymProfile(profileId){
  const profile = GYM_PROFILES[profileId];
  if(!profile) return;
  GYM_PROFILE = { profileId, eq: [...profile.eq] };
  sgym();
  renderGymModal();
  updateGymLabel();
  showToast(profile.icon + ' ' + profile.name + ' gesetzt');
}

function toggleGymEq(eq){
  const idx = GYM_PROFILE.eq.indexOf(eq);
  if(idx >= 0) GYM_PROFILE.eq.splice(idx, 1);
  else GYM_PROFILE.eq.push(eq);
  // Mark as custom only if it differs from the current preset
  const preset = GYM_PROFILES[GYM_PROFILE.profileId];
  if(preset){
    const presetEq = [...preset.eq].sort().join(',');
    const currentEq = [...GYM_PROFILE.eq].sort().join(',');
    if(presetEq !== currentEq) GYM_PROFILE.profileId = 'custom';
  }
  sgym();
  renderGymModal();
}

function openGymModal(){
  document.getElementById('mo-gym').classList.add('open');
  renderGymModal();
}

function renderGymModal(){
  const el = document.getElementById('gym-modal-content');
  if(!el) return;
  const active = GYM_PROFILE.eq;
  const pid = GYM_PROFILE.profileId;

  const EQ_GROUPS = [
    { label:'Freie Gewichte', items:[
      {eq:'LH', icon:'🏋️', name:'Langhantel'},
      {eq:'KH', icon:'💪', name:'Kurzhantel'},
      {eq:'KG', icon:'🤸', name:'Körpergewicht'},
    ]},
    { label:'Maschinen & Kabel', items:[
      {eq:'MA', icon:'⚙️', name:'Maschine'},
      {eq:'KA', icon:'🔗', name:'Kabel'},
      {eq:'SM', icon:'🔩', name:'Smith Maschine'},
    ]},
  ];

  el.innerHTML = `
    <div style="background:var(--surface);border-radius:10px;padding:10px 12px;margin-bottom:14px;font-size:var(--text-small);color:var(--text2);border-left:3px solid var(--accent)">
      💡 Diese Auswahl beeinflusst deine Übungsvorschläge im Plan-Generator und beim Ersetzen von Übungen.
    </div>

    <div style="font-size:var(--text-caption);font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:var(--muted);margin-bottom:8px">Gym-Typ</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:16px">
      ${Object.values(GYM_PROFILES).map(p=>`
        <div onclick="setGymProfile('${p.id}')" style="
          background:${p.id===pid?'var(--accent-bg)':'var(--surface)'};
          border:1.5px solid ${p.id===pid?'var(--accent)':'var(--border)'};
          border-radius:12px;padding:10px 12px;cursor:pointer;transition:all 0.15s">
          <div style="font-size:var(--text-body);margin-bottom:3px">${p.icon}</div>
          <div style="font-size:var(--text-small);font-weight:700;color:${p.id===pid?'var(--accent)':'var(--text)'}">${p.name}</div>
          <div style="font-size:var(--text-micro);color:var(--muted);margin-top:2px">${p.desc}</div>
          <div style="margin-top:5px;display:flex;flex-wrap:wrap;gap:3px">
            ${p.eq.map(e=>`<span style="background:var(--card2);border-radius:4px;font-size:var(--text-micro);padding:1px 5px;color:var(--muted)">${EQ_LABELS[e]||e}</span>`).join('')}
          </div>
        </div>`).join('')}
    </div>

    <div style="font-size:var(--text-caption);font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:var(--muted);margin-bottom:8px">
      Equipment anpassen
      ${pid!=='custom'?'<span style="font-size:var(--text-micro);font-weight:400;color:var(--muted);margin-left:6px">(optional)</span>':''}
    </div>

    ${EQ_GROUPS.map(g=>`
      <div style="margin-bottom:12px">
        <div style="font-size:var(--text-caption);font-weight:600;color:var(--muted);margin-bottom:6px">${g.label}</div>
        <div style="display:flex;flex-direction:column;gap:5px">
          ${g.items.map(item=>`
            <div onclick="toggleGymEq('${item.eq}')" style="
              display:flex;align-items:center;justify-content:space-between;
              background:${active.includes(item.eq)?'var(--accent-bg)':'var(--surface)'};
              border:1.5px solid ${active.includes(item.eq)?'var(--accent)':'var(--border)'};
              border-radius:10px;padding:10px 14px;cursor:pointer;transition:all 0.15s">
              <div style="display:flex;align-items:center;gap:8px">
                <span style="font-size:var(--text-body)">${item.icon}</span>
                <span style="font-size:var(--text-body);font-weight:600;color:${active.includes(item.eq)?'var(--accent)':'var(--text2)'}">${item.name}</span>
              </div>
              <div style="width:22px;height:22px;border-radius:50%;border:2px solid ${active.includes(item.eq)?'var(--accent)':'var(--border)'};background:${active.includes(item.eq)?'var(--accent)':'transparent'};display:flex;align-items:center;justify-content:center;font-size:var(--text-caption);color:#fff;transition:all 0.15s">
                ${active.includes(item.eq)?'✓':''}
              </div>
            </div>`).join('')}
        </div>
      </div>`).join('')}
  `;
}


let CUSTOM_EX = (function(){try{return JSON.parse(localStorage.getItem('tl_custom_ex')||'[]');}catch(e){localStorage.removeItem('tl_custom_ex');return [];}})();
const scx = () => localStorage.setItem('tl_custom_ex', JSON.stringify(CUSTOM_EX));
function getAllExercises(){ return [...EX_DB, ...CUSTOM_EX].filter(function(e){return e&&e.n;}); }
function getExType(n){ const e=getAllExercises().find(x=>x.n===n); return e&&e.exType||'reps_weight'; }
let PLANS= (function(){try{return JSON.parse(localStorage.getItem('tl_plans')||'[]');}catch(e){localStorage.removeItem('tl_plans');return [];}})();
let ACTIVE_PROFILE = localStorage.getItem('tl_profile')||'hypertrophy';
const sap = () => localStorage.setItem('tl_profile', ACTIVE_PROFILE);
function getActiveProfile(){
  // Re-read from localStorage each time to ensure freshness
  const stored = localStorage.getItem('tl_profile');
  if(stored && stored !== ACTIVE_PROFILE) ACTIVE_PROFILE = stored;
  return TRAINING_PROFILES[ACTIVE_PROFILE]||TRAINING_PROFILES.hypertrophy;
}
let SCHEDULED = (function(){try{return JSON.parse(localStorage.getItem('tl_sched')||'[]');}catch(e){localStorage.removeItem('tl_sched');return [];}})();
const ss = () => localStorage.setItem('tl_sched', JSON.stringify(SCHEDULED));
// Migration: ensure all plans have isActive field
PLANS.forEach(p=>{ if(p.isActive===undefined) p.isActive=false; });
let LW   = (function(){try{return JSON.parse(localStorage.getItem('tl_lw')||'{}');}catch(e){localStorage.removeItem('tl_lw');return {};}})();   // last weights
let LR   = (function(){try{return JSON.parse(localStorage.getItem('tl_lr')||'{}');}catch(e){localStorage.removeItem('tl_lr');return {};}})();   // last reps
let PHOTOS=(function(){try{return JSON.parse(localStorage.getItem('tl_photos')||'[]');}catch(e){localStorage.removeItem('tl_photos');return [];}})();
let BW=(function(){try{return JSON.parse(localStorage.getItem('tl_bw')||'[]');}catch(e){localStorage.removeItem('tl_bw');return [];}})(); // [{date,kg}]
const sbw=()=>localStorage.setItem('tl_bw',JSON.stringify(BW));

var _svTimer=null;var sv=function(){clearTimeout(_svTimer);_svTimer=setTimeout(function(){try{localStorage.setItem('tl_wks',JSON.stringify(WKS));}catch(e){}try{localStorage.setItem('tl_plans',JSON.stringify(PLANS));}catch(e){}if(typeof _ghInvalidate==='function')_ghInvalidate();},350);};
function getActivePlan(){ return PLANS.find(p=>p.isActive) || null; }

function adoptPreset(pid){
  var preset=PRESETS.find(function(p){return p.id==pid;});
  if(!preset) return;
  var newId="plan-"+Date.now();
  var copy=Object.assign({},preset,{
    id:newId, name:preset.name, isActive:false,
    exercises:preset.exercises.map(function(e){return Object.assign({},e,{id:Date.now()+Math.random()});})
  });
  PLANS.unshift(copy); sv(); renderPlans();
  setTimeout(function(){
    var el=document.getElementById("plan-card-"+newId);
    if(el){
      el.scrollIntoView({behavior:"smooth",block:"center"});
      el.style.transition="box-shadow 0.3s";
      el.style.boxShadow="0 0 0 2px #FF5A00";
      setTimeout(function(){el.style.boxShadow="";},1800);
    }
  },100);
  showToast("Kopiert — jetzt bearbeiten");
}
function showToast(msg){
  let t=document.getElementById('app-toast');
  if(!t){
    t=document.createElement('div');
    t.id='app-toast';
    t.style.cssText='position:fixed;top:72px;left:16px;right:16px;transform:none;background:var(--card2);border:1px solid var(--border2);color:var(--text);font-size:var(--text-body);font-weight:600;padding:10px 18px;border-radius:12px;z-index:999;opacity:0;transition:opacity 0.2s;pointer-events:none;white-space:nowrap';
    document.body.appendChild(t);
  }
  t.textContent=msg;
  t.style.opacity='1';
  clearTimeout(t._timer);
  t._timer=setTimeout(()=>t.style.opacity='0', 2200);
}
var _smTimer=null;var sm=function(){clearTimeout(_smTimer);_smTimer=setTimeout(function(){try{localStorage.setItem('tl_lw',JSON.stringify(LW));}catch(e){}try{localStorage.setItem('tl_lr',JSON.stringify(LR));}catch(e){}},350);};
const sp=()=>localStorage.setItem('tl_photos',JSON.stringify(PHOTOS));

let wCI=null, vCI=null;

// ── NAV ───────────────────────────────────────────────────────────────────────

// ── URL reset handler ─────────────────────────────────────────
(function(){
  var p = new URLSearchParams(window.location.search);
  if(p.get('reset') === '1') {
    try {
      // Clean corrupt workouts
      WKS = WKS.filter(function(w){
        return w && w.exercises && Array.isArray(w.exercises);
      });
      WKS.forEach(function(w){
        w.exercises = (w.exercises||[]).filter(function(e){ return e && e.name; });
        w.exercises.forEach(function(e){ if(!Array.isArray(e.sets)) e.sets = []; });
      });
      localStorage.setItem('tl_wks', JSON.stringify(WKS));
      window.history.replaceState({}, '', window.location.pathname);
      console.log('Reset complete');
    } catch(err) {
      localStorage.removeItem('tl_wks');
      window.history.replaceState({}, '', window.location.pathname);
    }
  }
  if(p.get('nuke') === '1') {
    localStorage.clear();
    window.history.replaceState({}, '', window.location.pathname);
  }
})();

function switchTab(t){
  ['log','plans','stats','cal'].forEach(x=>{
    const pg=document.getElementById('page-'+x);
    const nb=document.getElementById('nav-'+x);
    if(pg) pg.classList.toggle('active',x===t);
    if(nb) nb.classList.toggle('active',x===t);
  });
  if(t==='stats') renderStats();
  if(t==='plans') renderPlans();
  if(t!=='log'){ document.body.classList.remove('workout-active'); }
  if(t==='cal'){ calCursor=new Date(); renderCal(); }
  if(t==='log'){ setTimeout(()=>renderToday(), 0); }
  if(typeof updateMiniWorkoutBar==='function') setTimeout(updateMiniWorkoutBar, 30);
}
function closeModal(id){
  var _cm=document.getElementById(id);
  if(_cm) _cm.classList.remove('open');
  // Restore rest overlay if timer still running
  if(id==='mo-picker'){
    var ro=document.getElementById('rest-overlay');
    if(ro && typeof _restEndTime!=='undefined' && _restEndTime>Date.now())
      ro.style.display='flex';
  }
}

// ── PROGRESSION ENGINE ────────────────────────────────────────────────────────
// Gets last N kg/reps per exercise from workout history
var _ghCache={};var _ghCacheKey=-1;function _ghInvalidate(){_ghCache={};_ghCacheKey=WKS.length;}
function getHistory(exName,sessions=5){if(WKS.length!==_ghCacheKey)_ghInvalidate();var ck=exName+'_'+sessions;if(_ghCache[ck])return _ghCache[ck];var r=_getHistoryRaw(exName,sessions);_ghCache[ck]=r;return r;}
function _getHistoryRaw(exName, sessions=8){
  const hist=[];
  for(const w of WKS){
    // Exclude Deload sessions from normal working-weight history / progression
    if(w.isDeload || w.mesoPhase === 'DELOAD') continue;
    // Only include finished workouts (or today's active one)
    const today=new Date().toISOString().split('T')[0];
    if(!w.finished && w.date!==today) continue;
    const ex=w.exercises.find(e=>e.name===exName);
    if(!ex) continue;
    // FIX: only count sets that were actually completed
    const rawSets=ex.sets.map(s=>({
      kg:parseFloat(s.kg)||0,
      reps:parseInt(s.reps)||0,
      rir:s.rir!=null&&s.rir!==''?parseInt(s.rir):null,
      done:!!s.done,
      type:getSetType(s)
    }));
    // validSets = completed WORKING sets (exclude Warm-up 'W') with real values
    const validSets=rawSets.filter(s=>s.done && s.type!=='W' && s.kg>0 && s.reps>0);
    if(!validSets.length) continue;
    // FIX: topSet = best by e1RM (kg*reps), not just heaviest kg
    const e1rm=s=>calcE1RM(s.kg,s.reps); // Brzycki≤10, Epley≤20
    const topSet=validSets.reduce((b,s)=>e1rm(s)>e1rm(b)?s:b, validSets[0]);
    const avgKg  =Math.round(validSets.reduce((a,s)=>a+s.kg,  0)/validSets.length*10)/10;
    const avgReps=Math.round(validSets.reduce((a,s)=>a+s.reps,0)/validSets.length*10)/10;
    const minReps=Math.min(...validSets.map(s=>s.reps));
    // FIX: totalVol only from completed sets
    const totalVol=validSets.reduce((a,s)=>a+s.kg*s.reps,0);
    const bestE1RM = calcE1RM(topSet.kg, topSet.reps);
    hist.push({date:w.date,
      sets:validSets, kgs:validSets.map(s=>s.kg), rps:validSets.map(s=>s.reps),
      topSet, avgKg, avgReps, minReps, totalVol, numSets:validSets.length,
      e1rm: Math.round(bestE1RM*10)/10,
      wkName: w.name});
    if(hist.length>=sessions) break;
  }
  return hist;
}

function calcDecision(exName, numSets, profileId){
  const prof    = TRAINING_PROFILES[profileId]||TRAINING_PROFILES.hypertrophy;
  const tMin    = prof.tMin;
  const tMax    = prof.tMax;
  const hist    = getHistory(exName, 6);

  // ── Context modifiers ─────────────────────────────────────
  const level   = getUserLevel();
  const lm      = getLevelModifiers(level);
  const em      = getExerciseModifiers(exName);
  const daysSince = getDaysSinceLastSession(exName);
  const isReturn  = daysSince !== null && daysSince >= 7 && daysSince > 0;

  // Effective thresholds (compound/isolation × level)
  const failBuffer      = em.failBuffer + (lm.forgiveness ? 1 : 0);
  const effectiveDeload = Math.max(em.deloadPct, lm.deloadPct);
  const platSessions    = Math.min(em.plateauSessions, lm.plateauSessions + (lm.forgiveness?1:0));
  const consecThresh    = lm.consecFailsThreshold;

  function microStep(kg){
    const maxStep = Math.min(em.microStepMax, lm.microStepMax);
    if(kg > 100) return Math.min(maxStep, level==='advanced'?1.25:2.5);
    return 2.5;
  }
  function nextKg(kg){ return Math.round((kg+microStep(kg))*4)/4; }
  function deloadKg(kg, pct){ return Math.round(kg*(1-pct)*4)/4; }

  // ── No history ────────────────────────────────────────────
  if(!hist.length) return {
    action:'new', kg:null,
    label:'Erstes Mal — starte leicht',
    color:'b',
    pills:[{l:'Ziel: '+tMin+'–'+tMax+' Wdh',t:'a'},{l:'Technik zuerst',t:'b'}],
    status:null,
    reason:'Erste Session. Starte leicht und lerne die Bewegung kennen.',
    confidence:'neutral', suggestedReps:tMax, deltaKg:null, deltaReps:null,
    level, isCompound:em.compound
  };

  // ── After long gap — reset expectations ──────────────────
  if(isReturn){
    const last = hist[0];
    return {
      action:'hold', kg:last.topSet ? last.topSet.kg : 0,
      label:'Willkommen zurück',
      color:'b',
      pills:[{l:daysSince+'d Pause',t:'a'},{l:'Kein Druck',t:'b'}],
      status:{c:'b', tx:'⏸ '+daysSince+' Tage Pause. Starte bei gewohntem Gewicht — kein Druck.'},
      reason:daysSince+' Tage seit letzter Einheit. Erste Session zurück — Körper braucht Zeit zum Reinkommen.',
      confidence:'neutral', suggestedReps:Math.round((tMin+tMax)/2), deltaKg:0, deltaReps:null,
      level, isCompound:em.compound
    };
  }

  // ── Extract session data ───────────────────────────────────
  const sessions = hist.slice(0,4).map(h=>({
    kg:      h.topSet ? h.topSet.kg : 0   || 0,
    reps:    h.topSet ? h.topSet.reps : 0 || 0,
    avgReps: h.avgReps     || 0,
    minReps: h.minReps     || 0,
    vol:     h.totalVol    || 0,
    date:    h.date
  }));

  const cur  = sessions[0];
  const prev = sessions[1] || null;
  const prev2= sessions[2] || null;
  const prev3= sessions[3] || null;

  // ── Trend analysis ────────────────────────────────────────
  const repsTrend  = prev  ? cur.avgReps - prev.avgReps  : 0;
  const repsTrend2 = prev2 ? (prev.avgReps - prev2.avgReps) : 0;
  const consistentRepsGrowth   = repsTrend > 0  && repsTrend2 >= -0.5;
  const consistentRepsDecline  = repsTrend < -0.5 && repsTrend2 < -0.5;

  // ── Consecutive fails (with buffer) ───────────────────────
  let consecFails = 0;
  for(const s of sessions){
    if(s.minReps > 0 && s.minReps < Math.max(1, tMin - failBuffer)) consecFails++;
    else break;
  }

  // ── Plateau detection ─────────────────────────────────────
  const sameKg = (a,b)=> a && b && a.kg === b.kg;
  const kgStable2 = sameKg(cur, prev);
  const kgStable3 = sameKg(cur, prev) && sameKg(prev, prev2);
  const repsNotGrowing = Math.abs(repsTrend) <= 0.5;
  const plateau = platSessions <= 2
    ? (kgStable2 && repsNotGrowing)
    : (kgStable3 && repsNotGrowing);

  // ── Fatigue ───────────────────────────────────────────────
  const fatigue = (consecFails >= consecThresh) ||
                  (consistentRepsDecline && consecFails >= Math.max(1, consecThresh-2));

  // ── Performance gates ─────────────────────────────────────
  const allSetsAboveMax = cur.minReps >= tMax && cur.avgReps >= tMax;
  const topSetAboveMax  = cur.reps >= tMax;
  const allSetsInRange  = cur.minReps >= tMin && cur.avgReps >= tMin;
  const anySetsBelow    = cur.minReps > 0 && cur.minReps < tMin;

  // ── Isolation: prefer rep increase over weight jump ───────
  // For isolation exercises, require allSetsAboveMax (not just topSet)
  const readyToIncrease = em.compound
    ? (allSetsAboveMax || (topSetAboveMax && prev && prev.reps>=tMax) ||
       (topSetAboveMax && consistentRepsGrowth && cur.reps>=(tMax-1)))
    : (allSetsAboveMax && prev && prev.avgReps>=(tMax-1)); // isolation: stricter

  // ══════════════════════════════════════════════════════════
  // DECISION TREE
  // ══════════════════════════════════════════════════════════

  // 1. DELOAD
  if(fatigue){
    const dl = deloadKg(cur.kg, effectiveDeload);
    const deltaKg = Math.round((dl-cur.kg)*10)/10;
    const pctLabel = Math.round(effectiveDeload*100)+'%';
    const reason = consecFails>=consecThresh
      ? consecFails+' Einheiten in Folge unter Ziel. Kurze Erholung ('+pctLabel+') → dann stärker zurück.'
      : 'Leistungsabfall über mehrere Einheiten erkannt. Kurz zurückschalten.';
    return{action:'deload', kg:dl,
      label:'Deload → '+dl+' kg',
      color:'r',
      pills:[{l:'↓ '+pctLabel,t:'r'},{l:consecFails+'× unter Ziel',t:'r'}],
      status:{c:'d', tx:'⚠️ '+reason},
      reason, confidence:'sicher',
      suggestedReps:tMax, deltaKg, deltaReps:null,
      level, isCompound:em.compound};
  }

  // 2. INCREASE WEIGHT
  if(readyToIncrease && !plateau){
    const next = nextKg(cur.kg);
    const deltaKg = Math.round((next-cur.kg)*10)/10;
    const deltaReps = prev ? Math.round((cur.avgReps-prev.avgReps)*10)/10 : null;
    const conf = (prev && prev.reps>=tMax) ? 'sicher' : 'vorsichtig';
    const who = em.compound ? '' : ' (Isolation)';
    const reason = conf==='sicher'
      ? cur.reps+' Wdh'+who+' — Zielzone 2 Einheiten erreicht. +'+deltaKg+' kg.'
      : cur.reps+' Wdh'+who+' — Zielzone erreicht. Teste +'+deltaKg+' kg.';
    return{action:'increase', kg:next,
      label:'Steigern → '+next+' kg',
      color:'g',
      pills:[{l:'↑ '+cur.kg+'→'+next+' kg',t:'g'},{l:level,t:'a'}],
      status:{c:'r', tx:'✅ '+reason},
      reason, confidence:conf,
      suggestedReps:tMin, deltaKg, deltaReps,
      level, isCompound:em.compound};
  }

  // 3. PLATEAU BREAK
  if(plateau){
    const next = nextKg(cur.kg);
    const deltaKg = Math.round((next-cur.kg)*10)/10;
    const sessions_n = kgStable3 ? 3 : 2;
    // For isolation: suggest +1 rep first instead of weight jump
    if(!em.compound && cur.reps < tMax-1){
      return{action:'hold', kg:cur.kg,
        label:'Plateau — mehr Wdh',
        color:'y',
        pills:[{l:'Plateau erkannt',t:'w'},{l:'+1 Wdh versuchen',t:'a'}],
        status:{c:'o', tx:'📊 '+sessions_n+' Einheiten ohne Fortschritt. Versuche +1 Wdh vor Gewichtserhöhung.'},
        reason:sessions_n+' Einheiten bei '+cur.kg+' kg. Bei Isolation: erst Wdh erhöhen, dann Gewicht.',
        confidence:'vorsichtig',
        suggestedReps:Math.min(cur.reps+1,tMax), deltaKg:0, deltaReps:null,
        level, isCompound:em.compound};
    }
    const reason = sessions_n+' Einheiten bei '+cur.kg+' kg ohne Steigerung. Teste +'+deltaKg+' kg.';
    return{action:'plateau', kg:next,
      label:'Plateau → teste '+next+' kg',
      color:'y',
      pills:[{l:'Plateau: '+sessions_n+'×',t:'w'},{l:'Versuch: '+next+' kg',t:'w'}],
      status:{c:'o', tx:'📊 '+reason},
      reason, confidence:'vorsichtig',
      suggestedReps:tMin, deltaKg, deltaReps:null,
      level, isCompound:em.compound};
  }

  // 4. INCREASE REPS
  if(allSetsInRange && consistentRepsGrowth){
    const sugReps = Math.min(cur.reps+1, tMax);
    const deltaReps = prev ? Math.round((cur.avgReps-prev.avgReps)*10)/10 : null;
    const toGo = tMax - Math.round(cur.avgReps);
    const reason = 'Ø '+cur.avgReps+' Wdh — Fortschritt erkennbar'+(deltaReps&&deltaReps>0?' (+'+deltaReps+')':'')+'. Ziel: '+sugReps+' Wdh. Noch '+toGo+' bis Gewichtssteigerung.';
    return{action:'hold', kg:cur.kg,
      label:'Weiter bei '+cur.kg+' kg',
      color:'y',
      pills:[{l:cur.kg+' kg',t:'w'},{l:'→ '+sugReps+' Wdh',t:'a'}],
      status:{c:'o', tx:'🔥 '+reason},
      reason, confidence:'sicher',
      suggestedReps:sugReps, deltaKg:0, deltaReps,
      level, isCompound:em.compound};
  }

  // 5. HOLD — stable in range
  if(allSetsInRange){
    const toGo = tMax - Math.round(cur.avgReps);
    const sugReps = Math.min(cur.reps+1, tMax);
    const reason = 'Ø '+cur.avgReps+' Wdh — solide im Zielbereich. Noch '+toGo+' Wdh bis zur Gewichtssteigerung.';
    return{action:'hold', kg:cur.kg,
      label:'Halten bei '+cur.kg+' kg',
      color:'b',
      pills:[{l:cur.kg+' kg',t:'b'},{l:toGo+' Wdh bis Steigerung',t:'a'}],
      status:{c:'b', tx:'💪 '+reason},
      reason, confidence:'sicher',
      suggestedReps:sugReps, deltaKg:0,
      deltaReps:prev?Math.round((cur.avgReps-prev.avgReps)*10)/10:null,
      level, isCompound:em.compound};
  }

  // 6. WARN — first fail
  if(anySetsBelow && consecFails < 2){
    const reason = 'Ein Satz unter '+tMin+' Wdh. Fokus auf Technik — bei Wiederholung → Gewicht anpassen.';
    return{action:'warn', kg:cur.kg,
      label:'Achtung bei '+cur.kg+' kg',
      color:'y',
      pills:[{l:cur.kg+' kg',t:'w'},{l:'1. Warnung',t:'w'}],
      status:{c:'o', tx:'⚠️ '+reason},
      reason, confidence:'vorsichtig',
      suggestedReps:tMin, deltaKg:0, deltaReps:null,
      level, isCompound:em.compound};
  }

  // ── Deload override ─────────────────────────────────────
  // Applied AFTER all decisions — reduces kg during deload week

  // 7. FALLBACK
  return{action:'hold', kg:cur.kg,
    label:'Halten bei '+cur.kg+' kg',
    color:'b',
    pills:[{l:cur.kg+' kg',t:'b'},{l:tMin+'–'+tMax+' Wdh',t:'a'}],
    status:{c:'b', tx:'💪 Stabile Leistung. Fokus auf saubere Ausführung.'},
    reason:'Stabile Leistung. Fokus auf Ausführungsqualität im Zielbereich '+tMin+'–'+tMax+' Wdh.',
    confidence:'neutral',
    suggestedReps:Math.min(cur.reps+1,tMax), deltaKg:0, deltaReps:null,
    level, isCompound:em.compound};
}


function getRec(name, numSets, profileId) {
  var rec = calcDecision(name, numSets, profileId||ACTIVE_PROFILE||'hypertrophy');
  try {
    // Active, non-completed Mesocycle block takes priority over generic adaptive/calendar deload
    var mesoCtx = (typeof getActiveMesoContext === 'function') ? getActiveMesoContext() : null;
    if (mesoCtx) {
      var rirLbl = (typeof formatMesoRirLabel === 'function') ? formatMesoRirLabel(mesoCtx.targetRIR) : mesoCtx.targetRIR;
      var planRef = mesoCtx.block.name + ' · W' + mesoCtx.weekNum + '/' + mesoCtx.totalWeeks + ' · ' + (mesoCtx.isDeload ? 'Deload' : mesoCtx.phase) + ' · Ziel ' + rirLbl;

      if (mesoCtx.isDeload) {
        // Best-practice Coach-strip Deload suggestion (~80% / -20%) referencing the active meso plan
        var baseKg = (rec && rec.kg > 0) ? rec.kg : 0;
        if (!baseKg && typeof LW !== 'undefined' && Array.isArray(LW[name])) {
          var lwNums = LW[name].map(function(v){ return parseFloat(v) || 0; }).filter(function(v){ return v > 0; });
          if (lwNums.length) baseKg = Math.max.apply(null, lwNums);
        }
        if (baseKg > 0) {
          var dlKg = (typeof calcMesoDeloadKg === 'function') ? calcMesoDeloadKg(baseKg) : Math.round(baseKg * 0.80 * 4) / 4;
          var dlDelta = Math.round((dlKg - baseKg) * 10) / 10;
          rec = Object.assign({}, rec, {
            kg: dlKg,
            baseKg: baseKg,
            deltaKg: dlDelta,
            suggestedReps: null,
            action: 'deload',
            color: 'b',
            label: 'Deload → ' + dlKg + ' kg (−20 %)',
            status: { c: 'b', tx: '🔄 Meso-Deload (' + planRef + '): Vorschlag ' + dlKg + ' kg (−20 %).' },
            reason: 'Meso-Plan „' + mesoCtx.block.name + '“ (W' + mesoCtx.weekNum + '/' + mesoCtx.totalWeeks + ' · Deload): ~80 % von ' + baseKg + ' kg → ' + dlKg + ' kg bei ' + rirLbl + '.',
            mesoPlanRef: planRef,
            mesoPhase: 'DELOAD',
            mesoTargetRIR: rirLbl,
            mesoIsDeload: true
          });
        } else {
          rec = Object.assign({}, rec, {
            mesoPlanRef: planRef,
            mesoPhase: 'DELOAD',
            mesoTargetRIR: rirLbl,
            mesoIsDeload: true
          });
        }
        return rec;
      }

      if (mesoCtx.phase === 'MEV') {
        // Intro week (~3 RIR): conservative — favor holding weight & clean technique over weight jumps
        if ((rec.action === 'increase' || rec.action === 'plateau') && rec.kg > 0) {
          var holdKg = (rec.deltaKg && rec.deltaKg > 0) ? Math.round((rec.kg - rec.deltaKg) * 4) / 4 : rec.kg;
          rec = Object.assign({}, rec, {
            action: 'hold',
            kg: holdKg,
            deltaKg: 0,
            color: 'b',
            label: 'Einstieg halten · ' + holdKg + ' kg',
            status: { c: 'b', tx: '🎯 MEV-Einstieg (' + planRef + '): Gewicht bei ' + holdKg + ' kg halten, Fokus auf saubere Technik.' },
            reason: 'MEV-Einstiegswoche (' + rirLbl + '): Gewicht bei ' + holdKg + ' kg stabil halten statt aggressiv zu steigern.',
            mesoPlanRef: planRef,
            mesoPhase: 'MEV',
            mesoTargetRIR: rirLbl,
            mesoIsDeload: false
          });
        } else {
          rec = Object.assign({}, rec, {
            mesoPlanRef: planRef,
            mesoPhase: 'MEV',
            mesoTargetRIR: rirLbl,
            mesoIsDeload: false
          });
        }
        return rec;
      }

      // MAV / MRV: normal Double Progression fully enabled + subtle plan & target-RIR reference
      rec = Object.assign({}, rec, {
        mesoPlanRef: planRef,
        mesoPhase: mesoCtx.phase,
        mesoTargetRIR: rirLbl,
        mesoIsDeload: false
      });
      return rec;
    }

    // Fallback when no active meso block: existing adaptive / calendar deload logic
    var _useDeload = false;
    try { var _atb=getAdaptiveTrainingBlock(); _useDeload=(_atb.phase==='deload'); } catch(e) {}
    if (!_useDeload) { try { _useDeload = isDeloadWeek && isDeloadWeek(); } catch(e){} }
    if (_useDeload && rec.kg > 0) {
      var adjKg = getDeloadAdjustedKg(rec.kg);
      if (adjKg < rec.kg) {
        rec = Object.assign({}, rec, {
          kg: adjKg,
          label: 'Deload → ' + adjKg + ' kg (-20%)',
          action: 'deload',
          status: {c:'b', tx:'🔄 Deload-Woche: ' + adjKg + ' kg (−20%). Erholung ist Training.'},
          reason: 'Deload-Woche. Alle Gewichte auf 80%. Körper erholt sich und wird stärker.'
        });
      }
    }
  } catch(e) {}
  return rec;
}

const rPills=ps=>ps.map(p=>`<span class="pill ${p.t}">${p.l}</span>`).join('');
const rStatus=s=>s?`<div class="pst ${s.c}">${s.tx}</div>`:'';

function rDecision(dec){
  if(!dec||!dec.label||dec.action==='new') return '';
  const colorMap={g:'dec-green',y:'dec-yellow',r:'dec-red',b:'dec-blue'};
  const cls=colorMap[dec.color]||'dec-blue';
  return`<div class="dec-card ${cls}"><span class="dec-icon">${dec.action==='increase'?'🚀':dec.action==='deload'?'🔴':dec.action==='warn'?'⚠️':'💛'}</span><span class="dec-label">${dec.label}</span></div>`;
}

// ── FIELD UPDATE + MEMORY ─────────────────────────────────────────────────────
function uf(wid,eid,si,field,val){
  const w=WKS.find(x=>x.id==wid), e=w&&w.exercises.find(e=>e.id==eid);
  if(!e) return;
  if(field==='name') e.name=val;
  else{
    e.sets[si][field]=val;
    if(e.name){
      var _isDlWk = (typeof isWorkoutDeload === 'function') ? isWorkoutDeload(w) : !!(w && (w.isDeload || w.mesoPhase === 'DELOAD'));
      if(!_isDlWk){
        if(field==='kg'){if(!LW[e.name])LW[e.name]=[];LW[e.name][si]=val;}
        if(field==='reps'){if(!LR[e.name])LR[e.name]=[];LR[e.name][si]=val;}
      }
      if(field==='rir'){e.sets[si].rir=val;}
      sm();
      const _rplan=[...PRESETS,...PLANS].find(p=>String(p.id)===String(wid));
  const _rprofId=_rplan&&_rplan.trainingProfile||'hypertrophy';
  const rec=getRec(e.name,e.sets.length,_rprofId);
      const pe=document.getElementById(`rp-${eid}`); if(pe) pe.innerHTML=rPills(rec.pills);
      const se=document.getElementById(`rs-${eid}`); if(se) se.innerHTML=rStatus(rec.status);
      if(document.getElementById('rd-'+eid)) document.getElementById('rd-'+eid).innerHTML=buildCoachCard(rec,wid,eid,si);
    }
  }
  sv();
}

function buildSets(name, num, defReps){
  const prevKg  = LW[name]||[];
  const prevReps = LR[name]||[];
  return Array(+num||3).fill(null).map((_,i)=>({
    kg:   prevKg[i]  || '',
    reps: prevReps[i] || defReps || '',
    rir:  '',
    type: 'N',
    done: false
  }));
}

// Render sets HTML — used by renderToday and refreshExBlock
function renderSets(wid, e){
  return e.sets.map((s,si)=>{
    const stType = getSetType(s);
    const stCls = stType!=='N' ? (' st-'+stType.toLowerCase()) : '';
    const stLbl = s.done ? (stType==='N'?'✓':stType+'✓') : (stType==='N'?getWorkingSetNumber(e.sets,si):stType);
    return `
    <div class="str ${s.done?'done':''}" id="str-${e.id}-${si}">
      <button class="sn-btn ${s.done?'done':''}${stCls}"
        onclick="toggleSetDone(${wid},${e.id},${si})"
        title="Satz abschließen">
        ${stLbl}
      </button>
      <div class="kg-wrap">
        <button class="kg-adj" onclick="adjKg(${wid},${e.id},${si},-2.5)">−</button>
        <input type="number" value="${s.kg||''}" placeholder="—"
          class="${s.kg&&!s.done?'pf':''}"
          inputmode="decimal"
          oninput="uf(${wid},${e.id},${si},'kg',this.value);this.classList.remove('pf')">
        <button class="kg-adj" onclick="adjKg(${wid},${e.id},${si},+2.5)">+</button>
      </div>
      <div class="kg-wrap">
        <button class="kg-adj" onclick="adjReps(${wid},${e.id},${si},-1)">−</button>
        <input type="number" value="${s.reps||''}" placeholder="—"
          inputmode="numeric"
          oninput="uf(${wid},${e.id},${si},'reps',this.value)"
          onkeydown="if(event.key==='Enter'){toggleSetDone(${wid},${e.id},${si});event.target.blur();}">
        <button class="kg-adj" onclick="adjReps(${wid},${e.id},${si},+1)">+</button>
      </div>
    </div>`;
  }).join('');
}

// Refresh just one exercise block without full re-render
function refreshExBlock(wid, eid, e){
  const w=WKS.find(x=>x.id==wid); if(!w) return;
  if(!window._wmIdx) window._wmIdx={};
  window._wmIdx[w.id]=w.exercises.findIndex(x=>String(x.id)===String(eid));
  renderToday();
}

// Add one set (copies kg from last set as starting point)
function addSet(wid, eid){
  const w=WKS.find(x=>x.id==wid), e=w&&w.exercises.find(e=>e.id==eid);
  if(!e) return;
  const last=e.sets[e.sets.length-1]||{kg:'',reps:'',rir:'',done:false};
  // Spread into fresh object — never share references between sets
  e.sets.push({kg:String(last.kg||''), reps:'', rir:'', type:'N', done:false});
  sv();
  const newSi=e.sets.length-1;
  wmJumpToSet(wid,eid,newSi);
}

// Remove last set (minimum 1)
function removeSet(wid, eid){
  const w=WKS.find(x=>x.id==wid), e=w&&w.exercises.find(e=>e.id==eid);
  if(!e||e.sets.length<=1) return;
  const removedIdx = e.sets.length - 1;
  const removedCopy = JSON.parse(JSON.stringify(e.sets[removedIdx]));
  e.sets.pop();
  w._updatedAt = Date.now();
  sv(); refreshExBlock(wid, eid, e);
  if(typeof showUndoToast==='function') showUndoToast('Satz gelöscht', { type:'set', wid:wid, eid:eid, index:removedIdx, data:removedCopy });
}

// Toggle set done — tap set number
function toggleSetDone(wid, eid, si){
  const w=WKS.find(x=>x.id==wid), e=w&&w.exercises.find(e=>e.id==eid);
  if(!e||!e.sets[si]) return;
  e.sets[si].done = !e.sets[si].done;
  sv();
  // Update just this row
  const row = document.getElementById('str-'+eid+'-'+si);
  if(row){
    row.className = 'str '+(e.sets[si].done?'done':'');
    const btn = row.querySelector('.sn-btn');
    if(btn){ btn.className='sn-btn '+(e.sets[si].done?'done':''); btn.textContent=e.sets[si].done?'✓':String(si+1); }
  }
  const spEl = document.getElementById('sp-'+eid);
  if(spEl) spEl.textContent = e.sets.filter(s=>s.done).length+'/'+e.sets.length+' Sätze';
}

// Quick +/- 2.5kg
function adjKg(wid, eid, si, delta){
  const w=WKS.find(x=>x.id==wid), e=w&&w.exercises.find(e=>e.id==eid);
  if(!e||!e.sets[si]) return;
  const cur = parseFloat(e.sets[si].kg)||0;
  const next = Math.max(0, Math.round((cur+delta)*4)/4);
  e.sets[si].kg = String(next);
  // Update LW memory (skip during Deload so normal working weights remain intact)
  var _isDlAdj = (typeof isWorkoutDeload === 'function') ? isWorkoutDeload(w) : !!(w && (w.isDeload || w.mesoPhase === 'DELOAD'));
  if(e.name && !_isDlAdj){ if(!LW[e.name])LW[e.name]=[]; LW[e.name][si]=String(next); sm(); }
  sv();
  // Update input in DOM directly
  const _curSiKg=window._wmSetIdx&&window._wmSetIdx[eid]!==undefined
    ?window._wmSetIdx[eid]:Math.max(0,e.sets.findIndex(s=>!s.done));
  if(si===_curSiKg||e.sets.every(s=>s.done)){
    const wmKgEl=document.getElementById('wm-kg-'+eid);
    if(wmKgEl){wmKgEl.value=next;wmKgEl.classList.remove('pf');}
  }
  const _rk=document.getElementById('str-'+eid+'-'+si);if(_rk){const _ki=_rk.querySelectorAll('input')[0];if(_ki){_ki.value=next;_ki.classList.remove('pf');}}
  // Refresh rec
  const rec=getRec(e.name,e.sets.length,ACTIVE_PROFILE);
  const pe=document.getElementById('rp-'+eid); if(pe) pe.innerHTML=rPills(rec.pills);
  const de=document.getElementById('rd-'+eid);
  if(de) de.innerHTML=buildCoachCard(rec,wid,eid,si);
}

// ── PICKER ────────────────────────────────────────────────────────────────────
let pkCb=null,pkSel=[],pkMuscle='Alle',pkEquip='Alle',pkType='Alle';
function openPicker(cb){
  pkCb=cb;pkSel=[];pkMuscle='Alle';pkEquip='Alle';pkType='Alle';
  var pks=document.getElementById('pk-search'); if(pks) pks.value='';
  // Hide rest timer so it doesn't block picker
  var ro=document.getElementById('rest-overlay'); if(ro) ro.style.display='none';
  renderPkTabs();renderPicker();
  var mp=document.getElementById('mo-picker'); if(mp) mp.classList.add('open');
}
function renderPkTabs(){
  // Muscle tabs
  var _pkt=document.getElementById('pk-tabs');
  if(_pkt) _pkt.innerHTML=MUSCLES.map(m=>`<button class="mtab ${m===pkMuscle?'active':''}" onclick="setPkM('${m}')">${m}</button>`).join('');
  // Equipment tabs
  const eqEl=document.getElementById('pk-eq-tabs');
  if(eqEl){
    const eqs=['Alle',...EQ_KEYS];
    eqEl.innerHTML=eqs.map(eq=>`<button class="mtab ${eq===pkEquip?'active':''}" style="font-size:var(--text-caption);padding:4px 9px" onclick="setPkEq('${eq}')">${eq==='Alle'?'Alle':EQ_LABELS[eq]||eq}</button>`).join('');
  }
}
function setPkM(m){pkMuscle=m;renderPkTabs();renderPicker();}
function setPkEq(eq){pkEquip=eq;renderPkTabs();renderPicker();}
function renderPicker(){
  var _pks=document.getElementById('pk-search');
  const q=_pks?_pks.value.toLowerCase().trim():'';
  const gymEq=getGymEq();
  const f=getAllExercises().filter(e=>{
    if(!e||!e.n) return false;
    const eeq = e.eq||'KG';
    const em  = e.m||'';
    const muscleOk = pkMuscle==='Alle' || em===pkMuscle;
    const equipOk  = pkEquip==='Alle'  || eeq===pkEquip;
    const gymOk    = gymEq.includes(eeq) || e.custom;
    const searchOk = !q || e.n.toLowerCase().includes(q) ||
                     (em&&em.toLowerCase().includes(q)) ||
                     (e.s&&e.s.some(x=>x&&x.toLowerCase().includes(q)));
    return muscleOk && equipOk && gymOk && searchOk;
  });
  var _pkl2=document.getElementById('pk-list');
  if(!_pkl2) return;
  _pkl2.innerHTML=f.filter(e=>e&&e.n).map(e=>{
    const s=pkSel.includes(e.n);
    const eqLabel=e.eq?EQ_LABELS[e.eq]||e.eq:'';
    const gymAvail=gymEq.includes(e.eq)||e.custom;
    return`<div class="epi ${s?'sel':''}${!gymAvail?' gym-unavail':''}" onclick="tPk('${e.n}')">
      <div style="flex:1;min-width:0">
        <div class="epik">${e.n}</div>
        <div class="epim" style="display:flex;gap:5px;flex-wrap:wrap;margin-top:2px">
          <span>${e.m}</span>
          ${eqLabel?`<span style="opacity:0.6">· ${eqLabel}</span>`:''}
          ${e.s&&e.s.length?`<span style="opacity:0.5">· ${e.s.slice(0,2).join(', ')}</span>`:''}
        </div>
      </div>
      <button type="button" class="epi-cue-btn" onclick="event.stopPropagation();togglePickerCues('${e.n.replace(/\\/g,'\\\\').replace(/'/g,"\\'")}', this)" title="Technik-Cues anzeigen">📖</button>
      <span class="epick">${s?'✓':'○'}</span>
    </div>
    ${typeof renderPickerCuesDrawerHTML==='function' ? renderPickerCuesDrawerHTML(e.n) : ''}`;
  }).join('')||`<div class="es" style="padding:14px"><p>Nichts gefunden</p></div>`;
}
function tPk(n){
  const i=pkSel.indexOf(n);
  if(i>=0) pkSel.splice(i,1); else pkSel.push(n);
  renderPicker();
}
function confirmPick(){
  if(pkSel.length&&pkCb){
    const cb = pkCb;
    pkCb = null;
    cb([...pkSel]);
  }
  pkSel = [];
  setTimeout(function(){
    const h=document.querySelector('#mo-picker .md h2');
    if(h) h.textContent='Übung wählen';
    const s=document.getElementById('replace-suggestions');
    if(s) s.remove();
  }, 50);
  closeModal('mo-picker');
}

// ── LOG ───────────────────────────────────────────────────────────────────────
function openWkModal(){
  var today=new Date().toISOString().split('T')[0];
  var dateEl=document.getElementById('wk-date');if(dateEl)dateEl.value=today;
  var nameEl=document.getElementById('wk-name');if(nameEl){nameEl.value='';nameEl.style.display='none';}
  window._wkSelectedPid=null;

  // Build plan list
  var all=[...PRESETS,...PLANS];
  var nbw=typeof getNextBestWorkout==='function'?getNextBestWorkout():null;
  var recPid=nbw&&(nbw.nextPlanId||nbw.planId)?String(nbw.nextPlanId||nbw.planId):null;

  // Recommended card
  var recSec=document.getElementById('wk-rec-section');
  var recCard=document.getElementById('wk-rec-card');
  if(recPid&&recCard&&recSec){
    var recPlan=all.find(function(p){return String(p.id)===recPid;});
    if(recPlan){
      recCard.dataset.pid=recPid;
      recCard.innerHTML='<div style="font-weight:800;font-size:0.95rem;color:var(--text);margin-bottom:2px">'+recPlan.name+'</div>'
        +'<div style="font-size:0.75rem;color:var(--muted)">'+recPlan && recPlan.exercises ? recPlan.exercises.length : 0+' Übungen'+(nbw.reason?' · '+nbw.reason.split('.'[0]).slice(0,40):'')+ '</div>';
      recSec.style.display='block';
      // Pre-select recommended
      wkSelectPlan(recCard,recPid);
    } else { recSec.style.display='none'; }
  } else if(recSec){ recSec.style.display='none'; }

  // Plan list
  var listEl=document.getElementById('wk-plan-list');
  if(listEl){
    listEl.innerHTML=all.map(function(p){
      var isRec=String(p.id)===recPid;
      if(isRec) return ''; // shown above already
      return '<div onclick="wkSelectPlan(this,this.dataset.pid)" data-pid="'+p.id+'"'
        +' style="background:var(--card);border:2px solid var(--border);border-radius:12px;padding:12px 14px;cursor:pointer;touch-action:manipulation;transition:border-color 0.15s">'
        +'<div style="font-weight:700;font-size:0.88rem;color:var(--text)">'+p.name+'</div>'
        +'<div style="font-size:0.72rem;color:var(--muted);margin-top:2px">'+p.exercises.length+' Übungen'+(p.cat?' · '+p.cat:'')+ '</div>'
        +'</div>';
    }).join('');
  }

  document.getElementById('mo-wk').classList.add('open');
}
function createWorkout(){
  var pid=window._wkSelectedPid;
  var date=new Date().toISOString().split('T')[0];
  var all=[...PRESETS,...PLANS];
  var plan=pid?all.find(function(p){return String(p.id)===String(pid);}):null;
  var nameEl=document.getElementById('wk-name');
  var customName=nameEl&&nameEl.style.display!=='none'?nameEl.value.trim():'';
  var name=customName||(plan?plan.name:'Training');
  var mesoCtx=(typeof getActiveMesoContext==='function')?getActiveMesoContext():null;
  var exercises=plan
    ? ((typeof buildMesoWorkoutExercises==='function')
        ? buildMesoWorkoutExercises(plan.exercises, mesoCtx)
        : plan.exercises.map(function(e){
            return{id:Date.now()+Math.random(),name:e.name,sets:buildSets(e.name,+e.sets||3,e.reps||'')};
          }))
    : [];
  var newWk={id:Date.now(),name:name,date:date,exercises:exercises,planId:pid||null,startedAt:new Date().toISOString()};
  if(typeof attachMesoMetaToWorkout==='function') attachMesoMetaToWorkout(newWk, mesoCtx);
  newWk._updatedAt = Date.now();
  WKS.unshift(newWk);
  sv();
  closeModal('mo-wk');
  switchLogTab('today');
  if(typeof maybeOpenReadinessCheck==='function') setTimeout(function(){ maybeOpenReadinessCheck(newWk.id); }, 180);
}

function removeExFromWk(wid, eid) {
  var w = WKS.find(function(x){ return x.id==wid; });
  if (!w || !w.exercises || w.exercises.length <= 1) {
    showToast('Mindestens 1 Übung muss bleiben');
    return;
  }
  var idx = w.exercises.findIndex(function(e){ return String(e.id)===String(eid); });
  if (idx < 0) return;
  var name = w.exercises[idx].name;
  var removedCopy = JSON.parse(JSON.stringify(w.exercises[idx]));
  w.exercises.splice(idx, 1);
  if (!window._wmIdx) window._wmIdx = {};
  window._wmIdx[wid] = Math.max(0, Math.min(idx, w.exercises.length - 1));
  w._updatedAt = Date.now();
  sv(); renderToday();
  if(typeof showUndoToast==='function') showUndoToast('Übung „' + name + '“ gelöscht', { type:'exercise', wid:wid, index:idx, data:removedCopy });
  else showToast('\u2713 ' + name + ' entfernt');
}

function addExToWk(wid){
  openPicker(names=>{
    const w=WKS.find(x=>x.id==wid);
    names.forEach(n=>w.exercises.push({id:Date.now()+Math.random(),name:n,sets:buildSets(n,3,'')}));
    sv();renderLog();
  });
}
function removeEx(wid,eid){const w=WKS.find(x=>x.id==wid);if(!w)return;const idx=w.exercises.findIndex(e=>e.id==eid);const removedCopy=idx>=0?JSON.parse(JSON.stringify(w.exercises[idx])):null;w.exercises=w.exercises.filter(e=>e.id!=eid);w._updatedAt=Date.now();sv();renderLog();if(removedCopy&&typeof showUndoToast==='function')showUndoToast('Übung „'+(removedCopy.name||'Übung')+'“ gelöscht',{type:'exercise',wid:wid,index:idx,data:removedCopy});}
function delWk(wid){
  showConfirm('Training löschen?','Möchtest du dieses Training wirklich löschen?',()=>{
    WKS=WKS.filter(x=>x.id!=wid);
    sv();
    const histTab=document.getElementById('stab-history');
    if(histTab && histTab.classList.contains('active')) renderHistory();
    else renderToday();
  });
}

function finishWorkout(wid){
try{

  const w=WKS.find(x=>x.id==wid);
  if(!w) return;
  // 1. Mark finished + timestamp
  w.finished = true;
  w.finishedAt = new Date().toISOString();
  // 2. Link to scheduled entry if exists (calendar integration)
  if(typeof SCHEDULED !== 'undefined'){
    const sch=SCHEDULED.find(s=>!s.wkId && s.date===w.date);
    if(sch){ sch.wkId=wid; ss(); }
  }
  // 3. Persist
  sv();
  // 4. Visual feedback
  document.querySelectorAll('[data-finish-wid]').forEach(btn=>{
    if(String(btn.dataset.finishWid)===String(wid)){btn.textContent='✅ Gespeichert!';btn.style.opacity='0.7';}
  });
  window._postWorkoutWid = wid;
  document.body.classList.remove('workout-active');
  if(typeof releaseWakeLock==='function') releaseWakeLock();
  clearAtbCache(); // Invalidate periodization cache
  switchTab('log');
  switchLogTab('history');
  if(w&&w.exercises&&typeof showPlateauWarnings==='function'&&!(w.isDeload||w.mesoPhase==='DELOAD'))setTimeout(function(){showPlateauWarnings(w.exercises);},1500);
  if(typeof maybePromptMesoWeekAdvance==='function')setTimeout(function(){maybePromptMesoWeekAdvance(wid);},600);
  setTimeout(function(){window._sessionPR=window._sessionPR||false;var newly=typeof checkMilestones==='function'?checkMilestones(wid):[];window._sessionPR=false;if(newly.length&&typeof showMilestoneModal==='function')showMilestoneModal(newly);},3000);

}catch(e){console.error("finishWorkout error:",e);}
}
function togCard(id){const el=document.getElementById('c-'+id);if(el)el.style.display=el.style.display==='none'?'':'none';}
function fd(d){return new Date(d+'T12:00:00').toLocaleDateString('de-DE',{weekday:'short',day:'numeric',month:'short',year:'numeric'});}




// ── Notiz-Auswertung per KI ───────────────────────────────────

function buildCoachContext() {
  var lines = [];
  lines.push('Du bist mein persönlicher Fitness-Coach. Analysiere meine Trainingsdaten und antworte konkret.');
  lines.push('');

  // ── Profil ────────────────────────────────────────────────
  var profile = getActiveProfile ? getActiveProfile() : null;
  var level = getUserLevel ? getUserLevel() : 'intermediate';
  if (profile) {
    lines.push('🎯 Profil: ' + (profile.name||profile.id||'Kraft')
      + ' | Level: ' + level
      + ' | Ziel: ' + (profile.tMin||8) + '–' + (profile.tMax||12) + ' Wdh');
  }

  // ── Adaptive Training Block ──────────────────────────────
  try {
    var atb = getAdaptiveTrainingBlock();
    lines.push('🏋️ Trainingsphase: ' + atb.phaseDef.userLabel
      + ' | Entscheidung: ' + atb.decision
      + ' (Konfidenz: ' + Math.round(atb.confidence*100) + '%)');
    if (atb.reasons.length) lines.push('   Gründe: ' + atb.reasons.join(' · '));
    lines.push('   → ' + atb.recommendation);
    if (atb.deloadSignal && atb.deloadSignal.confidence > 0.3) {
      lines.push('⚠️ Deload-Konfidenz: ' + Math.round(atb.deloadSignal.confidence*100) + '%'
        + ' — ' + atb.deloadSignal.reasons.slice(0,2).join(', '));
    }
  } catch(e){}

  // ── Fatigue ───────────────────────────────────────────────
  var fat = null;
  try { fat = getSystemicFatigueStatus(); } catch(e){}
  if (fat && fat.ratio > 1) {
    var fatLabel = fat.ratio > 1.4 ? '⚠️ Sehr hoch' : fat.ratio > 1.2 ? '🟡 Erhöht' : '🟢 Normal';
    lines.push('⚡ Systemische Belastung: ' + fatLabel
      + ' (aktuell ' + Math.round(fat.ratio*100) + '% des 4-Wochen-Schnitts)');
  }

  // ── Letzte 5 Trainings mit Score ─────────────────────────
  var recent = WKS.filter(function(w){return w.finished;})
    .sort(function(a,b){return b.date.localeCompare(a.date);})
    .slice(0, 5);
  if (recent.length) {
    lines.push('');
    lines.push('📅 Letzte Trainings:');
    recent.forEach(function(w) {
      var sc = null; try { sc = scoreWorkout(w); } catch(e){}
      var vol = Math.round(w.exercises.reduce(function(a,e){
        return a+(e.sets||[]).reduce(function(b,s){
          return b+(parseFloat(s.kg)||0)*(parseInt(s.reps)||0);},0);},0));
      var streak = w.rating ? (' ' + '★'.repeat(w.rating)) : '';
      lines.push('• ' + fd(w.date) + ' — ' + w.name
        + (sc ? ' [Score ' + sc.grade + ']' : '')
        + (vol ? ' | ' + vol + ' kg' : '')
        + streak);
    });
  }

  // ── Progression pro Übung (Top 6) ────────────────────────
  var exProgression = [];
  var seenEx = {};
  WKS.filter(function(w){return w.finished;}).slice(0,15).forEach(function(w){
    (w.exercises||[]).forEach(function(e){
      if (!e||!e.name||seenEx[e.name]) return;
      seenEx[e.name] = 1;
      try {
        var rec = getRec(e.name, e.sets?e.sets.length:3, null);
        var hist = getHistory(e.name, 3);
        if (!hist.length) return;
        var cur = hist[0];
        var prev = hist[1];
        var trend = '';
        if (prev && cur.e1rm && prev.e1rm) {
          var diff = Math.round((cur.e1rm - prev.e1rm)*10)/10;
          trend = diff > 0 ? ' ↑' + diff + ' kg 1RM' : diff < 0 ? ' ↓' + Math.abs(diff) + ' kg 1RM' : ' →';
        }
        exProgression.push({
          name: e.name,
          action: rec.action,
          curKg: cur.topSet ? cur.topSet.kg : 0,
          sugKg: rec.kg,
          avgReps: cur.avgReps,
          trend: trend,
          label: rec.label
        });
      } catch(e2){}
    });
  });
  if (exProgression.length) {
    lines.push('');
    lines.push('📊 Progression (letzte ' + exProgression.length + ' Übungen):');
    // Sort: increases first, then holds, then deloads
    var order = {increase:0, plateau:1, hold:2, warn:3, deload:4, new:5};
    exProgression.sort(function(a,b){ return (order[a.action]||5)-(order[b.action]||5); });
    exProgression.slice(0,8).forEach(function(ex){
      var icon = ex.action==='increase'?'✅':ex.action==='deload'?'⚠️':ex.action==='plateau'?'📊':'💪';
      lines.push('• ' + icon + ' ' + ex.name + ': aktuell ' + ex.curKg + ' kg'
        + (ex.sugKg && ex.sugKg !== ex.curKg ? ' → empfohlen ' + ex.sugKg + ' kg' : '')
        + ' (Ø ' + ex.avgReps + ' Wdh)'
        + ex.trend);
    });
  }

  // ── PRs ───────────────────────────────────────────────────
  var prLines = [];
  var seenPR = {};
  WKS.filter(function(w){return w.finished;}).forEach(function(w){
    (w.exercises||[]).forEach(function(e){
      if (!e||!e.name||seenPR[e.name]) return;
      var best = 0; try { best = getBestE1RM ? getBestE1RM(e.name) : 0; } catch(e2){}
      if (best > 0) { seenPR[e.name]=1; prLines.push(e.name+': ~'+Math.round(best)+' kg 1RM'); }
    });
  });
  if (prLines.length) {
    lines.push('');
    lines.push('🏆 Geschätzte 1RMs:');
    prLines.slice(0,6).forEach(function(l){ lines.push('• '+l); });
  }

  // ── Muskelgruppen Volumen ─────────────────────────────────
  try {
    var load = getRecentMuscleLoad(2);
    var muscles = Object.keys(load).filter(function(k){return load[k]>0;});
    if (muscles.length) {
      lines.push('');
      lines.push('💪 Wochenvolumen (Ziel: 10-20 Sätze/Muskel):');
      muscles.sort(function(a,b){return load[b]-load[a];}).slice(0,6).forEach(function(m){
        var sets = Math.round(load[m]*10)/10;
        var status = sets >= 10 ? '✅' : sets >= 5 ? '🟡' : '🔴';
        lines.push('• ' + status + ' ' + m + ': ' + sets + ' Sätze');
      });
    }
  } catch(e){}

  lines.push('');
  lines.push('---');
  lines.push('Meine Frage: ');
  return lines.join('\n');
}

// ═══════════════════════════════════════════════════════════════════
// DATA-DRIVEN COACH ENGINE v2
// ═══════════════════════════════════════════════════════════════════

// ── Proactive insights engine ──────────────────────────────────────
// Detects meaningful coaching events - no AI needed for these
function getProactiveInsights() {
  var insights = [];
  var today = new Date().toISOString().split('T')[0];

  try {
    // 1. New PRs (any exercise in last 7 days)
    var recentWks = WKS.filter(function(w){
      return w.finished && w.date >= new Date(Date.now()-7*86400000).toISOString().split('T')[0];
    });
    recentWks.forEach(function(w){
      (w.exercises||[]).forEach(function(e){
        if(!e||!e.name) return;
        var best = getBestE1RM ? getBestE1RM(e.name) : null;
        if(!best) return;
        var hist = [];
        try { hist = getHistory(e.name, 6); } catch(err){}
        if(hist.length < 2) return;
        // Compare current e1rm to previous best
        var prevBest = hist.slice(1).reduce(function(mx,h){ return Math.max(mx, h.e1rm||0); }, 0);
        var curBest = hist[0].e1rm || 0;
        if(curBest > prevBest * 1.01) {
          insights.push({
            type:'PR', icon:'🏆', priority:1,
            message: 'Neuer ' + e.name + ' Rekord — ' + Math.round(curBest) + ' kg (e1RM)',
            detail: '+' + Math.round((curBest/prevBest-1)*100) + '% über bisherigem Bestwert'
          });
        }
      });
    });

    // 2. Significant 4-week strength gain
    var seenEx = {};
    WKS.filter(function(w){return w.finished;}).slice(0,8).forEach(function(w){
      (w.exercises||[]).forEach(function(e){
        if(!e||!e.name||seenEx[e.name]) return;
        seenEx[e.name] = true;
        try {
          var hist = getHistory(e.name, 8);
          if(hist.length < 4) return;
          var recent = hist[0].e1rm||0;
          var older = hist[3].e1rm||0;
          if(older > 0 && recent > older * 1.05) {
            insights.push({
              type:'STRENGTH_GAIN', icon:'📈', priority:2,
              message: e.name + ' +' + Math.round((recent/older-1)*100) + '% stärker (4 Wochen)',
              detail: 'Von ~' + Math.round(older) + ' auf ~' + Math.round(recent) + ' kg e1RM'
            });
          }
        } catch(err){}
      });
    });

    // 3. Extended plateau (4+ sessions, compound only)
    var seenEx2 = {};
    WKS.filter(function(w){return w.finished;}).slice(0,12).forEach(function(w){
      (w.exercises||[]).forEach(function(e){
        if(!e||!e.name||seenEx2[e.name]) return;
        var em = getExerciseModifiers ? getExerciseModifiers(e.name) : {compound:true};
        if(!em.compound) return;
        seenEx2[e.name] = true;
        try {
          var a = analyzeExercisePerformance(e.name);
          if(a.state === 'plateau' && a.confidence > 0.6) {
            insights.push({
              type:'PLATEAU', icon:'📊', priority:3,
              message: 'Plateau bei ' + e.name + ' — Reizvariante empfohlen',
              detail: a.reasons[0] || 'Keine Steigerung erkennbar'
            });
          }
        } catch(err){}
      });
    });

    // 4. Deload recommended
    try {
      var deload = shouldDeloadNow();
      if(deload.recommend && deload.urgency === 'high') {
        insights.push({
          type:'DELOAD', icon:'🔄', priority:2,
          message: 'Erholungswoche empfohlen',
          detail: deload.reasons[0] || 'Akkumulierte Belastung erkannt'
        });
      }
    } catch(err){}

    // 5. Undertrained muscle group
    try {
      var load = getRecentMuscleLoad(3);
      Object.keys(load).forEach(function(muscle){
        if(load[muscle] < 3 && load[muscle] > 0) {
          insights.push({
            type:'UNDERTRAINED', icon:'⚠️', priority:4,
            message: muscle + ' wird wenig trainiert (' + Math.round(load[muscle]) + ' Sätze/Wo.)',
            detail: 'Ziel: 10–20 Sätze pro Muskelgruppe'
          });
        }
      });
    } catch(err){}

    // 6. Streak milestone
    try {
      var streak = getStreak ? getStreak() : 0;
      if([7,14,21,30,60,90].indexOf(streak) >= 0) {
        insights.push({
          type:'STREAK', icon:'🔥', priority:2,
          message: streak + ' Tage Trainings-Streak!',
          detail: 'Konstanz ist der wichtigste Faktor für Fortschritt.'
        });
      }
    } catch(err){}

    // 7. Performance decline pattern (non-deload)
    try {
      var scores = WKS.filter(function(w){return w.finished;}).slice(0,4)
        .map(function(w){ try{var s=scoreWorkout(w);return s?s.score:null;}catch(e){return null;} })
        .filter(function(s){return s!==null;});
      if(scores.length >= 3 && scores[0] < scores[1] && scores[1] < scores[2] && scores[0] < 65) {
        var deloadCheck = shouldDeloadNow();
        if(!deloadCheck.recommend) {
          insights.push({
            type:'DECLINE', icon:'⚡', priority:3,
            message: 'Leistung zuletzt rückläufig',
            detail: 'Score: ' + Math.round(scores[2]) + '→' + Math.round(scores[1]) + '→' + Math.round(scores[0])
          });
        }
      }
    } catch(err){}

  } catch(e) { console.error('getProactiveInsights error:', e); }

  // Sort by priority, deduplicate by type, limit
  insights.sort(function(a,b){return a.priority-b.priority;});
  var seen = {}; var unique = [];
  insights.forEach(function(i){ if(!seen[i.type]){seen[i.type]=true;unique.push(i);} });
  return unique.slice(0,3);
}

// ── Structured coaching context by mode ───────────────────────────
function buildSmartCoachContext(mode) {
  mode = mode || 'GENERAL';
  var ctx = { mode:mode, athlete:{}, block:{}, performance:[], muscles:{}, fatigue:{}, insights:[] };

  try {
    // Athlete
    var profile = getActiveProfile ? getActiveProfile() : null;
    var level = getUserLevel ? getUserLevel() : 'intermediate';
    ctx.athlete = {
      name: USERNAME || 'Athlet',
      goal: profile ? (profile.name||profile.id) : 'Hypertrophie',
      level: level,
      repTarget: profile ? ((profile.tMin||8) + '–' + (profile.tMax||12) + ' Wdh') : '8–12 Wdh',
      weeklyFrequency: getWeeklyFrequency ? getWeeklyFrequency() : 0
    };

    // Adaptive block
    try {
      var atb = getAdaptiveTrainingBlock();
      ctx.block = {
        phase: atb.phaseDef ? atb.phaseDef.userLabel : 'Hypertrophie',
        decision: atb.decision,
        confidence: Math.round((atb.confidence||0)*100),
        userMessage: atb.userMessage,
        recommendation: atb.recommendation,
        deloadRisk: atb.deloadSignal ? Math.round((atb.deloadSignal.confidence||0)*100) : 0
      };
    } catch(e){}

    // Fatigue
    try {
      var fat = getSystemicFatigueStatus();
      ctx.fatigue = {
        ratio: Math.round((fat.ratio||1)*100),
        status: fat.status,
        label: fat.ratio > 1.4 ? 'Hoch' : fat.ratio > 1.2 ? 'Erhöht' : 'Normal'
      };
    } catch(e){}

    // Performance per exercise (last 4 trained)
    var seenEx = {}; var count = 0;
    WKS.filter(function(w){return w.finished;}).slice(0,4).forEach(function(w){
      (w.exercises||[]).forEach(function(e){
        if(!e||!e.name||seenEx[e.name]||count>=8) return;
        seenEx[e.name]=true; count++;
        try {
          var hist = getHistory(e.name, 3);
          var rec = getRec(e.name, e.sets?e.sets.length:3, null);
          var ana = analyzeExercisePerformance(e.name);
          ctx.performance.push({
            exercise: e.name,
            status: ana.state.toUpperCase(),
            confidence: Math.round((ana.confidence||0)*100),
            currentKg: hist.length ? (hist[0].topSet?hist[0].topSet.kg:0) : 0,
            currentReps: hist.length ? Math.round((hist[0].avgReps||0)*10)/10 : 0,
            e1rm: hist.length ? Math.round(hist[0].e1rm||0) : 0,
            e1rmTrend: ana.e1rmTrend || 0,
            recommendedKg: rec.kg || null,
            action: rec.action,
            reason: rec.reason ? rec.reason.slice(0,80) : ''
          });
        } catch(err){}
      });
    });

    // Muscle groups
    try {
      var load = getRecentMuscleLoad(3);
      Object.keys(load).forEach(function(m){
        if(load[m]>0) ctx.muscles[m] = {
          setsPerWeek: Math.round(load[m]*10)/10,
          status: load[m] < 5 ? 'Wenig' : load[m] > 20 ? 'Hoch' : 'Optimal'
        };
      });
    } catch(e){}

    // Proactive insights
    try { ctx.insights = getProactiveInsights(); } catch(e){}

    // Mode-specific additions
    if (mode === 'POST_WORKOUT') {
      var lw = WKS.filter(function(w){return w.finished;})
        .sort(function(a,b){return b.date.localeCompare(a.date);})[0];
      if (lw) {
        var sc = null; try{sc=scoreWorkout(lw);}catch(e){}
        var vol = Math.round(lw.exercises.reduce(function(a,e){
          return a+(e.sets||[]).reduce(function(b,s){
            return b+(parseFloat(s.kg)||0)*(parseInt(s.reps)||0);},0);},0));
        ctx.lastWorkout = {
          name: lw.name, date: lw.date,
          score: sc ? sc.grade + ' (' + sc.score + '%)' : 'n/a',
          totalVol: vol,
          sets: lw.exercises.reduce(function(a,e){return a+(e.sets||[]).filter(function(s){return s&&s.done;}).length;},0),
          exercises: lw.exercises.slice(0,6).map(function(e){
            if(!e||!e.name) return null;
            var done = (e.sets||[]).filter(function(s){return s&&s.done&&parseFloat(s.kg)>0;});
            if(!done.length) return null;
            var maxKg = Math.max.apply(null, done.map(function(s){return parseFloat(s.kg);}));
            var avgReps = done.reduce(function(a,s){return a+(parseInt(s.reps)||0);},0)/done.length;
            return { name:e.name, maxKg:maxKg, avgReps:Math.round(avgReps*10)/10, sets:done.length };
          }).filter(Boolean)
        };
      }
    }

  } catch(e) { console.error('buildSmartCoachContext error:', e); }
  return ctx;
}

// ── Mode-specific coach prompts ────────────────────────────────────
function buildSmartCoachPrompt(mode, ctx) {
  ctx = ctx || buildSmartCoachContext(mode);

  var SYSTEM = 'Du bist ein evidenzbasierter Kraft-Coach. Du antwortest präzise, datengestützt und auf Deutsch. '
    + 'Du verwendest nur Daten aus dem Kontext. Keine generischen Motivationsphrasen. '
    + 'Sei direkt. Referenziere konkrete Zahlen.';

  var perfBlock = ctx.performance.map(function(p){
    return '• ' + p.exercise + ': ' + p.status
      + (p.currentKg ? ' | ' + p.currentKg + 'kg × ' + p.currentReps + ' Wdh' : '')
      + (p.recommendedKg && p.recommendedKg !== p.currentKg ? ' → empfohlen: ' + p.recommendedKg + 'kg' : '')
      + (p.e1rmTrend ? ' | 1RM-Trend: ' + (p.e1rmTrend>0?'+':'') + p.e1rmTrend + 'kg' : '')
      + (p.reason ? ' (' + p.reason + ')' : '');
  }).join('\n');

  var muscleBlock = Object.keys(ctx.muscles).map(function(m){
    return '• ' + m + ': ' + ctx.muscles[m].setsPerWeek + ' Sätze/Wo (' + ctx.muscles[m].status + ')';
  }).join('\n');

  var USER = '';

  if (mode === 'PRE_WORKOUT') {
    USER = 'ATHLET: ' + ctx.athlete.name + ' | Level: ' + ctx.athlete.level + ' | Ziel: ' + ctx.athlete.goal
      + ' | Rep-Ziel: ' + ctx.athlete.repTarget
      + '\n\nTRAININGSPHASE: ' + ctx.block.phase + ' | Entscheidung: ' + ctx.block.decision
      + ' (Konfidenz: ' + ctx.block.confidence + '%)'
      + '\nEmpfehlung: ' + ctx.block.recommendation
      + (ctx.block.deloadRisk > 30 ? '\n⚠️ Deload-Risiko: ' + ctx.block.deloadRisk + '%' : '')
      + '\n\nBELASTUNG: ' + ctx.fatigue.label + ' (' + ctx.fatigue.ratio + '% des Schnitts)'
      + '\n\nÜBUNGEN:\n' + (perfBlock || '— noch keine Daten —')
      + (muscleBlock ? '\n\nMUSKELGRUPPEN:\n' + muscleBlock : '')
      + '\n\nFrage: Was soll ich heute fokussieren? Gib mir 3–4 konkrete Punkte basierend auf diesen Daten. '
      + 'Nenne spezifische Übungen und Gewichte.';
  }

  else if (mode === 'POST_WORKOUT') {
    var lw = ctx.lastWorkout;
    USER = 'ATHLET: ' + ctx.athlete.name + ' | Level: ' + ctx.athlete.level
      + '\n\nABGESCHLOSSENES TRAINING: ' + (lw ? lw.name + ' am ' + lw.date : 'unbekannt')
      + (lw ? '\nScore: ' + lw.score + ' | Volumen: ' + lw.totalVol + ' kg | Sätze: ' + lw.sets : '')
      + (lw && lw.exercises.length ? '\n\nÜBUNGEN:\n' + lw.exercises.map(function(e){
          return '• ' + e.name + ': ' + e.sets + '× max ' + e.maxKg + 'kg × Ø ' + e.avgReps + ' Wdh';
        }).join('\n') : '')
      + '\n\nPROGRESSION:\n' + (perfBlock || '— noch keine Daten —')
      + '\n\nFrage: Analysiere dieses Training in 4–5 Sätzen: Was war gut? Was hat sich verändert? '
      + 'Wie ist der Trend? Was ist das Ziel für das nächste Training? Sei spezifisch.';
  }

  else if (mode === 'TREND') {
    USER = 'ATHLET: ' + ctx.athlete.name + ' | Level: ' + ctx.athlete.level + ' | Ziel: ' + ctx.athlete.goal
      + '\n\nTRAININGSBLOCK:\n' + ctx.block.phase + ' — ' + ctx.block.decision
      + '\n' + ctx.block.userMessage
      + '\n\nLEISTUNG (letzte 4 Wochen):\n' + (perfBlock || '— noch keine Daten —')
      + (muscleBlock ? '\n\nMUSKELGRUPPEN:\n' + muscleBlock : '')
      + '\n\nBELASTUNG: ' + ctx.fatigue.label
      + '\n\nFrage: Analysiere meine Fortschritte in den letzten 4 Wochen in 5–6 Sätzen. '
      + 'Wo werde ich stärker? Was stagniert? Was sollte ich ändern? Nur Aussagen die durch die Daten belegt sind.';
  }

  else if (mode === 'PLATEAU') {
    var plateauExs = ctx.performance.filter(function(p){return p.status==='PLATEAU';});
    USER = 'ATHLET: ' + ctx.athlete.name + ' | Level: ' + ctx.athlete.level
      + '\n\nPLATEAU-ÜBUNGEN:\n' + (plateauExs.length
        ? plateauExs.map(function(p){ return '• ' + p.exercise + ': ' + p.currentKg + 'kg × ' + p.currentReps + ' Wdh — ' + p.reason; }).join('\n')
        : 'Keine expliziten Plateaus erkannt')
      + '\n\nALLE ÜBUNGEN:\n' + (perfBlock || '— keine Daten —')
      + '\n\nFrage: Erkläre präzise was bei den Plateau-Übungen passiert und was konkret dagegen hilft. '
      + 'Sei spezifisch bezüglich Reizvariante (Rep-Bereich, Volumen, Übungswechsel).';
  }

  else {
    // GENERAL - used for the share modal
    USER = buildCoachContext ? buildCoachContext() : 'Bitte analysiere mein Training.';
  }

  return { systemPrompt: SYSTEM, userMessage: USER, ctx: ctx };
}

// ── Improved buildCoachMessage (deterministic, data-driven) ────────
function buildCoachMessage(fat, prHighlight, sc, lastWk) {
  // Priority 1: PR
  if (prHighlight) {
    return '📈 Neuer ' + prHighlight.name + ' Rekord — ' + prHighlight.kg + ' kg (+' + prHighlight.diff + ' kg)';
  }

  // Priority 2: Use adaptive block recommendation
  try {
    var atb = getAdaptiveTrainingBlock();
    if (atb && atb.decision === 'DELOAD') {
      return '🔄 Erholungswoche — ' + (atb.reasons[0]||'Körper braucht Pause') + '. Heute leichter.';
    }
    if (atb && atb.decision === 'MODIFY_STIMULUS') {
      return '📊 Einige Übungen stagnieren — ' + atb.recommendation;
    }
  } catch(e){}

  // Priority 3: Fatigue
  if (fat && fat.ratio > 1.4) return '⚡ Belastung ' + Math.round((fat.ratio-1)*100) + '% über Schnitt — heute etwas moderater.';
  if (fat && fat.ratio <= 0.8) return '🟢 Gut erholt — nächste Einheit wird stark.';

  // Priority 4: Score-based
  if (sc && sc.grade === 'A' && sc.score >= 90) return '🏆 Ausgezeichnete Einheit (' + sc.score + '%) — Progression läuft optimal.';
  if (sc && sc.grade === 'A') return '🏆 Starke Einheit (' + sc.score + '%) — weiter so.';
  if (sc && sc.grade === 'B') return '💪 Solide Leistung (' + sc.score + '%) — Kurs beibehalten.';
  if (sc && sc.grade === 'C') return '📊 Durchwachsene Session (' + sc.score + '%) — Technik und Erholung prüfen.';

  // Priority 5: Generic but contextual
  if (lastWk) return '✅ ' + (lastWk.name||'Training') + ' abgeschlossen — Erholung startet jetzt.';
  return '✅ Training abgeschlossen.';
}

// ── Enhanced buildReasons (includes adaptive block) ────────────────
function buildReasons(nbw, fat) {
  var reasons = [];

  // Days since last session
  var days = (nbw && nbw.daysSince != null) ? nbw.daysSince : null;
  if (days === null) {
    var lastAny = WKS.filter(function(w){ return w.finished; })
                     .sort(function(a,b){ return b.date.localeCompare(a.date); })[0];
    if (lastAny) {
      var today = new Date().toISOString().split('T')[0];
      days = Math.round((new Date(today+'T12:00:00') - new Date(lastAny.date+'T12:00:00')) / 86400000);
    }
  }
  if (days !== null) {
    if (days >= 3)  reasons.push('💤 Gut erholt — ' + days + ' Tage Pause');
    else if (days === 2) reasons.push('✅ Erholung abgeschlossen');
  }

  // Adaptive block signal
  try {
    var atb = getAdaptiveTrainingBlock();
    if (atb.decision === 'DELOAD') {
      reasons.push('🔄 ' + (atb.reasons[0]||'Erholungssignale erkannt'));
    } else if (atb.decision === 'CONTINUE_PROGRESS' && atb.confidence > 0.7) {
      reasons.push('📈 ' + Math.round(atb.confidence*100) + '% der Übungen im Aufwärtstrend');
    } else if (atb.decision === 'MODIFY_STIMULUS') {
      reasons.push('📊 Plateau bei ' + (atb.reasons.length>0?atb.reasons[0].split(' bei ')[1]||'Übungen':'Übungen'));
    }
  } catch(e){}

  // Fatigue
  if (fat.ratio > 1.25) reasons.push('⚡ Erhöhte Belastung — Gewicht halten');
  else if (fat.ratio <= 0.8) reasons.push('🟢 Körper voll bereit');

  // Last workout score
  var lastWk = WKS.filter(function(w){ return w.finished; })
                  .sort(function(a,b){ return b.date.localeCompare(a.date); })[0];
  if (lastWk) {
    var sc = null; try{sc=scoreWorkout(lastWk);}catch(e){}
    if (sc && sc.grade === 'A') reasons.push('🏆 Letzte Einheit war top (' + sc.score + '%)');
    else if (sc && sc.grade === 'B') reasons.push('📈 Letzte Einheit solide (' + sc.score + '%)');
  }

  if (nbw.type === 'scheduled') reasons.push('📅 Heute geplant');
  return reasons.slice(0, 3);
}


function openCoachModal() {
  var ctx = '';
  try { ctx = buildCoachContext(); } catch(e) { ctx = 'Fehler beim Laden der Daten.'; }

  var overlay = document.createElement('div');
  overlay.className = 'coach-modal-overlay';
  overlay.id = 'coach-modal-overlay';
  overlay.onclick = function(e){ if(e.target===overlay) overlay.remove(); };
  overlay.dataset.ctx = ctx;

  var box = document.createElement('div');
  box.className = 'coach-modal-box';

  var title = document.createElement('div');
  title.style.cssText = 'font-size:0.65rem;font-weight:800;text-transform:uppercase;letter-spacing:0.1em;color:var(--muted);margin-bottom:8px;text-align:center';
  title.textContent = 'Mit KI-Coach sprechen';
  box.appendChild(title);

  var sub = document.createElement('p');
  sub.style.cssText = 'font-size:0.78rem;color:var(--muted);margin:0 0 14px;text-align:center;line-height:1.4';
  sub.textContent = 'Dein Trainingskontext wird automatisch eingefügt.';
  box.appendChild(sub);

  function makeAiBtn(emoji, name, sub2, color, ai) {
    var btn = document.createElement('button');
    btn.className = 'coach-ai-btn';
    var logo = document.createElement('div');
    logo.className = 'coach-ai-logo';
    logo.style.background = color;
    logo.style.fontSize = '1.1rem';
    logo.textContent = emoji;
    var info = document.createElement('div');
    info.innerHTML = '<div style="font-weight:700;font-size:0.9rem">'+name+'</div>'
      + '<div style="font-size:0.72rem;color:var(--muted)">'+sub2+'</div>';
    var arr = document.createElement('span');
    arr.style.cssText = 'margin-left:auto;color:var(--muted);font-size:1.1rem';
    arr.textContent = '›';
    btn.appendChild(logo); btn.appendChild(info); btn.appendChild(arr);
    btn.onclick = function(){ shareToAI(ai); };
    return btn;
  }

  box.appendChild(makeAiBtn('🤖','Claude','Anthropic · Empfohlen','#CC785C','claude'));
  box.appendChild(makeAiBtn('💬','ChatGPT','OpenAI','#10a37f','chatgpt'));

  var copyBtn = document.createElement('button');
  copyBtn.style.cssText = 'width:100%;background:none;border:none;color:var(--muted);font-family:inherit;font-size:0.78rem;padding:10px;cursor:pointer;touch-action:manipulation';
  copyBtn.textContent = '📋 Kontext kopieren';
  copyBtn.onclick = function(){ copyCoachContext(); };
  box.appendChild(copyBtn);

  overlay.appendChild(box);
  document.body.appendChild(overlay);
}

function shareToAI(ai) {
  var overlay = document.getElementById('coach-modal-overlay');
  var ctx = '';
  try { ctx = overlay ? (overlay.dataset.ctx||'') : buildCoachContext(); } catch(e) { ctx = ''; }
  if (!ctx) { showToast('Keine Daten verfügbar'); return; }
  if (overlay) overlay.remove();

  var appName = ai === 'claude' ? 'Claude' : 'ChatGPT';
  var url     = ai === 'claude' ? 'https://claude.ai' : 'https://chat.openai.com';

  // Show context modal with pre-selected text
  var modal = document.createElement('div');
  modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.85);z-index:2000;display:flex;flex-direction:column;padding:20px 16px 40px;box-sizing:border-box';
  modal.innerHTML =
    '<div style="font-size:0.75rem;font-weight:700;text-transform:uppercase;letter-spacing:0.1em;color:var(--muted);margin-bottom:8px">Trainingskontext für '+appName+'</div>'
    +'<div style="font-size:0.75rem;color:var(--accent);margin-bottom:10px">① Alles markieren &amp; kopieren &nbsp;② '+appName+' öffnen &nbsp;③ Einfügen</div>'
    +'<textarea id="coach-ctx-ta" style="flex:1;background:var(--card);border:1px solid var(--border);border-radius:10px;color:var(--text);font-size:0.75rem;line-height:1.5;padding:12px;resize:none;outline:none;font-family:monospace;margin-bottom:12px" readonly></textarea>'
    +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">'
    +'<button id="coach-copy-btn" style="background:var(--surface);border:1px solid var(--accent);border-radius:10px;color:var(--accent);font-family:inherit;font-size:0.85rem;font-weight:700;padding:14px;cursor:pointer;touch-action:manipulation">📋 Alles kopieren</button>'
    +'<button id="coach-open-btn" style="background:var(--accent);border:none;border-radius:10px;color:#fff;font-family:inherit;font-size:0.85rem;font-weight:700;padding:14px;cursor:pointer;touch-action:manipulation">Öffne '+appName+' →</button>'
    +'</div>'
    +'<button onclick="this.parentNode.remove()" style="background:none;border:none;color:var(--muted);font-family:inherit;font-size:0.8rem;padding:12px;cursor:pointer;touch-action:manipulation;margin-top:4px">Schließen</button>';

  document.body.appendChild(modal);

  // Fill textarea and select all
  var ta = document.getElementById('coach-ctx-ta');
  if (ta) {
    ta.value = ctx;
    setTimeout(function() {
      ta.focus();
      ta.select();
      ta.setSelectionRange(0, ta.value.length); // Android
    }, 100);
  }

  // Open button — use closure url variable
  var openBtn = document.getElementById('coach-open-btn');
  if (openBtn) {
    (function(u){ openBtn.onclick = function(){ window.open(u,'_blank'); }; })(url);
  }

  // Copy button
  var copyBtn = document.getElementById('coach-copy-btn');
  if (copyBtn) {
    copyBtn.onclick = function() {
      var t = document.getElementById('coach-ctx-ta');
      if (t) {
        t.focus(); t.select(); t.setSelectionRange(0, t.value.length);
        try { document.execCommand('copy'); } catch(e) {}
        try { navigator.clipboard.writeText(t.value); } catch(e2) {}
      }
      copyBtn.textContent = '✓ Kopiert!';
      copyBtn.style.background = 'var(--success)';
      copyBtn.style.color = '#fff';
      copyBtn.style.borderColor = 'var(--success)';
      setTimeout(function(){ copyBtn.textContent = '📋 Alles kopieren'; copyBtn.style.background='var(--surface)'; copyBtn.style.color='var(--accent)'; copyBtn.style.borderColor='var(--accent)'; }, 2000);
    };
  }
}

function copyCoachContext() {
  var overlay = document.getElementById('coach-modal-overlay');
  var ctx = overlay ? overlay.dataset.ctx : buildCoachContext();
  if (navigator.clipboard) {
    navigator.clipboard.writeText(ctx).then(function(){ showToast('✓ Kopiert'); });
  }
  if(overlay) overlay.remove();
}

function closeNoteAnalysis(){var el=document.getElementById('note-analysis-overlay');if(el)el.remove();}
function analyzeNotes() {
  // Collect all notes with dates
  var notes = WKS
    .filter(function(w){ return w.finished && w.note && w.note.trim(); })
    .sort(function(a,b){ return b.date.localeCompare(a.date); })
    .slice(0, 20)
    .map(function(w){ return fd(w.date) + ' (' + w.name + '): ' + w.note; });

  if (!notes.length) {
    showToast('Noch keine Notizen vorhanden');
    return;
  }

  // Show loading modal
  var overlay = document.createElement('div');
  overlay.className = 'note-modal-overlay';
  overlay.id = 'note-analysis-overlay';
  overlay.innerHTML =
    '<div class="note-modal-box" style="min-height:200px">'
    + '<div class="note-modal-title"><span>🧠 KI-Analyse</span>'
    + '<button onclick="closeNoteAnalysis()" '
    + 'style="background:none;border:none;color:var(--muted);font-size:1.2rem;cursor:pointer;padding:0">✕</button>'
    + '</div>'
    + '<div id="note-analysis-content" style="font-size:0.88rem;color:var(--text2);line-height:1.6">'
    + '<div style="text-align:center;padding:20px;color:var(--muted)">Analysiere ' + notes.length + ' Notizen...</div>'
    + '</div></div>';
  document.body.appendChild(overlay);

  // Build prompt
  var notesText = notes.join('\n');
  var apiKey = localStorage.getItem('tl_api_key') || '';
  var hdrs = { 'Content-Type': 'application/json', 'anthropic-dangerous-direct-browser-access': 'true' };
  if (apiKey) hdrs['x-api-key'] = apiKey;

  var _notePrompt = buildSmartCoachPrompt('TREND');
  fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: hdrs,
    body: JSON.stringify({
      model: 'claude-sonnet-4-6',
      max_tokens: 500,
      system: _notePrompt.systemPrompt,
      messages: [{ role: 'user', content: _notePrompt.userMessage }]
    })
  })
  .then(function(r){ return r.json(); })
  .then(function(data){
    var el = document.getElementById('note-analysis-content');
    if (!el) return;
    if (data.content && data.content[0] && data.content[0].text) {
      var text = data.content[0].text;
      // Convert newlines to HTML
      el.innerHTML = '<div style="white-space:pre-wrap">' + text + '</div>'
        + '<div style="margin-top:16px;font-size:0.7rem;color:var(--muted);border-top:1px solid var(--border);padding-top:8px">'
        + 'Basierend auf ' + notes.length + ' Notizen</div>';
    } else if (data.error) {
      el.innerHTML = '<div style="color:var(--danger)">Fehler: ' + (data.error.message||'API-Fehler') + '</div>'
        + '<div style="font-size:0.75rem;color:var(--muted);margin-top:8px">API-Key prüfen in Einstellungen</div>';
    }
  })
  .catch(function(err){
    var el = document.getElementById('note-analysis-content');
    if (el) el.innerHTML = '<div style="color:var(--danger)">Verbindungsfehler</div>';
  });
}

function openNoteModal(wid) {
  var w = WKS.find(function(x){ return x.id==wid; });
  var note = w && w.note ? w.note : '';
  var overlay = document.createElement('div');
  overlay.className = 'note-modal-overlay';
  overlay.id = 'note-modal-overlay';
  overlay.onclick = function(e){ if(e.target===overlay) closeNoteModal(wid); };
  var noteCount = WKS.filter(function(x){ return x.finished && x.note && x.note.trim(); }).length;
  overlay.innerHTML =
    '<div class="note-modal-box">'
    + '<div class="note-modal-title"><span>📝 Notiz</span>'
    + '<div style="display:flex;gap:8px;align-items:center">'
    + (noteCount>=2?'<button onclick="analyzeNotes()" style="background:rgba(255,90,0,0.1);border:1px solid rgba(255,90,0,0.3);border-radius:6px;color:var(--accent);font-size:0.7rem;font-family:inherit;padding:3px 8px;cursor:pointer;font-weight:600">🧠 Auswerten</button>':'')
    + '<button onclick="closeNoteModal('+wid+')" style="background:none;border:none;color:var(--muted);font-size:1.2rem;cursor:pointer;padding:0">✕</button>'
    + '</div></div>'
    + '<textarea class="note-modal-ta" id="note-modal-ta" placeholder="Wie war das Training? Was ist aufgefallen...">'+note+'</textarea>'
    + '<button class="note-modal-save" onclick="saveNoteModal('+wid+')">Speichern</button>'
    + '</div>';
  document.body.appendChild(overlay);
  setTimeout(function(){ var ta=document.getElementById('note-modal-ta'); if(ta)ta.focus(); }, 100);
}

function closeNoteModal(wid) {
  var el = document.getElementById('note-modal-overlay');
  if(el) el.parentNode.removeChild(el);
}

function saveNoteModal(wid) {
  var ta = document.getElementById('note-modal-ta');
  var note = ta ? ta.value.trim() : '';
  var w = WKS.find(function(x){ return x.id==wid; });
  if(w){ w.note = note; sv(); }
  closeNoteModal(wid);
  renderHistory();
  showToast(note ? '✓ Notiz gespeichert' : 'Notiz gelöscht');
}

function gotoHistory(){ switchLogTab("history"); }
function switchLogTab(t){
  const st=document.getElementById('stab-today');
  const sh=document.getElementById('stab-history');
  const dt=document.getElementById('log-today');
  const dh=document.getElementById('log-history');
  if(st) st.classList.toggle('active',t==='today');
  if(sh) sh.classList.toggle('active',t==='history');
  if(dt) dt.style.display=t==='today'?'':'none';
  if(dh) dh.style.display=t==='history'?'':'none';
  if(t!=='today') document.body.classList.remove('workout-active');
  if(t==='today') renderToday();
  else renderHistory();
  if(typeof updateMiniWorkoutBar==='function') setTimeout(updateMiniWorkoutBar, 30);
}



// ── Move exercise to specific position ───────────────────────
function moveEx(wid, eid, dir) {
  // dir kept for compat but unused — use moveExTo instead
  moveExPicker(wid, eid);
}

function moveExPicker(wid, eid) {
  var w = WKS.find(function(x){return x.id==wid;});
  if (!w || w.exercises.length < 2) return;
  var fromIdx = w.exercises.findIndex(function(e){return String(e.id)===String(eid);});
  if (fromIdx < 0) return;
  var exName = w.exercises[fromIdx].name;

  // Build modal
  var old = document.getElementById('mo-move-ex');
  if (old) old.parentNode.removeChild(old);

  var el = document.createElement('div');
  el.className = 'mo open'; el.id = 'mo-move-ex';
  el.addEventListener('click', function(ev){ if(ev.target===el) el.parentNode.removeChild(el); });

  var md = document.createElement('div');
  md.className = 'md'; md.style.cssText = 'max-height:75vh;overflow-y:auto';

  var h = document.createElement('h2');
  h.textContent = '↕ ' + (exName.length>22 ? exName.slice(0,20)+'…' : exName) + ' verschieben';
  h.style.marginBottom = '4px';
  md.appendChild(h);

  var sub = document.createElement('div');
  sub.style.cssText = 'font-size:0.75rem;color:var(--muted);margin-bottom:14px';
  sub.textContent = 'Wo soll diese Übung stehen?';
  md.appendChild(sub);

  w.exercises.forEach(function(e, toIdx) {
    var isCurrentPos = toIdx === fromIdx;
    var btn = document.createElement('button');
    btn.style.cssText = [
      'display:flex;align-items:center;gap:10px;width:100%;',
      'background:' + (isCurrentPos ? 'var(--accent)' : 'var(--surface)') + ';',
      'border:1px solid var(--border);border-radius:10px;',
      'color:' + (isCurrentPos ? '#fff' : 'var(--text)') + ';',
      'font-family:inherit;font-size:0.85rem;font-weight:600;',
      'padding:11px 14px;cursor:pointer;touch-action:manipulation;',
      'margin-bottom:8px;text-align:left;'
    ].join('');
    btn.innerHTML = '<span style="font-size:0.75rem;opacity:0.6;min-width:20px">' + (toIdx+1) + '.</span>'
      + '<span style="flex:1">' + e.name + '</span>'
      + (isCurrentPos ? '<span style="font-size:0.7rem;opacity:0.8">← hier</span>' : '');

    if (!isCurrentPos) {
      btn.addEventListener('click', function() {
        // Move fromIdx to toIdx
        var exs = w.exercises;
        var moved = exs.splice(fromIdx, 1)[0];
        // Adjust insert position: removing fromIdx shifts later indices left
        var insertAt = toIdx > fromIdx ? toIdx - 1 : toIdx;
        exs.splice(insertAt, 0, moved);
        if (!window._wmIdx) window._wmIdx = {};
        window._wmIdx[wid] = insertAt;
        sv();
        el.parentNode.removeChild(el);
        renderToday();
      });
    }
    md.appendChild(btn);
  });

  var cancel = document.createElement('button');
  cancel.className = 'bc'; cancel.style.width = '100%';
  cancel.textContent = 'Abbrechen';
  cancel.addEventListener('click', function(){ el.parentNode.removeChild(el); });
  md.appendChild(cancel);

  el.appendChild(md);
  document.body.appendChild(el);
}

function wmBuildScreen(w, cur){
  const total = w.exercises.length;
  if(!total){
    var _eid='add-ex-'+w.id;
    return '<div style="padding:36px 20px;text-align:center">'
      +'<div style="font-size:2rem;margin-bottom:12px;color:var(--muted)">&#x1F3CB;</div>'
      +'<div style="font-size:1rem;font-weight:700;color:var(--text);margin-bottom:6px">'+w.name+'</div>'
      +'<div style="font-size:0.82rem;color:var(--muted);margin-bottom:20px;line-height:1.5">Noch keine Übungen.<br>Füge deine erste Übung hinzu.</div>'
      +'<button id="'+_eid+'" style="background:#FF5A00;border:none;border-radius:12px;color:#fff;font-family:inherit;font-size:0.88rem;font-weight:700;padding:14px 28px;cursor:pointer;touch-action:manipulation;letter-spacing:0.06em;text-transform:uppercase">+ ÜBUNG HINZUFÜGEN</button>'
      +'</div>';
  }
  const e = w.exercises[cur];
  if(!e || !e.name) return '<div style="padding:20px;text-align:center;color:var(--muted)">Übung nicht gefunden</div>';

  const forcedSi = window._wmSetIdx && window._wmSetIdx[e.id] !== undefined ? window._wmSetIdx[e.id] : -1;
  const autoSi = e.sets.findIndex(s=>!s.done);
  const si = forcedSi >= 0 && forcedSi < e.sets.length ? forcedSi
            : autoSi >= 0 ? autoSi
            : e.sets.length > 0 ? e.sets.length-1 : 0;
  const s = e.sets[si] || {kg:'',reps:'',done:false};
  const allDone = e.sets.length > 0 && e.sets.every(s=>s.done);
  const doneCount = e.sets.filter(s=>s.done).length;
  const isTime = getExType(e.name)==='time';

  // Progress dots (existing logic)
  const dots = w.exercises.map((ex,i)=>{
    const done = ex.sets.length>0 && ex.sets.every(s=>s.done);
    return `<div class="wm-dot ${done?'done':i===cur?'active':''}" onclick="wmGoTo(${w.id},${i})"></div>`;
  }).join('');

  // Workout progress %
  const doneExercises = w.exercises.filter(ex=>ex.sets.length>0&&ex.sets.every(s=>s.done)).length;
  const progressPct = total > 0 ? Math.round((doneExercises / total) * 100) : 0;

  // History + rec (existing logic)
  const hist = getHistory(e.name, 1);
  const rec = getRec(e.name, e.sets.length, getActiveProfile().id);

  // Exercise context: muscle + equipment from EX_DB
  const dbEx = EX_DB.find(function(x){ return x && x.n === e.name; });
  const exSub = dbEx && dbEx.m ? [dbEx.m, dbEx.eq ? ({LH:'Langhantel',KH:'Kurzhantel',KG:'Körpergewicht',MA:'Maschine',KA:'Kabel',SM:'Smith'}[dbEx.eq]||dbEx.eq) : null].filter(Boolean).join(' · ') : '';

  // Previous completed set in this exercise (for "Letzter Satz" display)
  const prevDone = e.sets.filter(st=>st.done);
  const lastSet = prevDone.length > 0 ? prevDone[prevDone.length-1] : null;

  // Set chips with Set-Type badges (Normal / W / D / F)
  const chips = renderWmSetChips(w.id, e, si);
  const activeSetType = getSetType(s);
  const workSets = e.sets.filter(isWorkingSet);
  const doneWorkCount = workSets.filter(st=>st.done).length;
  const warmupCount = e.sets.length - workSets.length;
  const ssPartners = getSupersetPartners(w, e);
  const exRestSec = getExerciseRestSec(e.name);
  const exHasCustomRest = hasCustomExerciseRest(e.name);
  const exPinNote = getExerciseNote(e.name);
  const pwaCfg = getGymPwaCfg();
  if(pwaCfg.wakeLock && typeof acquireWakeLock==='function') acquireWakeLock();

  // Active Mesocycle info for header chip, set badge, Coach strip & RIR target
  const mesoInfo = (typeof getWorkoutMesoInfo === 'function') ? getWorkoutMesoInfo(w) : null;
  const mesoPhaseCls = mesoInfo ? ('phase-' + String(mesoInfo.phase || 'mav').toLowerCase()) : '';
  const mesoRirDisplay = mesoInfo ? (typeof formatMesoRirLabel === 'function' ? formatMesoRirLabel(mesoInfo.targetRIR) : mesoInfo.targetRIR) : '';
  const mesoChipText = mesoInfo
    ? ('W' + mesoInfo.weekNum + '/' + mesoInfo.totalWeeks + ' · ' + (mesoInfo.isDeload ? 'Deload' : mesoInfo.phase) + ' · Ziel: ' + mesoRirDisplay)
    : '';
  const mesoSetBadge = (typeof getMesoSetBadgeText === 'function') ? getMesoSetBadgeText(e) : '';
  const mesoSetBadgeCls = e.mesoPhase ? ('phase-' + String(e.mesoPhase).toLowerCase()) : mesoPhaseCls;

  // SMART AI / Coach Strip recommendation (with Best-Practice Meso-Deload 1-click suggestion & plan ref)
  const recApplied = !!(window._recApplied && window._recApplied[e.id]);
  const isMesoDeloadRec = !!(rec && rec.mesoIsDeload && rec.kg > 0 && !recApplied);
  const showRec = !isMesoDeloadRec && rec && rec.kg && ['increase','deload','plateau'].includes(rec.action) && !recApplied;
  const showMesoHintOnly = !isMesoDeloadRec && !showRec && rec && rec.mesoPlanRef && !recApplied;
  const recText = showRec ? (rec.action==='increase'?'+'+Math.abs(rec.deltaKg||0)+' kg empfohlen ('+rec.kg+' kg)':rec.action==='deload'?'Leichter: '+rec.kg+' kg':'Gewicht testen: '+rec.kg+' kg') : '';
  const eidSafe = String(e.id).replace(/'/g,"''");

  const isLast = cur === total-1;

  return `<div class="wm-wrap ${e.supersetGroup?'is-superset':''}" id="wm-${w.id}">

    <!-- ── Header: plan name + live + progress ── -->
    <div class="wm-header">
      <div class="wm-title">${w.name}</div>
      <span style="flex:1"></span>
      <button type="button" class="wm-min-btn" onclick="minimizeActiveWorkout('stats')" title="Andere Tabs öffnen (Training läuft weiter)">⌄ Tabs</button>
      <button type="button" class="pwa-pill-hdr ${(pwaCfg.wakeLock||pwaCfg.sound||pwaCfg.vibrate)?'on':''}" onclick="openGymPwaModal()" title="Gym-PWA-Modus">⚡ Gym</button>
      <span style="font-size:0.6rem;font-weight:700;color:var(--muted);margin-right:8px">${cur+1} / ${total}</span>
      <span class="wm-live">
        <span style="width:5px;height:5px;border-radius:50%;background:var(--success);display:inline-block;animation:pulse-live 2s infinite"></span>
        LIVE
      </span>
    </div>

    <!-- ── Orange progress bar ── -->
    <div class="wm-progress-bar">
      <div class="wm-progress-fill" style="width:${progressPct}%"></div>
    </div>

    ${mesoInfo ? `
    <!-- ── Compact tappable Meso-Chip ── -->
    <div class="wm-meso-chip-wrap">
      <button type="button" class="wm-meso-chip ${mesoPhaseCls}" onclick="toggleWmMesoNote('wm-meso-note-${w.id}')" title="Wochen-Hinweis anzeigen">
        <span class="wm-meso-dot"></span>
        <span>${mesoChipText}</span>
        <span class="wm-meso-caret">ⓘ</span>
      </button>
      <div class="wm-meso-note-drawer" id="wm-meso-note-${w.id}">
        <div class="wm-meso-note-title">${escapeHtmlIt2(mesoInfo.blockName)}${mesoInfo.focusLabel ? ' · ' + escapeHtmlIt2(mesoInfo.focusLabel) : ''}</div>
        <div class="wm-meso-note-body">${escapeHtmlIt2(mesoInfo.note || ('Woche ' + mesoInfo.weekNum + '/' + mesoInfo.totalWeeks + ' · Ziel: ' + mesoRirDisplay))}</div>
      </div>
    </div>` : ''}

    <!-- ── Exercise dots ── -->
    <div class="wm-dots">${dots}</div>

    <!-- ── Superset Banner (if linked) ── -->
    ${e.supersetGroup ? `
    <div class="ss-banner">
      <span class="ss-badge">SS ${e.supersetGroup}</span>
      <span style="font-size:0.74rem;color:var(--text2);font-weight:600">Supersatz mit:</span>
      ${ssPartners.map(p=>`<button type="button" class="ss-partner-btn" onclick="wmGoTo(${w.id},${p.idx})">↪ ${p.ex.name.length>20?p.ex.name.slice(0,18)+'…':p.ex.name}</button>`).join('')}
    </div>` : ''}

    <!-- ── Exercise title + context ── -->
    <div class="wm-ex-title">${e.name}</div>
    ${exSub ? `<div class="wm-ex-sub">${exSub}</div>` : '<div style="margin-bottom:6px"></div>'}

    <!-- ── Pinned Exercise Note (Feature 3) ── -->
    ${exPinNote ? `
    <button type="button" class="ex-pin-note" onclick="openExNoteModal(${w.id},'${eidSafe}')">
      <span style="font-size:0.95rem;flex-shrink:0">📌</span>
      <span class="ex-pin-note-text">${escapeHtmlIt2(exPinNote)}</span>
      <span style="font-size:0.72rem;color:var(--muted);flex-shrink:0">✎</span>
    </button>
    ` : `
    <button type="button" class="ex-pin-add" onclick="openExNoteModal(${w.id},'${eidSafe}')">📌 + Notiz anpinnen</button>
    `}

    <!-- ── Quick Tools Bar: Rest, Plates, Warm-up Pyramid, Superset ── -->
    <div class="wm-quick-tools">
      <button type="button" class="wm-tool-pill ${exHasCustomRest?'active':''}" onclick="openExRestModal(${w.id},'${eidSafe}')">
        <span class="tp-ico">⏱</span>
        <span>${exRestSec}s${exHasCustomRest?' ★':''}</span>
      </button>
      <button type="button" class="wm-tool-pill" onclick="openPlateCalcModal(${w.id},'${eidSafe}')">
        <span class="tp-ico">🏋️</span>
        <span>Scheiben</span>
      </button>
      <button type="button" class="wm-tool-pill" onclick="insertWarmupPyramid(${w.id},'${eidSafe}')">
        <span class="tp-ico">🔥</span>
        <span>Aufwärmen</span>
      </button>
      <button type="button" class="wm-tool-pill ${e.supersetGroup?'active':''}" onclick="openSupersetModal(${w.id},'${eidSafe}')">
        <span class="tp-ico">🔗</span>
        <span>${e.supersetGroup?'SS '+e.supersetGroup:'Supersatz'}</span>
      </button>
      <button type="button" class="wm-tool-pill wm-tool-swap" onclick="openSmartSwapModal('workout',${w.id},'${eidSafe}')" title="Gerät besetzt? Alternative wählen">
        <span class="tp-ico">⇄</span>
        <span>Alternative</span>
      </button>
      <button type="button" class="wm-tool-pill" onclick="openInlineExHistoryDrawer('${(e.name||'').replace(/\\/g,'\\\\').replace(/'/g,"\\'")}')" title="Letzte 5 Sessions anzeigen">
        <span class="tp-ico">📊</span>
        <span>Verlauf</span>
      </button>
      <button type="button" class="wm-tool-pill wm-tool-cues ${typeof isCuesOpen==='function'&&isCuesOpen('wk-'+e.id)?'active':''}" onclick="toggleWorkoutCues('wk-${eidSafe}','${(e.name||'').replace(/\\/g,'\\\\').replace(/'/g,"\\'")}')" title="Technik-Cues & Checkliste">
        <span class="tp-ico">📖</span>
        <span>Technik</span>
      </button>
    </div>
    ${typeof renderInlineCuesHTML==='function' ? renderInlineCuesHTML('wk-'+e.id, e.name) : ''}

    <!-- Context row: working set progress + meso set badge + last session -->
    <div class="wm-context-row">
      <span id="sp-${e.id}" class="wm-set-count">SÄTZE <span>${doneWorkCount}/${workSets.length}</span>${warmupCount>0?' <small style="color:var(--warn);font-weight:700">(+'+warmupCount+' W)</small>':''}</span>
      ${mesoSetBadge ? `<span class="wm-meso-set-badge ${mesoSetBadgeCls}">${mesoSetBadge}</span>` : ''}
      <span style="flex:1"></span>
      <span class="wm-last-perf">${hist.length && hist[0].topSet ? (hist[0].topSet?hist[0].topSet.kg:'—')+'kg × '+(hist[0].topSet?hist[0].topSet.reps:'—') : 'Erstes Mal'}</span>
    </div>

    <!-- ── Readiness Quick-Check Strip (Iteration 6) ── -->
    ${typeof renderReadinessCoachHTML==='function' ? renderReadinessCoachHTML(w, e, rec) : ''}

    <!-- ── Coach / SMART AI Recommendation Strip (Best-Practice Meso-Deload + Plan Ref) ── -->
    ${isMesoDeloadRec ? `
    <div class="wm-ai-strip meso-deload-strip">
      <div style="flex:1;min-width:0">
        <div class="wm-ai-label">COACH · MESO-DELOAD</div>
        <div class="wm-ai-value">Vorschlag: ${rec.kg} kg (−20 %)${rec.baseKg ? ' <span class="wm-ai-subkg">statt ' + rec.baseKg + ' kg</span>' : ''}</div>
        <div class="wm-ai-plan-ref">📋 ${escapeHtmlIt2(rec.mesoPlanRef)}</div>
      </div>
      <button type="button" class="wm-ai-apply meso-deload-apply" onclick="wmApplyRec(${w.id},'${eidSafe}',${si},${rec.kg},null,this)">${rec.kg} kg übernehmen</button>
    </div>
    ` : showRec ? `
    <div class="wm-ai-strip">
      <div style="flex:1;min-width:0">
        <div class="wm-ai-label">COACH · SMART AI</div>
        <div class="wm-ai-value">${recText}</div>
        ${rec.mesoPlanRef ? `<div class="wm-ai-plan-ref">📋 ${escapeHtmlIt2(rec.mesoPlanRef)}</div>` : ''}
      </div>
      <button type="button" class="wm-ai-apply" onclick="wmApplyRec(${w.id},'${eidSafe}',${si},${rec.kg},${rec.suggestedReps||'null'},this)">Übernehmen</button>
    </div>
    ` : showMesoHintOnly ? `
    <div class="wm-ai-strip meso-info-strip">
      <div style="flex:1;min-width:0">
        <div class="wm-ai-label">COACH · MESO ${escapeHtmlIt2(rec.mesoPhase)}</div>
        <div class="wm-ai-value">${rec.mesoPhase==='MEV' ? (rec.kg ? 'Einstieg halten (' + rec.kg + ' kg) · saubere Technik' : 'Einstiegswoche · saubere Technik') : (rec.mesoIsDeload ? 'Deload-Woche · leicht & kontrolliert' : 'Double Progression aktiv · Ziel ' + escapeHtmlIt2(rec.mesoTargetRIR))}</div>
        <div class="wm-ai-plan-ref">📋 ${escapeHtmlIt2(rec.mesoPlanRef)}</div>
      </div>
    </div>
    ` : `<div id="rd-${e.id}"></div>`}
    ${(showRec || isMesoDeloadRec) ? `<div id="rd-${e.id}" style="display:none">${buildCoachCard(rec, w.id, e.id, si)}</div>` : ''}

    <!-- ── Set chips ── -->
    <div class="wm-set-row" id="wm-chips-${e.id}">
      ${chips}
      <button class="wm-chip-add" onclick="addSet(${w.id},'${e.id}')">+</button>
    </div>

    <!-- ── Set-Type Selector for active set (Normal / W / D / F) ── -->
    <div class="st-type-bar" id="wm-stbar-${e.id}">
      <button type="button" class="st-type-pill ${activeSetType==='N'?'active-n':''}" onclick="setSetType(${w.id},'${eidSafe}',${si},'N')">Normal</button>
      <button type="button" class="st-type-pill ${activeSetType==='W'?'active-w':''}" onclick="setSetType(${w.id},'${eidSafe}',${si},'W')">W · Warm-up</button>
      <button type="button" class="st-type-pill ${activeSetType==='D'?'active-d':''}" onclick="setSetType(${w.id},'${eidSafe}',${si},'D')">D · Drop</button>
      <button type="button" class="st-type-pill ${activeSetType==='F'?'active-f':''}" onclick="setSetType(${w.id},'${eidSafe}',${si},'F')">F · Failure</button>
    </div>

    <!-- ── Inputs: GEWICHT + WIEDERHOLUNGEN ── -->
    <div class="wm-inputs">
      ${isTime ? `
        <div class="wm-input-block" style="flex:1">
          <div class="wm-input-label">Sekunden</div>
          <div class="wm-adj-row">
            <button class="wm-big-adj" onclick="adjReps(${w.id},'${e.id}',${si},-5)">−</button>
            <input class="wm-reps-val" id="wm-reps-${e.id}" type="number"
              value="${s.reps||''}" placeholder="—" inputmode="numeric"
              oninput="uf(${w.id},'${e.id}',${si},'reps',this.value)"
              onkeydown="if(event.key==='Enter'){wmCompleteSet(${w.id},'${e.id}',${si});event.target.blur();}">
            <button class="wm-big-adj" onclick="adjReps(${w.id},'${e.id}',${si},+5)">+</button>
          </div>
        </div>
      ` : `
        <div class="wm-input-block">
          <div class="wm-input-label">Gewicht</div>
          <div class="wm-adj-row">
            <button class="wm-big-adj" onclick="adjKg(${w.id},'${e.id}',${si},-2.5)">−</button>
            <input class="wm-kg-val ${s.kg&&!s.done?'pf':''}" id="wm-kg-${e.id}" type="number"
              value="${s.kg||''}" placeholder="—" inputmode="decimal"
              oninput="uf(${w.id},'${e.id}',${si},'kg',this.value);this.classList.remove('pf')">
            <button class="wm-big-adj" onclick="adjKg(${w.id},'${e.id}',${si},+2.5)">+</button>
          </div>
          <div class="wm-input-unit">kg</div>
        </div>
        <div class="wm-input-block">
          <div class="wm-input-label">Wdh</div>
          <div class="wm-adj-row">
            <button class="wm-big-adj" onclick="adjReps(${w.id},'${e.id}',${si},-1)">−</button>
            <input class="wm-reps-val" id="wm-reps-${e.id}" type="number"
              value="${s.reps||''}" placeholder="—" inputmode="numeric"
              oninput="uf(${w.id},'${e.id}',${si},'reps',this.value)"
              onkeydown="if(event.key==='Enter'){wmCompleteSet(${w.id},'${e.id}',${si});event.target.blur();}">
            <button class="wm-big-adj" onclick="adjReps(${w.id},'${e.id}',${si},+1)">+</button>
          </div>
        </div>
      `}
    </div>

    <!-- ── Compact RIR Input with Meso Target-RIR Hint ── -->
    <div class="wm-rir-row">
      <label class="wm-rir-label" for="wm-rir-${e.id}">RIR</label>
      <input class="wm-rir-input" id="wm-rir-${e.id}" type="number" min="0" max="5" step="0.5"
        value="${s.rir!=null?s.rir:''}"
        placeholder="${mesoRirDisplay ? 'Ziel: ' + mesoRirDisplay : 'RIR (0–5)'}"
        inputmode="decimal"
        oninput="uf(${w.id},'${eidSafe}',${si},'rir',this.value)">
      ${mesoRirDisplay ? `<span class="wm-rir-target ${mesoPhaseCls}">Ziel: ${mesoRirDisplay}</span>` : `<span class="wm-rir-hint">Wdh in Reserve</span>`}
    </div>

    <!-- ── PRIMARY CTA: SATZ ABSCHLIESSEN ── -->
    <button class="wm-done-btn ${allDone?'all-done':''}" id="wm-done-${e.id}"
      onclick="wmCompleteSet(${w.id},'${e.id}',${si})">
      ${allDone ? 'ÜBUNG FERTIG — WEITER' : formatDoneBtnLabel(e.sets, si)}
    </button>

    <!-- ── Previous set info (existing session data) ── -->
    ${lastSet && lastSet.kg && lastSet.reps ? `
    <div class="wm-prev-set">
      <span class="wm-prev-label">Letzter Satz</span>
      <span class="wm-prev-value">${lastSet.kg} kg × ${lastSet.reps}</span>
    </div>
    ` : ''}

    <!-- ── Secondary utility actions ── -->
    <div class="wm-set-util">
      <button class="wm-util-btn" onclick="removeSet(${w.id},'${e.id}')">− Satz</button>
      <button class="wm-util-btn" onclick="moveExPicker(${w.id},'${e.id}')">↕</button>
      <button class="wm-util-btn" onclick="replaceEx(${w.id},'${e.id}')">⟳ Ersetzen</button>
      <button class="wm-util-btn" onclick="addExToWk(${w.id})">＋ Übung</button>
      <button class="wm-util-btn" style="color:var(--danger)" onclick="removeExFromWk(${w.id},'${e.id}')">✕ Übung</button>
    </div>

    <!-- ── Bottom workout nav ── -->
    <div class="wm-nav">
      <button class="wm-nav-prev" onclick="wmGoTo(${w.id},${cur-1})" ${cur===0?'disabled':''}
        style="font-size:0.78rem;font-weight:600">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" style="vertical-align:middle;margin-right:4px"><polyline points="15 18 9 12 15 6"/></svg>
        Vorige
      </button>
      <div style="flex:1;text-align:center">
        ${isLast ? `
          <button class="wm-finish-btn" data-finish-wid="${w.id}" onclick="finishWorkout(${w.id})">
            Training beenden
          </button>
        ` : `
          <span class="wm-nav-label">${(e.name||'').length>22?(e.name||'').slice(0,20)+'…':(e.name||'')}</span>
        `}
      </div>
      <button class="wm-nav-next" onclick="wmGoTo(${w.id},${cur+1})" ${isLast?'disabled style="opacity:0.3"':''}
        style="font-size:0.78rem;font-weight:600">
        Nächste
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" style="vertical-align:middle;margin-left:4px"><polyline points="9 18 15 12 9 6"/></svg>
      </button>
    </div>
  </div>`;
}


function wmGoTo(wid, idx){
  clearRestTimer(); hideRestOverlay();
  const w=WKS.find(x=>x.id==wid); if(!w) return;
  idx=Math.max(0,Math.min(idx,w.exercises.length-1));
  if(!window._wmIdx) window._wmIdx={};
  window._wmIdx[wid]=idx;
  const newEx=w.exercises[idx];
  if(newEx && window._wmSetIdx) delete window._wmSetIdx[newEx.id];
  renderToday();
  document.getElementById('today-content').scrollTop=0;
  window.scrollTo(0,0);
}

function wmJumpToSet(wid, eid, targetSi){
  if(!window._wmSetIdx) window._wmSetIdx={};
  const w=WKS.find(x=>x.id==wid), e=w&&w.exercises.find(x=>String(x.id)===String(eid));
  if(!e) return;
  // If tapping a done set chip — mark it undone (undo)
  if(e.sets[targetSi] && e.sets[targetSi].done){
    e.sets[targetSi].done = false;
    sv();
  }
  window._wmSetIdx[eid]=targetSi;
  wmRefreshExView(wid,e,targetSi);
}

function wmRefreshExView(wid, e, forceSi){
  const eid=e.id;
  const si = forceSi!==undefined ? forceSi
    : (window._wmSetIdx&&window._wmSetIdx[eid]!==undefined ? window._wmSetIdx[eid]
    : Math.max(0,e.sets.findIndex(s=>!s.done)));
  const s=e.sets[si]||{kg:'',reps:'',done:false};
  // Chips (with Set-Type badges)
  const chipsEl=document.getElementById('wm-chips-'+eid);
  if(chipsEl) chipsEl.innerHTML=renderWmSetChips(wid, e, si)+`<button class="wm-chip-add" onclick="addSet(${wid},'${eid}')">+</button>`;
  // Set-Type Bar
  const stBar=document.getElementById('wm-stbar-'+eid);
  if(stBar){
    const stCur=getSetType(s);
    const eidS=String(eid).replace(/'/g,"''");
    stBar.innerHTML=`
      <button type="button" class="st-type-pill ${stCur==='N'?'active-n':''}" onclick="setSetType(${wid},'${eidS}',${si},'N')">Normal</button>
      <button type="button" class="st-type-pill ${stCur==='W'?'active-w':''}" onclick="setSetType(${wid},'${eidS}',${si},'W')">W · Warm-up</button>
      <button type="button" class="st-type-pill ${stCur==='D'?'active-d':''}" onclick="setSetType(${wid},'${eidS}',${si},'D')">D · Drop</button>
      <button type="button" class="st-type-pill ${stCur==='F'?'active-f':''}" onclick="setSetType(${wid},'${eidS}',${si},'F')">F · Failure</button>`;
  }
  // Inputs — update value AND oninput to always point at correct si
  const kgEl=document.getElementById('wm-kg-'+eid);
  const repsEl=document.getElementById('wm-reps-'+eid);
  const exType=getExType(e.name);
  if(kgEl && exType!=='time'){
    kgEl.value=s.kg||'';
    kgEl.className='wm-kg-val'+(s.kg&&!s.done?' pf':'');
    kgEl.oninput=function(){uf(wid,eid,si,'kg',this.value);this.classList.remove('pf');};
  }
  if(repsEl){
    repsEl.value=s.reps||'';
    repsEl.oninput=function(){uf(wid,eid,si,'reps',this.value);if(typeof updateVelocityIndicator==='function')updateVelocityIndicator(e.name,kgEl&&kgEl.value,this.value,e.sets[si]&&e.sets[si].rir,eid);};
    repsEl.onkeydown=function(ev){if(ev.key==='Enter'){wmCompleteSet(wid,eid,si);this.blur();}};
  }
  const rirEl=document.getElementById('wm-rir-'+eid);
  if(rirEl){
    rirEl.value=(s.rir!=null&&s.rir!=='')?s.rir:'';
    rirEl.oninput=function(){uf(wid,eid,si,'rir',this.value);};
  }
  // Counter (working sets + warm-up count)
  const spEl=document.getElementById('sp-'+eid);
  if(spEl){
    const ws=e.sets.filter(isWorkingSet);
    const dw=ws.filter(st=>st.done).length;
    const wu=e.sets.length-ws.length;
    spEl.innerHTML='SÄTZE <span>'+dw+'/'+ws.length+'</span>'+(wu>0?' <small style="color:var(--warn);font-weight:700">(+'+wu+' W)</small>':'');
  }
  // Done button
  const doneBtn=document.getElementById('wm-done-'+eid);
  if(doneBtn){
    const allDone=e.sets.length>0&&e.sets.every(s=>s.done);
    doneBtn.className='wm-done-btn'+(allDone?' all-done':'');
    doneBtn.textContent=allDone?'ÜBUNG FERTIG — WEITER':formatDoneBtnLabel(e.sets, si);
    // Always update onclick to current si — never leave stale handler
    doneBtn.onclick=function(){wmCompleteSet(wid,eid,si);};
  }
  // Update adjKg/adjReps onclick with correct si
  const kgMinus=kgEl&&kgEl.previousElementSibling;
  const kgPlus=kgEl&&kgEl.nextElementSibling;
  if(kgMinus) kgMinus.onclick=function(){adjKg(wid,eid,si,-2.5);};
  if(kgPlus)  kgPlus.onclick=function(){adjKg(wid,eid,si,+2.5);};
  // Find reps +/- buttons via .wm-adj-row parent
  const repsRow=repsEl&&repsEl.closest('.wm-adj-row');
  if(repsRow){
    const rBtns=repsRow.querySelectorAll('.wm-big-adj');
    if(rBtns[0]) rBtns[0].onclick=function(){adjReps(wid,eid,si,-1);};
    if(rBtns[1]) rBtns[1].onclick=function(){adjReps(wid,eid,si,+1);};
  }
  // oninput/onkeydown handled above via .oninput/.onkeydown assignment
  // Auto-focus
  setTimeout(()=>{
    if(s.kg&&!s.reps){if(repsEl){repsEl.focus();repsEl.select();}}
    else if(!s.kg){if(kgEl){kgEl.focus();kgEl.select();}}
  },60);
  // Coach card
  const rec=getRec(e.name,e.sets.length,getActiveProfile().id);
  const de=document.getElementById('rd-'+eid);
  if(de) de.innerHTML=buildCoachCard(rec,wid,eid,si);
  const pe=document.getElementById('rp-'+eid);
  if(pe) pe.innerHTML=rPills(rec.pills);
}

function wmCompleteSet(wid, eid, si){
  const w=WKS.find(x=>x.id==wid);
  const e=w&&w.exercises.find(x=>String(x.id)===String(eid));
  if(!e||si<0||si>=e.sets.length) return;
  // If all sets already done → navigate, skip validation
  const _alreadyAllDone=e.sets.length>0&&e.sets.every(s=>s.done);
  if(!_alreadyAllDone){
    // Read current input values
    const _kgEl=document.getElementById('wm-kg-'+eid);
    const _rpEl=document.getElementById('wm-reps-'+eid);
    const _rirEl=document.getElementById('wm-rir-'+eid);
    if(_kgEl&&_kgEl.value) e.sets[si].kg=_kgEl.value;
    if(_rpEl&&_rpEl.value) e.sets[si].reps=_rpEl.value;
    if(_rirEl&&_rirEl.value!=='') e.sets[si].rir=_rirEl.value;
    // Validate reps > 0 before saving
    const _reps=parseFloat(e.sets[si].reps);
    const _isTime=getExType&&getExType(e.name)==='time';
    if(!_isTime&&(!e.sets[si].reps||_reps<=0)){
      showToast('Bitte Wdh eingeben'); return;
    }
    e.sets[si].done=true;
  }
  sv();
  // Unlock Web Audio on user gesture & maintain Wake Lock
  if(typeof unlockGymAudio==='function') unlockGymAudio();
  if(typeof acquireWakeLock==='function' && getGymPwaCfg().wakeLock) acquireWakeLock();

  // Check PR — CRITICAL: exclude Warm-up ('W') sets and Deload workouts
  const _s=e.sets[si];
  const _isDlPr=(typeof isWorkoutDeload==='function')?isWorkoutDeload(w):!!(w&&(w.isDeload||w.mesoPhase==='DELOAD'));
  if(!_isDlPr && _s.kg && _s.reps && isWorkingSet(_s)){
    const _pr=checkPR(e.name,_s.kg,_s.reps);
    if(_pr){showPRToast(e.name,_s.kg,_s.reps,_pr);window._sessionPR=true;}
  }

  // Superset flow: smoothly advance to paired exercise
  const _ssRest = getExerciseRestSec(e.name);
  if(e.supersetGroup){
    const _ssGroup = w.exercises
      .map((ex,idx)=>({ex,idx}))
      .filter(item=>item.ex.supersetGroup===e.supersetGroup);
    if(_ssGroup.length > 1){
      const myPos = _ssGroup.findIndex(item=>String(item.ex.id)===String(eid));
      let nextPartner = null;
      let wrappedAround = false;
      for(let offset=1; offset<_ssGroup.length; offset++){
        const pos = (myPos + offset) % _ssGroup.length;
        const cand = _ssGroup[pos];
        if(cand.ex.sets.some(st=>!st.done)){
          nextPartner = cand;
          if(pos < myPos) wrappedAround = true;
          break;
        }
      }
      if(nextPartner){
        if(!window._wmIdx) window._wmIdx={};
        window._wmIdx[wid] = nextPartner.idx;
        if(window._wmSetIdx) delete window._wmSetIdx[nextPartner.ex.id];
        if(wrappedAround){
          startRestTimer(_ssRest);
        } else {
          clearRestTimer(); hideRestOverlay();
          showToast('🔗 Supersatz → ' + nextPartner.ex.name);
        }
        renderToday();
        const tc=document.getElementById('today-content');
        if(tc) tc.scrollTop=0;
        window.scrollTo({top:0,behavior:'smooth'});
        return;
      }
    }
  }

  // Normal flow: Start per-exercise rest timer (unless all done)
  const allDone=e.sets.every(s=>s.done);
  if(allDone){
    if(window._wmSetIdx) delete window._wmSetIdx[eid];
    const cur=w.exercises.findIndex(x=>String(x.id)===String(eid));
    const isLastEx = cur>=w.exercises.length-1;
    if(!isLastEx){
      wmGoTo(wid,cur+1);
    } else {
      showToast('\u{1F3C6} Alle Übungen fertig!');
      renderToday();
    }
  } else {
    startRestTimer(_ssRest);
  }
  if(!allDone) {
    const nextSi=e.sets.findIndex((s,i)=>i>si&&!s.done);
    const newSi=nextSi>=0?nextSi:si;
    if(!window._wmSetIdx) window._wmSetIdx={};
    window._wmSetIdx[eid]=newSi;
    wmRefreshExView(wid,e,newSi);
  }
}

function wmFocusEx(wid,eid){const w=WKS.find(x=>x.id==wid);if(!w)return;const idx=w.exercises.findIndex(e=>String(e.id)===String(eid));if(idx>=0)wmGoTo(wid,idx);}
function wmNextEx(wid,eid){wmFocusEx(wid,eid);}
function wmRenderSets(wid,e){setTimeout(()=>wmRefreshExView(wid,e),10);return `<div id="sets-${e.id}" style="display:none"></div>`;}
function _wmUpdateProgress(wid){renderToday();}


function renderHistory(){
  var today=new Date().toISOString().split('T')[0];
  var past=WKS.filter(function(w){return w.date!==today||w.finished===true;}).sort(function(a,b){return b.date.localeCompare(a.date);});
  var el=document.getElementById('history-list');if(!el)return;
  if(!past.length){el.innerHTML='<div class="es"><div class="ei">📋</div><p>Noch kein vergangenes Training</p></div>';return;}
  var PAGE=12;window._histPage=window._histPage||0;
  var items=past.slice(0,PAGE*(window._histPage+1));
  var hasMore=items.length<past.length;
  function rWk(w){
  var doneSets = w.exercises.reduce(function(a,e){
    return a+(e.sets?e.sets.filter(function(s){return s&&s.done&&isWorkingSet(s);}).length:0);},0);
  var totalSets = w.exercises.reduce(function(a,e){return a+(e.sets?e.sets.filter(isWorkingSet).length:0);},0);
  var ts = doneSets || totalSets;
  var tv = Math.round(w.exercises.reduce(function(a,e){
    return a+(e.sets?e.sets.filter(isWorkingSet).reduce(function(b,s){
      return b+(parseFloat(s.kg)||0)*(parseInt(s.reps)||0);},0):0);},0));
  var sc = w.finished?(function(){try{return scoreWorkout(w);}catch(e){return null;}})():null;
  var gradeColor = sc?sc.color:'var(--muted)';

  var metaParts = [];
  metaParts.push(w.exercises.length+' Üb.');
  if(ts) metaParts.push(ts+' Sätze');
  if(tv) metaParts.push(tv+' kg');

  return '<div class="hist-item">'
    // ── Card header ────────────────────────────────────────────
    +'<div onclick="togHist('+w.id+')" style="padding:14px 16px;cursor:pointer;display:flex;align-items:stretch;gap:12px">'
      // Score accent line
      +(sc?'<div style="width:3px;border-radius:2px;flex-shrink:0;background:'+gradeColor+';opacity:0.6"></div>':'')
      // Content
      +'<div style="flex:1;min-width:0">'
        // Name + actions row
        +'<div style="display:flex;align-items:center;gap:8px;margin-bottom:4px">'
          +'<span style="font-size:0.95rem;font-weight:700;color:var(--text);flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+w.name+'</span>'
          +(sc?'<span style="font-size:0.68rem;font-weight:800;color:'+gradeColor+';background:'+gradeColor+'18;border-radius:4px;padding:1px 6px;flex-shrink:0">'+sc.grade+'</span>':'')
          +(w.finished?'<button onclick="event.stopPropagation();openShareCardModal('+w.id+')" title="Share-Card (PNG)" style="background:none;border:none;color:var(--accent);font-size:0.84rem;cursor:pointer;padding:2px 4px;touch-action:manipulation;flex-shrink:0">📸</button>':'')+(w.note?'<button onclick="event.stopPropagation();openNoteModal('+w.id+')" style="background:none;border:none;color:var(--muted);font-size:0.78rem;cursor:pointer;padding:0;touch-action:manipulation;flex-shrink:0">📝</button>':'')
          +'<button onclick="event.stopPropagation();delWk('+w.id+')" style="background:none;border:none;color:var(--muted);cursor:pointer;padding:0;font-size:0.82rem;touch-action:manipulation;flex-shrink:0">🗑</button>'
        +'</div>'
        // Date + meta
        +'<div style="font-size:0.75rem;color:var(--muted)">'
          +fd(w.date)+' &nbsp;·&nbsp; '+metaParts.join(' · ')
        +'</div>'
      +'</div>'
    +'</div>'
    // ── Expanded exercises ────────────────────────────────────
    +'<div data-hid="'+w.id+'" class="hist-body" style="border-top:1px solid var(--border)">'
      +w.exercises.map(function(e){
        var workS=(e.sets||[]).filter(isWorkingSet);
        var mk=workS.length?Math.max.apply(null,workS.map(function(s){return parseFloat(s.kg)||0;})):0;
        var ssTag=e.supersetGroup?' <span class="st-badge-mini" style="background:var(--accent-bg);color:var(--accent);border:1px solid var(--accent-border)">SS '+e.supersetGroup+'</span>':'';
        return '<div style="margin-bottom:8px">'
          +'<div class="flex-between" style="margin-bottom:4px">'
            +'<span class="hist-ex-name">'+e.name+ssTag+'</span>'
            +(mk?'<span style="font-size:var(--text-small);color:var(--accent);font-weight:600">Max '+mk+' kg</span>':'')
          +'</div>'
          +'<div style="display:flex;flex-wrap:wrap;gap:4px">'
          +(e.sets||[]).map(function(s,i){
            var kg=s.kg||'—';
            var reps=s.reps&&parseFloat(s.reps)>0?s.reps:'—';
            var stT=getSetType(s);
            var bdg=stT!=='N'?'<span class="st-badge-mini st-'+stT.toLowerCase()+'" style="margin-right:4px">'+stT+'</span>':'';
            var lbl=stT==='N'?(getWorkingSetNumber(e.sets,i)+': '):'';
            return '<span style="background:var(--bg);border:1px solid var(--border);border-radius:5px;font-size:var(--text-caption);padding:2px 7px;color:var(--muted);display:inline-flex;align-items:center">'+bdg+lbl+kg+'×'+reps+'</span>';
          }).join('')
          +'</div></div>';
      }).join('')
      +'<div class="it6-export-row">'
        +'<button type="button" class="it6-share-btn" onclick="event.stopPropagation();openShareCardModal('+w.id+')">📸 Share-Card</button>'
        +'<button type="button" class="it6-fit-btn" onclick="event.stopPropagation();exportWorkoutToGarminFit('+w.id+')">⌚ Garmin .FIT exportieren</button>'
      +'</div>'
    +'</div>'
  +'</div>';
}
  // Post-workout screen at top
  if (window._postWorkoutWid && el) {
    var _d = buildPostWorkoutData();
    var _pwHTML = '';
    try { _pwHTML = _buildPostWorkoutHTML(_d); } catch(e2) { console.error('PW HTML error:', e2); }
    var _histHTML = items.map(rWk).join('')+(hasMore?'<button id="hist-load-more" onclick="window._histPage=(window._histPage||1)+1;renderHistory()" style="width:100%;margin-top:12px;padding:12px;background:var(--surface);border:1px solid var(--border);border-radius:var(--r-md);color:var(--text2);font-family:inherit;font-size:0.82rem;cursor:pointer">Mehr laden</button>':'');
    var _dismissHTML = '<button onclick="window._postWorkoutWid=null;renderHistory()" style="width:100%;background:var(--surface);border:1px solid var(--border);border-radius:var(--r-md);color:var(--muted);font-family:inherit;font-size:0.78rem;font-weight:600;padding:10px;cursor:pointer;touch-action:manipulation;margin:4px 0 16px">↓ Verlauf anzeigen</button>';
    el.innerHTML = _pwHTML + _dismissHTML + _histHTML;
    // Fire confetti
    setTimeout(function(){ try{ launchConfetti(_d.prHighlight?120:(_d.sc&&_d.sc.grade==='A'?80:40)); }catch(e3){} }, 300);
    // Wire star buttons
    setTimeout(function(){
      var _gb=document.getElementById('pw-goto-history-btn');
      if(_gb)_gb.onclick=function(){gotoHistory();};
    }, 100);
  } else {
  el.innerHTML=items.map(rWk).join('')+(hasMore?'<button id="hist-load-more" onclick="window._histPage=(window._histPage||0)+1;renderHistory()">+ '+(past.length-items.length)+' weitere laden</button>':'');
  }
}

function togHist(id){const el=document.querySelector('[data-hid="'+id+'"]');if(!el)return;const h=el.style.display===''||el.style.display==='none';el.style.display=h?'block':'none';}

function renderLog(){
try{

  const todayVisible = document.getElementById('log-today') && document.getElementById('log-today').style.display !== 'none';
  const el = document.getElementById('today-content') || document.getElementById('history-list');
  if(!el) return;
  if(document.getElementById('stab-history') && document.getElementById('stab-history').classList.contains('active')){
    renderHistory();
  } else {
    renderToday();
  }

}catch(e){console.error("renderLog error:",e);}
}

// ── PLANS ─────────────────────────────────────────────────────────────────────

// ── Move exercise within a plan ───────────────────────────────
function movePlanExPicker(pid, eid) {
  var all = [...PRESETS, ...PLANS];
  var plan = all.find(function(p){ return String(p.id)===String(pid); });
  if (!plan || !plan.exercises || plan.exercises.length < 2) return;
  var fromIdx = plan.exercises.findIndex(function(e){ return String(e.id)===String(eid); });
  if (fromIdx < 0) return;
  var exName = plan.exercises[fromIdx].name;

  var old = document.getElementById('mo-move-plan-ex');
  if (old) old.parentNode.removeChild(old);

  var el = document.createElement('div');
  el.className = 'mo open'; el.id = 'mo-move-plan-ex';
  el.addEventListener('click', function(ev){ if(ev.target===el) el.parentNode.removeChild(el); });

  var md = document.createElement('div');
  md.className = 'md'; md.style.cssText = 'max-height:75vh;overflow-y:auto';

  var h = document.createElement('h2');
  h.textContent = '↕ ' + (exName.length>22 ? exName.slice(0,20)+'…' : exName) + ' verschieben';
  md.appendChild(h);

  var sub = document.createElement('div');
  sub.style.cssText = 'font-size:0.75rem;color:var(--muted);margin-bottom:14px';
  sub.textContent = 'Wo soll diese Übung stehen?';
  md.appendChild(sub);

  plan.exercises.forEach(function(e, toIdx) {
    var isCurrent = toIdx === fromIdx;
    var btn = document.createElement('button');
    btn.style.cssText = [
      'display:flex;align-items:center;gap:10px;width:100%;',
      'background:' + (isCurrent ? '#FF5A00' : 'var(--surface)') + ';',
      'border:1px solid var(--border);border-radius:10px;',
      'color:' + (isCurrent ? '#fff' : 'var(--text)') + ';',
      'font-family:inherit;font-size:0.85rem;font-weight:600;',
      'padding:11px 14px;cursor:pointer;touch-action:manipulation;',
      'margin-bottom:8px;text-align:left;'
    ].join('');
    btn.innerHTML = '<span style="font-size:0.75rem;opacity:0.6;min-width:20px">' + (toIdx+1) + '.</span>'
      + '<span style="flex:1">' + e.name + '</span>'
      + (isCurrent ? '<span style="font-size:0.7rem;opacity:0.8">← hier</span>' : '');
    if (!isCurrent) {
      btn.addEventListener('click', function() {
        var exs = plan.exercises;
        var moved = exs.splice(fromIdx, 1)[0];
        exs.splice(toIdx, 0, moved);
        sv();
        el.parentNode.removeChild(el);
        renderPlans();
        // Re-open the plan accordion after re-render
        setTimeout(function(){ _reopenPlan(pid); }, 80);
        showToast('✓ Übung verschoben');
      });
    }
    md.appendChild(btn);
  });

  var cancel = document.createElement('button');
  cancel.className = 'bc'; cancel.style.width = '100%';
  cancel.textContent = 'Abbrechen';
  cancel.addEventListener('click', function(){ el.parentNode.removeChild(el); });
  md.appendChild(cancel);
  el.appendChild(md);
  document.body.appendChild(el);
}


// ── Plan exercise drag-to-reorder ────────────────────────────

// ── AI Plan Suggestion ────────────────────────────────────────
var _aiPlanCache = null;


// ── Muscle load tracking ──────────────────────────────────────
function getTrainedMuscles(wk) {
  var muscles = {};
  if (!wk || !wk.exercises) return muscles;
  wk.exercises.forEach(function(e) {
    if (!e || !e.name) return;
    var dbEx = EX_DB.find(function(x){ return x && x.n === e.name; });
    if (!dbEx || !dbEx.m) return;
    muscles[dbEx.m] = (muscles[dbEx.m] || 0) + 1;
    if (dbEx.s) dbEx.s.forEach(function(sec){ if(sec) muscles[sec] = (muscles[sec]||0) + 0.5; });
  });
  return muscles;
}

function getRecentMuscleLoad(n) {
  n = n || 3;
  var recent = WKS.filter(function(w){ return w && w.finished; })
    .sort(function(a,b){ return b.date.localeCompare(a.date); })
    .slice(0, n);
  var load = {};
  recent.forEach(function(wk, idx) {
    var weight = 1 - (idx * 0.25);
    var muscles = getTrainedMuscles(wk);
    Object.keys(muscles).forEach(function(m){
      load[m] = (load[m] || 0) + muscles[m] * weight;
    });
  });
  return load;
}

function generateAiPlanSuggestion() {
  var gymEq = getGymEq();
  var profile = getActiveProfile();
  var recentLoad = (typeof getRecentMuscleLoad === 'function') ? getRecentMuscleLoad(5) : {};

  // Find undertrained muscles
  var allMuscles = ['Brust','Rücken','Schulter','Bizeps','Trizeps','Beine','Gesäß','Core'];
  var sorted = allMuscles.slice().sort(function(a,b){
    return (recentLoad[a]||0) - (recentLoad[b]||0);
  });

  // Pick top 3-4 undertrained muscles
  var priority = sorted.slice(0, 4);

  // Select exercises per muscle
  var exercises = [];
  priority.forEach(function(muscle) {
    var available = (EX_DB || []).filter(function(e) {
      return e && e.n && e.m === muscle && (gymEq.includes(e.eq||'') || (e.eq||'') === 'KG');
    });
    if (!available.length) return;
    // Prefer compound movements first
    var compound = available.filter(function(e){ return ['push','pull','squat','hinge'].includes(e.type); });
    var iso = available.filter(function(e){ return !['push','pull','squat','hinge'].includes(e.type); });
    var picks = (compound.length ? [compound[0]] : []).concat(iso.slice(0,1));
    picks.slice(0,2).forEach(function(e){
      exercises.push({
        id: 'ai-' + Date.now() + Math.random(),
        name: e.n,
        sets: profile.compoundSets || 3,
        reps: profile.compoundReps || '8'
      });
    });
  });

  if (!exercises.length) return null;

  // Name based on muscles
  var mainMuscles = priority.slice(0,2);
  var name = mainMuscles.join(' & ') + ' — KI Plan';

  return {
    name: name,
    exercises: exercises,
    muscles: priority,
    isAiGenerated: true
  };
}

function createAiPlan() {
  var suggestion = _aiPlanCache || generateAiPlanSuggestion();
  if (!suggestion) { showToast('Nicht genug Daten für KI-Plan'); return; }
  var newId = 'plan-ai-' + Date.now();
  PLANS.unshift({
    id: newId,
    name: suggestion.name,
    isActive: false,
    exercises: suggestion.exercises.map(function(e){
      return { id: Date.now()+Math.random(), name: e.name, sets: e.sets, reps: e.reps };
    }),
    isAiGenerated: true
  });
  sv(); renderPlans();
  showToast('✓ KI-Plan erstellt');
  setTimeout(function(){
    var el = document.getElementById('plan-card-' + newId);
    if(el){ el.scrollIntoView({behavior:'smooth',block:'center'});
      el.style.transition='box-shadow 0.3s';
      el.style.boxShadow='0 0 0 2px #FF5A00';
      setTimeout(function(){el.style.boxShadow='';},2000); }
  },150);
}

function refreshAiSuggestion() {
  _aiPlanCache = generateAiPlanSuggestion();
  var card = document.getElementById('ai-suggestion-card');
  if (card) _renderAiCard(card);
}

function _renderAiCard(container) {
  try {
  var s = _aiPlanCache || (_aiPlanCache = generateAiPlanSuggestion());
  if (!s) {
    container.innerHTML = '';
    return;
  }
  var muscles = (s.muscles||[]).map(function(m){
    return '<span class="plan-ai-chip">'+m+'</span>';
  }).join('');
  var exNames = s.exercises.slice(0,3).map(function(e){
    return e.name.split(' ')[0];
  }).join(' · ');
  container.innerHTML =
    '<div class="plan-ai-title">SMART AI · EMPFOHLEN FÜR DICH</div>'+
    '<div class="plan-ai-name">'+s.name+'</div>'+
    '<div class="plan-ai-sub">'+s.exercises.length+' Übungen · '+exNames+(s.exercises.length>3?' +mehr':'')+'</div>'+
    '<div class="plan-ai-muscles">'+muscles+'</div>'+
    '<button class="plan-ai-create" onclick="createAiPlan()">DIESEN PLAN ERSTELLEN</button>'+
    '<button class="plan-ai-refresh" onclick="refreshAiSuggestion()">↻ Anderen Vorschlag</button>';
  } catch(e) { console.warn('AI card error:', e); container.innerHTML = ''; }
}


function _buildPlanExRow(pid, e) {
  var eid = e.id;
  var row = document.createElement('div');
  row.className = 'plrow';
  row.setAttribute('data-eid', eid);
  row.setAttribute('data-pid', pid);
  var nameSpan = document.createElement('span');
  nameSpan.style.cssText = 'font-size:0.8rem;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--text)';
  nameSpan.textContent = e.name;
  row.appendChild(nameSpan);
  var setsInput = document.createElement('input');
  setsInput.type = 'tel'; setsInput.inputMode = 'numeric'; setsInput.value = e.sets;
  setsInput.setAttribute('pattern', '[0-9]*');
  setsInput.setAttribute('data-field', 'sets');
  row.appendChild(setsInput);
  var repsInput = document.createElement('input');
  repsInput.type = 'tel'; repsInput.inputMode = 'numeric'; repsInput.value = e.reps;
  repsInput.setAttribute('pattern', '[0-9]*');
  repsInput.setAttribute('data-field', 'reps');
  row.appendChild(repsInput);
  var swapBtn = document.createElement('button');
  swapBtn.className = 'bi pl-swap-btn';
  swapBtn.style.cssText = 'width:28px;min-width:28px;font-size:0.82rem;color:var(--accent)';
  swapBtn.setAttribute('data-action', 'swapex');
  swapBtn.setAttribute('title', 'Gerät besetzt? Alternative wählen');
  swapBtn.textContent = '⇄';
  row.appendChild(swapBtn);
  var moveBtn = document.createElement('button');
  moveBtn.style.cssText = 'background:var(--surface);border:1px solid var(--border);border-radius:6px;width:28px;min-width:28px;height:30px;flex-shrink:0;display:flex;align-items:center;justify-content:center;cursor:pointer;touch-action:manipulation';
  moveBtn.setAttribute('data-action', 'moveex');
  moveBtn.innerHTML = '<svg width="10" height="14" viewBox="0 0 10 14" fill="none" stroke="#9A9DA3" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="2,5 5,1 8,5"/><polyline points="2,9 5,13 8,9"/></svg>';
  row.appendChild(moveBtn);
  var delBtn = document.createElement('button');
  delBtn.className = 'bi'; delBtn.style.cssText = 'width:28px;min-width:28px'; delBtn.textContent = '✕';
  delBtn.setAttribute('data-action', 'delex');
  row.appendChild(delBtn);
  return row.outerHTML;
}


function _reopenPlan(pid) {
  var body = document.getElementById('pl-edit-' + pid);
  if (!body) return;
  body.classList.add('open');
  var card = document.getElementById('plan-card-' + pid);
  if (card) {
    var chevron = card.querySelector('.pcard-chevron');
    if (chevron) chevron.style.transform = 'rotate(180deg)';
  }
}

function renderPlans(){
  var page = document.getElementById('page-plans');
  if(!page) return;

  // Build full page HTML
  var html = '<div style="padding:12px 0 80px">';

  // ── AI Plan Suggestion ──────────────────────────────────
  html += '<div id="ai-suggestion-card" class="plan-ai-card"></div>';

  // ── Mesozyklus- & Periodisierungs-Planer (Iteration 4) ──
  html += '<div id="it4-mesocycle-root">' + (typeof renderMesocycleSectionHTML === 'function' ? renderMesocycleSectionHTML() : '') + '</div>';

  // ── Create buttons row ──────────────────────────────────
  html += '<div class="plan-create-row">';
  html += '<button class="plan-create-btn" onclick="_wizBlankPlan()">';
  html += '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>';
  html += 'Eigener Plan</button>';
  html += '<button class="plan-create-btn" onclick="_wizOpen()">';
  html += '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>';
  html += 'Vorlage</button>';
  html += '</div>';

  // ── My Plans ────────────────────────────────────────────
  html += '<div class="plans-sec-hdr"><span class="plans-sec-title">MEINE PLÄNE</span>';
  html += '<span style="font-size:0.65rem;color:var(--muted)">'+PLANS.length+' Pläne</span></div>';

  if(!PLANS.length){
    html += '<div style="background:var(--surface);border:1px dashed var(--border);border-radius:var(--r-lg);padding:24px;text-align:center;margin-bottom:20px">';
    html += '<div style="font-size:0.88rem;color:var(--muted);margin-bottom:6px">Noch keine eigenen Pläne</div>';
    html += '<div style="font-size:0.72rem;color:var(--subtle)">KI-Plan erstellen oder Vorlage übernehmen</div>';
    html += '</div>';
  } else {
    PLANS.forEach(function(p){
      var isActive = p.isActive;
      var exCount = p.exercises ? p.exercises.length : 0;
      var catLabel = p.cat || (p.isAiGenerated ? 'KI-Plan' : '');
      var tags = (p.exercises||[]).slice(0,5).map(function(e){
        return '<span class="pcard-tag">'+e.name.split(' ')[0]+'</span>';
      }).join('');
      if(exCount>5) tags += '<span class="pcard-tag" style="color:var(--muted)">+'+( exCount-5)+'</span>';

      html += '<div class="pcard'+(isActive?' pcard-active':'')+'" id="plan-card-'+p.id+'">';
      // Header
      html += '<div class="pcard-head" onclick="togPlan(\'' + p.id + '\',this)">';
      if(isActive) html += '<div class="pcard-active-dot"></div>';
      html += '<div style="flex:1;min-width:0">';
      html += '<div class="pcard-name">'+p.name+'</div>';
      html += '</div>';
      if(isActive) html += '<span class="pcard-active-badge">AKTIV</span>';
      html += '<svg style="margin-left:8px;flex-shrink:0;color:var(--muted);transition:transform 0.2s" class="pcard-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><polyline points="6,9 12,15 18,9"/></svg>';
      html += '</div>';

      // Meta
      html += '<div class="pcard-meta">'+exCount+' Übungen'+(catLabel?' · '+catLabel:'')+'</div>';

      // Tags
      if(exCount>0) html += '<div class="pcard-tags">'+tags+'</div>';

      // Expandable edit body
      html += '<div class="pcard-body" id="pl-edit-'+p.id+'">';
      html += '<div style="padding:12px 14px">';
      if(exCount){
        // Header row
        html += '<div style="display:flex;align-items:center;gap:6px;padding:0 2px 8px">';
        html += '<span style="flex:1;font-size:0.55rem;font-weight:800;text-transform:uppercase;letter-spacing:0.1em;color:var(--muted)">Übung</span>';
        html += '<span style="width:42px;font-size:0.55rem;font-weight:800;text-transform:uppercase;letter-spacing:0.1em;color:var(--muted);text-align:center">Sätze</span>';
        html += '<span style="width:42px;font-size:0.55rem;font-weight:800;text-transform:uppercase;letter-spacing:0.1em;color:var(--muted);text-align:center">Wdh</span>';
        html += '<span style="width:28px"></span><span style="width:28px"></span>';
        html += '</div>';
        (p.exercises||[]).forEach(function(e){ html += _buildPlanExRow(p.id, e); });
      } else {
        html += '<div style="font-size:0.8rem;color:var(--muted);padding:4px 0 8px">Noch keine Übungen</div>';
      }
      html += '<button class="addex" data-action="addex" data-pid="'+p.id+'">＋ Übung hinzufügen</button>';
      html += '</div>';
      html += '</div>'; // pcard-body

      // Actions — use data-attributes to avoid quote escaping
      html += '<div class="pcard-actions" data-pid="'+p.id+'">';
      if(isActive){
        html += '<button class="pcard-btn-primary dimmed">'+'✓'+' Aktiv</button>';
      } else {
        html += '<button class="pcard-btn-primary" data-action="activate">Als aktiv setzen</button>';
      }
      html += '<button class="pcard-btn-icon" data-action="start" title="Start">';
      html += '<svg viewBox="0 0 24 24" fill="currentColor" width="13" height="13"><polygon points="5,3 19,12 5,21"/></svg></button>';
      html += '<button class="pcard-btn-icon" data-action="copy" title="Kopieren">';
      html += '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="13" height="13"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg></button>';
      html += '<button class="pcard-btn-icon" data-action="edit" title="Umbenennen">';
      html += '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="13" height="13"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></button>';
      html += '<button class="pcard-btn-icon danger" data-action="delete" title="Löschen">';
      html += '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="13" height="13"><polyline points="3,6 5,6 21,6"/><path d="M19,6l-1,14a2,2,0,0,1-2,2H8a2,2,0,0,1-2-2L5,6"/><path d="M10,11v6M14,11v6"/></svg></button>';
      html += '</div>'; // pcard-actions
      html += '</div>'; // pcard
    });
  }

  // ── Templates horizontal scroll ─────────────────────────
  html += '<div class="plans-sec-hdr" style="margin-top:4px">';
  html += '<span class="plans-sec-title">VORLAGEN</span>';
  html += '</div>';
  html += '<div class="preset-scroll">';
  PRESETS.forEach(function(p){
    var muscles = (p.exercises||[]).slice(0,3).map(function(e){
      return '<span class="preset-card-tag">'+e.name.split(' ')[0]+'</span>';
    }).join('');
    html += '<div class="preset-card">';
    html += '<div class="preset-card-name">'+p.name+'</div>';
    html += '<div class="preset-card-desc">'+(p.desc||'')+'</div>';
    html += '<div class="preset-card-tags">'+muscles+'</div>';
    if(p.freq) html += '<div style="font-size:0.6rem;color:var(--accent);font-weight:700;margin-bottom:8px">'+p.freq+'×/Wo</div>';
    html += '<button class="preset-card-btn" data-action="adopt" data-pid="'+p.id+'">Übernehmen</button>';
    html += '</div>';
  });
  html += '</div>';

  html += '</div>'; // wrapper
  page.innerHTML = html;

  // Render AI card
  var aiCard = document.getElementById('ai-suggestion-card');
  if(aiCard) _renderAiCard(aiCard);

  setTimeout(injectPlanCalInfo, 10);
}

// ── New togPlan ───────────────────────────────────────────────
// togPlan: see definition below


function togPlan(pid){
  const tags=document.getElementById('pl-tags-'+pid);
  const edit=document.getElementById('pl-edit-'+pid);
  const isOpen=edit&&edit.style.display!=='none';
  if(tags) tags.style.display=isOpen?'':'none';
  if(edit) edit.style.display=isOpen?'none':'block';
}

function editPlan(pid){
  const p=PLANS.find(x=>x.id==pid);if(!p)return;
  document.getElementById('pl-name').value=p.name;
  document.getElementById('pl-edit-id').value=pid;
  document.getElementById('mo-plan-title').textContent='Plan umbenennen';
  document.getElementById('pl-submit-btn').textContent='Speichern';
  document.getElementById('mo-plan').classList.add('open');
}

function copyPlan(pid){
  const all=[...PRESETS,...PLANS];
  const src=all.find(p=>p.id==pid);if(!src)return;
  const copy={
    id:'c'+Date.now(),
    name:src.name+' (Kopie)',
    isActive:false,
    exercises:src.exercises.map(e=>({...e,id:'e'+Date.now()+Math.random()}))
  };
  PLANS.push(copy);sv();renderPlans();
  setTimeout(()=>{
    const el=document.getElementById('pl-edit-'+copy.id);
    const tags=document.getElementById('pl-tags-'+copy.id);
    if(el){el.style.display='block';}
    if(tags){tags.style.display='none';}
  },50);
}
function delPlan(pid){
  showConfirm('Plan löschen?','Möchtest du diesen Plan wirklich löschen?',()=>{
    PLANS=PLANS.filter(p=>p.id!=pid);
    sv();renderPlans();
  });
}
function addExToPlan(pid){openPicker(names=>{const p=PLANS.find(x=>x.id==pid);names.forEach(n=>p.exercises.push({id:'e'+Date.now()+Math.random(),name:n,sets:3,reps:6}));sv();renderPlans();setTimeout(()=>{const el=document.getElementById('pl-edit-'+pid);const tags=document.getElementById('pl-tags-'+pid);if(el)el.style.display='block';if(tags)tags.style.display='none';},50);});}
function rmPlanEx(pid,eid){
  const p=PLANS.find(x=>x.id==pid);
  if(p) p.exercises=p.exercises.filter(e=>e.id!=eid);
  sv(); renderPlans();
  setTimeout(function(){ _reopenPlan(pid); }, 80);
}
function upPlanEx(pid,eid,f,v){const p=PLANS.find(x=>x.id==pid),e=p&&p.exercises.find(e=>e.id==eid);if(e){var n=parseInt(String(v).replace(/[^0-9]/g,''));if(!isNaN(n)&&n>0)e[f]=n;}sv();}
function startPlan(pid){
  switchTab('log');
  openWkModal();
  setTimeout(function(){
    window._wkSelectedPid=String(pid);
    wkSelectPlan(null,pid);
  },80);
}

// ── STATS ─────────────────────────────────────────────────────────────────────
function isoWeek(d){
  const t=new Date(d);t.setHours(0,0,0,0);t.setDate(t.getDate()+4-(t.getDay()||7));
  const y=t.getFullYear(),s=new Date(y,0,1);
  return y+'-W'+String(Math.ceil(((t-s)/86400000+1)/7)).padStart(2,'0');
}
function fds(d){return new Date(d+'T12:00:00').toLocaleDateString('de-DE',{day:'numeric',month:'short'});}

function drawWChart(){
  if(typeof Chart==='undefined') return;
  const name=document.getElementById('wsel').value;
  const wrap=document.getElementById('wchart-wrap');
  const empty=document.getElementById('wchart-empty');
  if(!name){wrap.style.display='none';empty.style.display='block';if(wCI){wCI.destroy();wCI=null;}return;}

  const pts=[];
  [...WKS].reverse().forEach(w=>{
    const ex=w.exercises.find(e=>e.name===name);
    if(!ex)return;
    const ws=ex.sets.filter(isWorkingSet); const mx=ws.length?Math.max(...ws.map(s=>parseFloat(s.kg)||0)):0;
    if(mx>0)pts.push({date:w.date,kg:mx});
  });

  if(!pts.length){wrap.style.display='none';empty.style.display='block';empty.textContent='Noch keine Gewichte für diese Übung eingetragen';return;}
  wrap.style.display='block';empty.style.display='none';

  if(wCI)wCI.destroy();
  const ctx=document.getElementById('wchart').getContext('2d');
  const grad=ctx.createLinearGradient(0,0,0,200);
  grad.addColorStop(0,'rgba(59,130,246,0.3)');grad.addColorStop(1,'rgba(59,130,246,0)');
  wCI=new Chart(ctx,{
    type:'line',
    data:{labels:pts.map(p=>fds(p.date)),datasets:[{data:pts.map(p=>p.kg),fill:true,backgroundColor:grad,borderColor:'#3b82f6',borderWidth:2,pointBackgroundColor:'#3b82f6',pointRadius:5,pointHoverRadius:7,tension:0.3}]},
    options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false},tooltip:{backgroundColor:'#1a1d24',borderColor:'#2e3340',borderWidth:1,titleColor:'#60a5fa',bodyColor:'#f1f5f9',callbacks:{label:c=>`${c.raw} kg`}}},scales:{x:{ticks:{color:'#475569',font:{size:10}},grid:{color:'#1a1d24'}},y:{ticks:{color:'#475569',font:{size:10},callback:v=>v+'kg'},grid:{color:'#1a1d24'},beginAtZero:false}}}
  });
}

function drawVChart(){
  if(typeof Chart==='undefined') return;
  const weeks={};
  WKS.forEach(w=>{
    const wk=isoWeek(w.date);
    const vol=w.exercises.reduce((a,e)=>a+e.sets.reduce((b,s)=>b+(parseFloat(s.kg)||0)*(parseFloat(s.reps)||0),0),0);
    weeks[wk]=(weeks[wk]||0)+Math.round(vol);
  });
  const wrap=document.getElementById('vchart-wrap');
  const empty=document.getElementById('vchart-empty');
  const keys=Object.keys(weeks).sort();
  if(!keys.length){wrap.style.display='none';empty.style.display='block';return;}
  wrap.style.display='block';empty.style.display='none';
  if(vCI)vCI.destroy();
  const ctx=document.getElementById('vchart').getContext('2d');
  const grad=ctx.createLinearGradient(0,0,0,200);
  grad.addColorStop(0,'rgba(59,130,246,0.4)');grad.addColorStop(1,'rgba(59,130,246,0.02)');
  vCI=new Chart(ctx,{
    type:'bar',
    data:{labels:keys.map(k=>'KW'+k.split('-W')[1]),datasets:[{data:keys.map(k=>weeks[k]),backgroundColor:grad,borderColor:'#3b82f6',borderWidth:1,borderRadius:6}]},
    options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false},tooltip:{backgroundColor:'#1e1e1e',borderColor:'#2a2a2a',borderWidth:1,titleColor:'#4a9eff',bodyColor:'#f0f0f0',callbacks:{label:c=>`${c.raw.toLocaleString()} kg Volumen`}}},scales:{x:{ticks:{color:'#475569',font:{size:10}},grid:{color:'#1a1a1a'}},y:{ticks:{color:'#475569',font:{size:10}},grid:{color:'#222'},beginAtZero:true}}}
  });
}

function renderStats(){
  var page = document.getElementById('page-stats');
  if(!page) return;

  try {
    var html = '<div class="prog-page">';

    // ── KI-Coach ─────────────────────────────────────────
    html += '<button onclick="openCoachModal()" style="'
          + 'width:100%;background:linear-gradient(135deg,rgba(255,90,0,0.08),rgba(255,90,0,0.03));'
          + 'border:1px solid rgba(255,90,0,0.25);border-radius:var(--r-lg);'
          + 'color:var(--accent);font-family:inherit;font-size:0.88rem;font-weight:700;'
          + 'padding:16px;cursor:pointer;touch-action:manipulation;margin-bottom:16px;'
          + 'display:flex;align-items:center;justify-content:center;gap:10px">';
    html += '🧠 Mit KI-Coach sprechen</button>';

    // ── Diese Woche ─────────────────────────────────────────
    var freq = getWeeklyFrequency ? getWeeklyFrequency() : 0;
    var vol  = getWeeklyVolumeLoad ? getWeeklyVolumeLoad(0) : 0;
    var streak = getStreak ? getStreak() : 0;
    var finished = WKS.filter(function(w){ return w.finished; });
    var recentScores = finished.slice(0,5).map(function(w){
      try{ var s=scoreWorkout&&scoreWorkout(w); return s?s.score:null; }catch(e){ return null; }
    }).filter(function(s){ return s!==null; });
    var avgScore = recentScores.length
      ? Math.round(recentScores.reduce(function(a,b){return a+b;},0)/recentScores.length) : null;
    var scoreLabel = avgScore===null?'—':avgScore>=85?'A':avgScore>=70?'B':avgScore>=55?'C':'D';
    var scoreColor = avgScore===null?'var(--muted)':avgScore>=70?'var(--success)':avgScore>=55?'var(--warn)':'var(--danger)';

    html += '<div class="prog-section">';
    html += '<div class="prog-sec-label">DIESE WOCHE</div>';
    html += '<div class="prog-metric-row">';
    html += '<div class="prog-metric"><div class="prog-metric-val">'+(vol>0?(vol/1000).toFixed(1)+'t':vol+' kg')+'</div><div class="prog-metric-label">Volumen</div></div>';
    html += '<div class="prog-metric"><div class="prog-metric-val">'+freq+'</div><div class="prog-metric-label">Einheiten</div></div>';
    html += '<div class="prog-metric"><div class="prog-metric-val" style="color:'+scoreColor+'">'+scoreLabel+'</div><div class="prog-metric-label">Ø Score</div></div>';
    html += '</div>';

    // Streak
    if(streak>0){
      html += '<div style="margin-top:10px;display:flex;align-items:center;gap:8px;background:var(--surface);border:1px solid var(--border);border-radius:var(--r-md);padding:10px 14px">';
      html += '<span style="font-size:1.1rem">🔥</span>';
      html += '<span style="font-size:0.88rem;font-weight:700;color:var(--warn)">'+streak+' Tage Streak</span>';
      html += '<span style="font-size:0.75rem;color:var(--muted);margin-left:4px">am Stück trainiert</span>';
      html += '</div>';
    }
    html += '</div>';

    // ── Interaktive Muskel-Heatmap & Wochenvolumen-Ampel (MEV/MAV/MRV) ──
    html += '<div class="prog-section" id="it2-heatmap-section">';
    html += '<div class="prog-sec-label">MUSKEL-HEATMAP &amp; WOCHENVOLUMEN (MEV/MAV/MRV)</div>';
    html += '<div id="it2-heatmap-root">' + renderMuscleHeatmapHTML() + '</div>';
    html += '</div>';

    // ── Automatischer Kraft-Balance-Check (Iteration 4) ─────
    if (typeof renderBalanceCheckHTML === 'function') {
      html += '<div class="prog-section" id="it4-balance-section">';
      html += '<div class="prog-sec-label">KRAFT-BALANCE-CHECK</div>';
      html += '<div id="it4-balance-root">' + renderBalanceCheckHTML() + '</div>';
      html += '</div>';
    }

    // ── Körpermaße & Körpergewicht (Iteration 4) ────────────
    if (typeof renderMeasurementsSectionHTML === 'function') {
      html += '<div class="prog-section" id="it4-measurements-section">';
      html += '<div class="prog-sec-label">KÖRPERMAẞE &amp; KÖRPERGEWICHT</div>';
      html += '<div id="it4-measurements-root">' + renderMeasurementsSectionHTML() + '</div>';
      html += '</div>';
    }

    // ── Übungsfortschritt ────────────────────────────────────
    // Build exercise list from history
    var exNames = [];
    var seen = {};
    WKS.filter(function(w){ return w.finished; }).slice(0,50).forEach(function(w){
      (w.exercises||[]).forEach(function(e){
        if(e&&e.name&&!seen[e.name]){seen[e.name]=1;exNames.push(e.name);}
      });
    });
    exNames.sort();

    html += '<div class="prog-section">';
    html += '<div class="prog-sec-label">ÜBUNGSFORTSCHRITT</div>';
    html += '<div class="prog-chart-card">';
    html += '<div class="prog-chart-head">';
    html += '<select class="prog-ex-select" id="prog-ex-sel" onchange="drawProgChart()">';
    html += '<option value="">Übung wählen...</option>';
    exNames.forEach(function(n){
      html += '<option value="'+n.replace(/"/g,"&quot;")+'">'+n+'</option>';
    });
    html += '</select></div>';
    html += '<div id="prog-chart-wrap" style="padding:0 12px 12px;display:none">';
    html += '<canvas id="prog-chart" height="180"></canvas>';
    html += '<div id="prog-pr-row" class="prog-pr-row"></div>';
    html += '</div>';
    html += '<div id="prog-chart-empty" style="padding:20px;text-align:center;color:var(--muted);font-size:0.82rem">Übung auswählen um den Verlauf zu sehen</div>';
    html += '</div></div>';

    // ── Exercise Deep-Dive (Iteration 6) ─────────────────────
    try { if (typeof renderDeepDiveEntryHTML === 'function') html += renderDeepDiveEntryHTML(); } catch(e) {}

    // ── Achievements ──────────────────────────────────────────
    try {
      html += '<div style="background:var(--card);border:1px solid var(--border);'
            + 'border-radius:var(--r-lg);padding:16px;margin-bottom:16px">';
      html += getMilestonesHTML();
      html += '</div>';
    } catch(e) {}

    page.innerHTML = html;

    // Auto-select most recent exercise
    if(exNames.length){
      var sel = document.getElementById('prog-ex-sel');
      if(sel){ sel.value = exNames[0]; drawProgChart(); }
    }
    // Render body weight & measurement trend charts
    try { if (typeof renderBWSection === 'function') renderBWSection(); } catch(e) {}
    try { if (typeof drawMeasurementChart === 'function') drawMeasurementChart(); } catch(e) {}

  } catch(err) {
    console.error('renderStats error:', err);
  }
}

// ── Chart function ────────────────────────────────────────────
var _progChart = null;
function drawProgChart(){
  var sel = document.getElementById('prog-ex-sel');
  var wrap = document.getElementById('prog-chart-wrap');
  var empty = document.getElementById('prog-chart-empty');
  var prRow = document.getElementById('prog-pr-row');
  if(!sel||!wrap||!empty) return;

  var name = sel.value;
  if(!name){ wrap.style.display='none'; empty.style.display='block'; return; }

  // Gather data points
  var pts = [];
  [...WKS].reverse().forEach(function(w){
    if(!w.finished||!w.exercises) return;
    var ex = w.exercises.find(function(e){ return e&&e.name===name; });
    if(!ex||!ex.sets) return;
    var doneSets = ex.sets.filter(function(s){ return s&&s.done&&isWorkingSet(s)&&parseFloat(s.kg)>0; });
    if(!doneSets.length) return;
    var maxKg = Math.max.apply(null, doneSets.map(function(s){ return parseFloat(s.kg)||0; }));
    pts.push({ date: w.date, kg: maxKg });
  });

  if(pts.length < 2){ wrap.style.display='none'; empty.style.display='block'; empty.textContent='Noch zu wenig Daten (min. 2 Einheiten)'; return; }

  wrap.style.display='block'; empty.style.display='none';

  var labels = pts.map(function(p){
    var d=new Date(p.date+'T12:00:00');
    return d.getDate()+'.'+(d.getMonth()+1)+'.';
  });
  var data = pts.map(function(p){ return p.kg; });

  if(typeof Chart === 'undefined') return;
  if(_progChart){ _progChart.destroy(); _progChart=null; }

  var ctx = document.getElementById('prog-chart');
  if(!ctx) return;

  _progChart = new Chart(ctx.getContext('2d'), {
    type:'line',
    data:{
      labels:labels,
      datasets:[{
        data:data,
        borderColor:'#FF5A00',
        backgroundColor:'rgba(255,90,0,0.08)',
        borderWidth:2,
        pointBackgroundColor:'#FF5A00',
        pointRadius:3,
        tension:0.3,
        fill:true
      }]
    },
    options:{
      responsive:true,
      plugins:{legend:{display:false},tooltip:{
        callbacks:{label:function(c){return c.raw+' kg';}}
      }},
      scales:{
        x:{grid:{color:'rgba(255,255,255,0.05)'},ticks:{color:'#616672',font:{size:10}}},
        y:{grid:{color:'rgba(255,255,255,0.05)'},ticks:{color:'#616672',font:{size:10},callback:function(v){return v+' kg';}}}
      }
    }
  });

  // PR row
  var maxKg = Math.max.apply(null, data);
  var first = data[0], last = data[data.length-1];
  var diff = +(last-first).toFixed(1);
  var diffStr = diff>0?'+'+diff+' kg':diff+' kg';
  var diffColor = diff>0?'var(--success)':diff<0?'var(--danger)':'var(--muted)';
  if(prRow){
    prRow.innerHTML =
      '<div class="prog-pr">Bestleistung: <span>'+maxKg+' kg</span></div>'+
      '<div class="prog-pr">Gesamt: <span style="color:'+diffColor+'">'+diffStr+'</span></div>'+
      '<div class="prog-pr">Einheiten: <span>'+pts.length+'</span></div>';
  }
}

// ── PHOTOS ────────────────────────────────────────────────────────────────────
let pendingPhoto=null;
function openPhotoModal(){
  document.getElementById('ph-date').value=new Date().toISOString().split('T')[0];
  document.getElementById('ph-note').value='';
  var _ppw1=document.getElementById('ph-preview-wrap');if(_ppw1)_ppw1.style.display='none';
  pendingPhoto=null;
  document.getElementById('mo-photo').classList.add('open');
}
function previewPhoto(input){
  const f=input.files[0];if(!f)return;
  const r=new FileReader();
  r.onload=e=>{
    pendingPhoto=e.target.result;
    document.getElementById('ph-preview').src=pendingPhoto;
    var _ppw2=document.getElementById('ph-preview-wrap');if(_ppw2)_ppw2.style.display='block';
  };
  r.readAsDataURL(f);
}
function savePhoto(){
  if(!pendingPhoto){alert('Bitte zuerst ein Foto auswählen.');return;}
  const date=document.getElementById('ph-date').value||new Date().toISOString().split('T')[0];
  const note=document.getElementById('ph-note').value.trim();
  PHOTOS.push({id:Date.now(),date,note,src:pendingPhoto});
  PHOTOS.sort((a,b)=>a.date<b.date?1:-1);
  sp();closeModal('mo-photo');renderPhotoTl();
}
function delPhoto(pid){
  showConfirm('Foto löschen?','Möchtest du dieses Foto wirklich löschen?',()=>{
    PHOTOS=PHOTOS.filter(p=>p.id!=pid);sp();renderPhotoTl();
  });
}
function fdf(d){return new Date(d+'T12:00:00').toLocaleDateString('de-DE',{day:'numeric',month:'long',year:'numeric'});}

function renderPhotoTl(){
  const tl=document.getElementById('photo-tl');
  if(!PHOTOS.length){tl.innerHTML=`<div class="es"><div class="ei">📸</div><p>Noch keine Fotos.<br>Halte deinen Fortschritt fest!</p></div>`;return;}
  let html='';
  if(PHOTOS.length>=2){
    const n=PHOTOS[0],o=PHOTOS[PHOTOS.length-1];
    html+=`<div class="epc" style="margin-bottom:14px">
      <div class="epn" style="margin-bottom:8px">📊 Vorher / Nachher Vergleich</div>
      <div class="phcmp">
        <div><img src="${o.src}" style="width:100%;height:160px;object-fit:cover;border-radius:8px 0 0 8px"><div class="phcl">📅 ${fds(o.date)} — Start</div></div>
        <div><img src="${n.src}" style="width:100%;height:160px;object-fit:cover;border-radius:0 8px 8px 0"><div class="phcl">📅 ${fds(n.date)} — Aktuell</div></div>
      </div>
    </div>`;
  }
  html+=PHOTOS.map(p=>`
    <div class="phe">
      <div class="pheh">
        <div><div class="phed">${fdf(p.date)}</div>${p.note?`<div class="phen">${p.note}</div>`:''}</div>
        <button class="bi" onclick="delPhoto(${p.id})">🗑</button>
      </div>
      <img src="${p.src}" loading="lazy">
    </div>`).join('');
  tl.innerHTML=html;
}

// Service Worker & PWA Update-Banner werden in js/iteration6.js initialisiert

// ── ONBOARDING ──────────────────────────────────────────────────────────────
let USERNAME = localStorage.getItem("tl_name")||"";

function finishOnboarding() {
  // Save name
  var nameVal = (window._obName || (document.getElementById('ob-name') && document.getElementById('ob-name').value.trim()) || '');
  if (nameVal) { USERNAME = nameVal; localStorage.setItem('tl_name', nameVal); }

  // Save goal / profile
  var goal = window._obGoal || 'hypertrophy';
  localStorage.setItem('tl_profile', goal); ACTIVE_PROFILE = goal;

  // Save level
  var level = window._obLevel || 'beginner';
  localStorage.setItem('tl_level', level);

  // Save gym
  var gym = window._obGym || 'Standard Gym';
  var gymPresets = { 'Standard Gym':'standard', 'Premium Gym':'premium', 'Home Gym':'home', 'Minimal':'minimal' };
  var gymKey = gymPresets[gym] || 'standard';
  localStorage.setItem('tl_gym', gymKey);

  // Save frequency
  var freq = window._obFreq || 3;

  // Select best matching preset plan
  var planKeywords = { 2:['Fullbody','Full'], 3:['Push','Pull','PPL'], 4:['Upper','Lower'], 5:['Push','Pull'] };
  var keywords = planKeywords[freq] || ['Push'];
  var preset = null;
  for (var ki=0; ki<keywords.length && !preset; ki++) {
    preset = PRESETS.find(function(p){ return p.name && p.name.indexOf(keywords[ki]) >= 0; });
  }
  if (!preset && PRESETS.length) preset = PRESETS[0];

  if (preset) {
    var copy = Object.assign({}, preset, {
      id: 'plan-' + Date.now(),
      isActive: true,
      freq: freq,
      exercises: (preset.exercises||[]).map(function(e){
        return Object.assign({}, e, { id: Date.now() + Math.random() });
      })
    });
    PLANS = [copy];
    sv();
  }

  // Show app
  localStorage.setItem('tl_onboarded', '1');
  var ob = document.getElementById('onboarding');
  if (ob) ob.style.display = 'none';
  var h = document.querySelector('header');
  if (h) h.style.display = '';
  var bn = document.querySelector('.bottom-nav');
  if (bn) bn.style.display = '';
  try { updateHeader(); } catch(e) {}
  try { updateGymLabel(); } catch(e) {}
  try { renderLog(); } catch(e) {}

  // Sync to cloud if logged in
  setTimeout(function(){ try { syncToCloud(); } catch(e){} }, 1000);

  showToast('🎉 Willkommen, ' + (nameVal||'Athlet') + '! Dein erster Plan ist bereit.');
}

function finishOnboarding_old(){
  var n=document.getElementById("ob-name")&&document.getElementById("ob-name").value.trim();
  if(!n){var inp=document.getElementById("ob-name");if(inp)inp.style.borderColor="var(--danger)";return;}
  USERNAME=n;localStorage.setItem("tl_name",n);
  var goal=window._obGoal||"hypertrophy";
  localStorage.setItem("tl_profile",goal);ACTIVE_PROFILE=goal;
  var freq=window._obFreq||3;
  var planKey={2:"Fullbody",3:"Push",4:"Upper",5:"Push"}[freq]||"Push";
  var preset=PRESETS.find(function(p){return p.name&&p.name.indexOf(planKey)>=0;});
  if(!preset&&PRESETS.length)preset=PRESETS[0];
  if(preset){var copy=Object.assign({},preset,{id:"plan-"+Date.now(),isActive:true,exercises:preset.exercises.map(function(e){return Object.assign({},e,{id:Date.now()+Math.random()});})});PLANS=[copy];sv();}
  var _ob3=document.getElementById("onboarding");if(_ob3)_ob3.style.display="none";
  var _h1=document.querySelector("header");if(_h1)_h1.style.display="";
  var _bn1=document.querySelector(".bottom-nav");if(_bn1)_bn1.style.display="";
  updateHeader();renderLog();
}

function updateHeader(){
  if(USERNAME){
    // Logo is image — no text update needed
    
  }
}

// Check onboarding on start
if(USERNAME){
  var _ob=document.getElementById("onboarding");if(_ob)_ob.style.display="none";
  var _h2=document.querySelector("header");if(_h2)_h2.style.display="";
  var _bn2=document.querySelector(".bottom-nav");if(_bn2)_bn2.style.display="";
  try{updateHeader();}catch(e){}
  try{updateGymLabel();}catch(e){}
  try{updateAuthUI();}catch(e){}
  ACTIVE_PROFILE=localStorage.getItem('tl_profile')||'hypertrophy';
  try{updateProfileLabel();}catch(e){}
  var _ld=document.getElementById("app-loading");
  if(_ld)setTimeout(function(){_ld.classList.add("hidden");setTimeout(function(){_ld.style.display="none";},300);},200);
  renderLog();
  if(typeof autoBackup==="function")autoBackup();
} else {
  // New user — show onboarding if not completed
  if (!localStorage.getItem('tl_onboarded')) {
    var _ob_el = document.getElementById('onboarding');
    if (_ob_el) _ob_el.style.display = 'flex';
    var _hdr = document.querySelector('header');
    if (_hdr) _hdr.style.display = 'none';
    var _bnav = document.querySelector('.bottom-nav');
    if (_bnav) _bnav.style.display = 'none';
  }
  var _ld2=document.getElementById("app-loading");
  if(_ld2)setTimeout(function(){_ld2.classList.add("hidden");setTimeout(function(){_ld2.style.display="none";},300);},200);
  var _h3=document.querySelector("header");if(_h3)_h3.style.display="none";
  var _bn3=document.querySelector(".bottom-nav");if(_bn3)_bn3.style.display="none";
}

// ── CUSTOM CONFIRM (replaces confirm() blocked in PWA) ────────────
let _confirmCb = null;
function showConfirm(title, msg, cb){
  _confirmCb = cb;
  document.getElementById('confirm-title').textContent = title;
  document.getElementById('confirm-msg').textContent = msg;
  document.getElementById('mo-confirm').classList.add('open');
}
function confirmAction(){
  document.getElementById('mo-confirm').classList.remove('open');
  if(_confirmCb){ _confirmCb(); _confirmCb=null; }
}
function closeConfirm(){
  document.getElementById('mo-confirm').classList.remove('open');
  _confirmCb = null;
}

// ── CALENDAR ──────────────────────────────────────────────────────
// State


let calView = 'week';
let calCursor = new Date();
let calSelectedDate = null;

// Helpers

const DOW = ['So','Mo','Di','Mi','Do','Fr','Sa'];
const MONTHS = ['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];

function weekStart(d){
  const dt=new Date(d);
  const day=dt.getDay();
  dt.setDate(dt.getDate()-((day===0)?6:day-1));
  return dt;
}

// ── DATA ──────────────────────────────────────────────────────────
// Build effective scheduled list — original + future repeats (today onward only)
function getEffectiveScheduled(){
  const base=[...SCHEDULED];
  const todayStr=calToday();
  SCHEDULED.filter(s=>s.repeat).forEach(s=>{
    const exceptions=s.exceptions||[];
    for(let w=1;w<=12;w++){
      const d=parseYMD(s.date);
      d.setDate(d.getDate()+w*7);
      const dStr=toYMD(d);
      if(dStr<todayStr) continue;                              // never show past repeats
      if(exceptions.includes(dStr)) continue;                  // user deleted this occurrence
      if(SCHEDULED.find(x=>x.id!==s.id&&x.date===dStr&&x.planId===s.planId)) continue;
      base.push({...s, id:'rep-'+s.id+'-'+w, date:dStr, repeat:false, wkId:null, exceptions:[]});
    }
  });
  return base;
}

// Get all entries for a date: completed WKS + scheduled entries
function getDayEntries(dateStr){
  const t=calToday();
  const entries=[];

  // Completed / active / missed workouts from WKS
  WKS.filter(w=>w.date===dateStr).forEach(w=>{
    if(w.finished){
      entries.push({type:'completed', name:w.name, wkId:w.id, schId:null});
    } else if(dateStr<t){
      entries.push({type:'missed', name:w.name+'*', wkId:w.id, schId:null});
    } else {
      entries.push({type:'planned', name:w.name+' (aktiv)', wkId:w.id, schId:null});
    }
  });

  // Scheduled entries not yet linked to a workout
  getEffectiveScheduled().filter(s=>s.date===dateStr&&!s.wkId).forEach(s=>{
    entries.push({
      type: dateStr<t ? 'missed' : 'planned',
      name: s.planName||'Training',
      schId: s.id, wkId: null
    });
  });

  return entries;
}

// ── VIEW TOGGLE ───────────────────────────────────────────────────
function setCalView(v){
  calView=v;
  document.getElementById('cal-btn-week').classList.toggle('active',v==='week');
  document.getElementById('cal-btn-month').classList.toggle('active',v==='month');
  renderCal();
}
function calNav(dir){
  if(calView==='week') calCursor.setDate(calCursor.getDate()+dir*7);
  else calCursor.setMonth(calCursor.getMonth()+dir);
  renderCal();
}
function renderCal(){
  if(calView==='week') renderWeek();
  else renderMonth();
}

// ── WEEK VIEW ─────────────────────────────────────────────────────
function renderWeek(){
  const ws=weekStart(calCursor);
  const days=Array.from({length:7},(_,i)=>{const d=new Date(ws);d.setDate(ws.getDate()+i);return d;});
  const t=calToday();
  const d0=days[0], d6=days[6];
  document.getElementById('cal-title').textContent=
    d0.getDate()+'. – '+d6.getDate()+'. '+MONTHS[d6.getMonth()]+' '+d6.getFullYear();

  const cells=days.map(d=>{
    const ds=toYMD(d);
    const entries=getDayEntries(ds);
    const cls=['week-cell',ds===t?'cal-today':'',ds===calSelectedDate?'cal-selected':''].filter(Boolean).join(' ');
    return`<div class="${cls}" onclick="calSelectDay('${ds}')">
      <div class="week-day-name">${DOW[d.getDay()]}</div>
      <div class="week-day-num">${d.getDate()}</div>
      ${entries.slice(0,3).map(e=>`<div class="cal-dot ${e.type}">${e.name.split(' ')[0]}</div>`).join('')}
      ${entries.length>3?`<div style="font-size:var(--text-micro);color:var(--muted);text-align:center">+${entries.length-3}</div>`:''}
    </div>`;
  }).join('');

  document.getElementById('cal-grid').innerHTML=`<div class="week-grid">${cells}</div>`;
  renderDayDetail(calSelectedDate||t);
}

// ── MONTH VIEW ────────────────────────────────────────────────────
function renderMonth(){
  const y=calCursor.getFullYear(), m=calCursor.getMonth();
  const t=calToday();
  document.getElementById('cal-title').textContent=MONTHS[m]+' '+y;

  const firstDay=new Date(y,m,1);
  const lastDay=new Date(y,m+1,0);
  const start=new Date(firstDay);
  const dow=start.getDay();
  start.setDate(start.getDate()-((dow===0)?6:dow-1));

  const cells=[];
  const cur=new Date(start);
  while(cur<=lastDay||cells.length%7!==0||cells.length<35){
    cells.push(new Date(cur));
    cur.setDate(cur.getDate()+1);
    if(cells.length>42) break;
  }

  const grid=cells.map(d=>{
    const ds=toYMD(d);
    const entries=getDayEntries(ds);
    const cls=['month-cell',
      d.getMonth()!==m?'other-month':'',
      ds===t?'cal-today':'',
      ds===calSelectedDate?'cal-selected':''
    ].filter(Boolean).join(' ');
    return`<div class="${cls}" onclick="calSelectDay('${ds}')">
      <div class="month-day-num">${d.getDate()}</div>
      ${entries.slice(0,2).map(e=>`<div class="cal-dot ${e.type}">${e.name.split(' ')[0]}</div>`).join('')}
      ${entries.length>2?`<div style="font-size:var(--text-micro);color:var(--muted);text-align:center">…</div>`:''}
    </div>`;
  }).join('');

  const header=['Mo','Di','Mi','Do','Fr','Sa','So'].map(d=>`<div class="month-dow">${d}</div>`).join('');
  document.getElementById('cal-grid').innerHTML=`<div class="month-grid">${header}${grid}</div>`;
  renderDayDetail(calSelectedDate||t);
}

// ── DAY DETAIL ────────────────────────────────────────────────────
function calSelectDay(ds){
  calSelectedDate=ds;
  renderCal();
}

function renderDayDetail(ds){
  const el=document.getElementById('cal-day-detail');
  if(!el) return;
  const t=calToday();
  const isFuture=ds>=t;
  const entries=getDayEntries(ds);
  const d=parseYMD(ds);
  const dateLabel=d.toLocaleDateString('de-DE',{weekday:'long',day:'numeric',month:'long'});

  let html=`<div class="day-detail-card">
    <div class="day-detail-title">
      <span>${dateLabel}</span>
      ${isFuture?`<button class="cal-nav-btn" onclick="openScheduleModal('${ds}')">＋ Planen</button>`:''}
    </div>`;

  if(!entries.length){
    html+=`<div style="color:var(--muted);font-size:var(--text-body);padding:4px 0">
      ${isFuture?'Noch nichts geplant — tippe auf „+ Planen".':'Kein Training an diesem Tag.'}
    </div>`;
  } else {
    html+=entries.map(e=>{
      const label=e.type==='completed'?'✅ Abgeschlossen':e.type==='missed'?'❌ Verpasst':'📅 Geplant';
      const badgeCls=`day-entry-badge badge-${e.type}`;
      let actions='';
      if(e.type==='planned'&&e.schId){
        actions+=`<button class="cal-nav-btn" style="padding:4px 10px;font-size:var(--text-small)" onclick="startScheduledWk('${e.schId}','${ds}')">▶</button>`;
        actions+=`<button class="cal-nav-btn" style="padding:4px 8px;font-size:var(--text-small);color:var(--danger)" onclick="delScheduledEntry('${e.schId}')">✕</button>`;
      }
      if(e.type==='completed'&&e.wkId){
        actions+=`<button class="cal-nav-btn" style="padding:4px 10px;font-size:var(--text-small)" onclick="openWkDetail(${e.wkId})">Details</button>`;
      }
      return`<div class="day-entry-row">
        <div class="day-entry-left">
          <div class="day-entry-name">${e.name}</div>
        </div>
        <div style="display:flex;gap:5px;align-items:center">
          <span class="${badgeCls}">${label}</span>
          ${actions?`<div class="day-entry-actions">${actions}</div>`:''}
        </div>
      </div>`;
    }).join('');
  }

  html+='</div>';
  el.innerHTML=html;
}

// ── SCHEDULE MODAL ────────────────────────────────────────────────
function openScheduleModal(ds){
  document.getElementById('sch-date').value=ds;
  document.getElementById('sch-repeat').checked=false;
  const all=[...PRESETS,...PLANS];
  document.getElementById('sch-plan').innerHTML=
    '<option value="">— Plan auswählen (optional) —</option>'+
    all.map(p=>`<option value="${p.id}">${p.name}</option>`).join('');
  document.getElementById('mo-schedule').classList.add('open');
}

function saveSchedule(){
  const ds=document.getElementById('sch-date').value;
  const pid=document.getElementById('sch-plan').value;
  const repeat=document.getElementById('sch-repeat').checked;
  const all=[...PRESETS,...PLANS];
  const plan=all.find(p=>String(p.id)===String(pid));
  SCHEDULED.push({
    id:'sch-'+Date.now(),
    date:ds,
    planId:pid||null,
    planName:plan?plan.name:'Training',
    repeat,
    wkId:null,
    exceptions:[]
  });
  ss();
  closeModal('mo-schedule');
  renderCal();
}

// ── DELETE SCHEDULED ──────────────────────────────────────────────
function delScheduledEntry(schId){
  const isRepeat=String(schId).startsWith('rep-');
  const all=getEffectiveScheduled();
  const entry=all.find(s=>s.id===schId);

  // Find parent id: 'rep-sch-TIMESTAMP-N' → parent is 'sch-TIMESTAMP'
  const parentId=isRepeat ? String(schId).split('-').slice(1,3).join('-') : schId;
  const parent=SCHEDULED.find(s=>s.id===parentId);
  const isSeries=parent&&parent.repeat;

  if(isSeries){
    // Wire up series delete modal buttons fresh each time
    document.getElementById('sdel-single').onclick=()=>{
      if(parent&&entry){
        if(!parent.exceptions) parent.exceptions=[];
        parent.exceptions.push(entry.date);
        ss();
      }
      closeModal('mo-series-del');
      renderCal();
    };
    document.getElementById('sdel-all').onclick=()=>{
      SCHEDULED=SCHEDULED.filter(s=>s.id!==parentId);
      ss();
      closeModal('mo-series-del');
      renderCal();
    };
    document.getElementById('mo-series-del').classList.add('open');
  } else {
    showConfirm('Eintrag löschen?','Diesen geplanten Termin entfernen?',()=>{
      SCHEDULED=SCHEDULED.filter(s=>s.id!==schId);
      ss();
      renderCal();
    });
  }
}

// ── START SCHEDULED WORKOUT ───────────────────────────────────────
function startScheduledWk(schId, ds){
  const all=getEffectiveScheduled();
  const sch=all.find(s=>s.id===schId);
  if(!sch) return;

  const plans=[...PRESETS,...PLANS];
  const plan=plans.find(p=>String(p.id)===String(sch.planId));
  const mesoCtx=(typeof getActiveMesoContext==='function')?getActiveMesoContext():null;
  const exercises=plan
    ? ((typeof buildMesoWorkoutExercises==='function')
        ? buildMesoWorkoutExercises(plan.exercises, mesoCtx)
        : plan.exercises.map(e=>({
            id:Date.now()+Math.random(),
            name:e.name,
            sets:buildSets(e.name,+e.sets||3,e.reps||'')
          })))
    : [];

  const wk={id:Date.now(),name:sch.planName||'Training',date:ds,exercises,finished:false,planId:sch.planId||null,startedAt:new Date().toISOString()};
  if(typeof attachMesoMetaToWorkout==='function') attachMesoMetaToWorkout(wk, mesoCtx);
  WKS.unshift(wk);

  // Link real SCHEDULED entry (not generated repeat) to workout
  const realSch=SCHEDULED.find(s=>s.id===schId);
  if(realSch){ realSch.wkId=wk.id; ss(); }

  sv();
  switchTab('log');
  setTimeout(()=>renderToday(),100);
}

// ── WORKOUT DETAIL MODAL ──────────────────────────────────────────
function openWkDetail(wid){
  const w=WKS.find(x=>x.id==wid);
  if(!w) return;
  document.getElementById('wkd-title').textContent=w.name;
  const totalSets=w.exercises.reduce((a,e)=>a+e.sets.length,0);
  const totalVol=w.exercises.reduce((a,e)=>a+e.sets.reduce((b,s)=>b+(parseFloat(s.kg)||0)*(parseInt(s.reps)||0),0),0);
  const dateStr=parseYMD(w.date).toLocaleDateString('de-DE',{day:'numeric',month:'long',year:'numeric'});

  let html=`<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:14px">
    <div class="sc"><div class="sl">Datum</div><div style="font-size:var(--text-body);font-weight:600;margin-top:4px">${dateStr}</div></div>
    <div class="sc"><div class="sl">Sätze</div><div class="sv">${totalSets}</div></div>
    <div class="sc"><div class="sl">Volumen</div><div class="sv" style="font-size:1.3rem">${Math.round(totalVol)}</div><div class="ss">kg total</div></div>
    <div class="sc"><div class="sl">Übungen</div><div class="sv">${w.exercises.length}</div></div>
  </div>`;

  html+=w.exercises.map(e=>{
    const maxKg=Math.max(...e.sets.map(s=>parseFloat(s.kg)||0))||0;
    const sets=e.sets.map((s,i)=>`<span style="background:var(--bg);border:1px solid var(--border);border-radius:5px;font-size:var(--text-caption);padding:2px 6px;color:var(--muted)">${i+1}: ${s.kg||'—'}×${s.reps||'—'}</span>`).join('');
    return`<div class="day-entry-row" style="flex-direction:column;align-items:flex-start;gap:6px">
      <div style="display:flex;justify-content:space-between;width:100%">
        <span class="day-entry-name">${e.name}</span>
        ${maxKg?`<span style="font-size:var(--text-small);color:var(--accent);font-weight:600">Max ${maxKg} kg</span>`:''}
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:4px">${sets}</div>
    </div>`;
  }).join('');

  document.getElementById('wkd-content').innerHTML=html;
  document.getElementById('mo-wk-detail').classList.add('open');
}

// Calendar link handled inside finishWorkout directly

// Quick +/- 1 rep
function adjReps(wid, eid, si, delta){
  const w=WKS.find(x=>x.id==wid), e=w&&w.exercises.find(e=>e.id==eid);
  if(!e||!e.sets[si]) return;
  const cur = parseInt(e.sets[si].reps)||0;
  const next = Math.max(0, cur+delta);
  e.sets[si].reps = String(next);
  if(e.name){ if(!LR[e.name])LR[e.name]=[]; LR[e.name][si]=String(next); sm(); }
  sv();
  // Only update the visible input if this is the active set
  const _curSi=window._wmSetIdx&&window._wmSetIdx[eid]!==undefined
    ?window._wmSetIdx[eid]:Math.max(0,e.sets.findIndex(s=>!s.done));
  if(si===_curSi||e.sets.every(s=>s.done)){
    const wmRepsEl=document.getElementById('wm-reps-'+eid);
    if(wmRepsEl) wmRepsEl.value=next;
  }
  const _rr=document.getElementById('str-'+eid+'-'+si);if(_rr){const _ri=_rr.querySelectorAll('input')[1];if(_ri)_ri.value=next;}
  const rec=getRec(e.name,e.sets.length,ACTIVE_PROFILE);
  const de=document.getElementById('rd-'+eid); if(de) de.innerHTML=buildCoachCard(rec,wid,eid,si);
  const pe=document.getElementById('rp-'+eid); if(pe) pe.innerHTML=rPills(rec.pills);
}
// ── PLAN ↔ CALENDAR SYNC ──────────────────────────────────────────

// Open schedule modal pre-filled with a specific plan
function schedulePlan(planId){
  // Default to today or next free day
  const ds = calToday();
  openScheduleModal(ds);
  // Pre-select the plan after modal opens
  setTimeout(()=>{
    const sel = document.getElementById('sch-plan');
    if(sel){
      const opt = Array.from(sel.options).find(o=>String(o.value)===String(planId));
      if(opt) sel.value = planId;
    }
  }, 50);
}

// Get next scheduled date for a given planId (from SCHEDULED + repeats)
function getNextScheduled(planId){
  const todayStr = calToday();
  const upcoming = getEffectiveScheduled()
    .filter(s => String(s.planId)===String(planId) && s.date >= todayStr && !s.wkId)
    .sort((a,b) => a.date < b.date ? -1 : 1);
  return upcoming[0] || null;
}

// Get how many times a plan was completed
function getPlanCompletions(planId){
  return WKS.filter(w => String(w.planId)===String(planId) && w.finished).length;
}

// Inject next-session badges into plan cards after renderPlans()
function injectPlanCalInfo(){
  const allPlans = [...PRESETS, ...PLANS];
  allPlans.forEach(p => {
    const el = document.getElementById('plan-next-'+p.id);
    if(!el) return;
    const next = getNextScheduled(p.id);
    const done = getPlanCompletions(p.id);
    let html = '';
    if(next){
      const d = new Date(next.date+'T12:00:00');
      const label = d.toLocaleDateString('de-DE',{weekday:'short',day:'numeric',month:'short'});
      html += `<span style="color:var(--blue)">📅 Nächste: ${label}${next.repeat?' (wöchentlich)':''}</span>`;
    }
    if(done > 0){
      html += `${next?' · ':''}<span style="color:var(--green)">✅ ${done}× absolviert</span>`;
    }
    el.innerHTML = html;
  });
}

// ── CALENDAR: show plan name in day dots ──────────────────────────
// Already handled via getDayEntries → s.planName

// injectPlanCalInfo called directly in renderPlans


// ════════════════════════════════════════════════════════════════
// TRAINING INTELLIGENCE LAYER
// ════════════════════════════════════════════════════════════════

// ── e1RM (Epley formula) ──────────────────────────────────────
// e1RM: Brzycki ≤10 reps (more accurate in strength zone)
//        Epley  ≤20 reps (robust for hypertrophy/endurance)
//        Volume  >20 reps (e1RM not meaningful above 20)
function calcE1RM(kg, reps){
  if(!kg || !reps || reps <= 0) return 0;
  if(reps === 1) return kg;
  if(reps > 20) return kg * reps * 0.033; // volume proxy, not true e1RM
  if(reps <= 10){
    // Brzycki (1993): most accurate for 1–10 reps
    // Formula: kg * 36 / (37 - reps)
    if(reps >= 37) return 0; // safety guard
    return Math.round(kg * 36 / (37 - reps) * 10) / 10;
  }
  // Epley (1985): reps 11–20
  return Math.round(kg * (1 + reps/30) * 10) / 10;
}

function getBestE1RM(exName){
  // Returns {e1rm, kg, reps, date} of best set ever
  let best = 0, bestSet = null;
  WKS.filter(w=>w.finished && !w.isDeload && w.mesoPhase!=='DELOAD').forEach(w => {
    const ex = w.exercises.find(e => e.name === exName);
    if(!ex) return;
    ex.sets.filter(s=>s.done && isWorkingSet(s) && parseFloat(s.kg)>0 && parseInt(s.reps)>0).forEach(s => {
      const kg = parseFloat(s.kg), reps = parseInt(s.reps);
      const e = calcE1RM(kg, reps);
      if(e > best){ best = e; bestSet = {e1rm:e, kg, reps, date:w.date}; }
    });
  });
  return bestSet; // null if no history
}

// ── Workout Quality Score ─────────────────────────────────────
// Score 0–100 based on: completion, volume vs target, reps in range, RIR
function scoreWorkout(wk){
  if(!wk || !wk.exercises || !wk.exercises.length) return null;

  let totalScore = 0, totalWeight = 0;

  wk.exercises.forEach(e => {
    if(!e || !e.sets || !e.sets.length) return;
    const workSets = e.sets.filter(isWorkingSet);
    const validSets = workSets.filter(s => s && (parseFloat(s.kg)||0) > 0 && (parseInt(s.reps)||0) > 0);
    if(!validSets.length) return;

    const numSets = workSets.length;
    const doneSets = workSets.filter(s => s.done).length;
    const completionRate = numSets > 0 ? doneSets / numSets : 1; // if no done tracking, assume full

    // Reps in zone — use active profile targets
    const _prof = getActiveProfile();
    const tMin = _prof ? (_prof.tMin || 4) : 4;
    const tMax = _prof ? (_prof.tMax || 8) : 8;
    const repsScores = validSets.map(s => {
      const r = parseInt(s.reps)||0;
      if(r >= tMin && r <= tMax) return 1.0;      // perfect
      if(r > tMax) return 0.85;                    // too easy (could have gone heavier)
      if(r >= tMin - 1) return 0.6;               // just under
      return 0.3;                                  // too heavy
    });
    const repsScore = repsScores.reduce((a,b)=>a+b,0) / repsScores.length;

    // Volume vs last session
    const hist = getHistory(e.name, 2);
    let volScore = 0.75;
    if(hist.length >= 2){
      const lastVol = hist[0].totalVol;
      const prevVol = hist[1].totalVol;
      if(lastVol >= prevVol) volScore = 1.0;       // maintained or improved
      else if(lastVol >= prevVol * 0.9) volScore = 0.8; // slight dip ok
      else volScore = 0.5;                          // significant drop
    }

    // Wdh 55% + Volumen 45% (RIR nicht erfasst, daher entfernt)
    const exScore = (repsScore * 0.55 + volScore * 0.45) * 100;
    totalScore += exScore;
    totalWeight++;
  });

  if(!totalWeight) return null;
  const raw = Math.round(totalScore / totalWeight);

  // Classify
  let grade, color, label;
  if(raw >= 85){ grade='A'; color='var(--success)'; label='Exzellent'; }
  else if(raw >= 70){ grade='B'; color='var(--accent)'; label='Solide'; }
  else if(raw >= 55){ grade='C'; color='var(--warn)'; label='Okay'; }
  else { grade='D'; color='var(--danger)'; label='Schwach'; }

  return { score: raw, grade, color, label };
}

// ── Training Streak ───────────────────────────────────────────
function getStreak(){
  if(!WKS.length) return 0;
  const finished = WKS.filter(w => w.finished)
    .map(w => w.date).sort().reverse();
  if(!finished.length) return 0;

  let streak = 0;
  let cur = new Date();
  cur.setHours(0,0,0,0);

  for(const dateStr of finished){
    const d = new Date(dateStr + 'T12:00:00');
    const diffDays = Math.round((cur - d) / 86400000);
    if(diffDays <= 1){ streak++; cur = d; }
    else if(diffDays <= 2 && streak === 0){ streak++; cur = d; } // today or yesterday
    else break;
  }
  return streak;
}

// ── Weekly Training Frequency ─────────────────────────────────
function getWeeklyFrequency(){
  const now = new Date();
  const weekAgo = new Date(); weekAgo.setDate(weekAgo.getDate()-7);
  return WKS.filter(w => w.finished && new Date(w.date+'T12:00:00') >= weekAgo).length;
}

// ── Auto-Periodization Phase ──────────────────────────────────
// Detect which training phase the user is in based on history
// Phases: Accumulation → Intensification → Realization → Deload

// ── Proactive 4-week periodization cycle ────────────────────
// Week 1-2: Accumulation | Week 3: Intensification | Week 4: Deload
var _periodState = (function(){
  try{ return JSON.parse(localStorage.getItem('tl_period')||'null'); }catch(e){ return null; }
})();

function savePeriodState(s){ _periodState=s; try{localStorage.setItem('tl_period',JSON.stringify(s));}catch(e){} }

function getPeriodWeek() {
  var finished = WKS.filter(function(w){ return w.finished; })
    .sort(function(a,b){ return b.date.localeCompare(a.date); });
  if (finished.length < 3) return { week: 1, phase: 'Akkumulation', isDeload: false };

  // Group workouts by calendar week
  var weekMap = {};
  finished.forEach(function(w) {
    var d = new Date(w.date+'T12:00:00');
    var yr = d.getFullYear();
    var wk = Math.ceil((((d - new Date(yr,0,1)) / 86400000) + new Date(yr,0,1).getDay()+1)/7);
    var key = yr+'-W'+wk;
    if (!weekMap[key]) weekMap[key] = [];
    weekMap[key].push(w);
  });
  var weeks = Object.keys(weekMap).sort().reverse(); // newest first

  // Find last deload week: a week where volume was <70% of prior 3-week avg
  var lastDeloadIdx = -1;
  for (var i = 0; i < weeks.length - 3; i++) {
    var wVol = weekMap[weeks[i]].reduce(function(a,w){
      return a + w.exercises.reduce(function(b,e){
        return b + (e.sets||[]).filter(function(s){return s&&s.done&&parseFloat(s.kg)>0;}).length;
      }, 0);
    }, 0);
    var avgVol3 = [1,2,3].reduce(function(a,j){
      return a + (weekMap[weeks[i+j]]||[]).reduce(function(b,w){
        return b + w.exercises.reduce(function(c,e){
          return c + (e.sets||[]).filter(function(s){return s&&s.done&&parseFloat(s.kg)>0;}).length;
        }, 0);
      }, 0);
    }, 0) / 3;
    if (avgVol3 > 0 && wVol < avgVol3 * 0.72) { lastDeloadIdx = i; break; }
  }

  // Weeks since last deload
  var weeksSinceDeload = lastDeloadIdx < 0 ? weeks.length : lastDeloadIdx;

  // Determine phase in 4-week cycle
  var cyclePos = ((weeksSinceDeload) % 4);
  var phases = [
    { week:1, phase:'Akkumulation', icon:'📈', color:'var(--success)', isDeload:false,
      desc:'Volumen aufbauen. Moderate Intensität, saubere Technik.',
      recommendation:'Fokus auf Volumen. Kleine Gewichtssteigerungen wenn möglich.' },
    { week:2, phase:'Akkumulation', icon:'📈', color:'var(--success)', isDeload:false,
      desc:'Volumen halten + leicht steigern.',
      recommendation:'Versuche 1 Satz mehr pro Übung. Technik priorisieren.' },
    { week:3, phase:'Intensivierung', icon:'💪', color:'var(--accent)', isDeload:false,
      desc:'Gewicht erhöhen, Volumen leicht reduzieren.',
      recommendation:'Teste höhere Gewichte. 1-2 Sätze weniger, dafür schwerer.' },
    { week:4, phase:'Deload', icon:'🔄', color:'var(--info,#60a5fa)', isDeload:true,
      desc:'Erholung. 60-70% des normalen Volumens, leichtere Gewichte.',
      recommendation:'Alle Gewichte -20%. Nur 2-3 Sätze pro Übung. Keine PR-Versuche.' }
  ];

  var p = phases[cyclePos % 4];
  p.weeksSinceDeload = weeksSinceDeload;
  p.totalWeeks = weeks.length;
  return p;
}

function isDeloadWeek() { return getPeriodWeek().isDeload; }

// Integrate deload into calcDecision — modify suggested kg
function getDeloadAdjustedKg(kg) {
  if (!isDeloadWeek()) return kg;
  return Math.round(kg * 0.80 * 4) / 4; // -20%
}

// ═══════════════════════════════════════════════════════════════════
// ADAPTIVE PERIODIZATION ENGINE v2
// ═══════════════════════════════════════════════════════════════════

// ── Phase definitions ──────────────────────────────────────────────
var PHASE_DEFS = {
  hypertrophy: {
    id:'hypertrophy', name:'Hypertrophie', icon:'💪',
    color:'var(--success)', repRange:[8,12], rir:[1,3],
    volume:'high', intensity:'moderate',
    volMultiplier:1.0, intMultiplier:1.0,
    purpose:'Muskelaufbau durch hohes Volumen im mittleren Intensitätsbereich.',
    userLabel:'Aufbauphase'
  },
  strength: {
    id:'strength', name:'Kraft', icon:'🏋️',
    color:'var(--accent)', repRange:[3,6], rir:[2,4],
    volume:'moderate', intensity:'high',
    volMultiplier:0.75, intMultiplier:1.15,
    purpose:'Maximalkraftentwicklung bei niedrigem Volumen und hoher Intensität.',
    userLabel:'Kraftphase'
  },
  deload: {
    id:'deload', name:'Deload', icon:'🔄',
    color:'#60a5fa', repRange:[8,12], rir:[3,5],
    volume:'low', intensity:'low',
    volMultiplier:0.5, intMultiplier:0.80,
    purpose:'Aktive Erholung. Körper supercompensiert und wird stärker.',
    userLabel:'Erholungswoche'
  },
  maintenance: {
    id:'maintenance', name:'Erhaltung', icon:'⚖️',
    color:'var(--muted)', repRange:[8,12], rir:[2,3],
    volume:'moderate', intensity:'moderate',
    volMultiplier:0.80, intMultiplier:1.0,
    purpose:'Leistung halten bei reduziertem Stress.',
    userLabel:'Erhaltungsphase'
  }
};

// ── Analyze single exercise performance ────────────────────────────
function analyzeExercisePerformance(exName) {
  var hist = [];
  try { hist = getHistory(exName, 6); } catch(e) { return { state:'insufficient_data', exName:exName, sessions:0, reasons:[] }; }
  if (hist.length < 2) return { state:'insufficient_data', exName:exName, sessions:hist.length, reasons:[] };

  var sessions = hist.slice(0,5).map(function(h){
    return {
      kg:   h.topSet ? h.topSet.kg   : 0,
      reps: h.topSet ? h.topSet.reps : 0,
      e1rm: h.e1rm || 0,
      avgReps: h.avgReps || 0,
      minReps: h.minReps || 0,
      vol:  h.totalVol  || 0,
      date: h.date
    };
  });

  var cur  = sessions[0];
  var prev = sessions[1] || null;
  var prev2= sessions[2] || null;
  var prev3= sessions[3] || null;

  var reasons = [];
  var signals = { progressing:0, stable:0, plateau:0, fatigued:0, underloaded:0 };

  // ── E1RM trend ─────────────────────────────────────────────
  var e1rms = sessions.filter(function(s){ return s.e1rm > 0; }).map(function(s){ return s.e1rm; });
  var e1rmTrend = 0;
  if (e1rms.length >= 2) {
    e1rmTrend = Math.round((e1rms[0] - e1rms[1]) * 10) / 10;
    var e1rmTrend2 = e1rms.length >= 3 ? Math.round((e1rms[1] - e1rms[2]) * 10) / 10 : 0;

    if (e1rmTrend > 0.5 && e1rmTrend2 >= -0.3) {
      signals.progressing += 2;
      reasons.push('↑ 1RM steigt konsistent (+' + e1rmTrend + ' kg)');
    } else if (e1rmTrend > 0.5) {
      signals.progressing += 1;
      reasons.push('↑ 1RM diese Session höher (+' + e1rmTrend + ' kg)');
    } else if (e1rmTrend < -0.5 && e1rmTrend2 < -0.5) {
      signals.fatigued += 2;
      reasons.push('↓ 1RM fällt seit 2 Sessions (' + e1rmTrend + ' kg)');
    } else if (e1rmTrend < -0.5) {
      signals.fatigued += 1;
      reasons.push('↓ 1RM diese Session niedriger (' + e1rmTrend + ' kg)');
    } else {
      signals.stable += 1;
    }
  }

  // ── Plateau detection ─────────────────────────────────────
  var sameKg2 = prev && cur.kg === prev.kg;
  var sameKg3 = sameKg2 && prev2 && prev.kg === prev2.kg;
  var sameKg4 = sameKg3 && prev3 && prev2.kg === prev3.kg;
  var repsFlat = Math.abs(cur.avgReps - (prev ? prev.avgReps : cur.avgReps)) <= 0.5;

  if (sameKg4 && repsFlat) {
    signals.plateau += 3;
    reasons.push('📊 Plateau seit 4 Sessions bei ' + cur.kg + ' kg');
  } else if (sameKg3 && repsFlat) {
    signals.plateau += 2;
    reasons.push('📊 Plateau seit 3 Sessions bei ' + cur.kg + ' kg');
  } else if (sameKg2 && repsFlat) {
    signals.plateau += 1;
    reasons.push('📊 2 Sessions bei ' + cur.kg + ' kg');
  }

  // ── Underloaded detection ──────────────────────────────────
  var prof = getActiveProfile ? getActiveProfile() : null;
  var tMax = prof ? (prof.tMax || 12) : 12;
  if (cur.avgReps >= tMax + 2 && prev && prev.avgReps >= tMax + 2) {
    signals.underloaded += 2;
    reasons.push('⬆️ Konsistent über Zielwdh (' + Math.round(cur.avgReps) + ' Wdh) — bereit für mehr Gewicht');
  }

  // ── Determine state ───────────────────────────────────────
  var maxSig = Math.max(signals.progressing, signals.plateau, signals.fatigued, signals.underloaded, signals.stable);
  var state = 'stable';
  var confidence = 0;

  if (maxSig === 0) { state = 'stable'; confidence = 0.5; }
  else if (signals.fatigued >= 2 && signals.fatigued === maxSig) { state = 'fatigued'; confidence = Math.min(1, signals.fatigued / 4); }
  else if (signals.plateau >= 2 && signals.plateau === maxSig) { state = 'plateau'; confidence = Math.min(1, signals.plateau / 4); }
  else if (signals.progressing >= 1 && signals.progressing >= signals.plateau) { state = 'progressing'; confidence = Math.min(1, signals.progressing / 3); }
  else if (signals.underloaded >= 2) { state = 'underloaded'; confidence = Math.min(1, signals.underloaded / 3); }
  else { state = 'stable'; confidence = 0.5; }

  return {
    state:state, exName:exName, sessions:hist.length,
    confidence: Math.round(confidence * 100) / 100,
    e1rmTrend: e1rmTrend,
    curKg: cur.kg, curReps: Math.round(cur.avgReps*10)/10,
    reasons: reasons,
    signals: signals
  };
}

// ── Analyze muscle groups ──────────────────────────────────────────
function analyzeMuscleGroupPerformance() {
  // Get exercises trained in last 6 weeks
  var cutoff = new Date(); cutoff.setDate(cutoff.getDate()-42);
  var recentEx = {};
  WKS.filter(function(w){
    return w.finished && new Date(w.date+'T12:00:00') >= cutoff;
  }).forEach(function(w){
    (w.exercises||[]).forEach(function(e){
      if(e&&e.name) recentEx[e.name] = true;
    });
  });

  // Get EX_DB muscle mapping
  var muscleExMap = {};
  Object.keys(recentEx).forEach(function(exName){
    var db = EX_DB ? EX_DB.find(function(x){ return x&&x.n===exName; }) : null;
    var muscle = db ? (db.m||'Andere') : 'Andere';
    if(!muscleExMap[muscle]) muscleExMap[muscle] = [];
    if(muscleExMap[muscle].indexOf(exName)<0) muscleExMap[muscle].push(exName);
  });

  // Analyze each muscle group
  var result = {};
  Object.keys(muscleExMap).forEach(function(muscle){
    var exList = muscleExMap[muscle];
    var states = { progressing:0, stable:0, plateau:0, fatigued:0, underloaded:0, insufficient_data:0 };
    var exAnalyses = [];

    exList.forEach(function(exName){
      var a = analyzeExercisePerformance(exName);
      states[a.state] = (states[a.state]||0) + 1;
      exAnalyses.push(a);
    });

    // Aggregate muscle state
    var total = exList.length;
    var dominant = 'stable';
    var maxCount = 0;
    ['progressing','plateau','fatigued','underloaded'].forEach(function(s){
      if(states[s] > maxCount){ maxCount = states[s]; dominant = s; }
    });

    // Volume check
    var weeklyVol = 0;
    try {
      var load = getRecentMuscleLoad(3);
      weeklyVol = load[muscle] || 0;
    } catch(e){}

    var volStatus = weeklyVol < 5 ? 'undertrained' : weeklyVol > 20 ? 'overtrained' : 'optimal';

    result[muscle] = {
      muscle: muscle,
      state: dominant,
      exercises: exList.length,
      weeklyVol: Math.round(weeklyVol*10)/10,
      volStatus: volStatus,
      exAnalyses: exAnalyses,
      states: states
    };
  });

  return result;
}

// ── Multi-signal deload decision ───────────────────────────────────
function shouldDeloadNow() {
  var signals = [];
  var reasons = [];

  // Signal 1: Systemic fatigue
  try {
    var fat = getSystemicFatigueStatus();
    if (fat.ratio > 1.4) {
      signals.push(0.5);
      reasons.push('Trainingsvolumen ' + Math.round((fat.ratio-1)*100) + '% über 4-Wochen-Schnitt');
    } else if (fat.ratio > 1.25) {
      signals.push(0.25);
      reasons.push('Leicht erhöhte Systembelastung');
    }
  } catch(e){}

  // Signal 2: Recent workout scores declining
  var recentWks = WKS.filter(function(w){return w.finished;})
    .sort(function(a,b){return b.date.localeCompare(a.date);})
    .slice(0,5);
  var scores = recentWks.map(function(w){ try{ var s=scoreWorkout(w); return s?s.score:null; }catch(e){return null;} })
    .filter(function(s){return s!==null;});

  if (scores.length >= 3) {
    var trend = scores[0] - scores[scores.length-1];
    var avgScore = scores.reduce(function(a,b){return a+b;},0)/scores.length;
    if (trend < -15 && avgScore < 65) {
      signals.push(0.45);
      reasons.push('Workout-Score sank in letzten ' + scores.length + ' Sessions');
    } else if (trend < -10) {
      signals.push(0.2);
      reasons.push('Leichter Score-Abfall erkennbar');
    }
  }

  // Signal 3: Multiple exercises fatigued
  try {
    var fatigued = 0, total = 0;
    var cutoff = new Date(); cutoff.setDate(cutoff.getDate()-21);
    var seenEx = {};
    WKS.filter(function(w){return w.finished&&new Date(w.date+'T12:00:00')>=cutoff;}).forEach(function(w){
      (w.exercises||[]).forEach(function(e){ if(e&&e.name) seenEx[e.name]=true; });
    });
    Object.keys(seenEx).forEach(function(exName){
      var a = analyzeExercisePerformance(exName);
      if(a.state==='fatigued') fatigued++;
      if(a.state!=='insufficient_data') total++;
    });
    if (total > 0 && fatigued/total >= 0.5 && fatigued >= 2) {
      signals.push(0.4);
      reasons.push(fatigued + ' von ' + total + ' Übungen zeigen Leistungsabfall');
    } else if (fatigued >= 2) {
      signals.push(0.2);
      reasons.push(fatigued + ' Übungen mit Leistungsabfall');
    }
  } catch(e){}

  // Signal 4: Planned deload (calendar)
  try {
    var pw = getPeriodWeek();
    if (pw.weeksSinceDeload >= 4) {
      signals.push(0.3);
      reasons.push(pw.weeksSinceDeload + ' Wochen seit letztem Deload (geplanter Zyklus)');
    }
  } catch(e){}

  var confidence = signals.reduce(function(a,b){return a+b;},0);
  var recommend = confidence >= 0.5;

  return {
    recommend: recommend,
    confidence: Math.min(1, Math.round(confidence*100)/100),
    reasons: reasons,
    urgency: confidence >= 0.8 ? 'high' : confidence >= 0.5 ? 'moderate' : 'low'
  };
}

// ── Master adaptive training block ────────────────────────────────
function getAdaptiveTrainingBlock() {
  // Check cache (valid for 10 minutes)
  if (window._atbCache && window._atbCacheTime && (Date.now()-window._atbCacheTime) < 600000) {
    return window._atbCache;
  }

  var result = {
    phase: 'hypertrophy',
    phaseDef: PHASE_DEFS.hypertrophy,
    decision: 'CONTINUE',
    confidence: 0.5,
    reasons: [],
    weekInBlock: 1,
    deloadSignal: null,
    muscleStatus: {},
    exStates: {},
    userMessage: '',
    recommendation: ''
  };

  try {
    // 1. Check deload first (safety priority)
    var deloadSignal = shouldDeloadNow();
    result.deloadSignal = deloadSignal;

    if (deloadSignal.recommend) {
      result.phase = 'deload';
      result.phaseDef = PHASE_DEFS.deload;
      result.decision = 'DELOAD';
      result.confidence = deloadSignal.confidence;
      result.reasons = deloadSignal.reasons;
      result.userMessage = 'Dein Körper zeigt Erholungssignale. Diese Woche leichter trainieren — danach stärker zurück.';
      result.recommendation = 'Alle Gewichte auf 80%. Nur 2–3 Sätze pro Übung. Keine PR-Versuche.';
      window._atbCache = result; window._atbCacheTime = Date.now();
      return result;
    }

    // 2. Analyze performance landscape
    var recentExNames = {};
    var cutoff = new Date(); cutoff.setDate(cutoff.getDate()-28);
    WKS.filter(function(w){return w.finished&&new Date(w.date+'T12:00:00')>=cutoff;}).forEach(function(w){
      (w.exercises||[]).forEach(function(e){ if(e&&e.name) recentExNames[e.name]=true; });
    });

    var exNames = Object.keys(recentExNames).slice(0,10); // limit computation
    var states = { progressing:0, stable:0, plateau:0, fatigued:0, underloaded:0 };

    exNames.forEach(function(exName){
      var a = analyzeExercisePerformance(exName);
      result.exStates[exName] = a;
      if(a.state !== 'insufficient_data') states[a.state] = (states[a.state]||0) + 1;
    });

    var total = Object.values(states).reduce(function(a,b){return a+b;},0);

    // 3. Muscle group analysis
    try { result.muscleStatus = analyzeMuscleGroupPerformance(); } catch(e){}

    // 4. Calendar context
    var periodWeek = null;
    try { periodWeek = getPeriodWeek(); result.weekInBlock = periodWeek.week; } catch(e){}

    // 5. Determine phase + decision
    var progressPct = total > 0 ? states.progressing/total : 0;
    var plateauPct  = total > 0 ? states.plateau/total    : 0;
    var fatiguePct  = total > 0 ? states.fatigued/total   : 0;

    // PROGRESSING majority
    if (progressPct >= 0.4 && fatiguePct < 0.3) {
      result.decision = 'CONTINUE_PROGRESS';
      result.confidence = Math.min(0.95, 0.6 + progressPct * 0.5);
      result.reasons.push(Math.round(progressPct*100)+'% der Übungen im Aufwärtstrend');
      result.userMessage = 'Sehr gut — du machst Fortschritte. Weitermachen und moderat steigern.';
      result.recommendation = 'Führe geplante Gewichtssteigerungen durch. Kein Grund zu wechseln.';
    }
    // PLATEAU majority
    else if (plateauPct >= 0.4) {
      result.decision = 'MODIFY_STIMULUS';
      result.confidence = Math.min(0.9, 0.5 + plateauPct * 0.5);
      result.reasons.push(Math.round(plateauPct*100)+'% der Übungen in Plateau');
      var plateauExs = Object.entries(result.exStates)
        .filter(function(e){ return e[1].state==='plateau'; })
        .map(function(e){ return e[0]; }).slice(0,3).join(', ');
      result.reasons.push('Plateau bei: ' + plateauExs);
      result.userMessage = 'Einige Übungen stagnieren. Ich empfehle einen Reizvariante — neue Wdh-Bereiche oder Übungsvariation.';
      result.recommendation = 'Teste bei plateau-Übungen +2 Wdh im Zielbereich oder erhöhe Gewicht testweise.';

      // Consider strength phase transition if extended plateau
      if (plateauPct >= 0.5 && (periodWeek && periodWeek.weeksSinceDeload > 3)) {
        result.phase = 'strength';
        result.phaseDef = PHASE_DEFS.strength;
        result.recommendation = 'Wechsle zu 4–6 Wdh für 2–3 Wochen. Anderer Reiz = neue Adaptation.';
      }
    }
    // FATIGUED signals without deload threshold
    else if (fatiguePct >= 0.3 && total >= 3) {
      result.decision = 'REDUCE_LOAD';
      result.confidence = Math.min(0.85, 0.5 + fatiguePct * 0.6);
      result.reasons.push(Math.round(fatiguePct*100)+'% der Übungen mit Leistungsabfall');
      result.userMessage = 'Etwas Ermüdung erkennbar. Heute etwas moderater — kein Grund zur Sorge.';
      result.recommendation = 'Halte Gewichte stabil. Kein Druck zu steigern. 1 Satz weniger pro Übung ist OK.';
    }
    // STABLE / DEFAULT
    else {
      result.decision = 'CONTINUE';
      result.confidence = 0.6;
      result.reasons.push('Stabile Leistung, keine klaren Signale');
      result.userMessage = 'Stabile Leistung. Plan funktioniert — weiter so.';
      result.recommendation = 'Führe den Plan wie geplant aus. Bei Übungen im Zielbereich moderat steigern.';
    }

    // 6. Tag phase from goal setting
    var goalProfile = ACTIVE_PROFILE || 'hypertrophy';
    if (goalProfile === 'strength' && result.phase === 'hypertrophy') {
      result.phase = 'strength';
      result.phaseDef = PHASE_DEFS.strength;
    }

  } catch(err) {
    console.error('getAdaptiveTrainingBlock error:', err);
    result.userMessage = 'Training läuft gut.';
    result.recommendation = '';
  }

  window._atbCache = result;
  window._atbCacheTime = Date.now();
  return result;
}

// ── Clear cache after workout finish ─────────────────────────────
function clearAtbCache() { window._atbCache = null; window._atbCacheTime = null; }

// ── User-facing phase UI block ────────────────────────────────────
function renderAdaptiveBlock(container) {
  if (!container) return;
  var block = getAdaptiveTrainingBlock();
  var pd = block.phaseDef || PHASE_DEFS.hypertrophy;

  var html = '<div style="background:var(--card);border:1px solid var(--border);'
    + 'border-radius:var(--r-lg);padding:16px;margin-bottom:14px">';

  // Header
  html += '<div style="display:flex;align-items:center;gap:10px;margin-bottom:10px">';
  html += '<span style="font-size:1.4rem">' + pd.icon + '</span>';
  html += '<div style="flex:1">';
  html += '<div style="font-size:0.68rem;font-weight:800;text-transform:uppercase;letter-spacing:0.1em;color:var(--muted)">'
    + pd.userLabel + ' · ' + Math.round(block.confidence*100) + '% Konfidenz</div>';
  html += '<div style="font-size:0.9rem;font-weight:700;color:var(--text)">' + block.userMessage + '</div>';
  html += '</div></div>';

  // Recommendation
  if (block.recommendation) {
    html += '<div style="font-size:0.78rem;color:var(--muted);line-height:1.5;'
      + 'background:var(--surface);border-radius:8px;padding:8px 10px">'
      + block.recommendation + '</div>';
  }

  // Deload urgency warning
  if (block.deloadSignal && !block.deloadSignal.recommend && block.deloadSignal.confidence > 0.3) {
    html += '<div style="font-size:0.72rem;color:var(--warn);margin-top:8px">⚠️ Deload-Signale nehmen zu (' + Math.round(block.deloadSignal.confidence*100) + '%)</div>';
  }

  html += '</div>';
  container.innerHTML = html;
}


function getPeriodizationPhase(){
  const finished = WKS.filter(w => w.finished);
  if(finished.length < 4) return null;

  // Look at last 4 weeks of volume trends
  const weeks = [];
  for(let i = 0; i < 4; i++){
    const start = new Date(); start.setDate(start.getDate() - (i+1)*7);
    const end   = new Date(); end.setDate(end.getDate() - i*7);
    const wVol = finished
      .filter(w => { const d=new Date(w.date+'T12:00:00'); return d>=start&&d<=end; })
      .reduce((a,w) => a + w.exercises.reduce((b,e) =>
        b + e.sets.filter(s=>parseFloat(s.kg)>0).length, 0), 0);
    weeks.unshift(wVol); // weeks[0]=oldest, weeks[3]=most recent
  }

  const totalSets = weeks.reduce((a,b)=>a+b,0);
  if(!totalSets) return null;

  // Volume trend: increasing = accumulation, decreasing = taper/realization
  const trend = weeks[3] - weeks[0];
  const avgVol = totalSets / 4;
  const thisWeek = weeks[3];

  // Check for deload signals
  const recentFails = finished.slice(0,6).filter(w =>
    w.exercises.some(e =>
      e.sets.some(s => parseInt(s.reps) > 0 && parseInt(s.reps) < 4)
    )
  ).length;

  if(recentFails >= 3 || (thisWeek < avgVol * 0.6)){
    return { phase:'Deload', icon:'🔄', color:'var(--info)',
      desc:'Volumen ist niedrig oder Technikprobleme. Erholung steht an.',
      recommendation:'Diese Woche leichter trainieren. Nächste Woche frisch starten.' };
  }
  if(trend > 0 && thisWeek >= avgVol){
    return { phase:'Akkumulation', icon:'📈', color:'var(--success)',
      desc:'Volumen steigt — du baust Kapazität auf.',
      recommendation:'Fokus auf Technik und Volumen. Gewicht moderat steigern.' };
  }
  if(trend < 0 && thisWeek < avgVol * 0.85){
    return { phase:'Realisierung', icon:'🏆', color:'var(--warn)',
      desc:'Volumen sinkt — du nähert dich Peak-Performance.',
      recommendation:'Intensität hoch, Volumen niedrig. Teste maximale Gewichte.' };
  }
  return { phase:'Intensivierung', icon:'💪', color:'var(--accent)',
    desc:'Stabiles Volumen mit steigender Intensität.',
    recommendation:'Fokus auf progressive Gewichtssteigerung pro Übung.' };
}

// ── Workout Summary (shown after finish) ──────────────────────
function buildWorkoutSummary(wid){
  const w = WKS.find(x => x.id == wid);
  if(!w) return '';

  const score = scoreWorkout(w);
  const totalSets = w.exercises.reduce((a,e)=>a+e.sets.filter(isWorkingSet).length,0);
  const totalVol = Math.round(w.exercises.reduce((a,e)=>
    a+e.sets.filter(isWorkingSet).reduce((b,s)=>b+(parseFloat(s.kg)||0)*(parseInt(s.reps)||0),0),0));

  // Find PRs (new best e1RM for any exercise — excluding Warm-up 'W' sets)
  const prs = [];
  w.exercises.forEach(e => {
    const ws = (e.sets||[]).filter(isWorkingSet);
    const bestToday = ws.length ? Math.max(...ws.map(s=>calcE1RM(parseFloat(s.kg)||0,parseInt(s.reps)||0))) : 0;
    if(!bestToday) return;
    // Check against history (excluding this workout)
    const prevBest = WKS.filter(x=>x.id!==wid&&x.finished).reduce((best,wk)=>{
      const ex = wk.exercises.find(ex=>ex.name===e.name);
      if(!ex) return best;
      const pws = (ex.sets||[]).filter(isWorkingSet);
      const b = pws.length ? Math.max(...pws.map(s=>calcE1RM(parseFloat(s.kg)||0,parseInt(s.reps)||0))) : 0;
      return b > best ? b : best;
    }, 0);
    if(bestToday > prevBest * 1.01) prs.push({ name:e.name, e1rm:bestToday });
  });

  let html = `<div style="background:var(--card);border:1px solid var(--border);border-radius:16px;padding:16px;margin-top:12px">
    <div style="font-size:var(--text-small);font-weight:600;text-transform:uppercase;letter-spacing:0.08em;color:var(--muted);margin-bottom:12px">Training Zusammenfassung</div>

    <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:12px">
      <div style="text-align:center;background:var(--surface);border-radius:10px;padding:10px 6px">
        <div style="font-size:1.4rem;font-weight:700;color:var(--accent)">${totalSets}</div>
        <div style="font-size:var(--text-caption);color:var(--muted);text-transform:uppercase">Sätze</div>
      </div>
      <div style="text-align:center;background:var(--surface);border-radius:10px;padding:10px 6px">
        <div style="font-size:1.4rem;font-weight:700;color:var(--accent)">${totalVol}</div>
        <div style="font-size:var(--text-caption);color:var(--muted);text-transform:uppercase">Volumen kg</div>
      </div>
      <div style="text-align:center;background:var(--surface);border-radius:10px;padding:10px 6px">
        <div style="font-size:1.4rem;font-weight:700" style="color:${score?score.color:'var(--muted)'}">${score?score.score+'%':'—'}</div>
        <div style="font-size:var(--text-caption);color:var(--muted);text-transform:uppercase">Qualität</div>
      </div>
    </div>`;

  if(score){
    html += `<div style="display:flex;align-items:center;gap:8px;background:var(--surface);border-radius:10px;padding:10px 12px;margin-bottom:10px">
      <span style="font-size:1.6rem;font-weight:800;color:${score.color}">${score.grade}</span>
      <div>
        <div style="font-weight:600;font-size:var(--text-body)">${score.label}</div>
        <div style="font-size:var(--text-small);color:var(--muted)">Workout Quality Score</div>
      </div>
    </div>`;
  }

  if(prs.length){
    html += `<div style="background:var(--success-bg);border:1px solid var(--success-border);border-radius:10px;padding:10px 12px;margin-bottom:10px">
      <div style="font-size:var(--text-small);font-weight:700;color:var(--success);margin-bottom:4px">🏆 Persönliche Bestleistung${prs.length>1?'en':''}</div>
      ${prs.map(p=>`<div style="font-size:var(--text-body);color:var(--text)">${p.name} — e1RM: ${p.e1rm} kg</div>`).join('')}
    </div>`;
  }

  // Per-exercise recommendation
  html += `<div style="font-size:var(--text-small);font-weight:600;text-transform:uppercase;letter-spacing:0.06em;color:var(--muted);margin-bottom:8px">Nächstes Training</div>`;
  w.exercises.forEach(e => {
    const rec = getRec(e.name, e.sets.length, ACTIVE_PROFILE);
    if(rec.action === 'new' || !rec.kg) return;
    const icon = rec.action==='increase'?'↑':rec.action==='deload'?'↓':rec.action==='plateau'?'⟳':'→';
    const col = rec.action==='increase'?'var(--success)':rec.action==='deload'?'var(--danger)':'var(--text2)';
    html += `<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid var(--border)">
      <span style="font-size:var(--text-body)">${e.name}</span>
      <span style="font-size:var(--text-small);font-weight:600;color:${col}">${icon} ${rec.kg} kg</span>
    </div>`;
  });

  html += '<div class="it6-export-row" style="margin-top:14px">'
       + '<button type="button" class="it6-share-btn" onclick="openShareCardModal('+w.id+')">📸 Share-Card</button>'
       + '<button type="button" class="it6-fit-btn" onclick="exportWorkoutToGarminFit('+w.id+')">⌚ Garmin .FIT exportieren</button>'
       + '</div>';
  html += '</div>';
  return html;
}

// ── Inject summary into history view ─────────────────────────
// Called from finishWorkout to show summary in history
function showWorkoutSummary(wid){
  const summary = buildWorkoutSummary(wid);
  if(!summary) return;
  // Insert at top of history list
  setTimeout(()=>{
    const el = document.getElementById('history-list');
    if(!el) return;
    const existing = document.getElementById('wk-summary-'+wid);
    if(!existing){
      const div = document.createElement('div');
      div.id = 'wk-summary-'+wid;
      div.innerHTML = summary;
      el.insertBefore(div, el.firstChild);
    }
  }, 150);
}

// ── Intelligence Dashboard in Stats ──────────────────────────
function renderIntelligence(){
try{

  const el = document.getElementById('intel-section');
  if(!el) return;

  const streak = getStreak();
  const freq = getWeeklyFrequency();
  const phase = getPeriodizationPhase();
  const finished = WKS.filter(w=>w.finished);

  // Recent workout scores
  const recentScores = finished.slice(0,5).map(w=>({
    name:w.name, date:w.date, score:scoreWorkout(w)
  })).filter(x=>x.score);

  let html = '';

  // Training Phase Block
  if(phase){
    html += `<div style="background:var(--card);border:1px solid var(--border);border-radius:16px;padding:16px;margin-bottom:12px">
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px">
        <span style="font-size:1.5rem">${phase.icon}</span>
        <div>
          <div style="font-weight:700;font-size:var(--text-body);color:${phase.color}">${phase.phase}</div>
          <div style="font-size:var(--text-small);color:var(--muted)">Aktuelle Trainingsphase</div>
        </div>
      </div>
      <div style="font-size:var(--text-small);color:var(--text2);margin-bottom:8px">${phase.desc}</div>
      <div style="background:var(--surface);border-radius:8px;padding:8px 10px;font-size:var(--text-small);color:var(--text)">
        💡 ${phase.recommendation}
      </div>
    </div>`;
  }

  // Quick stats row
  html += `<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:12px">
    <div style="background:var(--card);border:1px solid var(--border);border-radius:12px;padding:12px;text-align:center">
      <div style="font-size:1.6rem;font-weight:700;color:var(--accent)">${streak}</div>
      <div style="font-size:var(--text-caption);color:var(--muted);text-transform:uppercase;margin-top:2px">Streak 🔥</div>
    </div>
    <div style="background:var(--card);border:1px solid var(--border);border-radius:12px;padding:12px;text-align:center">
      <div style="font-size:1.6rem;font-weight:700;color:var(--accent)">${freq}</div>
      <div style="font-size:var(--text-caption);color:var(--muted);text-transform:uppercase;margin-top:2px">Diese Woche</div>
    </div>
    <div style="background:var(--card);border:1px solid var(--border);border-radius:12px;padding:12px;text-align:center">
      <div style="font-size:1.6rem;font-weight:700;color:var(--accent)">${finished.length}</div>
      <div style="font-size:var(--text-caption);color:var(--muted);text-transform:uppercase;margin-top:2px">Gesamt</div>
    </div>
  </div>`;

  // Recent quality scores
  if(recentScores.length){
    html += `<div style="background:var(--card);border:1px solid var(--border);border-radius:16px;padding:16px;margin-bottom:12px">
      <div style="font-size:var(--text-small);font-weight:600;text-transform:uppercase;letter-spacing:0.08em;color:var(--muted);margin-bottom:10px">Workout Quality</div>
      ${recentScores.map(s=>{
        const d=new Date(s.date+'T12:00:00').toLocaleDateString('de-DE',{day:'numeric',month:'short'});
        const w=parseInt(s.score.score);
        return`<div style="display:flex;align-items:center;gap:10px;margin-bottom:8px">
          <span style="font-size:var(--text-title);font-weight:800;color:${s.score.color};width:24px;text-align:center">${s.score.grade}</span>
          <div style="flex:1">
            <div style="display:flex;justify-content:space-between;margin-bottom:3px">
              <span style="font-size:var(--text-small);font-weight:500">${s.name}</span>
              <span style="font-size:var(--text-small);color:var(--muted)">${d}</span>
            </div>
            <div style="background:var(--border);border-radius:4px;height:4px;overflow:hidden">
              <div style="width:${w}%;height:100%;background:${s.score.color};border-radius:4px;transition:width 0.5s"></div>
            </div>
          </div>
          <span style="font-size:var(--text-small);color:var(--muted);width:30px;text-align:right">${w}%</span>
        </div>`;
      }).join('')}
    </div>`;
  }

  el.innerHTML = html;

}catch(e){console.error("renderIntelligence error:",e);}
}


// ── PLAN DETAIL VIEW ──────────────────────────────────────────
function openPlanDetail(planId){
  const all = [...PRESETS, ...PLANS];
  const plan = all.find(p => String(p.id) === String(planId));
  if(!plan) return;

  // Header
  document.getElementById('pd-title').textContent = plan.name;
  document.getElementById('pd-meta').textContent =
    [plan.desc, plan.cat, plan.freq ? plan.freq+'×/Woche' : '']
    .filter(Boolean).join(' · ');

  // Phase badge from calendar sync
  const next = getNextScheduled(planId);
  const done = getPlanCompletions(planId);
  const phaseBadge = document.getElementById('pd-phase-badge');
  let badgeHtml = '';
  if(next){
    const d = new Date(next.date+'T12:00:00').toLocaleDateString('de-DE',{weekday:'short',day:'numeric',month:'short'});
    badgeHtml += `<span style="background:var(--info-bg);border:1px solid var(--info-border);color:var(--info);font-size:var(--text-small);font-weight:600;padding:4px 10px;border-radius:8px;margin-right:6px">📅 Nächste: ${d}</span>`;
  }
  if(done > 0){
    badgeHtml += `<span style="background:var(--success-bg);border:1px solid var(--success-border);color:var(--success);font-size:var(--text-small);font-weight:600;padding:4px 10px;border-radius:8px">✅ ${done}× absolviert</span>`;
  }
  phaseBadge.innerHTML = badgeHtml;

  // Exercise list
  const EX_DB_MAP = {};
  EX_DB.forEach(e => EX_DB_MAP[e.n] = e.m);

  // Group by muscle for visual structure
  const content_html = plan.exercises.map((e, idx) => {
    const muscle = EX_DB_MAP[e.name] || '';
    const repsText = e.repsMin && e.repsMax
      ? `${e.repsMin}–${e.repsMax} Wdh`
      : `${e.reps || '?'} Wdh`;

    // Get last performance for this exercise
    const hist = getHistory(e.name, 1);
    const lastPerf = hist.length ? hist[0] : null;
    const rec = getRec(e.name, e.sets || 3, ACTIVE_PROFILE);

    // Progression arrow
    const progIcon = rec.action==='increase'?'↑':rec.action==='deload'?'↓':rec.action==='plateau'?'⟳':'→';
    const progCol = rec.action==='increase'?'var(--success)':rec.action==='deload'?'var(--danger)':'var(--text2)';
    const progText = rec.kg ? `${progIcon} ${rec.kg} kg` : '';

    return `<div style="background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:13px 14px;margin-bottom:8px">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:6px">
        <div style="flex:1">
          <div style="font-weight:600;font-size:var(--text-body)">${e.name}</div>
          ${muscle?`<div style="font-size:var(--text-caption);color:var(--muted);margin-top:1px">${muscle}</div>`:''}
        </div>
        ${progText?`<span style="font-size:var(--text-small);font-weight:700;color:${progCol};background:var(--card);border:1px solid var(--border);padding:3px 8px;border-radius:7px">${progText}</span>`:''}
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <span style="background:var(--card);border:1px solid var(--border);border-radius:7px;font-size:var(--text-small);font-weight:600;padding:4px 9px;color:var(--text2)">${e.sets || 3} Sätze</span>
        <span style="background:var(--card);border:1px solid var(--border);border-radius:7px;font-size:var(--text-small);font-weight:600;padding:4px 9px;color:var(--text2)">${repsText}</span>
        ${e.rir!=null?`<span style="background:var(--card);border:1px solid var(--border);border-radius:7px;font-size:var(--text-small);font-weight:600;padding:4px 9px;color:var(--text2)">RIR ${e.rir}</span>`:''}
        ${lastPerf?`<span style="background:var(--accent-bg);border:1px solid var(--accent-border);border-radius:7px;font-size:var(--text-small);font-weight:600;padding:4px 9px;color:var(--accent)">Zuletzt: ${lastPerf.topSet ? lastPerf.topSet.kg : 0} kg</span>`:''}
      </div>
      ${e.note?`<div style="margin-top:6px;font-size:var(--text-small);color:var(--muted);font-style:italic">${e.note}</div>`:''}
    </div>`;
  }).join('');

  document.getElementById('pd-content').innerHTML = content_html ||
    `<div style="color:var(--muted);font-size:var(--text-body);padding:12px 0">Noch keine Übungen in diesem Plan.</div>`;

  // Wire up action buttons
  document.getElementById('pd-start-btn').onclick = () => {
    closeModal('mo-plan-detail');
    startPlan(planId);
  };
  document.getElementById('pd-schedule-btn').onclick = () => {
    closeModal('mo-plan-detail');
    schedulePlan(planId);
  };

  document.getElementById('mo-plan-detail').classList.add('open');
}


// ── REPLACE EXERCISE ──────────────────────────────────────────────

function replaceEx(wid, eid){
  const w = WKS.find(x=>x.id==wid);
  const e = w && w.exercises.find(e=>String(e.id)===String(eid));
  if(!e) return;

  const dbEx = EX_DB.find(x=>x&&x.n===e.name);
  const muscle = dbEx ? dbEx.m : null;
  const oldName = e.name;
  const oldSets = e.sets.length;
  const exIdx = w.exercises.findIndex(x=>String(x.id)===String(eid));

  pkMuscle = muscle || 'Alle';
  pkEquip = 'Alle';
  pkSel = [];
  const pks = document.getElementById('pk-search');
  if(pks) pks.value = '';

  pkCb = function(names) {
    if(!names.length) return;
    const newName = names[0];
    const wk2 = WKS.find(x=>x.id==wid);
    const ex2 = wk2 && wk2.exercises.find(x=>String(x.id)===String(eid));
    if(!ex2) return;
    ex2.replacedFrom = ex2.replacedFrom || oldName;
    ex2.name = newName;
    ex2.sets = buildSets(newName, oldSets, '');
    sv();
    pkCb = null; pkSel = [];
    if(!window._wmIdx) window._wmIdx={};
    window._wmIdx[wid] = exIdx;
    renderToday();
  };

  // Hide rest overlay so it doesn't block picker
  var _ro=document.getElementById('rest-overlay');
  if(_ro) _ro.style.display='none';
  renderPkTabs();
  renderPicker();
  const mp = document.getElementById('mo-picker');
  if(mp) mp.classList.add('open');

  setTimeout(function() {
    const h = document.querySelector('#mo-picker .md h2');
    if(h) h.textContent = '⟳ Übung ersetzen';
    if(typeof _showReplaceSuggestions === 'function') _showReplaceSuggestions(oldName, muscle);
  }, 30);
}

function _showReplaceSuggestions(currentName, muscle){
  const pkList = document.getElementById('pk-list');
  if(!pkList) return;

  // Use getSimilarExercises for smart sorting (eq + type match)
  const srcEx = getAllExercises().find(x=>x.n===currentName);
  const gymEq = getGymEq();
  const alts = getSimilarExercises(currentName, 8).filter(x=>gymEq.includes(x.eq)||x.custom).map(x => {
    const hist = getHistory(x.n, 1);
    const sameEq = srcEx && x.eq===srcEx.eq ? 2 : 0;
    const sameStyle = srcEx && (
      (['LH','KH','KG','SM'].includes(srcEx.eq) && ['LH','KH','KG','SM'].includes(x.eq)) ||
      (['MA','KA'].includes(srcEx.eq) && ['MA','KA'].includes(x.eq))
    ) ? 1 : 0;
    return { ...x, used: hist.length > 0, lastKg: hist.length && hist[0].topSet ? hist[0].topSet.kg : 0, styleScore: sameEq+sameStyle };
  }).sort((a,b)=>b.styleScore-a.styleScore||b.used-a.used||b.lastKg-a.lastKg).slice(0,5);

  if(!alts.length) return;

  const strip = document.createElement('div');
  strip.id = 'replace-suggestions';
  strip.style.cssText = 'padding:10px 14px 8px;border-bottom:1px solid var(--border)';
  strip.innerHTML = `
    <div style="font-size:var(--text-caption);font-weight:600;text-transform:uppercase;letter-spacing:0.06em;color:var(--muted);margin-bottom:6px">
      💡 Ähnliche Übungen
    </div>
    <div style="display:flex;flex-wrap:wrap;gap:5px">
      ${alts.map(a=>{
        const eqLabel=a.eq?EQ_LABELS[a.eq]:'';
        if(!a||!a.n) return '';
        return`<button onclick="tPk('${a.n}');confirmPick()" style="
          background:${a.used?'var(--accent-bg)':'var(--card2)'};
          border:1px solid ${a.used?'var(--accent-border)':'var(--border)'};
          border-radius:8px;color:${a.used?'var(--accent)':'var(--text2)'};
          font-size:var(--text-small);font-weight:600;padding:5px 10px;cursor:pointer;white-space:nowrap;text-align:left">
          <div>${(a.n||'').split(' ').slice(0,2).join(' ')}</div>
          <div style="font-size:var(--text-micro);opacity:0.7;margin-top:1px">${eqLabel}${a.lastKg?' · '+a.lastKg+'kg':''}</div>
        </button>`;
      }).join('')}
    </div>`;

  const old = document.getElementById('replace-suggestions');
  if(old) old.remove();
  pkList.parentNode.insertBefore(strip, pkList);
}



// ── COPY LAST SET ─────────────────────────────────────────────────
function copyLastSet(wid, eid){
  const w=WKS.find(x=>x.id==wid), e=w&&w.exercises.find(e=>e.id==eid);
  if(!e||!e.sets.length) return;
  const src = [...e.sets].reverse().find(s=>s.kg||s.reps) || e.sets[e.sets.length-1];
  e.sets.push({kg:String(src.kg||''), reps:String(src.reps||''), rir:String(src.rir||''), done:false});
  sv();
  // Jump to new set immediately — same as addSet
  wmJumpToSet(wid, eid, e.sets.length-1);
}






// ════════════════════════════════════════════════════════════
// INTELLIGENCE + SCHEDULING + PLAN GENERATOR ADDITIONS
// ════════════════════════════════════════════════════════════



function getPlanSplitGroup(planId){
  const all=[...PRESETS,...PLANS];
  const plan=all.find(p=>String(p.id)===String(planId));
  if(!plan||!plan.cat) return [plan].filter(Boolean);
  return all.filter(p=>p.cat===plan.cat).sort((a,b)=>(a.splitOrder||99)-(b.splitOrder||99));
}
function getOptimalWeekdays(freq){
  return ({1:[1],2:[1,4],3:[1,3,5],4:[1,2,4,5],5:[1,2,3,5,6],6:[1,2,3,4,5,6]})[Math.min(Math.max(freq,1),6)]||[1,3,5];
}
function getMissedWorkoutsCount(planId){
  return getEffectiveScheduled().filter(s=>s.date<calToday()&&!s.wkId&&String(s.planId)===String(planId)).length;
}
function autoSchedulePlan(planId,weeksAhead=4){
  const all=[...PRESETS,...PLANS];
  const plan=all.find(p=>String(p.id)===String(planId));
  if(!plan) return 0;
  const freq=plan.freq||3,splitGroup=getPlanSplitGroup(planId),weekdays=getOptimalWeekdays(freq);
  const today=new Date();today.setHours(0,0,0,0);
  let added=0,splitIdx=0;
  for(let week=0;week<weeksAhead;week++){
    weekdays.forEach(dow=>{
      const sw=new Date(today);sw.setDate(today.getDate()+week*7);
      const d=new Date(sw);const sdow=sw.getDay()||7;d.setDate(sw.getDate()+(dow-sdow));
      const dStr=toYMD(d);
      if(dStr<toYMD(today)) return;
      if(getEffectiveScheduled().find(s=>s.date===dStr&&String(s.planId)===String(planId))) return;
      const sp=splitGroup[splitIdx%splitGroup.length];splitIdx++;
      SCHEDULED.push({id:'sch-'+Date.now()+'-'+Math.random().toString(36).slice(2),date:dStr,planId:String(sp.id),planName:sp.name,repeat:false,wkId:null,exceptions:[],autoScheduled:true});
      added++;
    });
  }
  if(added>0) ss();
  return added;
}
function clearAutoSchedule(planId){
  const group=getPlanSplitGroup(planId).map(p=>String(p.id));
  SCHEDULED=SCHEDULED.filter(s=>!(s.autoScheduled&&group.includes(String(s.planId))));ss();
}
function getNextTrainingRecommendation(planId){
  const today=calToday(),all=[...PRESETS,...PLANS],plan=all.find(p=>String(p.id)===String(planId));
  if(!plan) return null;
  const lastAny=WKS.filter(w=>w.finished).sort((a,b)=>((b.date||'').localeCompare(a.date||'')))[0];
  const daysSinceLast=lastAny?Math.round((new Date(today+'T12:00:00')-new Date(lastAny.date+'T12:00:00'))/86400000):999;
  const group=getPlanSplitGroup(planId);
  const lastSplitWk=WKS.filter(w=>w.finished&&group.some(p=>String(p.id)===String(w.planId))).sort((a,b)=>((b.date||'').localeCompare(a.date||'')))[0];
  let nextSplitIdx=0;
  if(lastSplitWk){const li=group.findIndex(p=>String(p.id)===String(lastSplitWk.planId));nextSplitIdx=(li+1)%group.length;}
  const nextPlan=group[nextSplitIdx];
  let status,statusColor,recommendation;
  if(daysSinceLast>5){status='⚠️ Lange Pause';statusColor='var(--warn)';recommendation='Du hast '+daysSinceLast+' Tage nicht trainiert. Starte heute wieder!';}
  else if(daysSinceLast===0){status='✅ Heute trainiert';statusColor='var(--success)';recommendation='Heute schon trainiert. Gute Arbeit!';}
  else if(daysSinceLast<=2){status='🔥 Im Rhythmus';statusColor='var(--success)';recommendation='Gut! Letztes Training vor '+daysSinceLast+' Tag(en).';}
  else{status='💪 Bereit';statusColor='var(--accent)';recommendation='Zeit für das nächste Training!';}
  return{nextPlan,daysSinceLast,status,statusColor,recommendation,splitGroup:group};
}
function getNextBestWorkout(){
  const today=calToday(),active=getActivePlan();
  const trainedToday=WKS.some(w=>w.date===today&&w.finished);
  if(trainedToday){const tw=WKS.filter(w=>w.date===today&&w.finished).sort((a,b)=>b.id-a.id)[0];return{type:'done',icon:'✅',title:'Heute trainiert!',subtitle:tw?tw.name:'',reason:'Du hast heute bereits trainiert. Erholung ist genauso wichtig!',plan:null};}
  const sched=getEffectiveScheduled().filter(s=>s.date===today&&!s.wkId);
  if(sched.length){const sch=sched[0],plan=[...PRESETS,...PLANS].find(p=>String(p.id)===String(sch.planId));return{type:'scheduled',icon:'📅',title:sch.planName||'Training',subtitle:'Heute geplant',reason:'Du hast dieses Training für heute eingeplant.',planId:sch.planId,plan,schId:sch.id};}
  if(active){
    const rec=getNextTrainingRecommendation(active.id),nextPlan=rec?.nextPlan||active;
    const lastAny=WKS.filter(w=>w.finished).sort((a,b)=>((b.date||'').localeCompare(a.date||'')))[0];
    const daysSince=lastAny?Math.round((new Date(today+'T12:00:00')-new Date(lastAny.date+'T12:00:00'))/86400000):999;
    const freq=active.freq||3,thisWeek=getWeeklyFrequency();
    const reason=daysSince>=7?daysSince+' Tage Pause — starte mit leichtem Gewicht.':daysSince>=5?daysSince+' Tage seit letztem Training — gut erholt!':'Vor '+daysSince+' Tagen zuletzt. Ziel: '+freq+'×/Woche (diese Woche: '+thisWeek+'×).';
    return{type:daysSince>=5?'urgent':'recommended',icon:daysSince>=5?'🔥':'💪',title:nextPlan.name,subtitle:nextPlan.desc||nextPlan.cat||'',reason,planId:active.id,nextPlanId:nextPlan.id,plan:nextPlan,daysSince};
  }
  return{type:'noplan',icon:'📋',title:'Kein aktiver Plan',subtitle:'Plan aktivieren für smarte Empfehlungen',reason:'Aktiviere einen Trainingsplan um personalisierte Empfehlungen zu erhalten.',plan:null};
}
function getWorkoutProgression(plan){
  if(!plan||!plan.exercises) return [];
  return plan.exercises.filter(function(e){return e&&e.name;}).map(e=>{try{const rec=getRec(e.name,e.sets||3,ACTIVE_PROFILE)||{},hist=getHistory(e.name,1),last=hist.length?hist[0]:null,ts=last&&last.topSet?last.topSet:null;return{name:e.name,action:rec.action,suggestedKg:rec.kg,lastKg:ts?ts.kg:null,lastReps:ts?ts.reps:null,color:rec.action==='increase'?'var(--success)':rec.action==='deload'?'var(--danger)':rec.action==='plateau'?'var(--warn)':'var(--text2)'};}catch(e2){return null;}}).filter(Boolean).filter(e=>e.suggestedKg||e.lastKg);
}
function renderNextBestScreen(){
  var nbw=getNextBestWorkout(),streak=getStreak();
  var fat=getSystemicFatigueStatus();
  var fatIcon=fat.ratio>1.2?'🔴':fat.ratio>0.9?'🟡':'🟢';
  var name=USERNAME||'';
  var hour=new Date().getHours();
  var greet=hour<12?'Guten Morgen':(hour<18?'Guten Tag':'Guten Abend');
  var html='<div class="today-greeting">'+greet+(name?', '+name:'')+' '+fatIcon+'</div>';
  if(streak>1)html+='<div class="today-streak">🔥 '+streak+' Tage Streak</div>';

  if(nbw.type==='done'){
    html+='<div class="today-done-card"><div style="font-size:2.5rem;margin-bottom:8px">✅</div>'
      +'<div style="font-size:1rem;font-weight:800;color:var(--text);margin-bottom:4px">Heute trainiert!</div>'
      +'<div style="font-size:var(--text-small);color:var(--muted)">'+(nbw.subtitle||'')+'</div></div>';
    var lw=WKS.filter(function(w){return w.finished;}).sort(function(a,b){return b.date.localeCompare(a.date);})[0];
    if(lw){var ts=lw.exercises.reduce(function(a,e){return a+e.sets.filter(function(s){return s.done;}).length;},0);var tv=Math.round(lw.exercises.reduce(function(a,e){return a+e.sets.reduce(function(b,s){return b+(parseFloat(s.kg)||0)*(parseInt(s.reps)||0);},0);},0));html+='<div class="today-last"><div class="today-last-label">Letztes Training</div><div class="flex-between"><span style="font-size:var(--text-small);font-weight:600">'+lw.name+'</span><span style="font-size:var(--text-caption);color:var(--muted)">'+ts+' Sätze · '+tv+' kg</span></div></div>';}
    html+='<div class="today-alt"><button onclick="openWkModal()" style="background:none;border:none;color:var(--muted);font-size:var(--text-small);cursor:pointer;text-decoration:underline;touch-action:manipulation">Weiteres Training starten</button></div>';
    return html;
  }

  if(nbw.type==='noplan'){
    var el2=document.createElement('div');
    el2.className='today-hero';
    el2.innerHTML='<div class="today-hero-head">'
      +'<div class="today-hero-plan">KEIN AKTIVER PLAN</div>'
      +'<div class="today-hero-name">Plan aktivieren</div>'
      +'<div class="today-hero-reason">Aktiviere einen Plan fuer taegliche Empfehlungen.</div>'
      +'</div>';
    var btn2=document.createElement('button');
    btn2.className='today-start-btn';
    btn2.textContent='Plaene ansehen';
    btn2.onclick=function(){switchTab('plans');};
    el2.appendChild(btn2);
    var tmp=document.createElement('div');
    tmp.appendChild(el2);
    html+=tmp.innerHTML;
    return html;
  }

  var prog=nbw.plan?getWorkoutProgression(nbw.plan):[];
  var reason=nbw.reason||'';
  var typeLabel=nbw.type==='scheduled'?'📅 GEPLANT':nbw.type==='urgent'?'🔥 EMPFOHLEN':'💪 EMPFOHLEN';
  var ctaFn=nbw.schId?"startScheduledWk('"+nbw.schId+"','"+calToday()+"')":nbw.plan?"startPlan('"+(nbw.nextPlanId||nbw.planId)+"')":"openWkModal()";

  html+='<div class="today-hero"><div class="today-hero-head">'
    +'<div class="today-hero-plan">'+typeLabel+'</div>'
    +'<div class="today-hero-name">'+(nbw.title||'Training')+'</div>'
    +(reason?'<div class="today-hero-reason">'+reason+'</div>':'')
    +'</div>';

  if(prog.length){
    html+='<div class="today-prog-list">';
    var shown=0;
    prog.forEach(function(e){
      if(shown>=5||(!e.suggestedKg&&!e.lastKg))return;
      var col=e.action==='increase'?'var(--success)':e.action==='deload'?'var(--danger)':'var(--text2)';
      var icon=e.action==='increase'?'↑':e.action==='deload'?'↓':'→';
      html+='<div class="today-prog-row"><span class="today-prog-name">'+e.name+'</span>'
        +'<span class="today-prog-rec" style="color:'+col+'">'+icon+' '+(e.suggestedKg||e.lastKg)+' kg</span></div>';
      shown++;
    });
    if(prog.length>5)html+='<div style="padding:6px 18px;font-size:var(--text-caption);color:var(--muted)">+' +(prog.length-5)+' weitere</div>';
    html+='</div>';
  }

  html+='<button class="today-start-btn" onclick="'+ctaFn+'">▶ Training starten</button></div>';

  var recent=WKS.filter(function(w){return w.finished;}).sort(function(a,b){return b.date.localeCompare(a.date);})[0];
  if(recent){var sc=scoreWorkout(recent);html+='<div class="today-last"><div class="today-last-label">Letztes Training</div><div class="flex-between"><span style="font-size:var(--text-small);font-weight:600">'+recent.name+'</span><span style="font-size:var(--text-caption);color:var(--muted)">'+fd(recent.date)+(sc?' · '+sc.grade:'')+'</span></div></div>';}
  html+='<div class="today-alt"><button onclick="openWkModal()" style="background:none;border:none;color:var(--muted);font-size:var(--text-caption);cursor:pointer;text-decoration:underline;touch-action:manipulation">Anderes Training</button></div>';
  return html;
}

// Override setActivePlan to auto-schedule
const _sapBase = setActivePlan;
function setActivePlan(pid){
  PLANS.forEach(p=>p.isActive=false);
  const p=PLANS.find(x=>x.id==pid);
  if(p){p.isActive=true;sv();}
  const added=autoSchedulePlan(pid,4);
  if(added>0) showToast('📅 '+added+' Trainings für 4 Wochen eingeplant');
  renderPlans();
}

// Custom exercises
function openCustomExModal(){
  var cn=document.getElementById('cex-name');
  var cm=document.getElementById('cex-muscle');
  var ce=document.getElementById('cex-eq');
  var ct=document.getElementById('cex-type');
  var mo=document.getElementById('mo-custom-ex');
  if(cn)cn.value=''; if(cm)cm.value=''; if(ce)ce.value=''; if(ct)ct.value='';
  if(mo)mo.classList.add('open');
  setTimeout(function(){if(cn)cn.focus();},100);
}
function saveCustomEx(){const name=document.getElementById('cex-name').value.trim(),muscle=document.getElementById('cex-muscle').value;if(!name||!muscle){showToast('Name und Muskelgruppe sind Pflichtfelder');return;}if(getAllExercises().find(e=>e&&e.n&&e.n.toLowerCase()===name.toLowerCase())){showToast('Diese Übung existiert bereits');return;}CUSTOM_EX.push({n:name,m:muscle,s:[],eq:document.getElementById('cex-eq').value||'KG',type:document.getElementById('cex-type').value||'iso',custom:true});scx();
closeModal('mo-custom-ex');
showToast('✓ '+name+' erstellt');
var _mp=document.getElementById('mo-picker');
var _pkl=document.getElementById('pk-list');
if(_mp&&_mp.classList.contains('open')&&_pkl){
  pkMuscle='Alle';pkEquip='Alle';
  pkSel=[name];
  try{renderPkTabs();renderPicker();}catch(e2){console.warn('picker refresh:',e2);}
}}
function deleteCustomEx(name){showConfirm('Übung löschen?','Diese eigene Übung wirklich entfernen?',()=>{CUSTOM_EX=CUSTOM_EX.filter(e=>e.n!==name);scx();renderPkTabs();renderPicker();});}

// Plan Generator
let _pgFreq=4,_pgLevel='beginner',_pgSplitKey='',_pgStyle='mixed',_pgProfile='hypertrophy';
const SPLIT_TEMPLATES={'2_fullbody':{name:'Fullbody 2×',cat:'Fullbody',freq:2,days:[{name:'Fullbody A',slots:[{m:'Brust',t:'compound'},{m:'Rücken',t:'compound'},{m:'Beine',t:'compound'},{m:'Schulter',t:'compound'},{m:'Bizeps',t:'isolation'},{m:'Core',t:'core'}]},{name:'Fullbody B',slots:[{m:'Brust',t:'isolation'},{m:'Rücken',t:'isolation'},{m:'Beine',t:'isolation'},{m:'Schulter',t:'isolation'},{m:'Trizeps',t:'isolation'},{m:'Core',t:'core'}]}]},'3_fullbody':{name:'Fullbody 3×',cat:'Fullbody',freq:3,days:[{name:'Fullbody A',slots:[{m:'Brust',t:'compound'},{m:'Rücken',t:'compound'},{m:'Beine',t:'compound'},{m:'Schulter',t:'compound'},{m:'Bizeps',t:'isolation'},{m:'Core',t:'core'}]},{name:'Fullbody B',slots:[{m:'Brust',t:'isolation'},{m:'Rücken',t:'compound'},{m:'Beine',t:'isolation'},{m:'Schulter',t:'isolation'},{m:'Trizeps',t:'isolation'},{m:'Core',t:'core'}]},{name:'Fullbody C',slots:[{m:'Brust',t:'compound'},{m:'Rücken',t:'isolation'},{m:'Beine',t:'compound'},{m:'Schulter',t:'compound'},{m:'Bizeps',t:'isolation'},{m:'Core',t:'core'}]}]},'3_ppl':{name:'Push/Pull/Legs',cat:'PPL',freq:3,days:[{name:'Push',slots:[{m:'Brust',t:'compound'},{m:'Brust',t:'isolation'},{m:'Schulter',t:'compound'},{m:'Schulter',t:'isolation'},{m:'Trizeps',t:'isolation'},{m:'Core',t:'core'}]},{name:'Pull',slots:[{m:'Rücken',t:'compound'},{m:'Rücken',t:'isolation'},{m:'Schulter',t:'isolation'},{m:'Bizeps',t:'compound'},{m:'Bizeps',t:'isolation'},{m:'Core',t:'core'}]},{name:'Legs',slots:[{m:'Beine',t:'compound'},{m:'Beine',t:'compound'},{m:'Beine',t:'isolation'},{m:'Gesäß',t:'compound'},{m:'Waden',t:'isolation'},{m:'Core',t:'core'}]}]},'4_upperlower':{name:'Upper/Lower 4×',cat:'Upper/Lower',freq:4,days:[{name:'Oberkörper A',slots:[{m:'Brust',t:'compound'},{m:'Rücken',t:'compound'},{m:'Schulter',t:'compound'},{m:'Bizeps',t:'isolation'},{m:'Trizeps',t:'isolation'},{m:'Core',t:'core'}]},{name:'Unterkörper A',slots:[{m:'Beine',t:'compound'},{m:'Beine',t:'compound'},{m:'Gesäß',t:'compound'},{m:'Beine',t:'isolation'},{m:'Waden',t:'isolation'},{m:'Core',t:'core'}]},{name:'Oberkörper B',slots:[{m:'Brust',t:'isolation'},{m:'Rücken',t:'isolation'},{m:'Schulter',t:'isolation'},{m:'Rücken',t:'compound'},{m:'Bizeps',t:'isolation'},{m:'Trizeps',t:'isolation'}]},{name:'Unterkörper B',slots:[{m:'Beine',t:'isolation'},{m:'Gesäß',t:'isolation'},{m:'Beine',t:'compound'},{m:'Waden',t:'isolation'},{m:'Core',t:'core'},{m:'Core',t:'core'}]}]},'4_pplhybrid':{name:'Push/Pull Hybrid',cat:'PPL',freq:4,days:[{name:'Push A',slots:[{m:'Brust',t:'compound'},{m:'Brust',t:'isolation'},{m:'Schulter',t:'compound'},{m:'Trizeps',t:'isolation'},{m:'Schulter',t:'isolation'},{m:'Core',t:'core'}]},{name:'Pull A',slots:[{m:'Rücken',t:'compound'},{m:'Rücken',t:'isolation'},{m:'Bizeps',t:'compound'},{m:'Bizeps',t:'isolation'},{m:'Schulter',t:'isolation'},{m:'Core',t:'core'}]},{name:'Push B + Beine',slots:[{m:'Beine',t:'compound'},{m:'Brust',t:'compound'},{m:'Schulter',t:'compound'},{m:'Trizeps',t:'isolation'},{m:'Waden',t:'isolation'},{m:'Core',t:'core'}]},{name:'Pull B + Beine',slots:[{m:'Beine',t:'isolation'},{m:'Gesäß',t:'compound'},{m:'Rücken',t:'compound'},{m:'Bizeps',t:'isolation'},{m:'Waden',t:'isolation'},{m:'Core',t:'core'}]}]},'5_pplle':{name:'PPL+Upper/Lower',cat:'PPL',freq:5,days:[{name:'Push',slots:[{m:'Brust',t:'compound'},{m:'Brust',t:'isolation'},{m:'Schulter',t:'compound'},{m:'Trizeps',t:'isolation'},{m:'Schulter',t:'isolation'}]},{name:'Pull',slots:[{m:'Rücken',t:'compound'},{m:'Rücken',t:'isolation'},{m:'Bizeps',t:'compound'},{m:'Bizeps',t:'isolation'},{m:'Schulter',t:'isolation'}]},{name:'Legs',slots:[{m:'Beine',t:'compound'},{m:'Beine',t:'compound'},{m:'Gesäß',t:'compound'},{m:'Beine',t:'isolation'},{m:'Waden',t:'isolation'},{m:'Core',t:'core'}]},{name:'Oberkörper',slots:[{m:'Brust',t:'compound'},{m:'Rücken',t:'compound'},{m:'Schulter',t:'isolation'},{m:'Bizeps',t:'isolation'},{m:'Trizeps',t:'isolation'},{m:'Core',t:'core'}]},{name:'Unterkörper',slots:[{m:'Beine',t:'isolation'},{m:'Gesäß',t:'isolation'},{m:'Beine',t:'compound'},{m:'Waden',t:'isolation'},{m:'Core',t:'core'},{m:'Core',t:'core'}]}]},'6_ppl2x':{name:'PPL 6×',cat:'PPL',freq:6,days:[{name:'Push A',slots:[{m:'Brust',t:'compound'},{m:'Brust',t:'isolation'},{m:'Schulter',t:'compound'},{m:'Trizeps',t:'isolation'},{m:'Schulter',t:'isolation'}]},{name:'Pull A',slots:[{m:'Rücken',t:'compound'},{m:'Rücken',t:'isolation'},{m:'Bizeps',t:'compound'},{m:'Bizeps',t:'isolation'},{m:'Schulter',t:'isolation'}]},{name:'Legs A',slots:[{m:'Beine',t:'compound'},{m:'Beine',t:'compound'},{m:'Gesäß',t:'compound'},{m:'Beine',t:'isolation'},{m:'Waden',t:'isolation'},{m:'Core',t:'core'}]},{name:'Push B',slots:[{m:'Brust',t:'compound'},{m:'Brust',t:'isolation'},{m:'Schulter',t:'isolation'},{m:'Trizeps',t:'isolation'},{m:'Core',t:'core'}]},{name:'Pull B',slots:[{m:'Rücken',t:'compound'},{m:'Rücken',t:'isolation'},{m:'Bizeps',t:'isolation'},{m:'Schulter',t:'isolation'},{m:'Core',t:'core'}]},{name:'Legs B',slots:[{m:'Beine',t:'isolation'},{m:'Gesäß',t:'isolation'},{m:'Beine',t:'compound'},{m:'Waden',t:'isolation'},{m:'Core',t:'core'}]}]}};
function getSplitsForFreq(freq){return Object.entries(SPLIT_TEMPLATES).filter(([k,v])=>v.freq===freq).map(([k,v])=>({key:k,...v}));}
function pickExerciseForSlot(muscle,type,level,usedNames=[],style='mixed'){
  const all=getAllExercises();
  const gymEq=getGymEq();
  let pool=all.filter(e=>{
    if(e.m!==muscle) return false;
    if(usedNames.includes(e.n)) return false;
    if(!gymEq.includes(e.eq)) return false; // filter by gym availability
    if(type==='compound') return e.type==='push'||e.type==='pull'||e.type==='legs';
    if(type==='isolation') return e.type==='iso';
    if(type==='core') return e.m==='Core';
    return true;
  });
  // Fallback: if gym filter left nothing, open up all equipment
  if(!pool.length){
    pool=all.filter(e=>{
      if(e.m!==muscle) return false;
      if(usedNames.includes(e.n)) return false;
      if(type==='compound') return e.type==='push'||e.type==='pull'||e.type==='legs';
      if(type==='isolation') return e.type==='iso';
      if(type==='core') return e.m==='Core';
      return true;
    });
  }
  // Apply training style filter
  const freeEq  = ['LH','KH','KG','SM'];
  const machEq  = ['MA','KA'];
  if(style==='free'){
    const pref=pool.filter(e=>freeEq.includes(e.eq));
    if(pref.length) pool=pref;
  } else if(style==='machine'){
    const pref=pool.filter(e=>machEq.includes(e.eq));
    if(pref.length) pool=pref;
  } else {
    // mixed: apply level-based preference as before
    if(level==='beginner'){
      const pref=pool.filter(e=>e.eq==='MA'||e.eq==='KG'||e.eq==='KH');
      if(pref.length) pool=pref;
    } else {
      const pref=pool.filter(e=>e.eq==='LH'||e.eq==='KH'||e.eq==='KA');
      if(pref.length) pool=pref;
    }
  }
  if(!pool.length) return null;
  return pool[Math.floor(Math.random()*pool.length)];
}
function generatePlanFromTemplate(splitKey,level='beginner',customName='',style='mixed',profileId='hypertrophy'){
  const tmpl=SPLIT_TEMPLATES[splitKey];if(!tmpl)return null;
  const _tp=TRAINING_PROFILES[profileId]||TRAINING_PROFILES.hypertrophy;
  const sets=level==='beginner'?3:(_tp.compoundSets||4);
  const reps=_tp.compoundReps||'8';
  const days=tmpl.days.map(day=>{
    const usedNames=[],exercises=day.slots.map(slot=>{
      const ex=pickExerciseForSlot(slot.m,slot.t,level,usedNames,style);
      if(!ex)return null;
      usedNames.push(ex.n);
      return{id:'e'+Date.now()+Math.random(),name:ex.n,sets,reps};
    }).filter(Boolean);
    return{id:'plan-'+Date.now()+Math.random(),
      name:customName?customName+' '+day.name:day.name,
      isActive:false,cat:tmpl.cat,freq:tmpl.freq,
      splitOrder:tmpl.days.indexOf(day)+1,
      exercises,generated:true,trainingStyle:style,trainingProfile:profileId};
  });
  return{template:tmpl,days};
}
function pgSelectFreq(freq){_pgFreq=freq;document.querySelectorAll('.pg-freq-btn[data-freq]').forEach(b=>b.classList.toggle('active',parseInt(b.dataset.freq)===freq));pgUpdateSplitOptions();}
function pgSelectLevel(level){_pgLevel=level;document.querySelectorAll('.pg-freq-btn[data-level]').forEach(b=>b.classList.toggle('active',b.dataset.level===level));pgUpdatePreview();}
function pgSelectStyle(style){
  _pgStyle=style;
  document.querySelectorAll('.pg-freq-btn[data-style]').forEach(b=>b.classList.toggle('active',b.dataset.style===style));
  pgUpdatePreview();
}
function pgSelectProfile(profileId){
  _pgProfile=profileId;
  document.querySelectorAll('.pg-freq-btn[data-profile]').forEach(b=>b.classList.toggle('active',b.dataset.profile===profileId));
  pgUpdatePreview();
}
function pgSelectSplit(key){_pgSplitKey=key;document.querySelectorAll('.pg-split-opt').forEach(b=>b.classList.toggle('active',b.dataset.key===key));pgUpdatePreview();}
function pgUpdateSplitOptions(){const splits=getSplitsForFreq(_pgFreq),container=document.getElementById('pg-split-options');if(!container)return;if(!splits.length){container.innerHTML=`<div style="color:var(--muted);font-size:var(--text-small)">Keine Vorlagen für ${_pgFreq}×/Woche</div>`;return;}_pgSplitKey=splits[0].key;container.innerHTML=splits.map(s=>`<div class="pg-split-opt ${s.key===_pgSplitKey?'active':''}" data-key="${s.key}" onclick="pgSelectSplit('${s.key}')"><div class="pg-split-opt-title">${s.name}</div><div class="pg-split-opt-desc">${s.days.map(d=>d.name).join(' → ')}</div></div>`).join('');pgUpdatePreview();}
function pgUpdatePreview(){const preview=document.getElementById('pg-preview');if(!preview)return;if(!_pgSplitKey){preview.style.display='none';return;}const result=generatePlanFromTemplate(_pgSplitKey,_pgLevel,'',_pgStyle,_pgProfile);if(!result){preview.style.display='none';return;}preview.style.display='block';preview.innerHTML=`<div style="font-size:var(--text-caption);font-weight:700;text-transform:uppercase;color:var(--muted);margin-bottom:8px">Vorschau</div>${result.days.map(d=>`<div class="pg-day"><div class="pg-day-title">${d.name}</div>${d.exercises.slice(0,4).map(e=>`<div class="pg-slot">· ${e.name}</div>`).join('')}${d.exercises.length>4?`<div class="pg-slot" style="color:var(--muted)">+ ${d.exercises.length-4} weitere</div>`:''}</div>`).join('')}`;}


function openPlanModal(){
  // Open wizard instead of old modal
  _wizOpen();
}

// ── Plan Creation Wizard ──────────────────────────────────────
var _wizState = {step:1, templateKey:null};
var _wizLevel = 'beginner';
var _wizStyle = 'mixed';

function _wizOpen(){
  _wizState = {step:1, templateKey:null};
  _wizLevel = 'beginner'; _wizStyle = 'mixed';
  var old = document.getElementById('mo-plan-wiz');
  if(old) old.parentNode.removeChild(old);
  var el = document.createElement('div');
  el.className = 'mo open'; el.id = 'mo-plan-wiz';
  document.body.appendChild(el);
  _wizBuild();
}

function _wizClose(){
  var el = document.getElementById('mo-plan-wiz');
  if(el) el.parentNode.removeChild(el);
}

function _wizBuild(){
  var el = document.getElementById('mo-plan-wiz');
  if(!el) return;
  el.innerHTML = '';
  var md = document.createElement('div');
  md.className = 'md';
  md.style.maxHeight = '88vh';
  md.style.overflowY = 'auto';
  el.appendChild(md);
  if(_wizState.step === 1) _wizBuildStep1(md);
  else _wizBuildStep2(md);
}

function _wizSB(text, fn, primary){
  var b = document.createElement('button');
  b.textContent = text;
  if(primary){
    b.style.cssText = 'flex:1;background:linear-gradient(135deg,#FF5A00,#FF7A00);border:none;border-radius:10px;color:#fff;font-family:inherit;font-size:0.85rem;font-weight:800;padding:13px;cursor:pointer;touch-action:manipulation;letter-spacing:0.06em';
  } else {
    b.style.cssText = 'flex:1;background:var(--surface);border:1px solid var(--border);border-radius:10px;color:var(--text2);font-family:inherit;font-size:0.85rem;font-weight:600;padding:13px;cursor:pointer;touch-action:manipulation';
  }
  b.addEventListener('click', fn);
  return b;
}


// ── Create blank plan — simple name input ─────────────────────
function _wizBlankPlan(){
  var old = document.getElementById('mo-blank-plan');
  if(old) old.parentNode.removeChild(old);

  var el = document.createElement('div');
  el.className = 'mo open'; el.id = 'mo-blank-plan';
  document.body.appendChild(el);

  var md = document.createElement('div');
  md.className = 'md';
  el.appendChild(md);

  var h = document.createElement('h2');
  h.style.cssText = 'margin:0 0 6px;font-size:1.15rem';
  h.textContent = 'Eigener Plan';
  var sub = document.createElement('div');
  sub.style.cssText = 'font-size:0.78rem;color:var(--muted);margin-bottom:16px';
  sub.textContent = 'Name vergeben, dann Übungen selbst hinzufügen.';
  md.appendChild(h); md.appendChild(sub);

  var lbl = document.createElement('div');
  lbl.style.cssText = 'font-size:0.62rem;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:var(--muted);margin-bottom:6px';
  lbl.textContent = 'PLANNAME';
  var inp = document.createElement('input');
  inp.type = 'text'; inp.id = 'blank-plan-name';
  inp.placeholder = 'z.B. Mein Oberkörper-Plan';
  inp.style.cssText = 'width:100%;background:var(--surface);border:1px solid var(--border);border-radius:10px;color:var(--text);font-family:inherit;font-size:0.9rem;padding:11px 12px;box-sizing:border-box;margin-bottom:16px;outline:none';
  md.appendChild(lbl); md.appendChild(inp);
  setTimeout(function(){ inp.focus(); }, 100);

  var btnRow = document.createElement('div');
  btnRow.style.cssText = 'display:flex;gap:8px';

  var cancelBtn = document.createElement('button');
  cancelBtn.className = 'bc'; cancelBtn.style.flex = '1';
  cancelBtn.textContent = 'Abbrechen';
  cancelBtn.addEventListener('click', function(){
    el.parentNode.removeChild(el);
  });

  var createBtn = document.createElement('button');
  createBtn.style.cssText = 'flex:2;background:linear-gradient(135deg,#FF5A00,#FF7A00);border:none;border-radius:10px;color:#fff;font-family:inherit;font-size:0.88rem;font-weight:800;padding:13px;cursor:pointer;touch-action:manipulation;letter-spacing:0.06em';
  createBtn.textContent = 'PLAN ERSTELLEN';
  createBtn.addEventListener('click', function(){
    var name = inp.value.trim() || 'Mein Plan';
    var newId = 'c' + Date.now();
    PLANS.unshift({id:newId, name:name, isActive:false, exercises:[]});
    sv();
    el.parentNode.removeChild(el);
    renderPlans();
    showToast('✓ "' + name + '" erstellt — jetzt Übungen hinzufügen');
    // Scroll to + expand new plan
    setTimeout(function(){
      var card = document.getElementById('plan-card-'+newId);
      if(card){
        card.scrollIntoView({behavior:'smooth', block:'center'});
        card.style.transition = 'box-shadow 0.3s';
        card.style.boxShadow = '0 0 0 2px #FF5A00';
        setTimeout(function(){ card.style.boxShadow=''; }, 2000);
        // Auto-expand the edit section
        setTimeout(function(){
          var editSection = document.getElementById('pl-edit-'+newId);
          if(editSection) editSection.style.display = 'block';
        }, 400);
      }
    }, 150);
  });

  // Also allow Enter key
  inp.addEventListener('keydown', function(e){
    if(e.key === 'Enter') createBtn.click();
  });

  btnRow.appendChild(cancelBtn);
  btnRow.appendChild(createBtn);
  md.appendChild(btnRow);
}

function _wizBuildStep1(md){
  var step = document.createElement('div');
  step.style.cssText = 'font-size:0.58rem;font-weight:800;text-transform:uppercase;letter-spacing:0.12em;color:var(--accent);margin-bottom:4px';
  step.textContent = 'SCHRITT 1 VON 2';
  var h = document.createElement('h2');
  h.style.cssText = 'margin:0 0 16px;font-size:1.15rem';
  h.textContent = 'Startpunkt wählen';
  md.appendChild(step); md.appendChild(h);

  // Blank option
  var blkLbl = document.createElement('div');
  blkLbl.style.cssText = 'font-size:0.58rem;font-weight:800;text-transform:uppercase;letter-spacing:0.1em;color:var(--muted);margin-bottom:8px';
  blkLbl.textContent = 'VON NULL';
  md.appendChild(blkLbl);
  var blkBtn = document.createElement('button');
  blkBtn.style.cssText = 'width:100%;background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:13px 16px;text-align:left;cursor:pointer;touch-action:manipulation;font-family:inherit;color:var(--text2);font-size:0.85rem;font-weight:600;display:flex;align-items:center;gap:10px;margin-bottom:16px';
  blkBtn.innerHTML = '<span style="font-size:1.1rem;color:var(--muted)">+</span><span>Leerer Plan — selbst befüllen</span>';
  blkBtn.addEventListener('click', function(){
    _wizClose();
    _wizBlankPlan();
  });
  md.appendChild(blkBtn);

  // Template groups
  var cats = {};
  Object.keys(SPLIT_TEMPLATES).forEach(function(k){
    var t = SPLIT_TEMPLATES[k];
    if(!cats[t.cat]) cats[t.cat] = [];
    cats[t.cat].push({key:k, tmpl:t});
  });
  Object.keys(cats).forEach(function(cat){
    var lbl = document.createElement('div');
    lbl.style.cssText = 'font-size:0.58rem;font-weight:800;text-transform:uppercase;letter-spacing:0.1em;color:var(--muted);margin-bottom:8px';
    lbl.textContent = cat.toUpperCase();
    md.appendChild(lbl);
    cats[cat].forEach(function(item){
      var t = item.tmpl;
      var muscles = t.days[0] && t.days[0].slots ? t.days[0].slots.slice(0,3).map(function(s){return s.m;}).join(' · ') : '';
      var row = document.createElement('button');
      row.style.cssText = 'width:100%;background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:12px 14px;text-align:left;cursor:pointer;touch-action:manipulation;font-family:inherit;display:flex;align-items:center;gap:12px;margin-bottom:6px';
      var info = document.createElement('div'); info.style.flex = '1';
      var nm = document.createElement('div');
      nm.style.cssText = 'font-size:0.88rem;font-weight:700;color:var(--text);margin-bottom:2px';
      nm.textContent = t.name;
      var sub = document.createElement('div');
      sub.style.cssText = 'font-size:0.7rem;color:var(--muted)';
      sub.textContent = muscles;
      info.appendChild(nm); info.appendChild(sub);
      var badge = document.createElement('div');
      badge.style.cssText = 'font-size:0.65rem;font-weight:700;color:var(--accent);background:var(--accent-bg);border:1px solid var(--accent-border);border-radius:8px;padding:3px 8px;flex-shrink:0';
      badge.textContent = t.freq + '×/Wo';
      row.appendChild(info); row.appendChild(badge);
      (function(k){ row.addEventListener('click', function(){
        _wizState.templateKey = k; _wizState.step = 2; _wizBuild();
      }); })(item.key);
      md.appendChild(row);
    });
  });

  var cancelBtn = document.createElement('button');
  cancelBtn.className = 'bc'; cancelBtn.style.cssText = 'width:100%;margin-top:8px';
  cancelBtn.textContent = 'Abbrechen';
  cancelBtn.addEventListener('click', _wizClose);
  md.appendChild(cancelBtn);
}

function _wizBuildStep2(md){
  var tmpl = SPLIT_TEMPLATES[_wizState.templateKey];
  if(!tmpl){ _wizState.step=1; _wizBuild(); return; }

  var step = document.createElement('div');
  step.style.cssText = 'font-size:0.58rem;font-weight:800;text-transform:uppercase;letter-spacing:0.12em;color:var(--accent);margin-bottom:4px';
  step.textContent = 'SCHRITT 2 VON 2';
  var h = document.createElement('h2');
  h.style.cssText = 'margin:0 0 14px;font-size:1.15rem';
  h.textContent = tmpl.name + ' konfigurieren';
  md.appendChild(step); md.appendChild(h);

  // Name
  var nl = document.createElement('div');
  nl.style.cssText = 'font-size:0.62rem;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:var(--muted);margin-bottom:6px';
  nl.textContent = 'PLANNAME (OPTIONAL)';
  var ni = document.createElement('input');
  ni.type='text'; ni.id='wiz-name'; ni.placeholder=tmpl.name;
  ni.style.cssText = 'width:100%;background:var(--surface);border:1px solid var(--border);border-radius:10px;color:var(--text);font-family:inherit;font-size:0.9rem;padding:11px 12px;box-sizing:border-box;margin-bottom:12px;outline:none';
  md.appendChild(nl); md.appendChild(ni);

  // Level
  var ll = document.createElement('div');
  ll.style.cssText = 'font-size:0.62rem;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:var(--muted);margin-bottom:6px';
  ll.textContent = 'ERFAHRUNG';
  md.appendChild(ll);
  var lr = document.createElement('div');
  lr.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:12px';
  [['beginner','Einsteiger'],['advanced','Fortgeschritten']].forEach(function(l){
    var b = document.createElement('button');
    b.id='wiz-lvl-'+l[0];
    b.style.cssText='background:var(--surface);border:1px solid var(--border);border-radius:10px;color:var(--text2);font-family:inherit;font-size:0.82rem;font-weight:700;padding:10px;cursor:pointer;touch-action:manipulation';
    b.textContent=l[1];
    (function(v){ b.addEventListener('click', function(){
      _wizLevel=v;
      ['beginner','advanced'].forEach(function(x){
        var btn=document.getElementById('wiz-lvl-'+x); if(!btn) return;
        btn.style.background=x===v?'var(--accent)':'var(--surface)';
        btn.style.borderColor=x===v?'var(--accent)':'var(--border)';
        btn.style.color=x===v?'#fff':'var(--text2)';
      });
    }); })(l[0]);
    lr.appendChild(b);
  });
  md.appendChild(lr);
  setTimeout(function(){ var b=document.getElementById('wiz-lvl-beginner');
    if(b){b.style.background='var(--accent)';b.style.borderColor='var(--accent)';b.style.color='#fff';} },20);

  // Equipment
  var el2 = document.createElement('div');
  el2.style.cssText='font-size:0.62rem;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:var(--muted);margin-bottom:6px';
  el2.textContent='EQUIPMENT';
  md.appendChild(el2);
  var er = document.createElement('div');
  er.style.cssText='display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin-bottom:14px';
  [['free','Freie Gewichte'],['mixed','Gemischt'],['machine','Maschinen']].forEach(function(s){
    var b=document.createElement('button');
    b.id='wiz-style-'+s[0];
    b.style.cssText='background:var(--surface);border:1px solid var(--border);border-radius:10px;color:var(--text2);font-family:inherit;font-size:0.72rem;font-weight:700;padding:9px 4px;cursor:pointer;touch-action:manipulation';
    b.textContent=s[1];
    (function(v){ b.addEventListener('click', function(){
      _wizStyle=v;
      ['free','mixed','machine'].forEach(function(x){
        var btn=document.getElementById('wiz-style-'+x); if(!btn) return;
        btn.style.background=x===v?'var(--accent)':'var(--surface)';
        btn.style.borderColor=x===v?'var(--accent)':'var(--border)';
        btn.style.color=x===v?'#fff':'var(--text2)';
      });
    }); })(s[0]);
    er.appendChild(b);
  });
  md.appendChild(er);
  setTimeout(function(){ var b=document.getElementById('wiz-style-mixed');
    if(b){b.style.background='var(--accent)';b.style.borderColor='var(--accent)';b.style.color='#fff';} },20);

  // Preview
  var pv = document.createElement('div');
  pv.style.cssText='background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:12px 14px;margin-bottom:14px';
  var pvl = document.createElement('div');
  pvl.style.cssText='font-size:0.56rem;font-weight:800;text-transform:uppercase;letter-spacing:0.1em;color:var(--muted);margin-bottom:8px';
  pvl.textContent='TRAININGSTAGE';
  pv.appendChild(pvl);
  tmpl.days.forEach(function(d){
    var dn=document.createElement('div');
    dn.style.cssText='font-size:0.82rem;font-weight:600;color:var(--text)';
    dn.textContent=d.name;
    var ds=document.createElement('div');
    ds.style.cssText='font-size:0.7rem;color:var(--muted);margin-bottom:5px';
    ds.textContent=d.slots.map(function(s){return s.m;}).join(' · ');
    pv.appendChild(dn); pv.appendChild(ds);
  });
  md.appendChild(pv);

  // Buttons
  var br = document.createElement('div');
  br.style.cssText='display:flex;gap:8px';
  br.appendChild(_wizSB('← Zurück', function(){ _wizState.step=1; _wizBuild(); }, false));
  br.appendChild(_wizSB('PLAN ERSTELLEN', _wizSubmit, true));
  md.appendChild(br);
}

// _wizSubmit: see definition below



function _wizRender(){
  var el = document.getElementById('mo-plan-wiz');
  if(!el) return;
  if(_wiz.step === 1) el.innerHTML = _wizStep1();
  else if(_wiz.step === 2) el.innerHTML = _wizStep2();
}

function _wizSubmit(){
  var nameEl = document.getElementById('wiz-name');
  var customName = nameEl ? nameEl.value.trim() : '';
  var result = generatePlanFromTemplate(_wizState.templateKey, _wizLevel, customName, _wizStyle, ACTIVE_PROFILE);
  if(!result){ showToast('Fehler beim Erstellen'); return; }
  result.days.forEach(function(plan){ PLANS.unshift(plan); });
  sv(); _wizClose(); renderPlans();
  showToast('✓ ' + result.days.length + ' Pläne erstellt');
  setTimeout(function(){
    var firstId = result.days[0] && result.days[0].id;
    if(!firstId) return;
    var el = document.getElementById('plan-card-'+firstId);
    if(el){
      el.scrollIntoView({behavior:'smooth',block:'center'});
      el.style.transition='box-shadow 0.3s';
      el.style.boxShadow='0 0 0 2px #FF5A00';
      setTimeout(function(){el.style.boxShadow='';},2000);
    }
  },150);
}
function submitPlan(){const editId=document.getElementById('pl-edit-id').value,customName=document.getElementById('pl-name').value.trim();if(editId){const p=PLANS.find(x=>x.id==editId);if(p&&customName){p.name=customName;sv();}closeModal('mo-plan');renderPlans();return;}if(_pgSplitKey){const result=generatePlanFromTemplate(_pgSplitKey,_pgLevel,customName,_pgStyle,_pgProfile);if(result){result.days.forEach(plan=>PLANS.push(plan));sv();showToast('✓ '+result.days.length+' Pläne erstellt');closeModal('mo-plan');renderPlans();return;}}PLANS.push({id:'c'+Date.now(),name:customName||'Neuer Plan',isActive:false,exercises:[]});sv();closeModal('mo-plan');renderPlans();}

// Update renderToday to use renderNextBestScreen

// ── Clean corrupt workout data ────────────────────────────────
function _resetCorruptData() {
  window.location.href = window.location.pathname + '?reset=1';
}

function renderToday(){
  var today=new Date().toISOString().split('T')[0];
  var todayWks=WKS.filter(function(w){return w.date===today&&!w.finished&&w.exercises;});
  var el=document.getElementById('today-content');
  if(!el) return;
  // Active workout in progress → show workout mode, hide bottom nav
  if(todayWks.length){
    document.body.classList.add('workout-active');
    var w=todayWks[0];
    if(!w.exercises) w.exercises=[];
    try{
      if(!window._wmIdx) window._wmIdx={};
      if(window._wmIdx[w.id]===undefined) window._wmIdx[w.id]=0;
      var cur=window._wmIdx[w.id];
      cur=Math.max(0,Math.min(cur,w.exercises.length-1));
      window._wmIdx[w.id]=cur;
      el.innerHTML=wmBuildScreen(w,cur);
      var _addBtn=document.getElementById('add-ex-'+w.id);
      if(_addBtn)(function(wid){_addBtn.onclick=function(){addExToWk(wid);};})(w.id);
      if(typeof updateMiniWorkoutBar==='function') updateMiniWorkoutBar();
    } catch(err){
      console.error('Workout render error:',err);
      document.body.classList.remove('workout-active');
      safeRenderToday();
    }
    return;
  }
  // No active workout → restore nav + Today V2
  document.body.classList.remove('workout-active');
  safeRenderToday();
  if(typeof updateMiniWorkoutBar==='function') updateMiniWorkoutBar();
}



function updateGymLabel(){
  const el = document.getElementById('gym-label');
  if(!el) return;
  const profile = GYM_PROFILES[GYM_PROFILE.profileId];
  el.textContent = profile ? profile.name : 'Gym';
}



function wmApplyRec(wid, eid, si, kg, reps, btn){
  const w=WKS.find(x=>x.id==wid);
  const e=w&&w.exercises.find(x=>String(x.id)===String(eid));
  if(!e) return;
  // Apply to ALL open/uncompleted working sets (skip Warm-up 'W' sets)
  const _isDlApply = (typeof isWorkoutDeload === 'function') ? isWorkoutDeload(w) : !!(w && (w.isDeload || w.mesoPhase === 'DELOAD'));
  e.sets.forEach((set,i)=>{
    if(set.done) return;
    if(typeof isWorkingSet === 'function' && !isWorkingSet(set)) return;
    if(kg!=null){
      set.kg=String(kg);
      if(e.name && !_isDlApply){if(!LW[e.name])LW[e.name]=[];LW[e.name][i]=String(kg);}
    }
    if(reps!=null){
      set.reps=String(reps);
      if(e.name && !_isDlApply){if(!LR[e.name])LR[e.name]=[];LR[e.name][i]=String(reps);}
    }
  });
  sv();
  if(!_isDlApply) sm();
  // Update visible inputs for current set
  const kgEl=document.getElementById('wm-kg-'+eid);
  if(kgEl&&kg!=null){kgEl.value=kg;kgEl.classList.remove('pf');}
  const repsEl=document.getElementById('wm-reps-'+eid);
  if(repsEl&&reps!=null) repsEl.value=reps;
  // Mark coach card as applied so it doesn't show again this session
  if(!window._recApplied) window._recApplied={};
  window._recApplied[eid]=true;
  // Hide card
  if(btn){
    btn.textContent='✓ Übernommen';
    btn.style.background='var(--success)';
    const card=btn.parentElement;
    setTimeout(()=>{card.style.transition='opacity 0.3s';card.style.opacity='0';setTimeout(()=>card.style.display='none',300);},500);
  }
}


function buildCoachCard(rec, wid, eid, si){
  // Only show card when there's meaningful advice
  const showActions = ['increase','deload','plateau','warn'];
  if(!rec.kg || !showActions.includes(rec.action)) return '';
  if(rec.action==='new') return '';
  if(window._recApplied&&window._recApplied[eid]) return '';
  const icon=rec.action==='increase'?'↑':rec.action==='deload'?'↓':rec.action==='plateau'?'⟳':'→';
  const borderColor=rec.action==='increase'?'var(--success)':rec.action==='deload'?'var(--danger)':rec.action==='plateau'?'var(--warn)':'var(--border2)';
  const confIcon=rec.confidence==='sicher'?'●':rec.confidence==='vorsichtig'?'◐':'○';
  const confColor=rec.confidence==='sicher'?'var(--success)':rec.confidence==='vorsichtig'?'var(--warn)':'var(--muted)';
  const deltaStr=rec.deltaKg&&rec.deltaKg!==0?(rec.deltaKg>0?'+':'')+rec.deltaKg+' kg':'';
  const eidSafe=String(eid).replace(/'/g,"''");
  const applyArgs=wid+",'"+eidSafe+"'"+","+si+","+rec.kg+","+(rec.suggestedReps||null);
  const valueLabel=rec.action==='new'?'Erstes Mal':'Empfohlen: '+rec.kg+' kg';
  const parts=[];
  parts.push('<div class="wm-coach-card" style="border-color:'+borderColor+'">');
  parts.push('<div class="wm-coach-top">');
  parts.push('<span class="wm-coach-icon">'+icon+'</span>');
  parts.push('<div class="wm-coach-main">');
  parts.push('<div class="wm-coach-value">'+valueLabel+'</div>');
  parts.push('<div class="wm-coach-reason">'+(rec.reason||rec.label)+'</div>');
  parts.push('</div>');
  parts.push('<div style="display:flex;flex-direction:column;align-items:flex-end;gap:3px;flex-shrink:0">');
  if(deltaStr) parts.push('<span class="wm-coach-delta">'+deltaStr+'</span>');
  parts.push('<span style="font-size:var(--text-micro);color:'+confColor+';font-weight:600">'+confIcon+' '+(rec.confidence||'')+'</span>');
  parts.push('</div></div>');
  parts.push('<button class="wm-coach-apply" onclick="wmApplyRec('+applyArgs+',this)">Vorschlag übernehmen</button>');
  parts.push('</div>');
  return parts.join('');
}


function setActiveProfile(profileId){
  if(!TRAINING_PROFILES[profileId]) return;
  ACTIVE_PROFILE = profileId;
  sap();
  updateProfileLabel();
  document.querySelectorAll('[data-profile]').forEach(b=>{
    b.classList.toggle('active', b.dataset.profile===profileId);
  });
  // Clear applied rec cache so new profile's rec shows
  window._recApplied = {};
  // Re-render workout screen if active
  const today=new Date().toISOString().split('T')[0];
  const activeWk=WKS.find(w=>w.date===today&&!w.finished);
  if(activeWk) renderToday();
  showToast(TRAINING_PROFILES[profileId].icon+' '+TRAINING_PROFILES[profileId].name+' aktiv');
}

function updateProfileLabel(){
  const el=document.getElementById('profile-label');
  const dot=document.getElementById('profile-dot');
  const pill=document.getElementById('profile-pill');
  if(!el) return;
  const p=getActiveProfile();
  el.textContent=p.name;
  // Color dot by profile
  const colors={strength:'#ef4444',hypertrophy:'#3b82f6',hybrid:'#f59e0b',endurance:'#22c55e'};
  if(dot) dot.style.background=colors[p.id]||'var(--accent)';
}


function openProfileModal(){
  // Update active state on cards
  document.querySelectorAll('[data-profile]').forEach(b=>{
    b.classList.toggle('active', b.dataset.profile===ACTIVE_PROFILE);
  });
  if(typeof syncGymPwaUI==='function') syncGymPwaUI();
  if(typeof syncHeatmapGenderUI==='function') syncHeatmapGenderUI();
  document.getElementById('mo-profile').classList.add('open');
}


// ════════════════════════════════════════════════════════════
// REST TIMER
// ════════════════════════════════════════════════════════════
let _restInterval = null;
let _restEndTime  = null;
let _restTotal    = 0;

function startRestTimer(seconds){
  clearRestTimer();
  _restTotal   = seconds;
  _restEndTime = Date.now() + seconds*1000;
  // Show timer overlay
  showRestOverlay(seconds);
  _restInterval = setInterval(()=>{
    const rem = Math.max(0, Math.ceil((_restEndTime - Date.now())/1000));
    updateRestOverlay(rem);
    if(rem<=0){ clearRestTimer(); hideRestOverlay(); if(typeof triggerRestDoneFeedback==='function') triggerRestDoneFeedback(); }
  }, 250);
}

function clearRestTimer(){
  if(_restInterval){ clearInterval(_restInterval); _restInterval=null; }
}

function adjustRestTimer(delta){
  if(!_restEndTime) return;
  const now = Date.now();
  const nextEnd = _restEndTime + delta * 1000;
  const rem = Math.max(0, Math.ceil((nextEnd - now) / 1000));
  if(rem <= 0){ clearRestTimer(); hideRestOverlay(); return; }
  _restEndTime = nextEnd;
  if(rem > _restTotal) _restTotal = rem;
  updateRestOverlay(rem);
}

function showRestOverlay(sec){
  let el=document.getElementById('rest-overlay');
  if(!el){
    el=document.createElement('div');
    el.id='rest-overlay';
    el.className='rest-overlay-bar';
    document.body.appendChild(el);
  }
  el.style.display='flex';
  updateRestOverlay(sec);
}

function updateRestOverlay(rem){
  const el=document.getElementById('rest-overlay');
  if(!el) return;
  const pct=_restTotal>0?Math.min(1,Math.max(0,rem/_restTotal)):0;
  const mins=Math.floor(rem/60);
  const secs=String(rem%60).padStart(2,'0');
  const timeStr=mins>0?`${mins}:${secs}`:`${rem}s`;
  const urgent=rem<=10;
  const circ=2*Math.PI*18;
  el.classList.toggle('rest-urgent', urgent);
  el.innerHTML=`
    <div class="rest-ring">
      <svg width="44" height="44" viewBox="0 0 44 44" style="transform:rotate(-90deg)">
        <circle cx="22" cy="22" r="18" fill="none" stroke="var(--border2)" stroke-width="3.5"/>
        <circle cx="22" cy="22" r="18" fill="none" stroke="${urgent?'var(--warn)':'var(--accent)'}"
          stroke-width="3.5" stroke-dasharray="${circ}"
          stroke-dashoffset="${circ*(1-pct)}" stroke-linecap="round"/>
      </svg>
      <div class="rest-ring-icon" style="color:${urgent?'var(--warn)':'var(--accent)'}">⏱</div>
    </div>
    <div class="rest-meta">
      <div class="rest-time" style="color:${urgent?'var(--warn)':'var(--text)'}">${timeStr}</div>
      <div class="rest-sub">Satzpause</div>
    </div>
    <div class="rest-actions">
      <button type="button" class="rest-btn" onclick="event.stopPropagation();adjustRestTimer(-15)" aria-label="15 Sekunden weniger">-15s</button>
      <button type="button" class="rest-btn" onclick="event.stopPropagation();adjustRestTimer(15)" aria-label="15 Sekunden mehr">+15s</button>
      <button type="button" class="rest-btn" onclick="event.stopPropagation();openGymPwaModal()" aria-label="Gym-PWA-Modus" title="Gym-PWA-Modus">⚡</button>
      <button type="button" class="rest-btn rest-btn-skip" onclick="event.stopPropagation();clearRestTimer();hideRestOverlay()" aria-label="Pause überspringen">✕</button>
    </div>`;
}

function hideRestOverlay(){
  const el=document.getElementById('rest-overlay');
  if(el) el.style.display='none';
}

// ════════════════════════════════════════════════════════════
// PR DETECTION — live during workout
// ════════════════════════════════════════════════════════════
function checkPR(exName, kg, reps){
  if(!kg||!reps) return false;
  const e1rm=calcE1RM(parseFloat(kg),parseInt(reps));
  if(!e1rm) return false;
  // Best previous e1RM — only from completed sets in finished workouts
  const prRecord = getBestE1RM(exName);
  const prevBest = prRecord ? prRecord.e1rm : 0;
  return e1rm > prevBest * 1.005 ? e1rm : false; // 0.5% threshold
}

function showPRToast(exName, kg, reps, e1rm){
  let el=document.getElementById('pr-toast');
  if(!el){
    el=document.createElement('div');
    el.id='pr-toast';
    el.style.cssText='position:fixed;top:70px;left:50%;transform:translateX(-50%);z-index:300;background:linear-gradient(135deg,#f59e0b,#ef4444);color:#fff;font-family:"DM Sans",sans-serif;font-size:var(--text-body);font-weight:700;padding:12px 20px;border-radius:16px;box-shadow:0 4px 24px rgba(245,158,11,0.4);display:none;text-align:center;pointer-events:none;white-space:nowrap;';
    document.body.appendChild(el);
  }
  el.innerHTML=`🏆 Neuer Rekord! ${kg}kg × ${reps} Wdh<br><span style="font-size:var(--text-caption);opacity:0.9">e1RM: ${Math.round(e1rm)} kg · ${exName}</span>`;
  el.style.display='block';
  clearTimeout(el._t);
  el._t=setTimeout(()=>{el.style.display='none';},4000);
}

// ════════════════════════════════════════════════════════════
// BODY WEIGHT TRACKING
// ════════════════════════════════════════════════════════════
function logBodyWeight(kg, date){
  if(!kg||kg<=0) return;
  date=date||new Date().toISOString().split('T')[0];
  // Remove existing entry for same date
  BW=BW.filter(e=>e.date!==date);
  BW.push({date,kg:parseFloat(kg)});
  BW.sort((a,b)=>a.date<b.date?-1:1);
  sbw();
}

function getLatestBW(){
  return BW.length?BW[BW.length-1]:null;
}

function renderBWSection(){
  const el=document.getElementById('bw-section');
  if(!el) return;
  const latest=getLatestBW();
  const today=new Date().toISOString().split('T')[0];
  const todayEntry=BW.find(e=>e.date===today);

  let html=`
    <div style="display:flex;align-items:center;gap:10px;margin-bottom:12px">
      <div style="flex:1">
        <div style="font-size:1.6rem;font-weight:800;color:var(--text)">${latest?latest.kg+' kg':'—'}</div>
        <div style="font-size:var(--text-caption);color:var(--muted)">${latest?'Letzte Messung: '+fd(latest.date):'Noch keine Messung'}</div>
      </div>
      ${latest&&BW.length>=2?`<div style="text-align:right">
        <div style="font-size:var(--text-body);font-weight:700;color:${BW[BW.length-1].kg<=BW[BW.length-2].kg?'var(--success)':'var(--danger)'}">
          ${BW[BW.length-1].kg>BW[BW.length-2].kg?'+':''}${Math.round((BW[BW.length-1].kg-BW[BW.length-2].kg)*10)/10} kg
        </div>
        <div style="font-size:var(--text-caption);color:var(--muted)">vs. vorherige</div>
      </div>`:''}
    </div>
    <div style="display:flex;gap:8px;margin-bottom:${BW.length?'14px':'0'}">
      <input type="number" id="bw-input" placeholder="Körpergewicht (kg)" inputmode="decimal" step="0.1"
        value="${todayEntry?todayEntry.kg:''}"
        style="flex:1;background:var(--surface);border:1.5px solid var(--border);border-radius:10px;color:var(--text);font-size:var(--text-body);padding:10px 12px;outline:none;font-family:'DM Sans',sans-serif;">
      <button onclick="saveBWEntry()" style="background:var(--accent);border:none;border-radius:10px;color:#fff;font-family:'DM Sans',sans-serif;font-size:var(--text-body);font-weight:700;padding:10px 16px;cursor:pointer;touch-action:manipulation;white-space:nowrap">
        ${todayEntry?'Aktualisieren':'Eintragen'}
      </button>
    </div>`;

  // Mini chart — last 14 entries
  if(BW.length>=2){
    const recent=BW.slice(-14);
    const vals=recent.map(e=>e.kg);
    const mn=Math.min(...vals), mx=Math.max(...vals);
    const range=mx-mn||1;
    const w=100/Math.max(recent.length-1,1);
    const pts=recent.map((e,i)=>{
      const x=i*w;
      const y=100-((e.kg-mn)/range*80+10);
      return `${x},${y}`;
    }).join(' ');
    html+=`<div style="background:var(--surface);border-radius:12px;padding:12px;overflow:hidden">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" style="width:100%;height:60px;display:block">
        <polyline points="${pts}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        ${recent.map((e,i)=>`<circle cx="${i*w}" cy="${100-((e.kg-mn)/range*80+10)}" r="2.5" fill="var(--accent)"/>`).join('')}
      </svg>
      <div style="display:flex;justify-content:space-between;font-size:var(--text-micro);color:var(--muted);margin-top:4px">
        <span>${fd(recent[0].date)}</span>
        <span>${fd(recent[recent.length-1].date)}</span>
      </div>
    </div>`;
  }

  el.innerHTML=html;
}

function saveBWEntry(){
  const inp=document.getElementById('bw-input');
  const val=parseFloat(inp.value);
  if(!val||val<20||val>300){showToast('Bitte gültiges Gewicht eingeben');return;}
  logBodyWeight(val);
  showToast('✓ Körpergewicht gespeichert');
  renderBWSection();
}


function renderSystemicFatigue(){
  const el = document.getElementById('systemic-fatigue-section');
  if(!el) return;
  const f = getSystemicFatigueStatus();
  const level = getUserLevel();
  const sessionCount = WKS.filter(w=>w.finished).length;

  // Status colors and messages
  const statusMap = {
    normal:      {color:'var(--success)', icon:'🟢', label:'Normal', desc:'Trainingsvolumen im gesunden Bereich.'},
    high:        {color:'var(--warn)',    icon:'🟡', label:'Erhöht',  desc:'Volumen '+Math.round(f.ratio*100)+'% über Durchschnitt. Auf Erholung achten.'},
    very_high:   {color:'var(--danger)', icon:'🔴', label:'Sehr hoch', desc:'Hohes Volumen! Qualität vor Quantität.'},
    overreaching:{color:'var(--danger)', icon:'⚠️', label:'Übertraining-Risiko', desc:'3+ Wochen über Durchschnitt. Deload-Woche empfohlen.'},
  };
  const s = statusMap[f.status]||statusMap.normal;

  // Level badge
  const levelLabel = {beginner:'Anfänger',intermediate:'Fortgeschritten',advanced:'Experte'}[level]||level;
  const levelColor = {beginner:'var(--success)',intermediate:'var(--accent)',advanced:'var(--warn)'}[level]||'var(--muted)';

  el.innerHTML = `
    <div style="background:var(--card);border:1px solid var(--border);border-radius:var(--r-md);padding:14px">
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px">
        <div style="flex:1">
          <div style="font-size:var(--text-small);font-weight:var(--fw-bold);color:var(--text)">Wochenvolumen</div>
          <div style="font-size:var(--text-caption);color:var(--muted)">vs. 4-Wochen-Durchschnitt</div>
        </div>
        <div style="text-align:right">
          <div style="font-size:var(--text-body);font-weight:var(--fw-black);color:${s.color}">${s.icon} ${s.label}</div>
          <div style="font-size:var(--text-caption);color:var(--muted)">${Math.round(f.ratio*100)}% des Ø</div>
        </div>
      </div>
      <div style="background:var(--surface);border-radius:var(--r-sm);height:6px;margin-bottom:10px;overflow:hidden">
        <div style="height:100%;width:${Math.min(100,f.ratio*100)}%;background:${s.color};border-radius:var(--r-sm);transition:width 0.5s"></div>
      </div>
      <div style="font-size:var(--text-caption);color:var(--muted);margin-bottom:10px">${s.desc}</div>
      <div style="display:flex;gap:8px">
        <div style="flex:1;background:var(--surface);border-radius:var(--r-sm);padding:8px;text-align:center">
          <div style="font-size:var(--text-caption);color:var(--muted)">Diese Woche</div>
          <div style="font-size:var(--text-body);font-weight:var(--fw-bold);color:var(--text)">${Math.round(f.thisWeek/1000*10)/10}t</div>
        </div>
        <div style="flex:1;background:var(--surface);border-radius:var(--r-sm);padding:8px;text-align:center">
          <div style="font-size:var(--text-caption);color:var(--muted)">Ø 4 Wochen</div>
          <div style="font-size:var(--text-body);font-weight:var(--fw-bold);color:var(--text)">${Math.round(f.avg4w/1000*10)/10}t</div>
        </div>
        <div style="flex:1;background:var(--surface);border-radius:var(--r-sm);padding:8px;text-align:center">
          <div style="font-size:var(--text-caption);color:var(--muted)">Level</div>
          <div style="font-size:var(--text-body);font-weight:var(--fw-bold);color:${levelColor}">${levelLabel}</div>
        </div>
      </div>
      ${sessionCount<12?`<div style="margin-top:10px;font-size:var(--text-caption);color:var(--muted);background:var(--surface);border-radius:var(--r-sm);padding:8px">
        📈 ${sessionCount}/12 Einheiten bis zur Fortgeschrittenen-Analyse
      </div>`:''}
    </div>`;
}


var COACH_LOG=(function(){try{return JSON.parse(localStorage.getItem("tl_coach")||"[]");}catch(e){return [];}})();
var scl=function(){localStorage.setItem("tl_coach",JSON.stringify(COACH_LOG));};

function getProgressionMode(exName){var plan=getActivePlan();if(plan){var pe=plan.exercises.find(function(e){return e.name===exName;});if(pe&&pe.progressionMode)return pe.progressionMode;}return"double";}

function getSmartDefaults(exName,si){
  var mode=getProgressionMode(exName),prof=getActiveProfile(),tMin=prof.tMin,tMax=prof.tMax;
  var hist=getHistory(exName,2);
  if(!hist.length)return{kg:LW[exName]&&LW[exName][si]||"",reps:tMin,reason:"Keine Historie"};
  var last=hist[0],lKg=last.topSet ? last.topSet.kg : 0,lReps=last.topSet ? last.topSet.reps : 0,lMin=last.minReps;
  var step=getExerciseModifiers(exName).compound?2.5:1.25;
  if(mode==="linear")return{kg:Math.round((lKg+step)*4)/4,reps:lReps,reason:"Linear +"+step+"kg"};
  if(mode==="double"){
    if(lMin>=tMax)return{kg:Math.round((lKg+step)*4)/4,reps:tMin,reason:"Steigern"};
    return{kg:lKg,reps:Math.min(lReps+1,tMax),reason:"Halten"};
  }
  return{kg:lKg,reps:tMin,reason:"RPE"};
}

function quickLog(wid,eid){
  var w=WKS.find(function(x){return x.id==wid;});
  var e=w&&w.exercises.find(function(x){return String(x.id)===String(eid);});
  if(!e)return;
  var def=getSmartDefaults(e.name,0);
  var _isDlQl = (typeof isWorkoutDeload === 'function') ? isWorkoutDeload(w) : !!(w && (w.isDeload || w.mesoPhase === 'DELOAD'));
  e.sets.forEach(function(s,i){if(s.done)return;s.kg=String(def.kg);s.reps=String(def.reps);if(!_isDlQl){if(!LW[e.name])LW[e.name]=[];if(!LR[e.name])LR[e.name]=[];LW[e.name][i]=String(def.kg);LR[e.name][i]=String(def.reps);}});
  if(!_isDlQl)sm();sv();wmRefreshExView(wid,e);showToast("Quick-Log: "+def.kg+"kg x "+def.reps+" Wdh");
}

function getProgressVelocity(exName,kg,reps,rir){
  var prof=getActiveProfile(),tMin=prof.tMin,tMax=prof.tMax;
  var kgN=parseFloat(kg)||0,repsN=parseInt(reps)||0;
  if(!kgN||!repsN)return null;
  var rirN=(rir!==""&&rir!==null&&rir!==undefined)?parseInt(rir):null;
  var rpe=rirN!==null?(10-rirN):null;
  if(rpe!==null&&rpe>=9.5)return{color:"#ef4444",bg:"rgba(239,68,68,0.1)",icon:"🔴",label:"Overreach",detail:"RPE zu hoch"};
  if(repsN>=tMax)return{color:"#22c55e",bg:"rgba(34,197,94,0.1)",icon:"🟢",label:"Progress!",detail:"Gewichtssteigerung moeglich"};
  if(repsN>=tMin)return{color:"#f59e0b",bg:"rgba(245,158,11,0.1)",icon:"🟡",label:"Maintain",detail:"Noch "+(tMax-repsN)+" Wdh bis Steigerung"};
  return{color:"#ef4444",bg:"rgba(239,68,68,0.1)",icon:"🔴",label:"Unter Ziel",detail:"Unter Minimalziel"};
}

function updateVelocityIndicator(exName,kg,reps,rir,eid){
  var el=document.getElementById("vel-"+eid);if(!el)return;
  var v=getProgressVelocity(exName,kg,reps,rir);
  if(!v){el.style.display="none";return;}
  el.style.cssText="display:flex;align-items:center;gap:8px;padding:6px 10px;border-radius:8px;margin-bottom:8px;border:1px solid "+v.color+"33;background:"+v.bg;
  el.innerHTML="<span>"+v.icon+"</span><span style=\"color:"+v.color+";font-weight:700;font-size:0.75rem\">"+v.label+"</span><span style=\"color:var(--muted);font-size:0.72rem;margin-left:4px\">"+v.detail+"</span>";
}

function detectPlateau(exName){
  var hist=getHistory(exName,4);if(hist.length<4)return null;
  var e1rms=hist.map(function(h){return calcE1RM(h.topSet ? h.topSet.kg : 0,h.topSet ? h.topSet.reps : 0);}).filter(function(e){return e>0;});
  if(e1rms.length<4)return null;
  var mean=e1rms.reduce(function(a,b){return a+b;},0)/e1rms.length;
  var maxDev=Math.max.apply(null,e1rms.map(function(e){return Math.abs(e-mean)/mean;}));
  if(maxDev<0.01){var dlKg=Math.round((hist[0].topSet ? hist[0].topSet.kg : 0)*0.90*4)/4;return{isPlateau:true,recommendation:{kg:dlKg,reason:"4 Einheiten stagniert — Deload: "+dlKg+"kg"}};}
  return{isPlateau:false};
}

function showPlateauWarnings(exercises){
  exercises.forEach(function(e){
    var r=detectPlateau(e.name);
    if(r&&r.isPlateau)setTimeout(function(){showToast("Plateau: "+e.name+" — "+r.recommendation.reason,5000);},800);
  });
}

function parseCoachResponse(text){
  var lines=text.split("\n").map(function(l){return l.trim();}).filter(Boolean);
  function get(k){var l=lines.find(function(l){return l.toUpperCase().indexOf(k+":")===0;});return l?l.slice(k.length+1).trim():"";}
  var raw=get("STATUS").toLowerCase();
  return{status:["progress","maintain","deload"].indexOf(raw)>=0?raw:"maintain",action:get("AKTION")||get("ACTION")||"",target:get("ZIEL")||get("TARGET")||"",reason:get("GRUND")||get("REASON")||""};
}

function buildCoachPrompt_old(workout){
  var prof=getActiveProfile(),level=getUserLevel();
  var totalVol=Math.round(workout.exercises.reduce(function(s,e){return s+e.sets.filter(function(st){return parseFloat(st.kg)>0&&parseInt(st.reps)>0;}).reduce(function(a,st){return a+(parseFloat(st.kg)||0)*(parseInt(st.reps)||0);},0);},0));
  var exLines=workout.exercises.map(function(e){var done=e.sets.filter(function(s){return parseFloat(s.kg)>0&&parseInt(s.reps)>0;});if(!done.length)return null;return e.name+": "+done.map(function(s){return s.kg+"x"+s.reps;}).join(",");}).filter(Boolean).join("\n");
  return{systemPrompt:"Du bist ein direktiver Kraft-Coach. Antworte NUR:\nSTATUS: progress | maintain | deload\nAKTION: [Befehl]\nZIEL: [kg]x[Wdh]\nGRUND: [1 Satz]",
    userMessage:"Profil: "+prof.name+" ("+prof.tMin+"-"+prof.tMax+" Wdh) | Level: "+level+" | Vol: "+totalVol+"kg\n\n"+exLines};
}

function showApiKeyPrompt(wid,el){
  var d=document.createElement("div");
  d.style.cssText="background:var(--card);border:1px solid var(--border);border-radius:var(--r-md);padding:14px;margin-bottom:12px";
  d.innerHTML="<div style=\"font-size:0.8rem;font-weight:700;color:var(--text);margin-bottom:6px\">KI-Coach API Key</div>"
    +"<div style=\"font-size:0.72rem;color:var(--muted);margin-bottom:10px\">Anthropic API Key. <a href=\"https://console.anthropic.com\" target=\"_blank\" style=\"color:var(--accent)\">Erstellen</a></div>"
    +"<input id=\"api-key-inp\" type=\"password\" placeholder=\"sk-ant-...\" style=\"width:100%;box-sizing:border-box;background:var(--surface);border:1px solid var(--border);border-radius:8px;color:var(--text);font-size:0.8rem;padding:8px;margin-bottom:8px\">"
    +"<button id=\"api-key-btn\" style=\"background:var(--accent);border:none;border-radius:8px;color:#fff;font-size:0.78rem;font-weight:700;padding:8px 16px;cursor:pointer\">Speichern</button>";
  el.innerHTML="";el.appendChild(d);
  document.getElementById("api-key-btn").onclick=function(){var inp=document.getElementById("api-key-inp");if(inp&&inp.value.trim()){localStorage.setItem("tl_api_key",inp.value.trim());runAICoach(wid,el);}};
}

function runAICoach(wid,el){
  var workout=WKS.find(function(w){return w.id==wid;});if(!workout)return;
  var apiKey=localStorage.getItem("tl_api_key")||"";
  el.innerHTML="<div style=\"display:flex;align-items:center;gap:8px;background:var(--card);border:1px solid var(--border);border-radius:var(--r-md);padding:12px;margin-bottom:12px\"><div style=\"width:6px;height:6px;border-radius:50%;background:var(--accent);animation:pulse-live 1s infinite\"></div><span style=\"font-size:0.78rem;color:var(--muted)\">Coach analysiert...</span></div>";
  var prompt=buildCoachPrompt(workout);
  var hdrs={"Content-Type":"application/json","anthropic-dangerous-direct-browser-access":"true"};
  if(apiKey)hdrs["x-api-key"]=apiKey;
  fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:hdrs,body:JSON.stringify({model:"claude-sonnet-4-20250514",max_tokens:200,system:prompt.systemPrompt,messages:[{role:"user",content:prompt.userMessage}]})})
  .then(function(r){return r.json();})
  .then(function(data){
    if(data.error){showApiKeyPrompt(wid,el);return;}
    var text=(data.content&&data.content[0]&&data.content[0].text)||"";
    var parsed=parseCoachResponse(text);
    var entry={wid:String(wid),date:workout.date,wkName:workout.name,analysis:text,parsed:parsed,createdAt:new Date().toISOString()};
    COACH_LOG=COACH_LOG.filter(function(e){return e.wid!==String(wid);});
    COACH_LOG.unshift(entry);if(COACH_LOG.length>30)COACH_LOG=COACH_LOG.slice(0,30);
    scl();renderCoachCard(entry,el);
  }).catch(function(){showApiKeyPrompt(wid,el);});
}

function renderCoachCard(entry,el){
  var p=entry.parsed||parseCoachResponse(entry.analysis||"");
  var cfgs={progress:{color:"#22c55e",bg:"rgba(34,197,94,0.08)",border:"rgba(34,197,94,0.25)",icon:"↑",label:"STEIGERN"},maintain:{color:"var(--accent)",bg:"rgba(59,130,246,0.08)",border:"rgba(59,130,246,0.25)",icon:"→",label:"HALTEN"},deload:{color:"#f59e0b",bg:"rgba(245,158,11,0.08)",border:"rgba(245,158,11,0.25)",icon:"↓",label:"DELOAD"}};
  var cfg=cfgs[p.status]||cfgs.maintain;
  el.innerHTML="<div style=\"border:1px solid "+cfg.border+";background:"+cfg.bg+";border-radius:var(--r-md);padding:14px;margin-bottom:12px\">"
    +"<div style=\"display:flex;align-items:center;gap:6px;margin-bottom:8px;color:"+cfg.color+"\"><span style=\"font-size:1.1rem;font-weight:900\">"+cfg.icon+"</span><span style=\"font-size:0.68rem;font-weight:800;letter-spacing:0.1em\">"+cfg.label+"</span></div>"
    +(p.action?"<div style=\"font-size:0.88rem;font-weight:700;color:var(--text);margin-bottom:5px\">"+p.action+"</div>":"")
    +(p.target?"<div style=\"font-size:1.1rem;font-weight:800;color:"+cfg.color+";margin-bottom:5px\">"+p.target+"</div>":"")
    +(p.reason?"<div style=\"font-size:0.75rem;color:var(--muted);border-top:1px solid var(--border);padding-top:8px\">"+p.reason+"</div>":"")
    +"</div>";
}

function renderCoachHistory(){
  var el=document.getElementById("coach-history");if(!el)return;
  if(!COACH_LOG.length){el.innerHTML="<div style=\"color:var(--muted);font-size:0.78rem;padding:8px 0;text-align:center\">Noch keine KI-Analysen</div>";return;}
  var sc={progress:{color:"#22c55e",icon:"↑",label:"Steigern"},maintain:{color:"var(--accent)",icon:"→",label:"Halten"},deload:{color:"#f59e0b",icon:"↓",label:"Deload"}};
  el.innerHTML=COACH_LOG.slice(0,8).map(function(entry){
    var p=entry.parsed||parseCoachResponse(entry.analysis||"");
    var s=sc[p.status]||sc.maintain;
    var d=new Date(entry.date+"T12:00:00").toLocaleDateString("de-DE",{weekday:"short",day:"numeric",month:"short"});
    return"<div style=\"background:var(--card);border:1px solid var(--border);border-radius:var(--r-md);padding:10px 12px;margin-bottom:8px\">"
      +"<div style=\"font-size:0.68rem;color:var(--muted);margin-bottom:4px\">"+d+" · "+entry.wkName+"</div>"
      +"<div style=\"font-size:0.78rem;font-weight:700;color:"+s.color+"\">"+s.icon+" "+s.label+"</div>"
      +(p.action?"<div style=\"font-size:0.75rem;color:var(--text2);margin-top:3px\">"+p.action+"</div>":"")
      +"</div>";
  }).join("");
}

function autoBackup(){
  try{
    var today=new Date().toISOString().split("T")[0];
    if(localStorage.getItem("tl_backup_date")===today)return;
    var snap={date:today,wks:localStorage.getItem("tl_wks")||"[]",plans:localStorage.getItem("tl_plans")||"[]",custom_ex:localStorage.getItem("tl_custom_ex")||"[]",bw:localStorage.getItem("tl_bw")||"[]",measurements:localStorage.getItem("tl_measurements")||"[]",mesocycles:localStorage.getItem("tl_mesocycles")||"null",profile:localStorage.getItem("tl_profile")||"hypertrophy",name:localStorage.getItem("tl_name")||""};
    localStorage.setItem("tl_backup",JSON.stringify(snap));localStorage.setItem("tl_backup_date",today);
  }catch(e){}
}

function exportJSON(){
  try{
    var data={exportDate:new Date().toISOString(),version:"1.4",name:localStorage.getItem("tl_name")||"",workouts:JSON.parse(localStorage.getItem("tl_wks")||"[]"),plans:JSON.parse(localStorage.getItem("tl_plans")||"[]"),bodyWeight:JSON.parse(localStorage.getItem("tl_bw")||"[]"),measurements:JSON.parse(localStorage.getItem("tl_measurements")||"[]"),mesocycles:JSON.parse(localStorage.getItem("tl_mesocycles")||"null"),customExercises:JSON.parse(localStorage.getItem("tl_custom_ex")||"[]")};
    var blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});
    var url=URL.createObjectURL(blob),a=document.createElement("a");
    a.href=url;a.download="SmartAI-"+new Date().toISOString().split("T")[0]+".json";
    document.body.appendChild(a);a.click();document.body.removeChild(a);URL.revokeObjectURL(url);
    showToast("Export gespeichert");
  }catch(e){showToast("Export fehlgeschlagen: "+e.message);}
}

function exportCSV(){
  try{
    var wks=JSON.parse(localStorage.getItem("tl_wks")||"[]");
    var rows=["Datum,Training,Uebung,Satz,Gewicht_kg,Wdh,Volumen_kg,e1RM_kg"];
    wks.filter(function(w){return w.finished;}).forEach(function(w){
      w.exercises.forEach(function(e){
        e.sets.filter(function(s){return s.done&&parseFloat(s.kg)>0&&parseInt(s.reps)>0;}).forEach(function(s,i){
          var kg=parseFloat(s.kg),reps=parseInt(s.reps);
          rows.push([w.date,'"'+w.name+'"','"'+e.name+'"',i+1,kg,reps,Math.round(kg*reps*10)/10,Math.round(calcE1RM(kg,reps)*10)/10].join(","));
        });
      });
    });
    var blob=new Blob([rows.join(String.fromCharCode(10))],{type:"text/csv;charset=utf-8;"});
    var url=URL.createObjectURL(blob),a=document.createElement("a");
    a.href=url;a.download="SmartAI-"+new Date().toISOString().split("T")[0]+".csv";
    document.body.appendChild(a);a.click();document.body.removeChild(a);URL.revokeObjectURL(url);
    showToast("CSV exportiert ("+(rows.length-1)+" Saetze)");
  }catch(e){showToast("CSV-Export fehlgeschlagen: "+e.message);}
}

function importJSON(file){
  if(!file)return;
  var reader=new FileReader();
  reader.onload=function(ev){
    try{
      var data=JSON.parse(ev.target.result);
      if(!data.workouts&&!data.wks){showToast("Ungueltige Datei");return;}
      showConfirm("Daten importieren?","Alle aktuellen Daten werden ueberschrieben.",function(){
        if(data.workouts)localStorage.setItem("tl_wks",JSON.stringify(data.workouts));
        if(data.plans)localStorage.setItem("tl_plans",JSON.stringify(data.plans));
        if(data.bodyWeight)localStorage.setItem("tl_bw",JSON.stringify(data.bodyWeight));
        if(data.measurements)localStorage.setItem("tl_measurements",JSON.stringify(data.measurements));
        if(data.mesocycles)localStorage.setItem("tl_mesocycles",JSON.stringify(data.mesocycles));
        if(data.customExercises)localStorage.setItem("tl_custom_ex",JSON.stringify(data.customExercises));
        if(data.name)localStorage.setItem("tl_name",data.name);
        showToast("Import: "+(data.workouts&&data.workouts.length||0)+" Trainings");
        setTimeout(function(){location.reload();},1500);
      });
    }catch(e){showToast("Import fehlgeschlagen: "+e.message);}
  };
  reader.readAsText(file);
}

function restoreFromAutoBackup(){
  try{
    var raw=localStorage.getItem("tl_backup");
    if(!raw){showToast("Kein Auto-Backup gefunden");return;}
    var snap=JSON.parse(raw);
    showConfirm("Auto-Backup laden?","Backup vom "+snap.date+" laden?",function(){
      localStorage.setItem("tl_wks",snap.wks);
      if(snap.plans)localStorage.setItem("tl_plans",snap.plans);
      if(snap.custom_ex)localStorage.setItem("tl_custom_ex",snap.custom_ex);
      if(snap.bw)localStorage.setItem("tl_bw",snap.bw);
      if(snap.measurements)localStorage.setItem("tl_measurements",snap.measurements);
      if(snap.mesocycles)localStorage.setItem("tl_mesocycles",snap.mesocycles);
      if(snap.name)localStorage.setItem("tl_name",snap.name);
      showToast("Backup vom "+snap.date+" wiederhergestellt");
      setTimeout(function(){location.reload();},1500);
    });
  }catch(e){showToast("Wiederherstellung fehlgeschlagen");}
}

var _errorLog=(function(){try{return JSON.parse(localStorage.getItem("tl_errors")||"[]");}catch(e){return [];}})();
function logError(msg,src,line){try{_errorLog.push({ts:new Date().toISOString(),msg:String(msg).slice(0,200),src:String(src||"").split("/").pop()+":"+(line||"?")});if(_errorLog.length>50)_errorLog=_errorLog.slice(-50);localStorage.setItem("tl_errors",JSON.stringify(_errorLog));}catch(e){}}
window.onerror=function(msg,src,line){logError(msg,src,line);return false;};
window.addEventListener("unhandledrejection",function(ev){logError("Promise:"+(ev.reason&&ev.reason.message||String(ev.reason)),"","");});


// ═══════════════════════════════════════════════════════════════
// MILESTONE SYSTEM
// ═══════════════════════════════════════════════════════════════

var MILESTONES_DEF = [
  // Consistency
  {id:'first_workout',  icon:'🎯', label:'Erster Schritt',    desc:'Erstes Training abgeschlossen',      cat:'consistency'},
  {id:'workouts_5',     icon:'✋', label:'High Five',         desc:'5 Trainings abgeschlossen',           cat:'consistency'},
  {id:'workouts_10',    icon:'🔟', label:'10er Club',         desc:'10 Trainings abgeschlossen',          cat:'consistency'},
  {id:'workouts_25',    icon:'🥉', label:'Ausdauer',          desc:'25 Trainings abgeschlossen',          cat:'consistency'},
  {id:'workouts_50',    icon:'🥈', label:'Halbhundert',       desc:'50 Trainings abgeschlossen',          cat:'consistency'},
  {id:'workouts_100',   icon:'🥇', label:'100er Klub',        desc:'100 Trainings abgeschlossen',         cat:'consistency'},
  // Streak
  {id:'streak_3',       icon:'🔥', label:'3er Streak',        desc:'3 Tage in Folge trainiert',           cat:'streak'},
  {id:'streak_7',       icon:'⚡', label:'Woche am Stück',    desc:'7 Tage in Folge trainiert',           cat:'streak'},
  {id:'streak_14',      icon:'💥', label:'Zwei Wochen',       desc:'14 Tage in Folge trainiert',          cat:'streak'},
  {id:'streak_30',      icon:'👑', label:'Ein Monat',         desc:'30 Tage in Folge trainiert',          cat:'streak'},
  // Performance
  {id:'first_pr',       icon:'📈', label:'Erster PR',         desc:'Ersten persönlichen Rekord gesetzt',  cat:'performance'},
  {id:'score_a',        icon:'⭐', label:'Perfektes Training', desc:'Training mit A bewertet',             cat:'performance'},
  {id:'vol_1000',       icon:'💪', label:'1 Tonne',           desc:'1.000 kg Volumen in einem Training',  cat:'performance'},
  {id:'vol_total_10k',  icon:'🏗️', label:'10 Tonnen',         desc:'10.000 kg Gesamtvolumen',             cat:'performance'},
  {id:'vol_total_100k', icon:'🚛', label:'100 Tonnen',        desc:'100.000 kg Gesamtvolumen',            cat:'performance'},
  // Strength
  {id:'bench_80',       icon:'🏋️', label:'Bankdrücken 80kg',  desc:'e1RM Bankdrücken ≥ 80kg',            cat:'strength'},
  {id:'bench_100',      icon:'💯', label:'Bankdrücken 100kg', desc:'e1RM Bankdrücken ≥ 100kg',            cat:'strength'},
  {id:'squat_100',      icon:'🦵', label:'Squat 100kg',       desc:'e1RM Kniebeugen ≥ 100kg',            cat:'strength'},
  {id:'deadlift_100',   icon:'⚙️', label:'Kreuzheben 100kg',  desc:'e1RM Kreuzheben ≥ 100kg',            cat:'strength'},
  {id:'deadlift_140',   icon:'🦾', label:'Kreuzheben 140kg',  desc:'e1RM Kreuzheben ≥ 140kg',            cat:'strength'},
];

var UNLOCKED_MILESTONES = (function(){
  try{ return JSON.parse(localStorage.getItem('tl_milestones')||'[]'); }
  catch(e){ return []; }
})();

function saveMilestones(){
  localStorage.setItem('tl_milestones', JSON.stringify(UNLOCKED_MILESTONES));
}

function isUnlocked(id){
  return UNLOCKED_MILESTONES.some(function(m){ return m.id === id; });
}

function unlockMilestone(id, wkId){
  if(isUnlocked(id)) return false;
  UNLOCKED_MILESTONES.push({id:id, unlockedAt:new Date().toISOString(), wkId:String(wkId||'')});
  saveMilestones();
  return true;
}


var MILESTONES_DEF=[
  {id:'first_workout',icon:'🎯',label:'Erster Schritt',desc:'Erstes Training abgeschlossen',cat:'consistency'},
  {id:'workouts_5',icon:'✋',label:'High Five',desc:'5 Trainings abgeschlossen',cat:'consistency'},
  {id:'workouts_10',icon:'🔟',label:'10er Club',desc:'10 Trainings abgeschlossen',cat:'consistency'},
  {id:'workouts_25',icon:'🥉',label:'Ausdauer',desc:'25 Trainings abgeschlossen',cat:'consistency'},
  {id:'workouts_50',icon:'🥈',label:'Halbhundert',desc:'50 Trainings abgeschlossen',cat:'consistency'},
  {id:'workouts_100',icon:'🥇',label:'100er Klub',desc:'100 Trainings abgeschlossen',cat:'consistency'},
  {id:'streak_3',icon:'🔥',label:'3er Streak',desc:'3 Tage in Folge trainiert',cat:'streak'},
  {id:'streak_7',icon:'⚡',label:'Woche am Stück',desc:'7 Tage in Folge trainiert',cat:'streak'},
  {id:'streak_14',icon:'💥',label:'Zwei Wochen',desc:'14 Tage in Folge trainiert',cat:'streak'},
  {id:'streak_30',icon:'👑',label:'Ein Monat',desc:'30 Tage in Folge trainiert',cat:'streak'},
  {id:'first_pr',icon:'📈',label:'Erster PR',desc:'Ersten persönlichen Rekord gesetzt',cat:'performance'},
  {id:'score_a',icon:'⭐',label:'Perfektes Training',desc:'Training mit A bewertet',cat:'performance'},
  {id:'vol_1000',icon:'💪',label:'1 Tonne',desc:'1.000 kg Volumen in einem Training',cat:'performance'},
  {id:'vol_total_10k',icon:'🏗️',label:'10 Tonnen',desc:'10.000 kg Gesamtvolumen',cat:'performance'},
  {id:'vol_total_100k',icon:'🚛',label:'100 Tonnen',desc:'100.000 kg Gesamtvolumen',cat:'performance'},
  {id:'bench_80',icon:'🏋️',label:'Bank 80kg',desc:'e1RM Bankdrücken ≥ 80kg',cat:'strength'},
  {id:'bench_100',icon:'💯',label:'Bank 100kg',desc:'e1RM Bankdrücken ≥ 100kg',cat:'strength'},
  {id:'squat_100',icon:'🦵',label:'Squat 100kg',desc:'e1RM Kniebeugen ≥ 100kg',cat:'strength'},
  {id:'deadlift_100',icon:'⚙️',label:'Kreuzheben 100kg',desc:'e1RM Kreuzheben ≥ 100kg',cat:'strength'},
  {id:'deadlift_140',icon:'🦾',label:'Kreuzheben 140kg',desc:'e1RM Kreuzheben ≥ 140kg',cat:'strength'},
];

function showBadgeDetail(id){
  var def=MILESTONES_DEF.find(function(m){return m.id===id;});
  if(!def)return;
  var done=isUnlocked(id);
  var unlockEntry=UNLOCKED_MILESTONES.find(function(m){return m.id===id;});
  var finished=WKS.filter(function(w){return w.finished;});
  var progress=null;
  if(!done){
    if(id==='workouts_5')  progress={cur:finished.length,need:5,  unit:'Trainings'};
    if(id==='workouts_10') progress={cur:finished.length,need:10, unit:'Trainings'};
    if(id==='workouts_25') progress={cur:finished.length,need:25, unit:'Trainings'};
    if(id==='workouts_50') progress={cur:finished.length,need:50, unit:'Trainings'};
    if(id==='workouts_100')progress={cur:finished.length,need:100,unit:'Trainings'};
    if(id==='streak_3')    progress={cur:getStreak(),need:3, unit:'Tage'};
    if(id==='streak_7')    progress={cur:getStreak(),need:7, unit:'Tage'};
    if(id==='streak_14')   progress={cur:getStreak(),need:14,unit:'Tage'};
    if(id==='streak_30')   progress={cur:getStreak(),need:30,unit:'Tage'};
    var tVol=finished.reduce(function(a,w){return a+w.exercises.reduce(function(b,e){return b+e.sets.filter(function(s){return parseFloat(s.kg)>0&&parseInt(s.reps)>0;}).reduce(function(c,s){return c+(parseFloat(s.kg)||0)*(parseInt(s.reps)||0);},0);},0);},0);
    if(id==='vol_total_10k') progress={cur:Math.round(tVol),need:10000, unit:'kg'};
    if(id==='vol_total_100k')progress={cur:Math.round(tVol),need:100000,unit:'kg'};
    function bestE1RM(names){var best=0;names.forEach(function(n){var r=getBestE1RM(n);if(r&&r.e1rm>best)best=r.e1rm;});return Math.round(best*10)/10;}
    if(id==='bench_80')     progress={cur:bestE1RM(['Bankdrücken','Bench Press']),need:80, unit:'kg e1RM'};
    if(id==='bench_100')    progress={cur:bestE1RM(['Bankdrücken','Bench Press']),need:100,unit:'kg e1RM'};
    if(id==='squat_100')    progress={cur:bestE1RM(['Kniebeugen','Squat']),       need:100,unit:'kg e1RM'};
    if(id==='deadlift_100') progress={cur:bestE1RM(['Kreuzheben','Deadlift']),    need:100,unit:'kg e1RM'};
    if(id==='deadlift_140') progress={cur:bestE1RM(['Kreuzheben','Deadlift']),    need:140,unit:'kg e1RM'};
  }
  var html='<div style="text-align:center;padding:8px 0 20px">';
  html+='<div style="font-size:3.5rem;margin-bottom:12px;'+(done?'':'filter:grayscale(0.6);opacity:0.5')+'">'+def.icon+'</div>';
  html+=done?'<div style="display:inline-flex;align-items:center;gap:5px;background:rgba(99,102,241,0.15);border:1px solid rgba(99,102,241,0.3);border-radius:20px;padding:4px 12px;margin-bottom:12px"><span style="color:#6366f1;font-size:0.7rem;font-weight:800;letter-spacing:0.08em">FREIGESCHALTET ✓</span></div>'
    :'<div style="display:inline-flex;align-items:center;gap:5px;background:var(--surface);border:1px solid var(--border);border-radius:20px;padding:4px 12px;margin-bottom:12px"><span style="color:var(--muted);font-size:0.7rem;font-weight:700;letter-spacing:0.08em">GESPERRT</span></div>';
  html+='<div style="font-size:1.2rem;font-weight:800;color:var(--text);margin-bottom:6px">'+def.label+'</div>';
  html+='<div style="font-size:var(--text-small);color:var(--muted);line-height:1.5;margin-bottom:16px">'+def.desc+'</div>';
  if(done&&unlockEntry){var d=new Date(unlockEntry.unlockedAt);html+='<div style="background:var(--surface);border:1px solid var(--border);border-radius:var(--r-md);padding:12px;margin-bottom:16px;font-size:var(--text-small);color:var(--text2)">🗓 Freigeschaltet am '+d.toLocaleDateString('de-DE',{weekday:'long',day:'numeric',month:'long',year:'numeric'})+'</div>';}
  if(!done&&progress){var pct=Math.min(100,Math.round((progress.cur/progress.need)*100));html+='<div style="background:var(--surface);border:1px solid var(--border);border-radius:var(--r-md);padding:14px;margin-bottom:16px"><div style="display:flex;justify-content:space-between;font-size:var(--text-small);margin-bottom:8px"><span style="color:var(--text2)">Fortschritt</span><span style="color:var(--accent);font-weight:700">'+progress.cur+' / '+progress.need+' '+progress.unit+'</span></div><div style="background:var(--border);border-radius:4px;height:6px;overflow:hidden"><div style="width:'+pct+'%;height:100%;background:linear-gradient(90deg,var(--accent),#6366f1);border-radius:4px"></div></div><div style="font-size:var(--text-caption);color:var(--muted);margin-top:8px">Noch '+(progress.need-progress.cur)+' '+progress.unit+' bis zum Achievement</div></div>';}
  if(!done&&!progress){html+='<div style="background:var(--surface);border:1px solid var(--border);border-radius:var(--r-md);padding:12px;font-size:var(--text-small);color:var(--muted);margin-bottom:16px">💡 Trainiere weiter — wird automatisch erkannt.</div>';}
  html+='</div>';
  document.getElementById('badge-modal-content').innerHTML=html;
  document.getElementById('mo-badge').classList.add('open');
}
function checkMilestones(wkId){
  var newly = [];
  var finished = WKS.filter(function(w){ return w.finished; });
  var count = finished.length;
  var streak = getStreak();
  var w = WKS.find(function(x){ return x.id==wkId; });

  // Consistency milestones
  if(count >= 1   && unlockMilestone('first_workout',  wkId)) newly.push('first_workout');
  if(count >= 5   && unlockMilestone('workouts_5',     wkId)) newly.push('workouts_5');
  if(count >= 10  && unlockMilestone('workouts_10',    wkId)) newly.push('workouts_10');
  if(count >= 25  && unlockMilestone('workouts_25',    wkId)) newly.push('workouts_25');
  if(count >= 50  && unlockMilestone('workouts_50',    wkId)) newly.push('workouts_50');
  if(count >= 100 && unlockMilestone('workouts_100',   wkId)) newly.push('workouts_100');

  // Streak milestones
  if(streak >= 3  && unlockMilestone('streak_3',  wkId)) newly.push('streak_3');
  if(streak >= 7  && unlockMilestone('streak_7',  wkId)) newly.push('streak_7');
  if(streak >= 14 && unlockMilestone('streak_14', wkId)) newly.push('streak_14');
  if(streak >= 30 && unlockMilestone('streak_30', wkId)) newly.push('streak_30');

  // Performance milestones
  if(w){
    var wScore = scoreWorkout(w);
    if(wScore && wScore.grade === 'A' && unlockMilestone('score_a', wkId)) newly.push('score_a');
    var wVol = w.exercises.reduce(function(a,e){
      return a + e.sets.filter(function(s){ return parseFloat(s.kg)>0&&parseInt(s.reps)>0; })
        .reduce(function(b,s){ return b+(parseFloat(s.kg)||0)*(parseInt(s.reps)||0); },0);
    },0);
    if(wVol >= 1000 && unlockMilestone('vol_1000', wkId)) newly.push('vol_1000');
  }

  // Total volume
  var totalVol = WKS.filter(function(w){ return w.finished; }).reduce(function(a,w){
    return a + w.exercises.reduce(function(b,e){
      return b + e.sets.filter(function(s){ return parseFloat(s.kg)>0&&parseInt(s.reps)>0; })
        .reduce(function(c,s){ return c+(parseFloat(s.kg)||0)*(parseInt(s.reps)||0); },0);
    },0);
  },0);
  if(totalVol >= 10000   && unlockMilestone('vol_total_10k',  wkId)) newly.push('vol_total_10k');
  if(totalVol >= 100000  && unlockMilestone('vol_total_100k', wkId)) newly.push('vol_total_100k');

  // Strength milestones — check key exercises
  var benchNames  = ['Bankdrücken','Bench Press','KH Bankdrücken','Schrägbankdrücken'];
  var squatNames  = ['Kniebeugen','Squat','Front Squat','Hack Squat'];
  var deadNames   = ['Kreuzheben','Deadlift','Sumo Deadlift','Romanian Deadlift'];

  function bestE1RMForGroup(names){
    var best = 0;
    names.forEach(function(n){
      var r = getBestE1RM(n);
      if(r && r.e1rm > best) best = r.e1rm;
    });
    return best;
  }

  var benchE1RM = bestE1RMForGroup(benchNames);
  var squatE1RM = bestE1RMForGroup(squatNames);
  var deadE1RM  = bestE1RMForGroup(deadNames);

  if(benchE1RM >= 80  && unlockMilestone('bench_80',      wkId)) newly.push('bench_80');
  if(benchE1RM >= 100 && unlockMilestone('bench_100',     wkId)) newly.push('bench_100');
  if(squatE1RM >= 100 && unlockMilestone('squat_100',     wkId)) newly.push('squat_100');
  if(deadE1RM  >= 100 && unlockMilestone('deadlift_100',  wkId)) newly.push('deadlift_100');
  if(deadE1RM  >= 140 && unlockMilestone('deadlift_140',  wkId)) newly.push('deadlift_140');

  // First PR — check if any PR toast was shown this session
  if(window._sessionPR && unlockMilestone('first_pr', wkId)) newly.push('first_pr');

  return newly;
}

function showMilestoneModal(ids){
  if(!ids.length) return;
  // Show one at a time with a small delay
  ids.forEach(function(id, i){
    setTimeout(function(){
      var def = MILESTONES_DEF.find(function(m){ return m.id===id; });
      if(!def) return;
      showMilestoneToast(def);
    }, i * 2500);
  });
}

function showMilestoneToast(def){
  var el = document.getElementById('milestone-toast');
  if(!el){
    el = document.createElement('div');
    el.id = 'milestone-toast';
    el.style.cssText = (
      'position:fixed;top:70px;left:50%;transform:translateX(-50%) translateY(-20px);'
      +'z-index:400;opacity:0;transition:all 0.35s cubic-bezier(0.34,1.56,0.64,1);'
      +'background:linear-gradient(135deg,#1e293b,#0f172a);'
      +'border:1px solid rgba(99,102,241,0.4);'
      +'color:#fff;font-family:"DM Sans",sans-serif;'
      +'padding:14px 20px;border-radius:18px;'
      +'box-shadow:0 8px 32px rgba(0,0,0,0.5),0 0 0 1px rgba(99,102,241,0.2);'
      +'text-align:center;pointer-events:none;min-width:240px;'
    );
    document.body.appendChild(el);
  }
  el.innerHTML = (
    '<div style="font-size:0.65rem;font-weight:800;letter-spacing:0.12em;color:#6366f1;margin-bottom:6px;text-transform:uppercase">Achievement freigeschaltet</div>'
    +'<div style="font-size:2rem;margin-bottom:4px">'+def.icon+'</div>'
    +'<div style="font-size:1rem;font-weight:800;color:#f1f5f9;letter-spacing:-0.01em">'+def.label+'</div>'
    +'<div style="font-size:0.72rem;color:#94a3b8;margin-top:3px">'+def.desc+'</div>'
  );
  el.style.opacity = '0';
  el.style.transform = 'translateX(-50%) translateY(-20px)';
  setTimeout(function(){
    el.style.opacity = '1';
    el.style.transform = 'translateX(-50%) translateY(0)';
  }, 50);
  clearTimeout(el._t);
  el._t = setTimeout(function(){
    el.style.opacity = '0';
    el.style.transform = 'translateX(-50%) translateY(-20px)';
  }, 3500);
}

function renderMilestones(){
  var el = document.getElementById('milestone-section');
  var html = getMilestonesHTML();
  if(el) el.innerHTML = html;
  return html;
}

function getMilestonesHTML(){
  var unlocked = UNLOCKED_MILESTONES.length;
  var total    = MILESTONES_DEF.length;
  var pct = Math.round((unlocked/total)*100);

  var html = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">'
    +'<div style="font-size:0.8rem;font-weight:700;color:var(--text)">🏅 Achievements</div>'
    +'<div style="font-size:0.72rem;color:var(--muted)">'+unlocked+' / '+total+'</div>'
    +'</div>';

  html += '<div style="background:var(--border);border-radius:4px;height:4px;margin-bottom:14px;overflow:hidden">'
    +'<div style="width:'+pct+'%;height:100%;background:linear-gradient(90deg,var(--accent),#6366f1);border-radius:4px;transition:width 0.6s ease"></div>'
    +'</div>';

  html += '<div style="display:grid;grid-template-columns:repeat(5,1fr);gap:8px">';
  MILESTONES_DEF.forEach(function(def){
    var done = isUnlocked(def.id);
    html += '<div onclick=\"showBadgeDetail(\'"+def.id+"\')" style="'
      +'cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:4px;'
      +'-webkit-tap-highlight-color:transparent;'
      +'background:'+(done?'var(--card2)':'var(--surface)')+';'
      +'border:1px solid '+(done?'rgba(99,102,241,0.35)':'var(--border)')+';'
      +'border-radius:12px;padding:10px 4px;'
      +'opacity:'+(done?'1':'0.45')+';transition:all 0.2s;">'
      +'<span style="font-size:1.4rem;'+(done?'':'filter:grayscale(1)')+'">' +def.icon+'</span>'
      +'<span style="font-size:0.58rem;font-weight:600;color:'+(done?'var(--text2)':'var(--muted)')+';text-align:center;line-height:1.2">' +def.label+'</span>'
      +'</div>';
  });
  html += '</div>';
  return html;
}

function renderStreakCard(){
  var el = document.getElementById('streak-card');
  if(!el) return;

  var streak = getStreak();
  var freq   = getWeeklyFrequency();
  var total  = WKS.filter(function(w){ return w.finished; }).length;

  // Streak flame color
  var flameColor = streak >= 14 ? '#ef4444' : streak >= 7 ? '#f97316' : streak >= 3 ? '#f59e0b' : 'var(--muted)';
  var flameSize  = streak >= 14 ? '3rem' : streak >= 7 ? '2.6rem' : '2.2rem';

  // Next streak milestone
  var nextMilestone = streak < 3 ? 3 : streak < 7 ? 7 : streak < 14 ? 14 : 30;
  var toNext = nextMilestone - streak;

  html = '<div style="background:var(--card);border:1px solid var(--border);border-radius:var(--r-lg);padding:18px;margin-bottom:12px">'
    // Streak hero
    +'<div style="display:flex;align-items:center;gap:16px;margin-bottom:16px">'
    +'<div style="text-align:center;min-width:64px">'
    +'<div style="font-size:'+flameSize+';line-height:1;transition:font-size 0.3s">🔥</div>'
    +'<div style="font-size:2rem;font-weight:800;color:'+flameColor+';line-height:1;margin-top:2px">'+streak+'</div>'
    +'<div style="font-size:0.65rem;color:var(--muted);text-transform:uppercase;letter-spacing:0.08em">Streak</div>'
    +'</div>'
    +'<div style="flex:1">'
    +(streak === 0
      ? '<div style="font-size:var(--text-body);font-weight:700;color:var(--text)">Starte heute!</div>'
        +'<div style="font-size:var(--text-small);color:var(--muted);margin-top:2px">Trainiere heute um deinen Streak zu starten.</div>'
      : streak >= 30
      ? '<div style="font-size:var(--text-body);font-weight:700;color:'+flameColor+'">Legendary! 👑</div>'
        +'<div style="font-size:var(--text-small);color:var(--muted);margin-top:2px">30 Tage in Folge — unglaubliche Disziplin!</div>'
      : '<div style="font-size:var(--text-body);font-weight:700;color:var(--text)">'+streak+' '+( streak===1?'Tag':'Tage')+' am Stück!</div>'
        +'<div style="font-size:var(--text-small);color:var(--muted);margin-top:2px">Noch '+toNext+' '+( toNext===1?'Tag':'Tage')+' bis zum nächsten Achievement.</div>'
    )
    +'</div></div>'
    // Stats row
    +'<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px">'
    +['<div style="background:var(--surface);border-radius:var(--r-sm);padding:10px;text-align:center">'
      +'<div style="font-size:1.3rem;font-weight:800;color:var(--accent)">'+freq+'</div>'
      +'<div style="font-size:0.65rem;color:var(--muted);text-transform:uppercase;margin-top:1px">Diese Woche</div>'
      +'</div>',
      '<div style="background:var(--surface);border-radius:var(--r-sm);padding:10px;text-align:center">'
      +'<div style="font-size:1.3rem;font-weight:800;color:var(--accent)">'+total+'</div>'
      +'<div style="font-size:0.65rem;color:var(--muted);text-transform:uppercase;margin-top:1px">Gesamt</div>'
      +'</div>',
      '<div style="background:var(--surface);border-radius:var(--r-sm);padding:10px;text-align:center">'
      +'<div style="font-size:1.3rem;font-weight:800;color:#6366f1">'+UNLOCKED_MILESTONES.length+'</div>'
      +'<div style="font-size:0.65rem;color:var(--muted);text-transform:uppercase;margin-top:1px">Badges</div>'
      +'</div>'].join('')
    +'</div>'
    +'</div>';

  el.innerHTML = html;
}


function showFinishScreen(wid){
  var w=WKS.find(function(x){return x.id==wid;});if(!w)return;
  var el=document.getElementById("finish-screen");if(!el)return;
  var ts=w.exercises.reduce(function(a,e){return a+e.sets.filter(function(s){return s.done;}).length;},0);
  var tv=Math.round(w.exercises.reduce(function(a,e){return a+e.sets.filter(function(s){return s.done&&parseFloat(s.kg)>0&&parseInt(s.reps)>0;}).reduce(function(b,s){return b+(parseFloat(s.kg)||0)*(parseInt(s.reps)||0);},0);},0));
  var sc=scoreWorkout(w);var streak=getStreak();
  var gradeMsg=sc?(sc.grade==="A"?"Perfektes Training!":sc.grade==="B"?"Solides Training!":"Gut gemacht!"):"Training abgeschlossen!";
  el.innerHTML="";
  // Build using DOM to avoid quote issues
  var emoji=document.createElement("div");emoji.className="finish-emoji";emoji.textContent=(sc&&sc.grade==="A"?"🏆":streak>=7?"🔥":"💪");el.appendChild(emoji);
  var title=document.createElement("div");title.className="finish-title";title.textContent=gradeMsg;el.appendChild(title);
  var sub=document.createElement("div");sub.className="finish-sub";sub.textContent=w.name+(streak>1?" · "+streak+" Tage Streak 🔥":"");el.appendChild(sub);
  var stats=document.createElement("div");stats.className="finish-stats";
  stats.innerHTML="<div class=\"finish-stat\"><div class=\"finish-stat-val\">"+ts+"</div><div class=\"finish-stat-lbl\">Sätze</div></div>"
    +"<div class=\"finish-stat\"><div class=\"finish-stat-val\">"+tv+"</div><div class=\"finish-stat-lbl\">Volumen kg</div></div>"
    +"<div class=\"finish-stat\"><div class=\"finish-stat-val\" style=\"color:"+(sc?sc.color:"var(--accent)") +";\">"+(sc?sc.grade:"✓")+"</div><div class=\"finish-stat-lbl\">Score</div></div>";
  el.appendChild(stats);
  var btn1=document.createElement("button");btn1.className="finish-btn-primary";btn1.textContent="Weiter →";
  btn1.onclick=function(){closeFinishScreen();};el.appendChild(btn1);
  var btn2=document.createElement("button");btn2.className="finish-btn-secondary";btn2.textContent="Verlauf ansehen";
  btn2.onclick=function(){closeFinishScreen();switchLogTab("history");};el.appendChild(btn2);
  el.classList.add("open");
}

function closeFinishScreen(){var el=document.getElementById('finish-screen');if(el)el.classList.remove('open');}


function obNext(step) {
  // Validate step 1 name
  if (step === 2) {
    var n = document.getElementById('ob-name');
    if (n && !n.value.trim()) {
      n.style.borderColor = 'var(--danger)';
      n.focus(); return;
    }
    if (n) window._obName = n.value.trim();
  }
  // Hide current, show next
  var cur = document.getElementById('ob-step-' + step);
  var nxt = document.getElementById('ob-step-' + (step+1));
  if (cur) cur.classList.remove('active');
  if (nxt) nxt.classList.add('active');
  // Update progress dots
  for (var i=1; i<=4; i++) {
    var dot = document.getElementById('ob-dot-'+i);
    if (!dot) continue;
    dot.classList.remove('active','done');
    if (i < step+1) dot.classList.add('done');
    else if (i === step+1) dot.classList.add('active');
  }
}

function obBack(step) {
  var cur = document.getElementById('ob-step-' + step);
  var prv = document.getElementById('ob-step-' + (step-1));
  if (cur) cur.classList.remove('active');
  if (prv) prv.classList.add('active');
  for (var i=1; i<=4; i++) {
    var dot = document.getElementById('ob-dot-'+i);
    if (!dot) continue;
    dot.classList.remove('active','done');
    if (i < step-1) dot.classList.add('done');
    else if (i === step-1) dot.classList.add('active');
  }
}

function obSelect(el, type) {
  // Deselect siblings
  var grid = el.parentNode;
  grid.querySelectorAll('.ob-option').forEach(function(o){ o.classList.remove('selected'); });
  el.classList.add('selected');
  var val = el.getAttribute('data-' + type);
  if (type === 'goal') window._obGoal = val;
  if (type === 'level') window._obLevel = val;
  if (type === 'gym') window._obGym = val;
}

function obDays(el) {
  el.parentNode.querySelectorAll('.ob-day-btn').forEach(function(b){ b.classList.remove('selected'); });
  el.classList.add('selected');
  window._obFreq = parseInt(el.getAttribute('data-days')) || 3;
}

function obSkip() {
  var ob = document.getElementById('onboarding');
  if (ob) ob.style.display = 'none';
  var h = document.querySelector('header');
  if (h) h.style.display = '';
  var bn = document.querySelector('.bottom-nav');
  if (bn) bn.style.display = '';
  localStorage.setItem('tl_onboarded','1');
  try { updateHeader(); } catch(e) {}
  try { renderLog(); } catch(e) {}
}
function obSelectGoal(goal,el){
  window._obGoal=goal;
  document.querySelectorAll('#ob-step-1 .ob-option').forEach(function(o){o.classList.remove('selected');});
  el.classList.add('selected');
  document.getElementById('ob-btn-1').disabled=false;
}
function obSelectFreq(freq,el){
  window._obFreq=freq;
  document.querySelectorAll('#ob-step-2 .ob-option').forEach(function(o){o.classList.remove('selected');});
  el.classList.add('selected');
  document.getElementById('ob-btn-2').disabled=false;
}


// ═══════════════════════════════════════════════════════════════
// TODAY SCREEN V2
// ═══════════════════════════════════════════════════════════════

// ── A. Build today data ───────────────────────────────────────
function buildTodayData() {
  try {
  var nbw    = getNextBestWorkout();
  var fat    = getSystemicFatigueStatus();
  var streak = getStreak();
  var prog   = (nbw.plan && nbw.type !== 'done' && nbw.type !== 'noplan')
               ? getWorkoutProgression(nbw.plan) : [];

  // Last finished workout
  var lastWk = WKS.filter(function(w){ return w.finished; })
                  .sort(function(a,b){ return b.date.localeCompare(a.date); })[0] || null;

  return {
    nbw:     nbw,
    fat:     fat,
    streak:  streak,
    reasons: buildReasons(nbw, fat),
    exRows:  prog.slice(0, 5).map(formatExerciseOutput).filter(Boolean),
    lastWk:  lastWk,
    ctaFn:   buildCtaFn(nbw),
    ctaLabel: buildCtaLabel(nbw)
  };
  } catch(e) {
    console.error('buildTodayData error:', e);
    return {nbw:{type:'noplan',plan:null},fat:{ratio:0},streak:0,reasons:[],exRows:[],lastWk:null,ctaFn:null,ctaLabel:''};
  }
}

// ── B. Reason generator ───────────────────────────────────────
function buildReasons_old(nbw, fat) {
  var reasons = [];

  // Days since last session
  var days = (nbw && nbw.daysSince != null) ? nbw.daysSince : null;
  if (days === null) {
    var lastAny = WKS.filter(function(w){ return w.finished; })
                     .sort(function(a,b){ return b.date.localeCompare(a.date); })[0];
    if (lastAny) {
      var today = new Date().toISOString().split('T')[0];
      days = Math.round((new Date(today+'T12:00:00') - new Date(lastAny.date+'T12:00:00')) / 86400000);
    }
  }

  if (days !== null) {
    if (days >= 3)  reasons.push('💤 Gut erholt — ' + days + ' Tage Pause');
    else if (days === 2) reasons.push('✅ Erholung abgeschlossen');
  }

  // Fatigue
  if (fat.ratio > 1.2)        reasons.push('⚡ Leichte Ermüdung — halte das Gewicht');
  else if (fat.ratio <= 0.8)  reasons.push('🟢 Körper voll bereit');

  // Last workout score
  var lastWk = WKS.filter(function(w){ return w.finished; })
                  .sort(function(a,b){ return b.date.localeCompare(a.date); })[0];
  if (lastWk) {
    var sc = scoreWorkout(lastWk);
    if (sc && sc.grade === 'A') reasons.push('🏆 Letzte Einheit war top');
    else if (sc && sc.grade === 'B') reasons.push('📈 Letzte Einheit solide');
  }

  // Scheduled
  if (nbw.type === 'scheduled') reasons.push('📅 Heute geplant');

  // Cap at 3
  return reasons.slice(0, 3);
}

// ── C. Exercise formatter ─────────────────────────────────────
function formatExerciseOutput(ex) {
  if (!ex || !ex.name) return null;

  var label = '';
  var color = 'var(--text2)';
  var icon  = '→';

  if (ex.action === 'increase' && ex.suggestedKg) {
    label = ex.suggestedKg + ' kg';
    color = 'var(--success)';
    icon  = '↑';
  } else if (ex.action === 'deload') {
    label = 'leichter';
    color = 'var(--warn)';
    icon  = '↓';
  } else if (ex.action === 'plateau') {
    label = 'Plateau — variieren';
    color = 'var(--warn)';
    icon  = '~';
  } else if (ex.suggestedKg) {
    label = ex.suggestedKg + ' kg';
    color = 'var(--text2)';
    icon  = '→';
  } else if (ex.lastKg) {
    label = ex.lastKg + ' kg halten';
    color = 'var(--text2)';
    icon  = '→';
  } else {
    label = 'halten';
  }

  return { name: ex.name, label: label, color: color, icon: icon };
}

// ── Helpers ───────────────────────────────────────────────────
function buildCtaFn(nbw) {
  if (nbw.type === 'done' || nbw.type === 'noplan') return null;
  if (nbw.schId) {
    var schId = nbw.schId, today = new Date().toISOString().split('T')[0];
    return function(){ startScheduledWk(schId, today); };
  }
  if (nbw.nextPlanId || nbw.planId) {
    var pid = nbw.nextPlanId || nbw.planId;
    return function(){ startPlan(pid); };
  }
  return function(){ openWkModal(); };
}

function buildCtaLabel(nbw) {
  if (nbw.type === 'done')   return null;
  if (nbw.type === 'noplan') return 'Plan auswählen →';
  if (nbw.type === 'scheduled') return '▶ ' + (nbw.title || 'Training') + ' starten';
  return '▶ Training starten';
}

// ── D. Render function ────────────────────────────────────────
function renderTodayV2(container) {
  if (!container) return;
  var d = buildTodayData();
  var nbw = d.nbw;

  var hour  = new Date().getHours();
  var greet = hour < 12 ? 'Guten Morgen' : (hour < 18 ? 'Guten Tag' : 'Guten Abend');
  var name  = (typeof USERNAME !== 'undefined' && USERNAME) ? ', ' + USERNAME : '';

  // Status based on fatigue
  var fatRatio = d.fat ? d.fat.ratio : 0;
  var statusColor = fatRatio > 1.2 ? 'var(--danger)' : fatRatio > 0.9 ? 'var(--warn)' : 'var(--success)';
  var statusBg    = fatRatio > 1.2 ? 'var(--danger-bg)' : fatRatio > 0.9 ? 'var(--warn-bg)' : 'var(--success-bg)';
  var statusBorder= fatRatio > 1.2 ? 'var(--danger-border)' : fatRatio > 0.9 ? 'var(--warn-border)' : 'var(--success-border)';
  var statusText  = fatRatio > 1.2 ? 'ERHÖHTE BELASTUNG' : fatRatio > 0.9 ? 'NORMAL' : 'BEREIT FÜR TRAINING';

  var html = '<div style="padding:0 0 88px">';

  // ── Greeting + status
  html += '<div style="padding:16px 16px 12px">';
  html += '<div style="font-size:1.35rem;font-weight:800;color:var(--text);letter-spacing:-0.02em;margin-bottom:8px">'
        + greet + name + '</div>';
  html += '<div style="display:flex;align-items:center;gap:8px">';
  html += '<div style="display:inline-flex;align-items:center;gap:5px;background:' + statusBg
        + ';border:1px solid ' + statusBorder
        + ';border-radius:20px;padding:4px 10px">'
        + '<span style="width:6px;height:6px;border-radius:50%;background:' + statusColor + ';display:inline-block;flex-shrink:0"></span>'
        + '<span style="font-size:0.58rem;font-weight:800;text-transform:uppercase;letter-spacing:0.1em;color:' + statusColor + '">'
        + statusText + '</span>'
        + '</div>';
  if (d.streak > 1) {
    html += '<div style="font-size:0.7rem;font-weight:700;color:var(--warn)">'
          + d.streak + ' TAGE STREAK</div>';
  }
  html += '</div>';
  html += '</div>';

  // ── DONE STATE
  if (nbw.type === 'done') {
    html += _renderDoneState(d);
    html += '</div>';
    container.innerHTML = html;
    try { _attachPostWorkoutEvents(buildPostWorkoutData()); } catch(e) {}
    return;
  }

  // ── NO PLAN
  if (nbw.type === 'noplan') {
    html += _renderNoPlanState();
    html += '</div>';
    container.innerHTML = html;
    return;
  }

  // ── RECOMMENDATION CARD
  try {
  html += '<div style="margin:0 16px 12px;background:var(--card);border:1px solid var(--border);border-radius:var(--r-xl);overflow:hidden">';

  // Card top section
  html += '<div style="padding:16px 18px 14px">';

  // Orange label
  var recLabel = nbw.type === 'scheduled' ? 'GEPLANT' : nbw.type === 'urgent' ? 'DRINGEND EMPFOHLEN' : 'HEUTE EMPFOHLEN';
  html += '<div style="font-size:0.58rem;font-weight:800;letter-spacing:0.14em;color:var(--accent);margin-bottom:6px;text-transform:uppercase">'
        + recLabel + '</div>';

  // Plan title
  html += '<div style="font-size:1.7rem;font-weight:800;letter-spacing:-0.03em;line-height:1.05;color:var(--text);margin-bottom:2px">'
        + (nbw.title || 'Training').toUpperCase() + '</div>';
  html += '<div style="font-size:0.7rem;color:var(--muted);font-weight:500;margin-bottom:14px">AI Training Recommendation</div>';

  // Metric chips — only show data-backed values
  var metrics = [];
  if (nbw.daysSince != null && nbw.daysSince >= 0) {
    metrics.push({ label: 'Regeneration', value: nbw.daysSince === 0 ? 'Heute' : nbw.daysSince === 1 ? '1 Tag' : nbw.daysSince + ' Tage' });
  }
  var readyPct = fatRatio > 0 ? Math.round(Math.max(0, Math.min(100, (1 - (fatRatio - 0.5)) * 100))) : null;
  if (readyPct !== null) {
    metrics.push({ label: 'Bereitschaft', value: readyPct + '%' });
  }
  if (d.streak > 0) {
    metrics.push({ label: 'Streak', value: d.streak + 'T' });
  }

  if (metrics.length) {
    html += '<div style="display:flex;gap:8px">';
    metrics.slice(0,3).forEach(function(m) {
      html += '<div style="flex:1;background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:8px 10px">'
            + '<div style="font-size:0.52rem;font-weight:700;text-transform:uppercase;letter-spacing:0.1em;color:var(--muted);margin-bottom:2px">' + m.label + '</div>'
            + '<div style="font-size:0.92rem;font-weight:800;color:var(--text)">' + m.value + '</div>'
            + '</div>';
    });
    html += '</div>';
  }
  html += '</div>'; // end card top

  // Exercise focus section
  if (d.exRows.length) {
    html += '<div style="border-top:1px solid var(--border)">';
    html += '<div style="font-size:0.56rem;font-weight:800;text-transform:uppercase;letter-spacing:0.14em;color:var(--muted);padding:10px 18px 6px">HEUTE IM FOKUS</div>';
    d.exRows.slice(0,4).forEach(function(ex) {
      var wLabel = '';
      if (ex.label && ex.label !== '—') {
        wLabel = ex.label.replace('↑','').replace('↓','').replace('→','').trim();
      }
      html += '<div style="display:flex;justify-content:space-between;align-items:center;padding:9px 18px;border-bottom:1px solid var(--border)">';
      html += '<span style="font-size:0.86rem;font-weight:500;color:var(--text)">' + ex.name + '</span>';
      if (wLabel) {
        html += '<span style="font-size:0.8rem;font-weight:700;color:' + ex.color + '">' + wLabel + '</span>';
      }
      html += '</div>';
    });
    html += '</div>';
  }

  // CTA
  if (d.ctaFn) {
    html += '<button id="today-v2-cta" style="'
          + 'display:block;width:100%;'
          + 'background:linear-gradient(135deg,#FF5A00,#FF7A00);'
          + 'border:none;color:#fff;font-family:inherit;'
          + 'font-size:0.88rem;font-weight:800;'
          + 'letter-spacing:0.1em;text-transform:uppercase;'
          + 'padding:18px;cursor:pointer;touch-action:manipulation;">'
          + 'TRAINING STARTEN'
          + '</button>';
  }
  html += '</div>'; // end card

  // ── Previous session
  if (d.lastWk) {
    html += _renderLastWorkout(d.lastWk);
  }

  // ── Secondary action
  html += '<div style="text-align:center;padding:6px 0 10px">'
        + '<button onclick="openWkModal()" style="background:none;border:none;color:var(--muted);'
        + 'font-size:0.72rem;cursor:pointer;touch-action:manipulation;letter-spacing:0.04em">'
        + 'Anderes Training wählen</button></div>';

  html += '</div>';
  } catch(recErr) {
    console.error('Rec card error:', recErr);
    html += '<div style="padding:20px;text-align:center;color:var(--muted);font-size:0.85rem">Empfehlung konnte nicht geladen werden.</div>';
    html += '</div>';
  }
  container.innerHTML = html;

  var ctaBtn = document.getElementById('today-v2-cta');
  if (ctaBtn && d.ctaFn) ctaBtn.addEventListener('click', d.ctaFn);
}

// ── Sub-renderers ─────────────────────────────────────────────
function _renderDoneState(d) {
  var lw = d.lastWk;
  var sc = lw ? (function(){try{return scoreWorkout(lw);}catch(e){return null;}})() : null;
  var emoji = sc && sc.grade==='A' ? '🏆' : d.streak>=7 ? '🔥' : '💪';

  // Calculate stats directly from lastWk
  var totalSets = 0, totalVol = 0;
  if (lw && lw.exercises) {
    lw.exercises.forEach(function(e) {
      if (!e||!e.sets) return;
      var done = e.sets.filter(function(s){return s&&s.done;});
      totalSets += done.length;
      done.forEach(function(s){
        totalVol += (parseFloat(s.kg)||0)*(parseInt(s.reps)||0);
      });
    });
  }
  totalVol = Math.round(totalVol);

  // Weekly frequency
  var freq = typeof getWeeklyFrequency==='function' ? getWeeklyFrequency() : (d.freq||0);

  var html = '<div style="padding:0 0 80px">';

  // ── Done card ──────────────────────────────────────────────
  html += '<div style="background:linear-gradient(145deg,var(--card),var(--card2));'
        + 'border:1px solid var(--success);border-radius:var(--r-lg);'
        + 'padding:24px 20px;text-align:center;margin-bottom:14px">';
  html += '<div style="font-size:3rem;margin-bottom:8px;'
        + 'animation:finishPop 0.4s cubic-bezier(0.34,1.56,0.64,1)">' + emoji + '</div>';
  html += '<div style="font-size:1.2rem;font-weight:800;color:var(--text);margin-bottom:4px">'
        + (lw ? lw.name : 'Training abgeschlossen') + '</div>';
  html += '<div style="font-size:0.78rem;color:var(--muted);margin-bottom:16px">Heute erledigt</div>';

  // Stats
  html += '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:16px">';
  html += _statCell(totalSets||'—', 'Sätze', 'var(--accent)');
  html += _statCell(totalVol||'—', 'kg', 'var(--accent)');
  html += _statCell(sc ? sc.grade : '—', 'Score', sc ? sc.color : 'var(--muted)');
  html += '</div>';

  // Zusammenfassung button
  html += '<button onclick="gotoHistory()" style="'
        + 'width:100%;background:var(--surface);border:1px solid var(--border);'
        + 'border-radius:var(--r-md);color:var(--text2);font-family:inherit;'
        + 'font-size:0.82rem;font-weight:600;padding:12px;'
        + 'cursor:pointer;touch-action:manipulation">'
        + '📋 Zusammenfassung & Notizen ansehen</button>';
  html += '</div>';

  // ── KI Coach ──────────────────────────────────────────────
  html += '<button onclick="openCoachModal()" style="'
        + 'width:100%;background:linear-gradient(135deg,rgba(255,90,0,0.08),rgba(255,90,0,0.03));'
        + 'border:1px solid rgba(255,90,0,0.2);border-radius:var(--r-md);'
        + 'color:var(--accent);font-family:inherit;font-size:0.82rem;font-weight:700;'
        + 'padding:13px;cursor:pointer;touch-action:manipulation;margin-bottom:14px;'
        + 'display:flex;align-items:center;justify-content:center;gap:8px">'
        + '🧠 Mit KI-Coach sprechen</button>';

  // ── Streak ─────────────────────────────────────────────────
  if (d.streak > 1) {
    html += '<div style="display:flex;align-items:center;gap:8px;'
          + 'background:rgba(245,158,11,0.08);border:1px solid rgba(245,158,11,0.2);'
          + 'border-radius:var(--r-md);padding:12px 14px;margin-bottom:14px">';
    html += '<span style="font-size:1.4rem">🔥</span>';
    html += '<span style="font-size:0.88rem;font-weight:700;color:var(--warn)">'
          + d.streak + ' Tage Streak</span>';
    html += '</div>';
  }

  // ── Neues Training ─────────────────────────────────────────
  html += '<div style="background:var(--card);border:1px solid var(--border);'
        + 'border-radius:var(--r-lg);overflow:hidden;margin-bottom:14px">';
  html += '<div style="padding:14px 16px 10px">';
  html += '<div style="font-size:0.65rem;font-weight:800;text-transform:uppercase;'
        + 'letter-spacing:0.1em;color:var(--muted);margin-bottom:6px">Weiteres Training</div>';
  html += '<div style="font-size:0.85rem;color:var(--text2)">Spontan noch eine Session einlegen?</div>';
  html += '</div>';
  html += '<button onclick="openWkModal()" style="'
        + 'width:100%;background:var(--surface);border:none;border-top:1px solid var(--border);'
        + 'color:var(--text2);font-family:inherit;font-size:0.82rem;font-weight:600;'
        + 'padding:13px;cursor:pointer;touch-action:manipulation;'
        + 'display:flex;align-items:center;justify-content:center;gap:8px">'
        + '＋ Neues Training starten</button>';
  html += '</div>';

  // ── Woche ──────────────────────────────────────────────────
  var activePlan = typeof getActivePlan==='function' ? getActivePlan() : null;
  var goalFreq = (activePlan&&activePlan.freq) ? activePlan.freq : 3;
  var pct = Math.min(100, Math.round((freq/goalFreq)*100));
  var barColor = pct>=100?'var(--success)':pct>=60?'var(--accent)':'var(--warn)';
  html += '<div style="background:var(--surface);border-radius:var(--r-md);padding:12px 14px">';
  html += '<div style="display:flex;justify-content:space-between;font-size:0.72rem;color:var(--muted);margin-bottom:7px">';
  html += '<span>Diese Woche</span>';
  html += '<span style="color:'+barColor+';font-weight:700">'+freq+' / '+goalFreq+' Trainings</span>';
  html += '</div>';
  html += '<div style="background:var(--border);border-radius:4px;height:6px;overflow:hidden">';
  html += '<div style="width:'+pct+'%;height:100%;background:'+barColor+';border-radius:4px;transition:width 0.6s ease"></div>';
  html += '</div>';
  if(pct>=100) html += '<div style="font-size:0.72rem;color:var(--success);margin-top:6px;font-weight:600">✅ Wochenziel erreicht!</div>';
  html += '</div>';

  html += '</div>';
  return html;
}

function _renderNoPlanState() {
  var html = '<div style="background:var(--card);border:1px solid var(--border);border-radius:20px;padding:28px 20px;text-align:center;margin-bottom:12px">';
  html += '<div style="font-size:2.5rem;margin-bottom:12px">🗓</div>';
  html += '<div style="font-size:1rem;font-weight:700;color:var(--text);margin-bottom:6px">Kein Trainingsplan aktiv</div>';
  html += '<div style="font-size:0.82rem;color:var(--muted);margin-bottom:20px">Aktiviere einen Plan für tägliche Empfehlungen.</div>';
  html += '<button onclick="switchTab(\'plans\')" style="background:var(--accent);border:none;border-radius:12px;color:#fff;font-family:inherit;font-size:0.9rem;font-weight:700;padding:13px 28px;cursor:pointer;touch-action:manipulation">Pläne ansehen →</button>';
  html += '</div>';
  return html;
}

function _renderLastWorkout(wk) {
  var sc = scoreWorkout(wk);
  var ts = wk.exercises.reduce(function(a,e){return a+e.sets.filter(function(s){return s.done;}).length;},0);
  var tv = Math.round(wk.exercises.reduce(function(a,e){
    return a+e.sets.filter(function(s){return s.done&&parseFloat(s.kg)>0&&parseInt(s.reps)>0;})
      .reduce(function(b,s){return b+(parseFloat(s.kg)||0)*(parseInt(s.reps)||0);},0);
  },0));

  var today = new Date().toISOString().split('T')[0];
  var days  = Math.round((new Date(today+'T12:00:00') - new Date(wk.date+'T12:00:00')) / 86400000);
  var when  = days === 0 ? 'Heute' : days === 1 ? 'Gestern' : 'Vor ' + days + ' Tagen';

  var html = '<div style="margin:0 16px 10px;background:var(--surface);border:1px solid var(--border);border-radius:var(--r-lg);padding:14px 16px">';
  html += '<div style="font-size:0.56rem;font-weight:800;text-transform:uppercase;letter-spacing:0.12em;color:var(--muted);margin-bottom:8px">LETZTES TRAINING</div>';
  html += '<div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:6px">';
  html += '<div style="font-size:0.95rem;font-weight:700;color:var(--text);line-height:1.2">' + wk.name + '</div>';
  html += '<div style="font-size:0.7rem;color:var(--muted);font-weight:500;flex-shrink:0;margin-left:8px;margin-top:2px">' + when + '</div>';
  html += '</div>';
  if (ts || tv) {
    html += '<div style="display:flex;gap:16px">';
    if (ts) html += '<div style="font-size:0.78rem;font-weight:700;color:var(--text2)">' + ts + ' <span style=\"font-weight:500;color:var(--muted)\">Sätze</span></div>';
    if (tv) html += '<div style="font-size:0.78rem;font-weight:700;color:var(--text2)">' + tv.toLocaleString('de') + ' <span style=\"font-weight:500;color:var(--muted)\">kg</span></div>';
    html += '</div>';
  }
  html += '</div>';
  return html;
}

// ── E. Safe render + hook into existing renderToday ──────────
function safeRenderToday() {
  var container = document.getElementById('today-content');
  if (!container) return;
  try {
    renderTodayV2(container);
  } catch(e) {
    console.error('TodayV2 error:', e);
    console.error('TodayV2 render failed:', e);
    container.innerHTML = '<div style="padding:32px 20px;text-align:center">'
      + '<div style="font-size:2rem;margin-bottom:8px">⚠️</div>'
      + '<div style="font-size:0.9rem;color:var(--text2);margin-bottom:16px">' + (e.message||'Unbekannter Fehler') + '</div>'
      + '<button onclick="location.reload()" style="background:var(--accent);border:none;border-radius:10px;color:#fff;font-size:0.88rem;font-weight:700;padding:12px 24px;cursor:pointer;touch-action:manipulation;margin-bottom:10px">Neu laden</button>'
      + '<br><button onclick="_resetCorruptData()" style="background:var(--surface);border:1px solid var(--border);border-radius:10px;color:var(--text2);font-size:0.82rem;font-weight:600;padding:10px 20px;cursor:pointer;touch-action:manipulation;margin-top:8px">Problematische Daten bereinigen</button>'
      + '</div>';
  }
}


function wkSelectPlan(elOrRef, pid) {
  // Accept either (element, pid) or (element with dataset.pid)
  var resolvedPid = pid || (elOrRef && elOrRef.dataset && elOrRef.dataset.pid);
  window._wkSelectedPid = resolvedPid ? String(resolvedPid) : null;

  // Clear all selections
  var all = document.querySelectorAll('#wk-plan-list > div, #wk-rec-card');
  all.forEach(function(el) {
    el.style.borderColor = el.id === 'wk-rec-card' ? 'var(--accent)' : 'var(--border)';
    el.style.background  = 'var(--card)';
  });

  // Highlight selected
  var target = typeof elOrRef === 'string' ? null : elOrRef;
  if (!target && resolvedPid) {
    target = document.querySelector('[data-pid="' + resolvedPid + '"]');
  }
  if (target) {
    target.style.borderColor = 'var(--accent)';
    target.style.background  = 'rgba(59,130,246,0.08)';
  }

  // Update start button
  var btn = document.getElementById('wk-start-btn');
  if (btn) {
    var all2 = [...PRESETS, ...PLANS];
    var plan  = all2.find(function(p) { return String(p.id) === String(resolvedPid); });
    btn.textContent = plan ? '▶ ' + plan.name + ' starten' : 'Starten →';
  }
}

function wkToggleCustom() {
  var inp = document.getElementById('wk-name');
  var btn = document.getElementById('wk-custom-toggle');
  if (!inp) return;
  var visible = inp.style.display !== 'none';
  inp.style.display = visible ? 'none' : 'block';
  if (btn) btn.textContent = visible ? '+ Eigenen Namen eingeben' : '− Namen ausblenden';
  if (!visible) setTimeout(function(){ inp.focus(); }, 50);
}


// ═══════════════════════════════════════════════════════════════
// POST-WORKOUT SCREEN
// ═══════════════════════════════════════════════════════════════

// ── A. Data builder ───────────────────────────────────────────
function buildPostWorkoutData() {
  try {
  var today  = new Date().toISOString().split('T')[0];
  var streak = getStreak();
  var freq   = getWeeklyFrequency();
  var fat    = getSystemicFatigueStatus();

  // Last finished workout (today)
  var lastWk = WKS.filter(function(w) {
    return w.finished && w.date === today;
  }).sort(function(a, b) { return b.id - a.id; })[0];

  // Fall back to most recent ever
  if (!lastWk) {
    lastWk = WKS.filter(function(w) { return w.finished; })
               .sort(function(a, b) { return b.date.localeCompare(a.date); })[0] || null;
  }

  // Volume + sets from last workout
  var totalSets = 0, totalVol = 0;
  if (lastWk) {
    lastWk.exercises.forEach(function(e) {
      if(!e || !e.sets) return;
      var done = e.sets.filter(function(s) { return s && s.done && isWorkingSet(s); });
      totalSets += done.length;
      done.forEach(function(s) {
        totalVol += (parseFloat(s.kg) || 0) * (parseInt(s.reps) || 0);
      });
    });
    totalVol = Math.round(totalVol);
  }

  // Progress highlight — find best PR from this session
  var prHighlight = null;
  if (lastWk) {
    lastWk.exercises.forEach(function(e) {
      if(!e || !e.name || !e.sets) return;
      var best = getBestE1RM(e.name);
      if (!best) return;
      // Compare to second-best (i.e. previous best before today)
      var hist = getHistory(e.name, 5);
      var prevSessions = hist.filter(function(h) { return h.date < today; });
      if (!prevSessions.length) return;
      var prevBest = Math.max.apply(null, prevSessions.map(function(h) {
        return h.topSet ? h.topSet.kg : 0;
      }));
      var _wToday = e.sets.filter(function(s) { return s.done && isWorkingSet(s) && parseFloat(s.kg) > 0; });
      var todayTop = _wToday.length ? Math.max.apply(null, _wToday.map(function(s) { return parseFloat(s.kg); })) : 0;
      if (todayTop > prevBest && prevBest > 0) {
        var diff = Math.round((todayTop - prevBest) * 10) / 10;
        if (!prHighlight || diff > prHighlight.diff) {
          prHighlight = { name: e.name, diff: diff, kg: todayTop };
        }
      }
    });
  }

  // Score
  var sc = lastWk ? scoreWorkout(lastWk) : null;

  // Next workout recommendation
  var nbw = null;
  try { nbw = getNextBestWorkout(); } catch(e) {}

  // Rest time recommendation (hours)
  var restHours = _calcRestHours(fat, lastWk);

  // Next workout date string
  var nextDate = _calcNextDate(restHours);

  return {
    lastWk:    lastWk,
    totalSets: totalSets,
    totalVol:  totalVol,
    sc:        sc,
    streak:    streak,
    freq:      freq,
    fat:       fat,
    prHighlight: prHighlight,
    nbw:       nbw,
    restHours: restHours,
    nextDate:  nextDate,
    coachMsg:  buildCoachMessage(fat, prHighlight, sc, lastWk)
  };
  } catch(err) {
    console.error('PostWorkout error:', err);
    return {lastWk:null,totalSets:0,totalVol:0,sc:null,streak:0,freq:0,fat:{ratio:0},prHighlight:null,nbw:null,restHours:24,nextDate:'Morgen',coachMsg:''};
  }
}

function _calcRestHours(fat, lastWk) {
  if (!lastWk) return 48;
  // Count muscle groups trained
  var muscles = {};
  if (typeof EX_DB !== 'undefined') {
    (lastWk.exercises || []).forEach(function(e) {
      var db = EX_DB.find(function(x) { return x && x.n === e.name; });
      if (db && db.m) muscles[db.m] = true;
    });
  }
  var muscleCount = Object.keys(muscles).length;
  if (fat.ratio > 1.2)  return 72;
  if (muscleCount >= 3)  return 48;
  return 24;
}

function _calcNextDate(restHours) {
  var d = new Date();
  d.setHours(d.getHours() + restHours);
  return d.toISOString().split('T')[0];
}

// ── B. Coach message ──────────────────────────────────────────
function buildCoachMessage_old(fat, prHighlight, sc, lastWk) {
  if (prHighlight) {
    return '📈 Neuer Rekord bei ' + prHighlight.name + ' — weiter so!';
  }
  if (fat.ratio > 1.2) {
    return '⚡ Leichte Ermüdung erkannt — moderat in die nächste Einheit.';
  }
  if (fat.ratio <= 0.8) {
    return '🟢 Körper top erholt — nächste Einheit wird stark.';
  }
  if (sc && sc.grade === 'A') {
    return '🏆 Perfekte Einheit — du bist auf dem richtigen Weg.';
  }
  if (sc && sc.grade === 'B') {
    return '💪 Solide Leistung — Progression läuft.';
  }
  if (lastWk) {
    return '✅ Gut durchgezogen — Erholung startet jetzt.';
  }
  return '✅ Training abgeschlossen — Erholung ist Teil des Fortschritts.';
}

// ── C. Main render ────────────────────────────────────────────


function savePWNote(wid, note) {
  var w = WKS.find(function(x){ return x.id==wid; });
  if (w) { w.note = note; sv(); }
}

function launchConfetti(count) {
  count = count || 60;
  var colors = ['#FF5A00','#FF7A00','#41D66C','#FFB020','#fff','#F04438'];
  for (var i = 0; i < count; i++) {
    (function(i) {
      setTimeout(function() {
        var el = document.createElement('div');
        el.className = 'confetti-piece';
        el.style.left = Math.random() * 100 + 'vw';
        el.style.background = colors[Math.floor(Math.random()*colors.length)];
        el.style.width = (6 + Math.random()*6) + 'px';
        el.style.height = (6 + Math.random()*6) + 'px';
        el.style.animationDuration = (1.5 + Math.random()*2) + 's';
        el.style.animationDelay = '0s';
        el.style.borderRadius = Math.random()>0.5 ? '50%' : '2px';
        document.body.appendChild(el);
        setTimeout(function(){el.parentNode&&el.parentNode.removeChild(el);}, 4000);
      }, i * 30);
    })(i);
  }
}

function setPWRating(wid, stars) {
  var w = WKS.find(function(x){ return x.id==wid; });
  if (w) { w.rating = stars; sv(); }
  // Update star display
  document.querySelectorAll('.pw-star').forEach(function(s, i) {
    s.textContent = i < stars ? '★' : '☆';
    s.style.color = i < stars ? '#FFB020' : 'var(--muted)';
  });
}

function renderPostWorkoutScreen(container) {
  if (!container) return;
  try {
    var d = buildPostWorkoutData();
    container.innerHTML = _buildPostWorkoutHTML(d);
    _attachPostWorkoutEvents(d);
    // Confetti — more for A score or PR
    var _cc = d.prHighlight ? 120 : (d.sc && d.sc.grade==='A' ? 80 : 40);
    setTimeout(function(){ launchConfetti(_cc); }, 200);
  } catch(err) {
    console.error('PostWorkout error:', err);
    container.innerHTML =
      '<div style="padding:32px;text-align:center">'
      + '<div style="font-size:0.9rem;color:var(--muted);margin-bottom:14px">Fehler beim Laden</div>'
      + '<button onclick="location.reload()" style="background:var(--accent);border:none;'
      + 'border-radius:10px;color:#fff;font-size:0.9rem;font-weight:700;padding:12px 24px;cursor:pointer">'
      + 'Neu laden</button></div>';
  }
}

function _buildPostWorkoutHTML(d) {
  var lw = d.sc ? d : d;
  var sc = d.sc;
  var lastWk = d.lastWk;

  var emoji = sc && sc.grade==='A' ? '🏆' : d.streak>=7 ? '🔥' : '💪';
  var headline = sc && sc.grade==='A' ? 'Perfektes Training!'
               : sc && sc.grade==='B' ? 'Stark durchgezogen!'
               : 'Training abgeschlossen!';

  // Volume delta vs previous session
  var volDelta = null;
  if (lastWk) {
    var exNames = (lastWk.exercises||[]).map(function(e){return e&&e.name;}).filter(Boolean);
    var prevVol = 0;
    WKS.filter(function(w){return w.finished&&w.id!==lastWk.id;})
       .sort(function(a,b){return b.date.localeCompare(a.date);})
       .slice(0,1).forEach(function(pw){
         (pw.exercises||[]).forEach(function(e){
           if(!e||!e.sets||exNames.indexOf(e.name)<0) return;
           e.sets.forEach(function(s){if(s&&s.done&&isWorkingSet(s))prevVol+=(parseFloat(s.kg)||0)*(parseInt(s.reps)||0);});
         });
       });
    if (prevVol>0 && d.totalVol>0) {
      var diff = d.totalVol - prevVol;
      volDelta = {diff: diff, pct: Math.round((diff/prevVol)*100)};
    }
  }

  var html = '<div style="padding:0 0 80px">';

  // ── Hero ──────────────────────────────────────────────────
  html += '<div style="background:linear-gradient(145deg,var(--card),var(--card2));'
        + 'border:1px solid var(--success);border-radius:var(--r-lg);'
        + 'padding:24px 20px;margin-bottom:12px;text-align:center">';
  html += '<div style="font-size:3.5rem;margin-bottom:8px;'
        + 'animation:finishPop 0.4s cubic-bezier(0.34,1.56,0.64,1)">' + emoji + '</div>';
  html += '<div style="font-size:1.3rem;font-weight:800;color:var(--text);'
        + 'letter-spacing:-0.02em;margin-bottom:4px">' + headline + '</div>';

  if (lastWk) {
    html += '<div style="font-size:0.8rem;color:var(--muted);margin-bottom:12px">'
          + lastWk.name
          + (d.totalSets ? ' · ' + d.totalSets + ' Sätze' : '')
          + '</div>';
  }

  // Stats row - compact
  html += '<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-bottom:12px">';
  if(d.totalSets) html += '<span style="background:var(--surface);border:1px solid var(--border);border-radius:8px;font-size:0.8rem;font-weight:700;color:var(--text2);padding:5px 12px">'+d.totalSets+' Sätze</span>';
  if(d.totalVol) html += '<span style="background:var(--surface);border:1px solid var(--border);border-radius:8px;font-size:0.8rem;font-weight:700;color:var(--text2);padding:5px 12px">'+d.totalVol+' kg</span>';
  if(sc) html += '<span style="background:'+sc.color+'22;border:1px solid '+sc.color+'44;border-radius:8px;font-size:0.8rem;font-weight:700;color:'+sc.color+';padding:5px 12px">Score '+sc.grade+'</span>';
  html += '</div>';

  // Volume delta
  if (volDelta) {
    var dColor = volDelta.diff>=0 ? 'var(--success)' : 'var(--danger)';
    var dSign  = volDelta.diff>=0 ? '+' : '';
    html += '<div class="pw-vol-delta" style="background:'+(volDelta.diff>=0?'rgba(65,214,108,0.1)':'rgba(240,68,56,0.1)')+';color:'+dColor+'">'
          + (volDelta.diff>=0?'↑':'↓') + ' '
          + dSign + Math.abs(Math.round(volDelta.diff)) + ' kg '
          + '('+ dSign + volDelta.pct + '%) vs. letzte Session</div>';
  }

  // Streak
  if (d.streak>1) {
    html += '<div style="margin-top:10px;display:inline-flex;align-items:center;gap:5px;'
          + 'background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.3);'
          + 'border-radius:20px;padding:5px 12px;font-size:0.78rem;color:var(--warn);font-weight:700">'
          + '🔥 ' + d.streak + ' Tage Streak</div>';
  }
  html += '</div>'; // hero

  // ── PR ────────────────────────────────────────────────────
  if (d.prHighlight) {
    html += '<div style="background:rgba(34,197,94,0.08);border:1px solid rgba(34,197,94,0.25);'
          + 'border-radius:var(--r-md);padding:14px 16px;margin-bottom:12px;'
          + 'display:flex;align-items:center;gap:12px">';
    html += '<span style="font-size:1.8rem">📈</span>';
    html += '<div><div style="font-size:0.88rem;font-weight:800;color:var(--success)">'
          + '+' + d.prHighlight.diff + ' kg Neuer Rekord!</div>'
          + '<div style="font-size:0.75rem;color:var(--muted);margin-top:2px">'
          + d.prHighlight.name + ' · ' + d.prHighlight.kg + ' kg</div></div>';
    html += '</div>';
  }

  // ── Star Rating ───────────────────────────────────────────
  var savedRating = lastWk && lastWk.rating ? lastWk.rating : 0;
  html += '<div style="background:var(--card);border:1px solid var(--border);'
        + 'border-radius:var(--r-md);padding:14px 16px;margin-bottom:12px;text-align:center">';
  html += '<div style="font-size:0.65rem;font-weight:800;text-transform:uppercase;'
        + 'letter-spacing:0.1em;color:var(--muted);margin-bottom:10px">Wie war das Training?</div>';
  html += '<div class="pw-stars">';
  for (var i=1; i<=5; i++) {
    var filled = i <= savedRating;
    html += '<span class="pw-star" onclick="setPWRating('+(lastWk?lastWk.id:0)+','+i+')" '
          + 'style="color:'+(filled?'#FFB020':'var(--muted)')+';">'
          + (filled?'★':'☆') + '</span>';
  }
  html += '</div>';
  html += '</div>';

  // ── Notizen ───────────────────────────────────────────────
  html += '<div style="background:var(--card);border:1px solid var(--border);'
        + 'border-radius:var(--r-md);padding:14px 16px;margin-bottom:12px">';
    // ── Shareable Recap-Card Button (Feature 6) ─────────────
  if(lastWk){
    html += '<div class="it6-export-row" style="margin-bottom:10px">'
         + '<button type="button" class="it6-share-btn" onclick="openShareCardModal('+lastWk.id+')">📸 Share-Card</button>'
         + '<button type="button" class="it6-fit-btn" onclick="exportWorkoutToGarminFit('+lastWk.id+')">⌚ Garmin .FIT exportieren</button>'
         + '</div>';
  }

  // ── Notiz Button ─────────────────────────────────────────
  if(lastWk){
    var hasNote = lastWk.note && lastWk.note.trim();
    html += '<button onclick="openNoteModal('+lastWk.id+')" style="'
          + 'width:100%;background:var(--card);border:1px solid var(--border);'
          + 'border-radius:var(--r-md);color:var(--text2);font-family:inherit;'
          + 'font-size:0.82rem;font-weight:600;padding:12px;'
          + 'cursor:pointer;touch-action:manipulation;margin-bottom:12px;'
          + 'display:flex;align-items:center;gap:8px;justify-content:center">'
          + (hasNote ? '📝 Notiz bearbeiten' : '📝 Notiz hinzufügen') + '</button>';
  }

  // ── Übungsaufschlüsselung ─────────────────────────────────
  if (lastWk && lastWk.exercises && lastWk.exercises.length) {
    html += '<div style="background:var(--card);border:1px solid var(--border);'
          + 'border-radius:var(--r-md);padding:14px 16px;margin-bottom:12px">';
    html += '<div style="font-size:0.65rem;font-weight:800;text-transform:uppercase;'
          + 'letter-spacing:0.1em;color:var(--muted);margin-bottom:10px">Übersicht</div>';
    lastWk.exercises.forEach(function(e) {
      if (!e||!e.name) return;
      var done = (e.sets||[]).filter(function(s){return s&&s.done&&isWorkingSet(s);});
      if (!done.length) return;
      var maxKg = Math.max.apply(null, done.map(function(s){return parseFloat(s.kg)||0;}));
      var isPR = d.prHighlight && d.prHighlight.name === e.name;
      html += '<div class="pw-ex-row">';
      html += '<span class="pw-ex-name">' + e.name + '</span>';
      html += '<span class="pw-ex-sets">' + done.length + '×'
            + (maxKg>0 ? ' ' + maxKg + ' kg' : '') + '</span>';
      if (isPR) html += '<span class="pw-ex-pr">PR</span>';
      html += '</div>';
    });
    html += '</div>';
  }

  // ── Coach message ─────────────────────────────────────────
  if (d.coachMsg) {
    html += '<div style="background:var(--surface);border-radius:var(--r-md);'
          + 'padding:12px 14px;margin-bottom:14px;'
          + 'font-size:0.85rem;color:var(--text2);line-height:1.5">'
          + d.coachMsg + '</div>';
  }

  // ── Weekly bar ────────────────────────────────────────────
  var activePlan = typeof getActivePlan==='function'?getActivePlan():null;
  var goalFreq = activePlan&&activePlan.freq?activePlan.freq:3;
  var pct = Math.min(100, Math.round((d.freq/goalFreq)*100));
  var barColor = pct>=100?'var(--success)':pct>=60?'var(--accent)':'var(--warn)';
  html += '<div style="background:var(--surface);border-radius:var(--r-md);padding:12px 14px">';
  html += '<div style="display:flex;justify-content:space-between;font-size:0.72rem;color:var(--muted);margin-bottom:7px">';
  html += '<span>Diese Woche</span>';
  html += '<span style="color:'+barColor+';font-weight:700">'+d.freq+' / '+goalFreq+' Trainings</span>';
  html += '</div>';
  html += '<div style="background:var(--border);border-radius:4px;height:6px;overflow:hidden">';
  html += '<div style="width:'+pct+'%;height:100%;background:'+barColor+';border-radius:4px;transition:width 0.6s ease"></div>';
  html += '</div>';
  if (pct>=100) {
    html += '<div style="font-size:0.72rem;color:var(--success);margin-top:6px;font-weight:600">✅ Wochenziel erreicht!</div>';
  } else {
    var rem = goalFreq - d.freq;
    html += '<div style="font-size:0.72rem;color:var(--muted);margin-top:6px">Noch '+rem+' Training'+(rem!==1?'s':'')+' diese Woche</div>';
  }
  html += '</div>';

  html += '</div>';
  return html;
}

function _statCell(val, label, color) {
  return '<div style="background:var(--surface);border-radius:10px;padding:12px 6px;text-align:center">'
       + '<div style="font-size:1.4rem;font-weight:800;color:' + color + '">' + val + '</div>'
       + '<div style="font-size:0.62rem;color:var(--muted);text-transform:uppercase;'
       + 'letter-spacing:0.06em;margin-top:2px">' + label + '</div>'
       + '</div>';
}

// ── D. Event listeners ────────────────────────────────────────
function _attachPostWorkoutEvents(d) {
  // CTA — schedule next workout
  var ctaBtn = document.getElementById('pwk-cta-btn');
  if (ctaBtn) {
    ctaBtn.addEventListener('click', function() {
      var nbw = d.nbw;
      var pid = nbw && (nbw.nextPlanId || nbw.planId) ? (nbw.nextPlanId || nbw.planId) : null;
      if (pid) {
        // Pre-fill schedule modal with next date + plan
        switchTab('cal');
        setTimeout(function() {
          openScheduleModal(d.nextDate);
          setTimeout(function() {
            var sel = document.getElementById('sch-plan');
            if (sel) {
              var opt = Array.from(sel.options).find(function(o) {
                return String(o.value) === String(pid);
              });
              if (opt) sel.value = pid;
            }
          }, 60);
        }, 100);
      } else {
        // No plan — just open calendar
        switchTab('cal');
      }
    });
  }

  // Start workout now
  var startNowBtn = document.getElementById('pwk-start-now-btn');
  if (startNowBtn) {
    startNowBtn.addEventListener('click', function() {
      var nbw = d.nbw;
      var pid = nbw && (nbw.nextPlanId || nbw.planId) ? (nbw.nextPlanId || nbw.planId) : null;
      if (pid && typeof startWorkoutDirect === 'function') {
        startWorkoutDirect(pid);
      } else {
        openWkModal();
      }
    });
  }

  // History
  var histBtn = document.getElementById('pwk-history-btn');
  if (histBtn) {
    histBtn.addEventListener('click', function() {
      switchLogTab('history');
    });
  }

  // Share
  var shareBtn = document.getElementById('pwk-share-btn');
  if (shareBtn) {
    shareBtn.addEventListener('click', function() {
      _shareWorkout(d);
    });
  }
}

// ── E. Share helper ───────────────────────────────────────────
function _shareWorkout(d) {
  var lw = d.lastWk;
  if (!lw) return;

  var text = '💪 ' + lw.name
           + (d.totalSets ? ' · ' + d.totalSets + ' Sätze' : '')
           + (d.totalVol  ? ' · ' + d.totalVol  + ' kg'    : '')
           + (d.streak > 1 ? ' 🔥 ' + d.streak + ' Tage Streak' : '')
           + '\n\nTracked mit Smart AI Trainer';

  if (navigator.share) {
    navigator.share({ title: 'Training abgeschlossen', text: text })
      .catch(function() {});
  } else {
    // Fallback: copy to clipboard
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).then(function() {
        if (typeof showToast === 'function') showToast('In Zwischenablage kopiert!');
      }).catch(function() {});
    }
  }
}


// ── Global event delegation for today-swap-btn ───────────────
document.addEventListener('click', function(ev) {
  var btn = ev.target.closest && ev.target.closest('.today-swap-btn');
  if (!btn) return;
  ev.stopPropagation();
  var name = btn.getAttribute('data-exname');
  if (name && typeof todaySwapEx === 'function') todaySwapEx(name);
}, true);


// ── Global plan page event delegation (set once) ─────────────
(function(){
  function _getRow(el) {
    while(el && !el.classList.contains('plrow')) el = el.parentElement;
    return el;
  }
  function _getAction(el) {
    while(el) {
      if(el.getAttribute && el.getAttribute('data-action')) return el;
      el = el.parentElement;
    }
    return null;
  }

  document.addEventListener('click', function(ev) {
    // Only handle clicks inside page-plans
    var page = document.getElementById('page-plans');
    if(!page || !page.contains(ev.target)) return;

    var btn = _getAction(ev.target);
    if(!btn) return;

    var action = btn.getAttribute('data-action');

    // Get pid from closest element with data-pid
    var pidEl = btn;
    while(pidEl && !pidEl.getAttribute('data-pid')) pidEl = pidEl.parentElement;
    var pid = pidEl ? pidEl.getAttribute('data-pid') : null;

    // Get row for ex actions
    var row = _getRow(btn);
    var eid = row ? row.getAttribute('data-eid') : null;
    var rpid = row ? row.getAttribute('data-pid') : pid;

    if(action === 'activate' && pid) { setActivePlan(pid); }
    else if(action === 'start' && pid) { startPlan(pid); }
    else if(action === 'copy' && pid) { copyPlan(pid); }
    else if(action === 'edit' && pid) { editPlan(pid); }
    else if(action === 'delete' && pid) { delPlan(pid); }
    else if(action === 'addex') {
      var apid = btn.getAttribute('data-pid') || pid;
      if(apid) addExToPlan(apid);
    }
    else if(action === 'adopt') {
      var apid2 = btn.getAttribute('data-pid');
      if(apid2) adoptPreset(apid2);
    }
    else if(action === 'swapex' && row) {
      if(typeof openSmartSwapModal === 'function') openSmartSwapModal('plan', rpid, eid);
    }
    else if(action === 'moveex' && row) {
      movePlanExPicker(rpid, eid);
    }
    else if(action === 'delex' && row) {
      rmPlanEx(rpid, eid);
    }
  }, true); // capture phase so SVG clicks don't get lost

  document.addEventListener('input', function(ev) {
    var page = document.getElementById('page-plans');
    if(!page || !page.contains(ev.target)) return;
    var inp = ev.target;
    if(inp.tagName !== 'INPUT') return;
    var row = _getRow(inp);
    if(!row) return;
    var pid = row.getAttribute('data-pid');
    var eid = row.getAttribute('data-eid');
    var field = inp.getAttribute('data-field');
    if(pid && eid && field) upPlanEx(pid, eid, field, inp.value);
  });
})();

