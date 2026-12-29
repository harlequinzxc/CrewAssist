// Exercise the real standalone fixture server lifecycle, including port collision.
const assert = require('assert');
const { spawn } = require('child_process');
const net = require('net');
const path = require('path');
const root = path.resolve(__dirname, '..');
function child(code) {
    return new Promise((resolve, reject) => {
        const processChild = spawn(process.execPath, ['-e', code], { cwd: root });
        let output = '';
        processChild.stdout.on('data', d => { output += d; });
        processChild.stderr.on('data', d => { output += d; });
        const timer = setTimeout(() => { processChild.kill('SIGKILL'); reject(Error('fixture lifecycle child timed out')); }, 25000);
        processChild.on('error', e => { clearTimeout(timer); reject(e); });
        processChild.on('close', code => { clearTimeout(timer); resolve({ code, output }); });
    });
}
const helper = "const {startFixtureServer}=require('./tests/smoke/fixture-server');";
(async () => {
    const occupied = net.createServer();
    await new Promise((resolve, reject) => { occupied.once('error', reject); occupied.listen(0, '127.0.0.1', resolve); });
    try {
        const conflict = await child(helper + "startFixtureServer({port:" + occupied.address().port + "}).then(s=>s.stop()).catch(e=>{console.error(e);process.exitCode=1});");
        assert.notStrictEqual(conflict.code, 0, 'occupied port fails instead of using another server');
        assert(conflict.output.includes('EADDRINUSE'), conflict.output);
    } finally { await new Promise(resolve => occupied.close(resolve)); }
    const normal = await child(helper + "startFixtureServer({port:0}).then(s=>s.stop()).catch(e=>{console.error(e);process.exitCode=1});");
    assert.strictEqual(normal.code, 0, normal.output);
    const stopped = await child(helper + "startFixtureServer({port:0}).then(s=>{process.kill(s.pid,'SIGKILL');setTimeout(()=>{},250)}).catch(e=>{console.error(e);process.exitCode=1});");
    assert.notStrictEqual(stopped.code, 0, 'unexpected termination after readiness fails the check');
    assert(stopped.output.includes('exited unexpectedly'), stopped.output);
    console.log('3 fixture server lifecycle checks passed');
})().catch(e => { console.error(e); process.exitCode = 1; });
