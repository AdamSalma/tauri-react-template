// Keeps the app version in package.json, src-tauri/Cargo.toml and src-tauri/Cargo.lock in sync.
//
//   node scripts/version.mjs check
//   node scripts/version.mjs set <patch|minor|major|X.Y.Z[-N]>
//
// Uses Node built-ins only, so it runs before any dependency is installed and needs no network.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const packageJsonPath = join(root, 'package.json');
const cargoTomlPath = join(root, 'src-tauri', 'Cargo.toml');
const cargoLockPath = join(root, 'src-tauri', 'Cargo.lock');
const CRATE_NAME = 'tauri-template';
const BUMP_KEYWORDS = ['patch', 'minor', 'major'];
// Prerelease identifiers must be numeric: the MSI bundler rejects values such as 1.2.0-beta.1.
const VERSION_PATTERN = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(-\d+(\.\d+)*)?$/;
const LOCK_ENTRY_PATTERN = new RegExp(
  `\\[\\[package\\]\\]\\nname = "${CRATE_NAME}"\\nversion = "([^"]+)"`,
);

function fail(message) {
  console.error(`version: ${message}`);
  process.exit(1);
}

function readPackageVersion() {
  return JSON.parse(readFileSync(packageJsonPath, 'utf8')).version;
}

/** Finds the `version = "..."` line of the [package] table in Cargo.toml. */
function findCargoPackageVersion(lines) {
  let inPackageTable = false;
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (line.startsWith('[')) {
      inPackageTable = line.trim() === '[package]';
      continue;
    }
    const match = inPackageTable ? /^version = "([^"]+)"\s*$/.exec(line) : null;
    if (match) {
      return { index, version: match[1] };
    }
  }
  return fail(`no version found in the [package] table of ${cargoTomlPath}`);
}

function readCargoVersions() {
  const lines = readFileSync(cargoTomlPath, 'utf8').split('\n');
  const lockMatch = LOCK_ENTRY_PATTERN.exec(readFileSync(cargoLockPath, 'utf8'));
  if (!lockMatch) {
    fail(`no ${CRATE_NAME} entry found in ${cargoLockPath}`);
  }
  return {
    cargoToml: findCargoPackageVersion(lines).version,
    cargoLock: lockMatch[1],
  };
}

function check() {
  const versions = {
    'package.json': readPackageVersion(),
    ...readCargoVersions(),
  };
  const distinct = new Set(Object.values(versions));
  if (distinct.size !== 1) {
    fail(
      `versions differ: ${JSON.stringify(versions)}. ` +
        'Run "npm run version:set -- <version>" to align them.',
    );
  }
  console.log(`version: all files are at ${[...distinct][0]}`);
}

function setVersion(target) {
  if (!BUMP_KEYWORDS.includes(target) && !VERSION_PATTERN.test(target)) {
    fail(
      `"${target}" is not a bump keyword (patch, minor, major) or a numeric version ` +
        'such as 1.2.0 or 1.2.0-1',
    );
  }

  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  execFileSync(npm, ['version', target, '--no-git-tag-version', '--ignore-scripts'], {
    cwd: root,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });

  const version = readPackageVersion();
  if (!VERSION_PATTERN.test(version)) {
    fail(`npm produced "${version}", which is not an allowed version`);
  }

  const cargoLines = readFileSync(cargoTomlPath, 'utf8').split('\n');
  const { index } = findCargoPackageVersion(cargoLines);
  cargoLines[index] = `version = "${version}"`;
  writeFileSync(cargoTomlPath, cargoLines.join('\n'));

  const lock = readFileSync(cargoLockPath, 'utf8');
  if (!LOCK_ENTRY_PATTERN.test(lock)) {
    fail(`no ${CRATE_NAME} entry found in ${cargoLockPath}`);
  }
  writeFileSync(
    cargoLockPath,
    lock.replace(LOCK_ENTRY_PATTERN, `[[package]]\nname = "${CRATE_NAME}"\nversion = "${version}"`),
  );

  check();
}

const [command, argument] = process.argv.slice(2);
if (command === 'check') {
  check();
} else if (command === 'set' && argument) {
  setVersion(argument);
} else {
  console.error('usage: node scripts/version.mjs check | set <patch|minor|major|X.Y.Z[-N]>');
  process.exit(2);
}
