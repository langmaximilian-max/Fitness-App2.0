



// ── PRESET PLANS (Best Practice) ─────────────────────────────────────────────
const PRESETS = [
  { id:'pp1', name:'Push A', desc:'Brust · Schulter · Trizeps', cat:'PPL',
    exercises:[{name:'Bankdrücken',sets:4,reps:6},{name:'Schrägbankdrücken',sets:3,reps:6},{name:'Schulterdrücken',sets:3,reps:6},{name:'Seitheben',sets:3,reps:8},{name:'Trizepsdrücken Kabel',sets:3,reps:8},{name:'Skull Crusher',sets:3,reps:8}]},
  { id:'pp2', name:'Pull A', desc:'Rücken · Bizeps', cat:'PPL',
    exercises:[{name:'Klimmzüge',sets:4,reps:6},{name:'Rudern Langhantel',sets:4,reps:6},{name:'Latzug',sets:3,reps:8},{name:'Kabelrudern',sets:3,reps:8},{name:'Bizepscurls Langhantel',sets:3,reps:8},{name:'Hammercurls',sets:3,reps:8}]},
  { id:'pp3', name:'Beine A', desc:'Quads · Hamstrings · Waden', cat:'PPL',
    exercises:[{name:'Kniebeugen',sets:4,reps:6},{name:'Beinpresse',sets:3,reps:8},{name:'Rumänisches Kreuzheben',sets:3,reps:8},{name:'Beinbeuger',sets:3,reps:8},{name:'Beinstrecker',sets:3,reps:10},{name:'Wadenheben',sets:4,reps:10}]},
  { id:'pp4', name:'Push B', desc:'Schrägbank-Fokus', cat:'PPL',
    exercises:[{name:'Schrägbankdrücken',sets:4,reps:6},{name:'Bankdrücken',sets:3,reps:8},{name:'Arnold Press',sets:3,reps:8},{name:'Kabelfliegende',sets:3,reps:10},{name:'Overhead Extension',sets:3,reps:8},{name:'Trizeps Dips',sets:3,reps:8}]},
  { id:'pp5', name:'Pull B', desc:'Klimmzug-Fokus', cat:'PPL',
    exercises:[{name:'Klimmzüge',sets:5,reps:6},{name:'Latzug',sets:3,reps:8},{name:'Rudern Kurzhantel',sets:3,reps:8},{name:'Face Pulls',sets:3,reps:12},{name:'Bizepscurls Kurzhantel',sets:3,reps:8},{name:'Konzentrationscurls',sets:3,reps:10}]},
  { id:'pp6', name:'Beine B', desc:'Kraft-Fokus', cat:'PPL',
    exercises:[{name:'Kniebeugen',sets:5,reps:5},{name:'Kreuzheben',sets:4,reps:5},{name:'Ausfallschritte',sets:3,reps:8},{name:'Beinpresse',sets:3,reps:10},{name:'Wadenheben',sets:4,reps:12}]},
  { id:'pp7', name:'Fullbody A', desc:'3x/Woche Compound', cat:'Fullbody',
    exercises:[{name:'Kniebeugen',sets:3,reps:6},{name:'Bankdrücken',sets:3,reps:6},{name:'Rudern Langhantel',sets:3,reps:6},{name:'Schulterdrücken',sets:3,reps:6},{name:'Klimmzüge',sets:3,reps:6}]},
  { id:'pp8', name:'Fullbody B', desc:'Variation Fullbody', cat:'Fullbody',
    exercises:[{name:'Kreuzheben',sets:3,reps:5},{name:'Schrägbankdrücken',sets:3,reps:6},{name:'Latzug',sets:3,reps:8},{name:'Ausfallschritte',sets:3,reps:8},{name:'Arnold Press',sets:3,reps:8}]},
  { id:'pp9', name:'Oberkörper', desc:'2x/Woche Split', cat:'Upper/Lower',
    exercises:[{name:'Bankdrücken',sets:3,reps:6},{name:'Rudern Kurzhantel',sets:3,reps:6},{name:'Schulterdrücken',sets:3,reps:6},{name:'Klimmzüge',sets:3,reps:6},{name:'Bizepscurls Langhantel',sets:2,reps:8},{name:'Trizepsdrücken Kabel',sets:2,reps:8}]},
  { id:'pp10', name:'Unterkörper', desc:'2x/Woche Split', cat:'Upper/Lower',
    exercises:[{name:'Kniebeugen',sets:4,reps:6},{name:'Rumänisches Kreuzheben',sets:3,reps:8},{name:'Beinpresse',sets:3,reps:8},{name:'Beinbeuger',sets:3,reps:10},{name:'Wadenheben',sets:4,reps:12}]},
];

const EX_DB = [
  // ── BRUST ──────────────────────────────────────────────────────
  {n:'Bankdrücken',              m:'Brust',   s:['Schulter','Trizeps'], eq:'LH', type:'push'},
  {n:'Schrägbankdrücken',        m:'Brust',   s:['Schulter','Trizeps'], eq:'LH', type:'push'},
  {n:'Flachbankdrücken KH',      m:'Brust',   s:['Schulter','Trizeps'], eq:'KH', type:'push'},
  {n:'Schrägbankdrücken KH',     m:'Brust',   s:['Schulter','Trizeps'], eq:'KH', type:'push'},
  {n:'Kurzhantel Fliegende',     m:'Brust',   s:['Schulter'],           eq:'KH', type:'push'},
  {n:'Kabelfliegende',           m:'Brust',   s:['Schulter'],           eq:'KA', type:'push'},
  {n:'Kabel Crossover',          m:'Brust',   s:['Schulter'],           eq:'KA', type:'push'},
  {n:'Schrägbank Kabelfliegende',m:'Brust',   s:['Schulter'],           eq:'KA', type:'push'},
  {n:'Chest Press Maschine',     m:'Brust',   s:['Schulter','Trizeps'], eq:'MA', type:'push'},
  {n:'Pec Deck',                 m:'Brust',   s:[],                     eq:'MA', type:'iso'},
  {n:'Dips',                     m:'Brust',   s:['Trizeps','Schulter'], eq:'KG', type:'push'},
  {n:'Liegestütze',              m:'Brust',   s:['Trizeps','Schulter'], eq:'KG', type:'push'},
  {n:'Enge Liegestütze',         m:'Trizeps', s:['Brust'],              eq:'KG', type:'push'},
  {n:'Smith Bankdrücken',        m:'Brust',   s:['Schulter','Trizeps'], eq:'SM', type:'push'},
  {n:'Landmine Press',           m:'Brust',   s:['Schulter'],           eq:'LH', type:'push'},

  // ── RÜCKEN ──────────────────────────────────────────────────────
  {n:'Klimmzüge',                m:'Rücken',  s:['Bizeps'],             eq:'KG', type:'pull'},
  {n:'Latzug',                   m:'Rücken',  s:['Bizeps'],             eq:'MA', type:'pull'},
  {n:'Latzug eng',               m:'Rücken',  s:['Bizeps'],             eq:'MA', type:'pull'},
  {n:'Rudern Langhantel',        m:'Rücken',  s:['Bizeps','Schulter'],  eq:'LH', type:'pull'},
  {n:'Rudern Kurzhantel',        m:'Rücken',  s:['Bizeps'],             eq:'KH', type:'pull'},
  {n:'Kabelrudern',              m:'Rücken',  s:['Bizeps'],             eq:'KA', type:'pull'},
  {n:'Kreuzheben',               m:'Rücken',  s:['Beine','Gesäß'],     eq:'LH', type:'pull'},
  {n:'Sumo Kreuzheben',          m:'Rücken',  s:['Beine','Gesäß'],     eq:'LH', type:'legs'},
  {n:'Hyperextension',           m:'Rücken',  s:['Gesäß'],             eq:'KG', type:'pull'},
  {n:'T-Bar Rudern',             m:'Rücken',  s:['Bizeps'],             eq:'LH', type:'pull'},
  {n:'Seated Row Maschine',      m:'Rücken',  s:['Bizeps'],             eq:'MA', type:'pull'},
  {n:'Pulldown Maschine',        m:'Rücken',  s:['Bizeps'],             eq:'MA', type:'pull'},
  {n:'Face Pulls',               m:'Schulter',s:['Rücken'],             eq:'KA', type:'pull'},
  {n:'Straight Arm Pulldown',    m:'Rücken',  s:[],                     eq:'KA', type:'pull'},
  {n:'Einarmiges KH Rudern',     m:'Rücken',  s:['Bizeps'],             eq:'KH', type:'pull'},
  {n:'Rack Pull',                m:'Rücken',  s:['Gesäß'],             eq:'LH', type:'pull'},

  // ── SCHULTER ─────────────────────────────────────────────────────
  {n:'Schulterdrücken',          m:'Schulter',s:['Trizeps'],            eq:'LH', type:'push'},
  {n:'Schulterdrücken KH',       m:'Schulter',s:['Trizeps'],            eq:'KH', type:'push'},
  {n:'Arnold Press',             m:'Schulter',s:['Trizeps'],            eq:'KH', type:'push'},
  {n:'Seitheben',                m:'Schulter',s:[],                     eq:'KH', type:'iso'},
  {n:'Seitheben Kabel',          m:'Schulter',s:[],                     eq:'KA', type:'iso'},
  {n:'Vorgebeugtes Seitheben',   m:'Schulter',s:['Rücken'],             eq:'KH', type:'iso'},
  {n:'Frontheben',               m:'Schulter',s:[],                     eq:'KH', type:'iso'},
  {n:'Frontheben Kabel',         m:'Schulter',s:[],                     eq:'KA', type:'iso'},
  {n:'Upright Row',              m:'Schulter',s:['Rücken'],             eq:'LH', type:'pull'},
  {n:'Schulterdrücken Maschine', m:'Schulter',s:['Trizeps'],            eq:'MA', type:'push'},
  {n:'Seitheben Maschine',       m:'Schulter',s:[],                     eq:'MA', type:'iso'},
  {n:'Smith Schulterdrücken',    m:'Schulter',s:['Trizeps'],            eq:'SM', type:'push'},
  {n:'Kurzhantel Frontdrücken',  m:'Schulter',s:['Trizeps'],            eq:'KH', type:'push'},

  // ── BIZEPS ───────────────────────────────────────────────────────
  {n:'Bizepscurls Langhantel',   m:'Bizeps',  s:[],                     eq:'LH', type:'pull'},
  {n:'Bizepscurls Kurzhantel',   m:'Bizeps',  s:[],                     eq:'KH', type:'pull'},
  {n:'Hammercurls',              m:'Bizeps',  s:['Unterarm'],           eq:'KH', type:'pull'},
  {n:'Konzentrationscurls',      m:'Bizeps',  s:[],                     eq:'KH', type:'iso'},
  {n:'Kabel Bizepscurl',         m:'Bizeps',  s:[],                     eq:'KA', type:'pull'},
  {n:'Schrägbankscurls',         m:'Bizeps',  s:[],                     eq:'KH', type:'iso'},
  {n:'Prediger Curl',            m:'Bizeps',  s:[],                     eq:'LH', type:'iso'},
  {n:'Reverse Curl',             m:'Bizeps',  s:['Unterarm'],           eq:'LH', type:'pull'},
  {n:'Curls Maschine',           m:'Bizeps',  s:[],                     eq:'MA', type:'iso'},
  {n:'Zottman Curl',             m:'Bizeps',  s:['Unterarm'],           eq:'KH', type:'iso'},

  // ── TRIZEPS ──────────────────────────────────────────────────────
  {n:'Trizepsdrücken Kabel',     m:'Trizeps', s:[],                     eq:'KA', type:'push'},
  {n:'Skull Crusher',            m:'Trizeps', s:[],                     eq:'LH', type:'push'},
  {n:'Skull Crusher KH',         m:'Trizeps', s:[],                     eq:'KH', type:'push'},
  {n:'Trizeps Dips',             m:'Trizeps', s:['Brust'],              eq:'KG', type:'push'},
  {n:'Overhead Extension',       m:'Trizeps', s:[],                     eq:'LH', type:'push'},
  {n:'Overhead Extension KH',    m:'Trizeps', s:[],                     eq:'KH', type:'push'},
  {n:'Close Grip Bench',         m:'Trizeps', s:['Brust'],              eq:'LH', type:'push'},
  {n:'Kabel Overhead Extension', m:'Trizeps', s:[],                     eq:'KA', type:'push'},
  {n:'Trizeps Kickback',         m:'Trizeps', s:[],                     eq:'KH', type:'iso'},
  {n:'Trizeps Maschine',         m:'Trizeps', s:[],                     eq:'MA', type:'iso'},

  // ── BEINE ────────────────────────────────────────────────────────
  {n:'Kniebeugen',               m:'Beine',   s:['Gesäß','Rücken'],    eq:'LH', type:'legs'},
  {n:'Front Squat',              m:'Beine',   s:['Gesäß'],             eq:'LH', type:'legs'},
  {n:'Goblet Squat',             m:'Beine',   s:['Gesäß'],             eq:'KH', type:'legs'},
  {n:'Hack Squat',               m:'Beine',   s:['Gesäß'],             eq:'MA', type:'legs'},
  {n:'Smith Kniebeugen',         m:'Beine',   s:['Gesäß'],             eq:'SM', type:'legs'},
  {n:'Beinpresse',               m:'Beine',   s:['Gesäß'],             eq:'MA', type:'legs'},
  {n:'Ausfallschritte',          m:'Beine',   s:['Gesäß'],             eq:'KG', type:'legs'},
  {n:'Ausfallschritte KH',       m:'Beine',   s:['Gesäß'],             eq:'KH', type:'legs'},
  {n:'Bulgarische Kniebeugen',   m:'Beine',   s:['Gesäß'],             eq:'KH', type:'legs'},
  {n:'Rumänisches Kreuzheben',   m:'Beine',   s:['Gesäß','Rücken'],    eq:'LH', type:'legs'},
  {n:'Rumänisches KH Kreuzheben',m:'Beine',   s:['Gesäß'],             eq:'KH', type:'legs'},
  {n:'Beinbeuger',               m:'Beine',   s:[],                     eq:'MA', type:'iso'},
  {n:'Beinstrecker',             m:'Beine',   s:[],                     eq:'MA', type:'iso'},
  {n:'Wadenheben',               m:'Beine',   s:[],                     eq:'KG', type:'iso'},
  {n:'Wadenheben Maschine',      m:'Beine',   s:[],                     eq:'MA', type:'iso'},
  {n:'Beinpresse Wadenheben',    m:'Beine',   s:[],                     eq:'MA', type:'iso'},
  {n:'Step Ups',                 m:'Beine',   s:['Gesäß'],             eq:'KH', type:'legs'},
  {n:'Hip Thrust',               m:'Gesäß',   s:['Beine'],             eq:'LH', type:'legs'},
  {n:'Hip Thrust KH',            m:'Gesäß',   s:['Beine'],             eq:'KH', type:'legs'},
  {n:'Donkey Kicks',             m:'Gesäß',   s:[],                     eq:'KG', type:'iso'},
  {n:'Glute Bridge',             m:'Gesäß',   s:['Beine'],             eq:'KG', type:'legs'},

  // ── CORE ─────────────────────────────────────────────────────────
  {n:'Plank',                    m:'Core',    s:[],                     eq:'KG', type:'core', exType:'time'},
  {n:'Seitstütz',                m:'Core',    s:[],                     eq:'KG', type:'core', exType:'time'},
  {n:'Crunch',                   m:'Core',    s:[],                     eq:'KG', type:'core'},
  {n:'Crunch Maschine',          m:'Core',    s:[],                     eq:'MA', type:'core'},
  {n:'Kabelcrunch',              m:'Core',    s:[],                     eq:'KA', type:'core'},
  {n:'Russian Twist',            m:'Core',    s:[],                     eq:'KG', type:'core'},
  {n:'Beinheben',                m:'Core',    s:[],                     eq:'KG', type:'core'},
  {n:'Hängendes Beinheben',      m:'Core',    s:[],                     eq:'KG', type:'core'},
  {n:'Ab Rollout',               m:'Core',    s:[],                     eq:'KG', type:'core'},
  {n:'Pallof Press',             m:'Core',    s:[],                     eq:'KA', type:'core'},
  {n:'Dragon Flag',              m:'Core',    s:[],                     eq:'KG', type:'core'},
  {n:'Sit Ups',                  m:'Core',    s:[],                     eq:'KG', type:'core'},
  {n:'Mountainclimber',          m:'Core',    s:['Beine'],             eq:'KG', type:'core'},
  {n:'Hollow Body Hold',         m:'Core',    s:[],                     eq:'KG', type:'core', exType:'time'},
  {n:'Wall Sit',                   m:'Beine',   s:[],                     eq:'KG', type:'iso',  exType:'time'},
,
  {n:'Decline Bankdrücken',       m:'Brust',   s:['Trizeps'],            eq:'LH', type:'push'},
  {n:'Decline KH Drücken',        m:'Brust',   s:['Trizeps'],            eq:'KH', type:'push'},
  {n:'Low Cable Fly',             m:'Brust',   s:['Schulter'],           eq:'KA', type:'push'},
  {n:'High Cable Fly',            m:'Brust',   s:['Schulter'],           eq:'KA', type:'push'},
  {n:'Floor Press',               m:'Brust',   s:['Trizeps'],            eq:'LH', type:'push'},
  {n:'Chest Dips',                m:'Brust',   s:['Trizeps','Schulter'], eq:'KG', type:'push'},
  {n:'Svend Press',               m:'Brust',   s:['Schulter'],           eq:'LH', type:'push'},
  {n:'Meadows Row',               m:'Rücken',  s:['Bizeps'],             eq:'LH', type:'pull'},
  {n:'Pendlay Row',               m:'Rücken',  s:['Bizeps'],             eq:'LH', type:'pull'},
  {n:'Chest Supported Row',       m:'Rücken',  s:['Bizeps'],             eq:'MA', type:'pull'},
  {n:'Assisted Klimmzüge',        m:'Rücken',  s:['Bizeps'],             eq:'MA', type:'pull'},
  {n:'Neutral Grip Klimmzüge',    m:'Rücken',  s:['Bizeps'],             eq:'KG', type:'pull'},
  {n:'Wide Grip Klimmzüge',       m:'Rücken',  s:['Bizeps'],             eq:'KG', type:'pull'},
  {n:'Latzug Untergriff',         m:'Rücken',  s:['Bizeps'],             eq:'MA', type:'pull'},
  {n:'Latzug Neutral',            m:'Rücken',  s:['Bizeps'],             eq:'MA', type:'pull'},
  {n:'High Row Maschine',         m:'Rücken',  s:['Bizeps'],             eq:'MA', type:'pull'},
  {n:'Low Row Maschine',          m:'Rücken',  s:['Bizeps'],             eq:'MA', type:'pull'},
  {n:'Shrugs LH',                 m:'Rücken',  s:['Nacken'],             eq:'LH', type:'pull'},
  {n:'Shrugs KH',                 m:'Rücken',  s:['Nacken'],             eq:'KH', type:'pull'},
  {n:'Good Morning',              m:'Rücken',  s:['Gesäß','Beine'],      eq:'LH', type:'hinge'},
  {n:'Back Extension',            m:'Rücken',  s:['Gesäß'],              eq:'KG', type:'hinge'},
  {n:'Kabel Pullover',            m:'Rücken',  s:['Brust'],              eq:'KA', type:'pull'},
  {n:'Reverse Pec Deck',          m:'Schulter',s:['Rücken'],             eq:'MA', type:'pull'},
  {n:'Band Pull Apart',           m:'Schulter',s:['Rücken'],             eq:'KG', type:'pull'},
  {n:'Plate Raise',               m:'Schulter',s:[],                     eq:'KG', type:'push'},
  {n:'Cuban Press',               m:'Schulter',s:['Rücken'],             eq:'KH', type:'push'},
  {n:'Bradford Press',            m:'Schulter',s:['Trizeps'],            eq:'LH', type:'push'},
  {n:'Kabel Seitheben',           m:'Schulter',s:[],                     eq:'KA', type:'push'},
  {n:'Face Pull Kabel',           m:'Schulter',s:['Rücken'],             eq:'KA', type:'pull'},
  {n:'Kabel Curl Einarmig',       m:'Bizeps',  s:[],                     eq:'KA', type:'pull'},
  {n:'Spider Curl',               m:'Bizeps',  s:[],                     eq:'KH', type:'pull'},
  {n:'21s Curl',                  m:'Bizeps',  s:[],                     eq:'LH', type:'pull'},
  {n:'Drag Curl',                 m:'Bizeps',  s:[],                     eq:'LH', type:'pull'},
  {n:'Incline Curl',              m:'Bizeps',  s:[],                     eq:'KH', type:'pull'},
  {n:'Chin Ups',                  m:'Bizeps',  s:['Rücken'],             eq:'KG', type:'pull'},
  {n:'Cross Body Curl',           m:'Bizeps',  s:['Unterarm'],           eq:'KH', type:'pull'},
  {n:'Kabel Pushdown V-Bar',      m:'Trizeps', s:[],                     eq:'KA', type:'push'},
  {n:'Kabel Pushdown Seil',       m:'Trizeps', s:[],                     eq:'KA', type:'push'},
  {n:'Einarmiges Kabel Pushdown', m:'Trizeps', s:[],                     eq:'KA', type:'push'},
  {n:'Reverse Grip Pushdown',     m:'Trizeps', s:[],                     eq:'KA', type:'push'},
  {n:'Diamond Liegestütze',       m:'Trizeps', s:['Brust'],              eq:'KG', type:'push'},
  {n:'JM Press',                  m:'Trizeps', s:['Brust'],              eq:'LH', type:'push'},
  {n:'Sumo Squat KH',             m:'Beine',   s:['Gesäß'],              eq:'KH', type:'squat'},
  {n:'Split Squat',               m:'Beine',   s:['Gesäß'],              eq:'KH', type:'squat'},
  {n:'Reverse Lunges',            m:'Beine',   s:['Gesäß'],              eq:'KH', type:'squat'},
  {n:'Walking Lunges',            m:'Beine',   s:['Gesäß'],              eq:'KH', type:'squat'},
  {n:'Beinpresse einbeinig',      m:'Beine',   s:['Gesäß'],              eq:'MA', type:'squat'},
  {n:'Nordic Curl',               m:'Beine',   s:[],                     eq:'KG', type:'hinge'},
  {n:'Lying Leg Curl',            m:'Beine',   s:[],                     eq:'MA', type:'hinge'},
  {n:'Seated Leg Curl',           m:'Beine',   s:[],                     eq:'MA', type:'hinge'},
  {n:'Stiff Leg Deadlift',        m:'Beine',   s:['Rücken'],             eq:'LH', type:'hinge'},
  {n:'Leg Extension einbeinig',   m:'Beine',   s:[],                     eq:'MA', type:'push'},
  {n:'Adduktor Maschine',         m:'Beine',   s:[],                     eq:'MA', type:'push'},
  {n:'Abduktor Maschine',         m:'Beine',   s:['Gesäß'],              eq:'MA', type:'push'},
  {n:'Sissy Squat',               m:'Beine',   s:[],                     eq:'KG', type:'squat'},
  {n:'Hack Squat Maschine',       m:'Beine',   s:[],                     eq:'MA', type:'squat'},
  {n:'Cable Pull Through',        m:'Beine',   s:['Gesäß'],              eq:'KA', type:'hinge'},
  {n:'Pistol Squat',              m:'Beine',   s:['Gesäß'],              eq:'KG', type:'squat'},
  {n:'Box Jump',                  m:'Beine',   s:['Gesäß'],              eq:'KG', type:'squat'},
  {n:'Hip Thrust LH',             m:'Gesäß',   s:['Beine'],              eq:'LH', type:'hinge'},
  {n:'Cable Kickback',            m:'Gesäß',   s:['Beine'],              eq:'KA', type:'push'},
  {n:'Frog Pump',                 m:'Gesäß',   s:[],                     eq:'KG', type:'hinge'},
  {n:'Single Leg Glute Bridge',   m:'Gesäß',   s:['Beine'],              eq:'KG', type:'hinge'},
  {n:'Romanian Deadlift KH',      m:'Gesäß',   s:['Beine','Rücken'],     eq:'KH', type:'hinge'},
  {n:'Hip Abduction Stehend',     m:'Gesäß',   s:[],                     eq:'KA', type:'push'},
  {n:'Sumo Kreuzheben KH',        m:'Gesäß',   s:['Beine','Rücken'],     eq:'KH', type:'hinge'},
  {n:'45° Back Extension',        m:'Gesäß',   s:['Rücken'],             eq:'KG', type:'hinge'},
  {n:'Clamshells',                m:'Gesäß',   s:[],                     eq:'KG', type:'push'},
  {n:'Handgelenkcurl LH',         m:'Unterarm',s:[],                     eq:'LH', type:'pull'},
  {n:'Handgelenkcurl KH',         m:'Unterarm',s:[],                     eq:'KH', type:'pull'},
  {n:'Reverse Handgelenkcurl',    m:'Unterarm',s:[],                     eq:'LH', type:'pull'},
  {n:'Farmer Walks',              m:'Unterarm',s:['Schulter'],           eq:'KH', type:'carry'},
  {n:'Dead Hang',                 m:'Unterarm',s:['Rücken'],             eq:'KG', type:'carry'},
  {n:'Reverse Crunch',            m:'Core',    s:[],                     eq:'KG', type:'core'},
  {n:'Toes to Bar',               m:'Core',    s:['Rücken'],             eq:'KG', type:'core'},
  {n:'Dead Bug',                  m:'Core',    s:[],                     eq:'KG', type:'core'},
  {n:'Bird Dog',                  m:'Core',    s:['Rücken'],             eq:'KG', type:'core'},
  {n:'Turkish Get Up',            m:'Core',    s:['Schulter'],           eq:'KH', type:'core'},
  {n:'Suitcase Carry',            m:'Core',    s:['Unterarm'],           eq:'KH', type:'carry'},
  {n:'Windshield Wiper',          m:'Core',    s:[],                     eq:'KG', type:'core'},
  {n:'L-Sit',                     m:'Core',    s:['Trizeps'],            eq:'KG', type:'core'},
  {n:'Kneeling Crunch Kabel',     m:'Core',    s:[],                     eq:'KA', type:'core'},
  {n:'Kettlebell Swing',          m:'Gesäß',   s:['Rücken','Beine'],     eq:'KH', type:'hinge'},
  {n:'Kettlebell Press',          m:'Schulter',s:['Core'],               eq:'KH', type:'push'},
  {n:'Landmine Lateral Raise',    m:'Schulter',s:[],                     eq:'LH', type:'push'}
];

// ── Equipment labels ────────────────────────────────────────
const EQ_LABELS = {LH:'Langhantel',KH:'Kurzhantel',KA:'Kabel',MA:'Maschine',KG:'Körpergewicht',SM:'Smith'};
const EQ_KEYS   = Object.keys(EQ_LABELS);

// ── Get similar exercises (same muscle + optional same eq or type) ──
function getSimilarExercises(exName, limit=6){
  const _safeDB = EX_DB.filter(function(x){return x&&x.n;});
  const src = _safeDB.find(x=>x.n===exName);
  if(!src) return _safeDB.filter(x=>x.n!==exName).slice(0,limit);
  return _safeDB
    .filter(x=>x.n!==exName && x.m===src.m)
    .map(x=>({
      ...x,
      score: (x.eq===src.eq?2:0) + (x.type===src.type?1:0)
    }))
    .sort((a,b)=>b.score-a.score)
    .slice(0,limit);
}




// ── PRESET PLANS (Best Practice) ─────────────────────────────────────────────

const MUSCLES = ['Alle',...new Set(EX_DB.map(e=>e.m))];

// ── STATE ─────────────────────────────────────────────────────────────────────
let WKS  = (function(){try{return JSON.parse(localStorage.getItem('tl_wks')||'[]');}catch(e){localStorage.removeItem('tl_wks');return [];}})();
const calToday = () => new Date().toISOString().split('T')[0];
const toYMD = d => {
  const y=d.getFullYear();
  const m=String(d.getMonth()+1).padStart(2,'0');
  const dy=String(d.getDate()).padStart(2,'0');
  return y+'-'+m+'-'+dy;
};
const parseYMD = s => new Date(s+'T12:00:00');

// ════════════════════════════════════════════════════════════
// GYM PROFILE SYSTEM
// ════════════════════════════════════════════════════════════

const GYM_PROFILES = {
  small: {
    id:'small', name:'Kleines Gym', icon:'🏠',
    desc:'Hanteln, Stangen, Grundgeräte',
    eq:['LH','KH','KG']
  },
  standard: {
    id:'standard', name:'Standard Gym', icon:'🏋️',
    desc:'Typisches Fitnessstudio',
    eq:['LH','KH','KA','MA','KG']
  },
  premium: {
    id:'premium', name:'Premium Gym', icon:'⭐',
    desc:'Volle Auswahl aller Geräte',
    eq:['LH','KH','KA','MA','KG','SM']
  },
  custom: {
    id:'custom', name:'Eigenes Gym', icon:'⚙️',
    desc:'Eigene Auswahl',
    eq:['LH','KH','KA','MA','KG','SM'] // overridden by user
  }
};

let GYM_PROFILE = (function(){try{return JSON.parse(localStorage.getItem('tl_gym')||'null');}catch(e){localStorage.removeItem('tl_gym');return null;}})() || {
  profileId: 'standard',
  eq: ['LH','KH','KA','MA','KG']
};
const sgym = () => localStorage.setItem('tl_gym', JSON.stringify(GYM_PROFILE));


// ════════════════════════════════════════════════════════════
// TRAINING PROFILES
// ════════════════════════════════════════════════════════════
const TRAINING_PROFILES = {
  strength: {
    id:'strength', name:'Kraft', icon:'🏋️',
    desc:'Maximalkraft aufbauen',
    tMin:4, tMax:6,
    compoundSets:5, isoSets:3,
    compoundReps:'5', isoReps:'6',
    focus:'compound', restSec:240
  },
  hypertrophy: {
    id:'hypertrophy', name:'Hypertrophie', icon:'💪',
    desc:'Muskelaufbau maximieren',
    tMin:8, tMax:12,
    compoundSets:4, isoSets:3,
    compoundReps:'10', isoReps:'12',
    focus:'mixed', restSec:90
  },
  hybrid: {
    id:'hybrid', name:'Hybrid', icon:'⚡',
    desc:'Kraft & Masse kombiniert',
    tMin:6, tMax:10,
    compoundSets:4, isoSets:3,
    compoundReps:'8', isoReps:'10',
    focus:'mixed', restSec:150
  },
  endurance: {
    id:'endurance', name:'Ausdauer', icon:'🔥',
    desc:'Muskelausdauer & Definition',
    tMin:12, tMax:15,
    compoundSets:3, isoSets:3,
    compoundReps:'15', isoReps:'15',
    focus:'mixed', restSec:60
  }
};

// ════════════════════════════════════════════════════════════
// EXERCISE CLASSIFICATION
// ════════════════════════════════════════════════════════════
const COMPOUND_EXERCISES = new Set([
  'Kniebeuge','Squat','Front Squat','Hack Squat',
  'Kreuzheben','Deadlift','Sumo Deadlift','Romanian Deadlift','RDL',
  'Bankdrücken','Bench Press','Schrägbankdrücken','Incline Bench',
  'Kurzhantel Bankdrücken','Flachbank Kurzhantel',
  'Rudern','Barbell Row','Latzug','Klimmzüge','Pull Up','Chin Up',
  'Schulterdrücken','Overhead Press','OHP','Military Press',
  'Dips','Ausfallschritte','Lunges','Beinpresse','Leg Press',
  'Chest Press Maschine','Seated Row','Cable Row',
  'Stehende Crunches','Hyperextension'
]);

function isCompound(exName){
  const n = exName.toLowerCase();
  for(const c of COMPOUND_EXERCISES){
    if(n.includes(c.toLowerCase())) return true;
  }
  // Heuristic: if name has 2+ words and no "curl/extension/raise/fly" → likely compound
  const isoKeywords = ['curl','extension','fly','raise','kickback','pushdown','pullover','crunch'];
  const hasIso = isoKeywords.some(k=>n.includes(k));
  return !hasIso && exName.split(' ').length >= 2;
}

function getExerciseModifiers(exName){
  const compound = isCompound(exName);
  return {
    compound,
    deloadPct:    compound ? 0.10 : 0.075,
    failBuffer:   compound ? 1 : 0,      // compound: tMin-1 ok, iso: strict
    plateauSessions: compound ? 3 : 2,   // iso plateaus faster
    microStepMax: compound ? 5 : 2.5,    // iso: never jump 5kg
  };
}

