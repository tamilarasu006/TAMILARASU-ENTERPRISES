const { spawn } = require('child_process');
const path = require('path');

const root = path.resolve(__dirname, '..');
const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';

const services = [
  { name: 'SERVER', cwd: path.join(root, 'server'), args: ['start'], color: '\x1b[36m' },
  { name: 'CLIENT', cwd: path.join(root, 'client'), args: ['run', 'dev'], color: '\x1b[32m' },
  { name: 'ADMIN ', cwd: path.join(root, 'admin'), args: ['run', 'dev'], color: '\x1b[35m' },
];

const reset = '\x1b[0m';
const children = [];

console.log('Starting TAMILARASU ENTERPRISES locally...');
console.log('  Backend API : http://localhost:5000');
console.log('  Client App  : http://localhost:3000');
console.log('  Admin & BI  : http://localhost:5173/admin/#/business-intelligence\n');

for (const svc of services) {
  const child = spawn(npmCmd, svc.args, {
    cwd: svc.cwd,
    shell: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  const prefix = `${svc.color}[${svc.name}]${reset} `;
  child.stdout.on('data', (chunk) => {
    for (const line of chunk.toString().split(/\r?\n/)) {
      if (line.length) process.stdout.write(prefix + line + '\n');
    }
  });
  child.stderr.on('data', (chunk) => {
    for (const line of chunk.toString().split(/\r?\n/)) {
      if (line.length) process.stderr.write(prefix + line + '\n');
    }
  });
  child.on('exit', (code) => {
    if (code !== null && code !== 0) {
      console.log(`${prefix}exited with code ${code}`);
    }
  });

  children.push(child);
}

const shutdown = () => {
  for (const child of children) {
    if (!child.killed) {
      if (process.platform === 'win32') {
        spawn('taskkill', ['/pid', String(child.pid), '/f', '/t'], { stdio: 'ignore' });
      } else {
        child.kill('SIGTERM');
      }
    }
  }
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
