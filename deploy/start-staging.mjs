import { writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';

const credential = process.env.STAGING_HTPASSWD ?? '';
const entries = credential.trim().split('\n');
const bcryptEntry = /^[a-zA-Z0-9_.-]{1,48}:\$2[aby]\$(?:0[8-9]|1[0-4])\$[./A-Za-z0-9]{53}$/;
if (!entries.every(entry => bcryptEntry.test(entry))) {
  console.error('STAGING_HTPASSWD must contain valid bcrypt htpasswd entries');
  process.exit(1);
}

writeFileSync('/tmp/academia-staging.htpasswd', entries.join('\n') + '\n', {mode: 0o600});
const env = { ...process.env, REVIEWS_HOST: '127.0.0.1', REVIEWS_PORT: '8090' };
delete env.STAGING_HTPASSWD;
const children = [
  spawn(process.execPath, ['/app/reviews/server.mjs'], { env, stdio: 'inherit' }),
  spawn('nginx', ['-c', '/etc/nginx/staging.conf', '-g', 'daemon off;'], { env, stdio: 'inherit' }),
];
let stopping = false;
function stop(exitCode) {
  if (stopping) return;
  stopping = true;
  process.exitCode = exitCode;
  children[0].kill('SIGTERM');
  children[1].kill('SIGQUIT');
  setTimeout(() => children.forEach(child => child.kill('SIGKILL')), 7000).unref();
}
children.forEach(child => {
  child.on('error', error => { console.error(error.message); stop(1); });
  child.on('exit', () => stop(1));
});
process.on('SIGTERM', () => stop(0));
process.on('SIGINT', () => stop(0));
