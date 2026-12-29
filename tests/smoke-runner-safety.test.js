// Verify runner exit status without starting Chromium or depending on timing.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { EventEmitter } = require('events');
const source = fs.readFileSync(path.join(__dirname, 'smoke/run.js'), 'utf8');
function trial(event, ...args) {
    const server = new EventEmitter(), smoke = new EventEmitter();
    let killed = 0, exitCode, calls = 0;
    server.kill = () => { killed++; };
    const context = {
        __dirname: path.join(__dirname, 'smoke'),
        process: { exit: code => { exitCode = code; } },
        console: { log() {}, error() {} },
        require(name) {
            if (name === 'child_process') return { execSync() { throw Error('unexpected extraction'); }, spawn() { return calls++ === 0 ? server : smoke; } };
            if (name === 'fs') return { existsSync: () => true };
            return require(name);
        }
    };
    vm.runInNewContext(source, context, { filename: 'smoke/run.js' });
    smoke.emit(event, ...args);
    assert.strictEqual(killed, 1, 'stop the server after smoke ends');
    return exitCode;
}
assert.strictEqual(trial('exit', 0, null), 0, 'successful smoke succeeds');
assert.strictEqual(trial('exit', 2, null), 2, 'failed smoke preserves its exit code');
assert.strictEqual(trial('exit', null, 'SIGTERM'), 1, 'interrupted smoke fails');
assert.strictEqual(trial('error', new Error('spawn failed')), 1, 'a spawn error fails');
console.log('4 smoke runner exit-status checks passed');
