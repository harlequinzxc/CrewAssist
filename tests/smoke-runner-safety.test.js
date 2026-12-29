// Verify runner exit status without starting Chromium or depending on timing.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { EventEmitter } = require('events');
const source = fs.readFileSync(path.join(__dirname, 'smoke/run.js'), 'utf8');
function trial(event, ...args) {
    const server = new EventEmitter(), smoke = new EventEmitter();
    let killed = 0, exitCode, calls = 0, builds = 0;
    server.kill = () => { killed++; };
    const context = {
        __dirname: path.join(__dirname, 'smoke'),
        process: { execPath: process.execPath, exit: code => { exitCode = code; } },
        console: { log() {}, error() {} },
        require(name) {
            if (name === 'child_process') return { execSync() { throw Error('unexpected extraction'); }, execFileSync(executable, args) { builds++; assert.strictEqual(executable, process.execPath); assert(args[0].endsWith('build-app.js')); }, spawn() { assert.strictEqual(builds, 1, 'rebuild before starting child processes'); return calls++ === 0 ? server : smoke; } };
            if (name === 'fs') return { existsSync: () => true };
            return require(name);
        }
    };
    vm.runInNewContext(source, context, { filename: 'smoke/run.js' });
    smoke.emit(event, ...args);
    assert.strictEqual(killed, 1, 'stop the server after smoke ends');
    assert.strictEqual(builds, 1, 'rebuild the app fixture on every run');
    return exitCode;
}
assert.strictEqual(trial('exit', 0, null), 0, 'successful smoke succeeds');
assert.strictEqual(trial('exit', 2, null), 2, 'failed smoke preserves its exit code');
assert.strictEqual(trial('exit', null, 'SIGTERM'), 1, 'interrupted smoke fails');
assert.strictEqual(trial('error', new Error('spawn failed')), 1, 'a spawn error fails');
let spawned = false;
assert.throws(() => vm.runInNewContext(source, {
    __dirname: path.join(__dirname, 'smoke'),
    process: { execPath: process.execPath }, console,
    require(name) {
        if (name === 'child_process') return { execSync() {}, execFileSync() { throw Error('build failed'); }, spawn() { spawned = true; } };
        if (name === 'fs') return { existsSync: () => true };
        return require(name);
    }
}), /build failed/, 'a failed build must stop the run');
assert.strictEqual(spawned, false, 'failed build does not launch browser or server');
console.log('5 smoke runner safety checks passed');
