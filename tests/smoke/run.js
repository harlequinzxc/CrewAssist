// One-shot runner for the smoke rig: extracts the chromium shared libs the
// sparticuz build needs (brotli-packed al2023.tar.br -> /tmp/chr-libs/lib),
// starts the static server on 8799, runs smoke.js, and tears both down.
const { execSync, execFileSync, spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const libsDir = '/tmp/chr-libs/lib';
if (!fs.existsSync(path.join(libsDir, 'libnspr4.so'))) {
    fs.mkdirSync(libsDir, { recursive: true });
    const br = path.join(__dirname, 'node_modules', '@sparticuz', 'chromium', 'bin', 'al2023.tar.br');
    fs.writeFileSync('/tmp/al2023.tar', zlib.brotliDecompressSync(fs.readFileSync(br)));
    execSync('tar -xf /tmp/al2023.tar -C /tmp/chr-libs');
    console.log('chromium libs extracted to', libsDir);
}

// Always test the current checkout, not a missing or stale ignored app.html.
// A build failure throws before a server or browser can report a false pass.
execFileSync(process.execPath, [path.join(__dirname, 'build-app.js')], { stdio: 'inherit' });

// Wait for THIS server's IPC readiness, rather than accepting an unrelated
// process already listening on the port. A failed or stopped server fails the
// check even if some other server could return a page.
const server = spawn(process.execPath, [path.join(__dirname, 'server.js')], { stdio: ['ignore', 'inherit', 'inherit', 'ipc'], env: { ...process.env, CA_TEST_SMOKE_PORT: '8799' } });
let smoke = null, finished = false;
const timeout = setTimeout(() => finish(1, 'Smoke server did not become ready'), 15000);
function finish(code, message) {
    if (finished) return;
    finished = true;
    clearTimeout(timeout);
    if (message) console.error(message);
    if (smoke && code !== 0) smoke.kill();
    // Wait for the server to release its port before announcing completion.
    // A hung shutdown is a failed check, never a successful one.
    if (server.exitCode !== null || server.signalCode !== null) return process.exit(code);
    const shutdown = setTimeout(() => {
        console.error('Smoke server did not shut down');
        server.kill('SIGKILL');
        process.exit(1);
    }, 5000);
    server.once('exit', () => { clearTimeout(shutdown); process.exit(code); });
    if (!server.kill()) { clearTimeout(shutdown); process.exit(1); }
}
server.on('message', (message) => {
    if (finished || smoke || !message || message.type !== 'ready') return;
    clearTimeout(timeout);
    smoke = spawn(process.execPath, [path.join(__dirname, 'smoke.js')], { stdio: 'inherit' });
    smoke.on('exit', (code, signal) => finish(code === null ? 1 : code, signal ? 'Browser smoke interrupted by ' + signal : null));
    smoke.on('error', (err) => finish(1, 'Could not start browser smoke: ' + err.message));
});
server.on('error', (err) => finish(1, 'Could not start smoke server: ' + err.message));
server.on('exit', (code, signal) => finish(1, 'Smoke server exited unexpectedly' + (signal ? ' (' + signal + ')' : ' (code ' + code + ')')));
