// Smoke test: runs the game's script against a stand-in for three.js and drives every mode.
// It catches typos, missing variables and runtime errors. It does NOT render anything.
//   node tools/smoke-test.cjs index.html
const fs = require('fs'), vm = require('vm');
const html = fs.readFileSync(process.argv[2] || 'index.html', 'utf8');
// the game is the longest inline <script> (the PWA build adds a tiny service-worker one)
const code = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).sort((a, b) => b.length - a.length)[0];

const store = new WeakMap();
function P(name) {
  const t = function () {}; store.set(t, new Map());
  return new Proxy(t, {
    get(o, k) {
      const m = store.get(o); if (m.has(k)) return m.get(k);
      if (k === Symbol.toPrimitive) return () => 0;
      if (k === 'length') { const f = () => 0; f[Symbol.toPrimitive] = () => 0; return f; }
      if (k === 'children' || k === 'peers') return [];
      if (k === 'then') return undefined;
      if (k === 'isMesh') return true;
      if (typeof k === 'symbol') return undefined;
      const c = P(name + '.' + String(k)); m.set(k, c); return c;
    },
    set(o, k, v) { store.get(o).set(k, v); return true; },
    apply() { return P(name + '()'); }, construct() { return P(name + 'new'); }, has() { return true; },
  });
}
const els = {}, timers = [];
const doc = { getElementById: id => els[id] || (els[id] = P('el#' + id)), createElement: () => P('el'), body: P('body'), addEventListener() {} };
const ctx = vm.createContext({
  THREE: P('THREE'), document: doc, window: { claude: undefined }, navigator: { xr: undefined },
  performance: { now: () => Date.now() }, innerWidth: 800, innerHeight: 600, devicePixelRatio: 1,
  setInterval: () => 0, setTimeout: f => { timers.push(f); return 0; }, addEventListener() {},
  console, Math, JSON, Array, Object, Uint8Array, Promise, Date, speechSynthesis: undefined, SpeechSynthesisUtterance: function () {}, AudioContext: undefined,
});
let failed = 0; const seen = new Set();
try { vm.runInContext(code, ctx, { filename: 'game.js' }); console.log('load: ok'); }
catch (e) { console.log('LOAD FAILED\n' + e.stack.split('\n').slice(0, 4).join('\n')); process.exit(1); }
const run = (s, label) => {
  try { return vm.runInContext(s, ctx); }
  catch (e) { const key = e.message + (e.stack.split('\n')[1] || ''); if (!seen.has(key)) { seen.add(key); failed++; console.log('ERROR in ' + (label || s.slice(0, 60)) + '\n  ' + e.message + '\n  ' + (e.stack.split('\n')[1] || '').trim().slice(0, 140)); } return 'ERR'; }
};
const frames = (n, dt = 0.02) => { for (let i = 0; i < n; i++) if (run(`update(${dt})`) === 'ERR') break; };
const finishCuts = () => { for (let i = 0; i < 1500 && run('!!cut') === true; i++) if (run('update(.05)') === 'ERR') break; };

for (const xr of [false, true]) {
  const mode = xr ? 'VR' : 'screen';
  run(`renderer.xr.isPresenting=${xr}`);
  for (const dest of ['story', 'hub', 'sand', 'tut', 'raid']) {
    run(`started=false;dest='${dest}';begin()`, `begin ${dest} (${mode})`); frames(30); finishCuts();
  }
  for (const f of [-3, -2, -1, 0, 1, 2, 3, 5, 6, 60]) { run(`spawnFloor(${f})`, `spawnFloor ${f}`); frames(20); }
  run(`spawnFloor(3);enemies.forEach(e=>{e.userData.st='wind';e.userData.t=0});update(.5);update(.5)`, 'enemy attack');
  run('switchChar();switchChar();burst();grab();release();hurt(5);pv("atk")', 'combat helpers');
  run('story=true;spawnFloor(5)', 'boss cutscene'); finishCuts();
  run('enemies.slice().forEach(e=>damage(e,999,null));update(.02)', 'clear floor'); finishCuts();
  // jump, thumbstick movement, grapple (cover, computer, wall), food, vents
  run('(()=>{jumpReq=1;update(.02);stickMode=true;jumpReq=1;update(.02);stickMode=false})()', 'jump');
  run('(()=>{story=false;spawnFloor(3);fireGrapple(null);for(let i=0;i<60;i++)update(.02);summonGrapple(ctls[0]);fireGrapple(ctls[0]);for(let i=0;i<60;i++)update(.02);dropGrapple()})()', 'grapple');
  run('(()=>{const q=props.find(p=>p.pc);if(q){q.pull=1;q.rest=false;for(let i=0;i<30;i++)update(.02);grab();release()}})()', 'computers');
  run('(()=>{addFood("pizza",0,1,0);eat(props[props.length-1]);hitSfx();munch()})()', 'food');
  run('(()=>{story=true;spawnFloor(2);enemies.slice().forEach(e=>damage(e,999,null));if(ventC){ripCover();ventC.t=1}update(.6);update(.6);ventC&&(ventC.open=true);rig.position.set(0,0,-13);update(.02)})()', 'story vent');
  // sandbox: vehicles, spawn gun, wall grapple
  run('(()=>{story=false;spawnFloor(-3);rig.position.set(-9,0,-5);update(.02);vehToggle()})()', 'sandbox enter car');
  run('(()=>{for(let i=0;i<60;i++){keys.w=1;keys.d=i%2;update(.02)}keys.w=0;keys.d=0;vehToggle()})()', 'drive car');
  run('(()=>{drive=veh[2];for(let i=0;i<80;i++){keys.w=1;keys.ArrowDown=i>40?1:0;update(.02)}keys.w=0;keys.ArrowDown=0;drive=null})()', 'fly plane');
  run('(()=>{for(const k of [0,1,2,3]){sgType=k;fireSpawn(null)}cycleSpawn();update(.02);clearEnemies();pcSpawn=true;fireSpawn(null);pcSpawn=false})()', 'spawn gun');
  run('(()=>{fireGrapple(null);for(let i=0;i<80;i++)update(.02);fireGrapple(null);for(let i=0;i<20;i++)update(.02)})()', 'wall grapple');
  // skins, weapons, unlocks, multiplayer
  run('(()=>{pickChar(1);$("sk").onclick();$("wsk").onclick();$("dr").onclick();save.done=1;$("sk").onclick();$("sk").onclick();pickChar(0)})()', 'skins');
  run("(()=>{for(const w of ['sword','axe','hammer','spear','drill','dragon'])setWeapon(w);save.useDrill=1;setWeapon('sword');update(.02);save.useDrill=0;setWeapon('sword')})()", 'weapons');
  run('(()=>{unlockNexus();pickChar(4);update(.02);switchChar();switchChar();for(let i=0;i<5;i++){dropStatue(i,{x:0,z:0});collectStatue(props.find(p=>p.statue!==undefined))}unlockDrill();spawnFloor(-1);for(let i=0;i<5;i++)update(.02)})()', 'statues + drill');
  run(`(()=>{peers=[{isMe:true,peer:'a',sameTab:true,presence:{f:floor,ft:5}},{isMe:false,peer:'b',presence:{f:floor,ft:2,p:[0,1.6,0],a:[0,1,0],b:[0,1,0],q:[0,0,0,1],k:4,sk:1,w:'drill',ws:2,n:'Bob',y:0,E:[[5,0,1,1,3,0],[6,3,2,2,9,1]]}}];net={emit:()=>Promise.resolve(),presence:()=>Promise.resolve()};spawnFloor(3);for(let i=0;i<10;i++)update(.02);syncPeers();syncPeers();
    enemies.slice().forEach(e=>damage(e,1,null));peers[1].presence.E=[[5,0,1,1,3,0]];for(let i=0;i<5;i++)update(.02);
    peers[0].presence.ft=1;peers[1].presence.E=undefined;for(let i=0;i<5;i++)update(.02);onEn({isMe:false,data:{t:'hurt',to:'a',n:5}});onEn({isMe:false,data:{t:'hit',to:'a',id:1,n:2,s:1}});presData();net=null;peers=[]})()`, 'multiplayer');
}
timers.forEach(f => { try { f(); } catch (e) { failed++; console.log('timer error: ' + e.message); } });
console.log(failed ? `\n${failed} problem(s) found` : 'all checks passed');
process.exit(failed ? 1 : 0);
