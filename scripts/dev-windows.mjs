// Runs the app from WSL2 with its window on Windows (WebView2).
//
// The app is built for x86_64-pc-windows-msvc with cargo-xwin. The exe is copied to a folder on
// Windows and started through WSL's Windows interop. Its window loads the UI from
// http://localhost:1420, which WSL2 forwards to Windows, and the Vite dev server runs in WSL2.
// Frontend edits hot-reload. After Rust edits, stop and rerun.
//
// One-time setup: npm run setup:windows -- --accept-microsoft-license
// Details: docs/WINDOWS-DEVELOPMENT.md
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, openSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const TARGET = 'x86_64-pc-windows-msvc';
const DEV_URL = 'http://localhost:1420';
const WINDOWS_SYSTEM32 = '/mnt/c/Windows/System32';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// Processes this script started. Only these are stopped on exit.
let vite = null;
let appChild = null;
let appPid = null;
let watcher = null;
let stopping = false;

function cleanup(code) {
  if (stopping) {
    return;
  }
  stopping = true;
  clearInterval(watcher);
  if (appPid !== null) {
    spawnSync(join(WINDOWS_SYSTEM32, 'taskkill.exe'), ['/PID', String(appPid), '/T', '/F'], {
      stdio: 'ignore',
    });
  }
  appChild?.kill();
  if (vite !== null) {
    vite.kill('SIGTERM');
  }
  process.exit(code);
}

function fail(message) {
  console.error(`dev:windows: ${message}`);
  cleanup(1);
}

// Registered first, so Ctrl-C stops whatever this script has started at any stage.
process.on('SIGINT', () => cleanup(130));
process.on('SIGTERM', () => cleanup(143));

function isWsl() {
  try {
    return /microsoft/i.test(readFileSync('/proc/version', 'utf8'));
  } catch {
    return false;
  }
}

function hasCommand(name) {
  return spawnSync('sh', ['-c', `command -v ${name}`], { stdio: 'ignore' }).status === 0;
}

function rustTargetInstalled() {
  const result = spawnSync('rustup', ['target', 'list', '--installed'], { encoding: 'utf8' });
  return result.status === 0 && result.stdout.split('\n').includes(TARGET);
}

function sdkCacheDir() {
  if (process.env.XWIN_CACHE_DIR) {
    return process.env.XWIN_CACHE_DIR;
  }
  return join(process.env.XDG_CACHE_HOME || join(homedir(), '.cache'), 'cargo-xwin', 'xwin');
}

async function devServerUp() {
  try {
    await fetch(DEV_URL, { signal: AbortSignal.timeout(1000) });
    return true;
  } catch {
    return false;
  }
}

// PIDs of running Windows processes with this image name.
function runningPids(imageName) {
  const output = execFileSync(
    join(WINDOWS_SYSTEM32, 'tasklist.exe'),
    ['/FI', `IMAGENAME eq ${imageName}`, '/FO', 'CSV', '/NH'],
    { encoding: 'utf8' },
  );
  return output
    .split(/\r?\n/)
    .map((line) => line.split('","'))
    .filter((columns) => columns.length > 1)
    .map((columns) => Number.parseInt(columns[1], 10))
    .filter(Number.isInteger);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

if (process.platform !== 'linux' || !isWsl()) {
  fail('this script runs inside WSL2. On Windows, use npm run dev.');
}

const crateName = /^name = "([^"]+)"/m.exec(
  readFileSync(join(root, 'src-tauri', 'Cargo.toml'), 'utf8'),
)?.[1];
if (!crateName) {
  fail('could not read the package name from src-tauri/Cargo.toml');
}
const imageName = `${crateName}.exe`;
const builtExe = join(root, 'src-tauri', 'target', TARGET, 'debug', imageName);

const missing = [];
for (const tool of ['cargo-xwin', 'clang-cl', 'lld-link']) {
  if (!hasCommand(tool)) {
    missing.push(tool);
  }
}
if (!rustTargetInstalled()) {
  missing.push(`the ${TARGET} Rust target`);
}
if (!existsSync(join(sdkCacheDir(), 'DONE'))) {
  missing.push('the Microsoft CRT and Windows SDK cache');
}
if (missing.length > 0) {
  fail(`missing ${missing.join(', ')}. Run: npm run setup:windows -- --accept-microsoft-license`);
}

console.log(`dev:windows: building ${crateName} for ${TARGET}`);
const build = spawnSync(
  'cargo',
  ['xwin', 'build', '--locked', '--manifest-path', 'src-tauri/Cargo.toml', '--target', TARGET],
  { cwd: root, env: { ...process.env, XWIN_ARCH: 'x86_64' }, stdio: 'inherit' },
);
if (build.status !== 0) {
  fail('the Windows build failed. See the output above.');
}

if (await devServerUp()) {
  console.log(`dev:windows: using the dev server already running at ${DEV_URL}`);
} else {
  console.log('dev:windows: starting the Vite dev server');
  vite = spawn(join(root, 'node_modules', '.bin', 'vite'), { cwd: root, stdio: 'inherit' });
  vite.on('exit', (code) => {
    if (!stopping) {
      console.error(`dev:windows: the Vite dev server stopped (exit ${code})`);
    }
  });
  for (let waited = 0; !(await devServerUp()); waited += 500) {
    if (waited >= 30000) {
      fail(`the dev server did not start at ${DEV_URL}`);
    }
    await sleep(500);
  }
}

// Copy the exe to the Windows temp folder. Starting it from the WSL side avoids the UNC path.
const windowsTemp = execFileSync(join(WINDOWS_SYSTEM32, 'cmd.exe'), ['/c', 'echo %TEMP%'], {
  cwd: '/mnt/c',
  encoding: 'utf8',
}).trim();
const appDir = join(
  execFileSync('wslpath', ['-u', windowsTemp], { encoding: 'utf8' }).trim(),
  'tauri-template-dev',
);
mkdirSync(appDir, { recursive: true });
try {
  copyFileSync(builtExe, join(appDir, imageName));
} catch (error) {
  fail(
    `could not copy the app to ${appDir} (${error.code}). If it is still running, close its window first.`,
  );
}

const logPath = join(root, 'src-tauri', 'target', 'dev-windows-app.log');
const before = new Set(runningPids(imageName));
appChild = spawn(join(appDir, imageName), [], {
  cwd: appDir,
  stdio: ['ignore', openSync(logPath, 'w'), 'ignore'],
});
appChild.on('error', (error) => fail(`could not start the app: ${error.message}`));

for (let waited = 0; appPid === null; waited += 500) {
  const started = runningPids(imageName).filter((pid) => !before.has(pid));
  if (started.length > 0) {
    appPid = started[0];
  } else if (waited >= 15000) {
    fail(`the app did not appear on Windows. Its output is in ${logPath}`);
  } else {
    await sleep(500);
  }
}

console.log(
  `dev:windows: the app is running on Windows (pid ${appPid}). Close its window or press Ctrl-C to stop.`,
);

watcher = setInterval(() => {
  let pids;
  try {
    pids = runningPids(imageName);
  } catch {
    return; // tasklist can fail briefly. Check again on the next tick.
  }
  if (!pids.includes(appPid)) {
    console.log(
      'dev:windows: the app closed. If Windows showed an error dialog, its text explains why.',
    );
    cleanup(0);
  }
}, 2000);
