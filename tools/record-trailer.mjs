// Records real gameplay footage of The Knights Of Light: Power Rush into an MP4 (on-screen mode).
//
// Setup (once):   npm i playwright   &&   npx playwright install chromium     (ffmpeg must be installed)
// Run:            node record-trailer.mjs ./index.html trailer-music.wav
//                 (index.html = the game page from power-rush-pwa.zip; the music file is optional)
// Output:         trailer-gameplay.mp4   (software rendering can take 10-30 minutes; set FPS=20 for a faster draft)
//
// It drives the game's own code: an autopilot walks, fights, grapples a computer, rips a vent cover and crawls in.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const file = path.resolve(process.argv[2] || 'index.html');
const music = process.argv[3];
const W = 1280, H = 720, FPS = Number(process.env.FPS || 30);

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
page.on('pageerror', e => console.log('page error:', e.message));
await page.goto(pathToFileURL(file).href);
await page.waitForFunction(() => typeof begin === 'function' && typeof THREE !== 'undefined', null, { timeout: 60000 });
await page.evaluate(() => renderer.setAnimationLoop(null)); // we step the game ourselves, one frame at a time

const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
  ...(music ? ['-i', music] : []), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', ...(music ? ['-c:a', 'aac', '-shortest'] : []), 'trailer-gameplay.mp4'], { stdio: ['pipe', 'inherit', 'inherit'] });

async function shot() {
  const buf = await page.screenshot({ type: 'jpeg', quality: 92 });
  if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
}
// Plays `sec` seconds. setup runs once; ap runs every frame with t (seconds) and i (frame number).
async function run(sec, setup, ap = '') {
  if (setup) await page.evaluate(`(()=>{${setup}})()`);
  const n = Math.round(sec * FPS);
  for (let i = 0; i < n; i++) {
    await page.evaluate(`(()=>{const t=${i / FPS},i=${i};${ap};update(1/${FPS});renderer.render(scene,camera)})()`);
    await shot();
  }
}
const card = (title, sub) => page.evaluate(([t, s]) => {
  let d = document.getElementById('__card');
  if (!d) { d = document.createElement('div'); d.id = '__card'; d.style.cssText = 'position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:rgba(0,0,0,.5);color:#fff;font:900 70px system-ui;text-align:center;text-shadow:0 4px 0 #7a3a00;z-index:9'; document.body.appendChild(d); }
  d.innerHTML = t ? `<div style="color:#ffc400">${t}</div><div style="font-size:34px;margin-top:14px">${s || ''}</div>` : '';
  d.style.display = t ? 'flex' : 'none';
}, [title, sub]);

const clear = 'enemies.slice().forEach(e=>scene.remove(e));enemies.length=0;';
// Combat autopilot: face the nearest enemy, walk up, slash, stay alive
const FIGHT = `const e=enemies.slice().sort((a,b)=>Math.hypot(a.position.x-rig.position.x,a.position.z-rig.position.z)-Math.hypot(b.position.x-rig.position.x,b.position.z-rig.position.z))[0];hp=Math.max(hp,40);
if(!e){keys.w=0}else{camera.getWorldPosition(hd);const dx=e.position.x-hd.x,dz=e.position.z-hd.z,L=Math.hypot(dx,dz),yaw=Math.atan2(-dx,-dz),d=((yaw-rig.rotation.y+Math.PI*3)%(Math.PI*2))-Math.PI;rig.rotation.y+=d*.25;camera.rotation.x=-.1;keys.w=L>2?1:0;if(L<2.6&&i%12===0)swing=.25;if(i%45===20)jumpReq=1}`;

// 1. Knights HQ: the TV and food tables
await card('THE KNIGHTS OF LIGHT', 'POWER RUSH');
await run(2, "dest='hub';begin();rig.rotation.y=0;camera.rotation.x=.1");
await card('');
await run(5, '', "keys.w=t<3?1:0;const g=Math.atan2(-(6.5-rig.position.x),-(-11.7-rig.position.z));rig.rotation.y+=(((g-rig.rotation.y+Math.PI*3)%(Math.PI*2))-Math.PI)*.04;camera.rotation.x=.12");
// 2. Combat on floor 3
await run(10, "keys.w=0;story=false;spawnFloor(3)", FIGHT);
// 3. The city outside the tower windows, cars driving past
await run(4, `${clear}rig.position.set(9,0,0);rig.rotation.y=-Math.PI/2;camera.rotation.x=-.2;keys.w=0`, 'rig.rotation.y+=.004');
// 4. Grapple a computer and throw it at a criminal
await run(7, `spawnFloor(4);${clear}const pcp=props.find(p=>p.pc&&p.rest);if(pcp){const p0=pcp.m.position;rig.position.set(p0.x,0,p0.z+6);rig.rotation.y=0;camera.rotation.x=-.11;const th=mkEnemy(4,0,0,'thug');th.position.set(p0.x,0,p0.z-6);th.userData.pas=true}keys.w=0`,
  "if(i===12)fireGrapple(null);if(i===70){camera.getWorldDirection(v1);tvv.copy(v1).multiplyScalar(9).add(new V(0,2,0));release()}");
// 5. Story: clear the floor, rip the vent cover with the grapple, crawl in
await run(8, `story=true;spawnFloor(2);${clear}rig.position.set(0,0,-8);rig.rotation.y=0;camera.rotation.x=-.12;keys.w=0`,
  "hp=Math.max(hp,40);if(i===20)fireGrapple(null);keys.w=(floor===-2||(ventC&&ventC.open))?1:0");
// 6. Boss cutscene
await run(0.2, 'keys.w=0;story=true;spawnFloor(5)');
await page.waitForTimeout(150);
await run(7, '');
// 7. End card
await card('POWER RUSH', 'Story: 60 floors · Multiplayer · Meta Quest 3 &amp; 3S');
await run(3, '');

ff.stdin.end();
await new Promise(r => ff.on('close', r));
await browser.close();
console.log('Wrote trailer-gameplay.mp4');
