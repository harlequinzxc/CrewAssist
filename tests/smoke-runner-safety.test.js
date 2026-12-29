// Exercise runner lifecycle without starting Chromium or depending on timing.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { EventEmitter } = require('events');
const source = fs.readFileSync(path.join(__dirname, 'smoke/run.js'), 'utf8');
function setup(buildFails = false) {
    const server = new EventEmitter(), smoke = new EventEmitter();
    let serverKilled = 0, smokeKilled = 0, exitCode, calls = 0, builds = 0, timeoutFn, timeoutCleared = false;
    server.exitCode = null; server.signalCode = null;
    server.kill = () => { serverKilled++; return true; };
    smoke.kill = () => { smokeKilled++; };
    const context = {
        __dirname: path.join(__dirname, 'smoke'),
        process: { execPath: process.execPath, exit: code => { exitCode = code; } },
        setTimeout(fn) { timeoutFn = fn; return 123; },
        clearTimeout() { timeoutCleared = true; },
        console: { log() {}, error() {} },
        require(name) {
            if (name === 'child_process') return {
                execSync() { throw Error('unexpected extraction'); },
                execFileSync(executable, args) { builds++; assert.strictEqual(executable, process.execPath); assert(args[0].endsWith('build-app.js')); if (buildFails) throw Error('build failed'); },
                spawn(executable, args, opts) { assert.strictEqual(builds, 1, 'rebuild before children'); assert.strictEqual(executable, process.execPath); if (calls++ === 0) { assert(opts.stdio.includes('ipc')); assert.strictEqual(opts.env.CA_TEST_SMOKE_PORT, '8799'); return server; } return smoke; }
            };
            if (name === 'fs') return { existsSync: () => true };
            return require(name);
        }
    };
    function start() { vm.runInNewContext(source, context, { filename: 'smoke/run.js' }); }
    return { server, smoke, start, timeout: () => timeoutFn(), state: () => ({ serverKilled, smokeKilled, exitCode, calls, builds, timeoutCleared }) };
}
for (const [event, args, expected] of [
    ['exit', [0, null], 0], ['exit', [2, null], 2],
    ['exit', [null, 'SIGTERM'], 1], ['error', [new Error('spawn failed')], 1]
]) {
    const rig = setup(); rig.start();
    assert.strictEqual(rig.state().calls, 1, 'browser waits for this server to become ready');
    rig.server.emit('message', {type:'ready'});
    assert.strictEqual(rig.state().calls, 2, 'ready server starts browser');
    rig.smoke.emit(event, ...args);
    assert.strictEqual(rig.state().exitCode, undefined, 'wait for server shutdown before completing');
    rig.server.signalCode = 'SIGTERM'; rig.server.emit('exit', null, 'SIGTERM');
    assert.strictEqual(rig.state().exitCode, expected);
    assert.strictEqual(rig.state().serverKilled, 1);
    assert(rig.state().timeoutCleared);
}
for (const event of ['exit', 'error', 'timeout']) {
    const rig = setup(); rig.start();
    if (event === 'exit') { rig.server.exitCode = 1; rig.server.emit('exit', 1, null); }
    else if (event === 'error') rig.server.emit('error', new Error('port unavailable'));
    else rig.timeout();
    if (event !== 'exit') { rig.server.signalCode = 'SIGTERM'; rig.server.emit('exit', null, 'SIGTERM'); }
    assert.strictEqual(rig.state().exitCode, 1, `${event} before readiness fails`);
    assert.strictEqual(rig.state().calls, 1, `${event} cannot start the browser`);
}
{
    const rig = setup(); rig.start(); rig.server.emit('message', {type:'ready'});
    rig.server.exitCode = 1; rig.server.emit('exit', 1, null);
    assert.strictEqual(rig.state().exitCode, 1, 'server failure during smoke fails');
    assert.strictEqual(rig.state().smokeKilled, 1, 'server failure stops browser');
    rig.smoke.emit('exit', 0, null);
    assert.strictEqual(rig.state().exitCode, 1, 'later child exit cannot turn failure into success');
}
{
    const rig = setup(); rig.start(); rig.server.emit('message', {type:'ready'});
    rig.smoke.emit('exit', 0, null);
    rig.timeout();
    assert.strictEqual(rig.state().exitCode, 1, 'hung shutdown cannot pass');
    assert.strictEqual(rig.state().serverKilled, 2, 'hung shutdown escalates termination');
}
{
    const rig = setup(); rig.start(); rig.server.emit('message', {type:'ready'});
    rig.server.kill = () => false;
    rig.smoke.emit('exit', 0, null);
    assert.strictEqual(rig.state().exitCode, 1, 'failed server termination cannot pass');
}
{
    const rig = setup(true);
    assert.throws(() => rig.start(), /build failed/);
    assert.strictEqual(rig.state().calls, 0, 'failed build does not launch a child');
}
console.log('11 smoke runner safety scenarios passed');
