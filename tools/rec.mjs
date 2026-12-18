// node tools/rec.mjs <url> <dossier sortie>  — filme la démo à ~60 i/s dans le Chrome visible (CDP 9333), iPhone 390x844.
// Sortie : f/*.jpg + list.txt (ffconcat, durées réelles) ; puis ffmpeg -f concat -safe 0 -i list.txt -vf fps=60 ...
import { writeFileSync, mkdirSync } from 'node:fs';
const [url, out] = process.argv.slice(2);
mkdirSync(out + '/f', { recursive: true });
const t = await (await fetch('http://localhost:9333/json/new?about:blank', { method: 'PUT' })).json();
const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pend = new Map(); const frames = []; let rec = false;
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
  if (m.method === 'Page.screencastFrame') {
    if (rec) frames.push({ ts: m.params.metadata.timestamp, data: m.params.data });
    ws.send(JSON.stringify({ id: ++id, method: 'Page.screencastFrameAck', params: { sessionId: m.params.sessionId } }));
  }
};
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ev = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true })).result?.result?.value;
const mouse = (type, x, y) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
const box = async (sel) => JSON.parse(await ev(`JSON.stringify(document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect())`));
const tap = async (sel, hold = 110) => { const b = await box(sel); const x = b.x + b.width / 2, y = b.y + b.height / 2; await mouse('mousePressed', x, y); await sleep(hold); await mouse('mouseReleased', x, y); };
const glide = async (x, y0, y1, ms) => { const n = Math.max(2, Math.round(ms / 16)); for (let k = 1; k <= n; k++) { await mouse('mouseMoved', x, y0 + (y1 - y0) * k / n); await sleep(ms / n); } };

await send('Page.enable');
await send('Page.bringToFront');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Page.navigate', { url });
await sleep(2500);
await send('Page.startScreencast', { format: 'jpeg', quality: 88, everyNthFrame: 1, maxWidth: 780, maxHeight: 1688 });
await sleep(300);
const after = !url.includes('#avant');
rec = true;
await ev(`document.body.classList.remove('enter');void document.body.offsetWidth;document.body.classList.add('enter');1`);
await sleep(1300);
await tap('.truck[data-i="2"]', 140); await sleep(1100);
await tap('#tabs .row:not(.hi) button[data-i="1"]'); await sleep(650);
await tap('#tabs .row:not(.hi) button[data-i="2"]'); await sleep(800);
await tap('#ping'); await sleep(450); await tap('#ping'); await sleep(1300);
if (after) {
  const b = await box('#hold'); const x = b.x + b.width / 2, y = b.y + b.height / 2;
  await mouse('mousePressed', x, y); await sleep(700); await mouse('mouseReleased', x, y); await sleep(500);   // relâché trop tôt : retour rapide
  await mouse('mousePressed', x, y); await sleep(1600); await mouse('mouseReleased', x, y); await sleep(1300); // maintenu : annulé
  const s = await box('#sheet'); const gx = 195, gy = s.y + 14;
  await mouse('mousePressed', gx, gy); await glide(gx, gy, gy + 170, 650); await sleep(150); await mouse('mouseReleased', gx, gy + 170); await sleep(900); // lâché lentement : revient
  await mouse('mousePressed', gx, gy); await glide(gx, gy, gy + 70, 60); await mouse('mouseReleased', gx, gy + 70); await sleep(1200);                 // coup sec : se ferme
} else {
  await tap('#hold'); await sleep(1500);
  await tap('#sh-x'); await sleep(1500);
}
rec = false;
await send('Page.stopScreencast');
frames.forEach((f, i) => writeFileSync(`${out}/f/${String(i).padStart(5, '0')}.jpg`, Buffer.from(f.data, 'base64')));
const dts = frames.slice(1).map((f, i) => f.ts - frames[i].ts);
writeFileSync(out + '/list.txt', 'ffconcat version 1.0\n' + frames.map((f, i) => `file 'f/${String(i).padStart(5, '0')}.jpg'\nduration ${(dts[i] ?? 0.016).toFixed(4)}`).join('\n'));
console.log('frames', frames.length, 'fps', (frames.length / (frames.at(-1).ts - frames[0].ts)).toFixed(1), 'durée', (frames.at(-1).ts - frames[0].ts).toFixed(1));
await fetch('http://localhost:9333/json/close/' + t.id);
ws.close();
