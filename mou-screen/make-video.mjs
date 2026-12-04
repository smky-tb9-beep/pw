// Records index.html into a seamless looping MP4 for the LED: drives Chrome or Edge over the DevTools protocol,
// renders each frame at an exact time with the page's renderAt(t), and pipes the frames into ffmpeg.
// Usage: node make-video.mjs [hd|4k] [light] [plain] [gpu]   (plain: logos without their names)   (needs Chrome or Edge, and ffmpeg on PATH)
// gpu: Chrome draws on the graphics card and ffmpeg encodes on it too: NVIDIA NVENC, else Intel Quick Sync, else the CPU
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const SIZE = process.argv.includes('4k') ? '4k' : 'hd';
const GPU = process.argv.includes('gpu');
const LIGHT = process.argv.includes('light'); // the white-background variation
const PLAIN = process.argv.includes('plain');
const SCALE = SIZE === '4k' ? 2 : 1;
const FPS = 30, LOOP = 30, START = 10; // 30 s loop, taken after the 10 s mark so the entrance animation has finished
const OUT = join(HERE, `mou-loop-${LIGHT ? 'light-' : ''}${PLAIN ? 'plain-' : ''}${SIZE}.mp4`);
const PORT = 9300 + Math.floor(Math.random() * 500);

const browser = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe']
  .find(existsSync);
if (!browser) throw new Error('Chrome or Edge not found');

// video encoder: in gpu mode the first hardware encoder that actually opens on this machine (a driver can be too old)
const CPU_ENC = ['-c:v', 'libx264', '-preset', 'slow', '-crf', '16'];
const HW_ENC = [['-c:v', 'h264_nvenc', '-preset', 'p7', '-tune', 'hq', '-rc', 'vbr', '-cq', '18', '-b:v', '0'],
                ['-c:v', 'h264_qsv', '-preset', 'veryslow', '-global_quality', '18']];
const works = enc => spawnSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'color=s=1920x1080:d=0.1', '-frames:v', '1', ...enc, '-f', 'null', '-']).status === 0;
const ENC = (GPU && HW_ENC.find(works)) || CPU_ENC;
if (GPU) console.log(`encoder: ${ENC[1]}`);

const profile = mkdtempSync(join(tmpdir(), 'mou-video-'));
const chrome = spawn(browser, ['--headless=new', ...(GPU ? ['--use-angle=d3d11', '--enable-gpu-rasterization', '--ignore-gpu-blocklist'] : ['--disable-gpu']), '--hide-scrollbars', `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${profile}`, '--window-size=1920,1080', 'about:blank'], { stdio: 'ignore' });

try {
  // wait for the DevTools endpoint, then attach to the page
  let page;
  for (let i = 0; i < 100 && !page; i++) {
    try { page = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find(t => t.type === 'page'); }
    catch { await new Promise(r => setTimeout(r, 100)); }
  }
  if (!page) throw new Error('could not connect to the browser');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((ok, fail) => { ws.onopen = ok; ws.onerror = fail; });
  let id = 0; const waiting = new Map();
  ws.onmessage = e => { const m = JSON.parse(e.data); if (waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); } };
  const send = (method, params = {}) => new Promise((ok, fail) => {
    const n = ++id; waiting.set(n, m => m.error ? fail(new Error(`${method}: ${m.error.message}`)) : ok(m.result));
    ws.send(JSON.stringify({ id: n, method, params }));
  });
  const evaluate = async expr => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || expr);
    return r.result.value;
  };

  await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: SCALE, mobile: false });
  await send('Page.enable');
  await send('Page.navigate', { url: pathToFileURL(join(HERE, 'index.html')).href + '?render' + (LIGHT ? '&theme=light' : '') + (PLAIN ? '&logos=plain' : '') });
  for (let i = 0; i < 100 && !(await evaluate("document.readyState === 'complete' && typeof renderAt === 'function'").catch(() => false)); i++)
    await new Promise(r => setTimeout(r, 100));
  await evaluate('document.fonts.ready.then(() => document.images.length && Promise.all([...document.images].map(i => i.decode())))');

  const ffmpeg = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
    ...ENC,
    '-pix_fmt', 'yuv420p', '-profile:v', 'high',
    ...(SCALE === 2 ? ['-level', '5.1'] : ['-level', '4.1']), '-movflags', '+faststart', OUT], { stdio: ['pipe', 'inherit', 'inherit'] });
  const ffDone = new Promise((ok, fail) => ffmpeg.on('close', c => c === 0 ? ok() : fail(new Error(`ffmpeg exited ${c}`))));

  const frames = FPS * LOOP;
  for (let f = 0; f < frames; f++) {
    await evaluate(`renderAt(${START + f / FPS})`);
    const { data } = await send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true });
    if (!ffmpeg.stdin.write(Buffer.from(data, 'base64'))) await new Promise(r => ffmpeg.stdin.once('drain', r));
    if (f % FPS === 0) process.stdout.write(`\r${SIZE}${GPU ? ' (gpu)' : ''}: ${Math.round(f / frames * 100)}%`);
  }
  ffmpeg.stdin.end();
  await ffDone;
  ws.close();
  console.log(`\r${SIZE}: done -> ${OUT}`);
} finally {
  chrome.kill();
  await new Promise(r => setTimeout(r, 500));
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
