const { spawnSync } = require('node:child_process');
const path = require('node:path');

// Start Hardhat without inherited provider credentials, dotenv options or Node hooks.
const allowed = new Set([
  'PATH', 'SYSTEMROOT', 'WINDIR', 'COMSPEC', 'PATHEXT',
  'TEMP', 'TMP', 'TMPDIR', 'HOME', 'USERPROFILE', 'LOCALAPPDATA', 'APPDATA',
  'XDG_CACHE_HOME', 'LANG', 'LC_ALL', 'TERM', 'CI',
]);
const env = Object.fromEntries(
  Object.entries(process.env).filter(([name]) => allowed.has(name.toUpperCase()))
);
Object.assign(env, {
  MICROLEND_LOCAL_TESTS: '1',
  HARDHAT_NETWORK: 'hardhat',
  HARDHAT_DISABLE_TELEMETRY_PROMPT: 'true',
  DO_NOT_TRACK: '1',
});

const cwd = path.resolve(__dirname, '..');
const cli = require.resolve('hardhat/internal/cli/cli');
for (const args of [
  ['clean'],
  ['test', '--network', 'hardhat', 'test/MicroLend.test.js'],
]) {
  const result = spawnSync(process.execPath, [cli, ...args], {
    cwd,
    env,
    stdio: 'inherit',
    shell: false,
  });
  if (result.error) {
    console.error(result.error.message);
  }
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}
