// Start a fresh browser fixture and require readiness from this exact server.
// Unexpected post-start termination also makes the calling check fail.
const { execFileSync, spawn } = require('child_process');
const path = require('path');

async function startFixtureServer(options = {}) {
    execFileSync(process.execPath, [path.join(__dirname, 'build-app.js')], { stdio: 'inherit' });
    const child = spawn(process.execPath, [path.join(__dirname, 'server.js')], { stdio: ['ignore', 'inherit', 'inherit', 'ipc'], env: { ...process.env, CA_TEST_SMOKE_PORT: String(options.port === undefined ? 8799 : options.port) } });
    let ready = false, stopping = false;
    const originalKill = child.kill.bind(child);
    child.stop = () => new Promise((resolve, reject) => {
        stopping = true;
        if (child.exitCode !== null || child.signalCode !== null) return resolve();
        const timer = setTimeout(() => {
            originalKill('SIGKILL');
            reject(Error('Fixture server did not shut down'));
        }, options.shutdownTimeoutMs === undefined ? 5000 : options.shutdownTimeoutMs);
        child.once('exit', () => { clearTimeout(timer); resolve(); });
        if (!originalKill()) { clearTimeout(timer); reject(Error('Could not stop fixture server')); }
    });
    await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => { stopping = true; originalKill(); reject(Error('Fixture server readiness timed out')); }, 15000);
        child.on('message', message => {
            if (ready || !message || message.type !== 'ready') return;
            ready = true; clearTimeout(timeout); resolve();
        });
        const fail = message => {
            if (stopping) return;
            clearTimeout(timeout);
            if (!ready) reject(Error(message));
            else { console.error(message); process.exitCode = 1; }
        };
        child.on('error', e => fail('Fixture server error: ' + e.message));
        child.on('exit', (code, signal) => fail('Fixture server exited unexpectedly: ' + (signal || code)));
    });
    return child;
}
module.exports = { startFixtureServer };
