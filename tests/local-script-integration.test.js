// Guard the integration points for every local classic script in index.html.
// This complements (not replaces) real-browser and service-worker workflows.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { JSDOM } = require('jsdom');
const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const html = read('index.html');
const document = new JSDOM(html, { url: 'https://crewassist.test/' }).window.document;
const scriptUrls = Array.from(document.querySelectorAll('script[src]'), element => element.getAttribute('src'));
const localUrls = scriptUrls.filter(src => new URL(src, 'https://crewassist.test/').origin === 'https://crewassist.test');
for (const src of localUrls) assert(/^\.\/[a-z0-9-]+-v\d+\.js$/.test(src), `${src}: use an immutable, versioned relative URL`);
const localScripts = localUrls.map(src => src.slice(2));
assert(localScripts.length > 0, 'discover the app’s local scripts');
assert.strictEqual(new Set(localScripts).size, localScripts.length, 'local scripts are not duplicated');
const worker = read('sw.js');
const assetLiteral = worker.match(/const ASSETS\s*=\s*(\[[\s\S]*?\]);/);
assert(assetLiteral, 'find the service worker’s first-party asset list');
const assets = vm.runInNewContext(assetLiteral[1]);
const harness = read('tests/_harness.js');
const harnessLiteral = harness.match(/const localScripts\s*=\s*(\[[\s\S]*?\]);/);
assert(harnessLiteral, 'find the jsdom harness local script list');
const harnessScripts = Array.from(vm.runInNewContext(harnessLiteral[1]));
assert.deepStrictEqual(harnessScripts, localScripts, 'jsdom inlines the same local scripts in document order');
const smokeServer = read('tests/smoke/server.js');
const workerServers = ['tests/smoke/lma-format-offline.js', 'tests/smoke/cache-upgrade.js'].map(read);
for (const script of localScripts) {
    assert(/^[a-z0-9-]+-v\d+\.js$/.test(script), `${script}: use a versioned local URL`);
    assert(fs.statSync(path.join(root, script)).isFile(), `${script}: file exists`);
    assert(assets.includes('./' + script), `${script}: worker precaches it`);
    assert(smokeServer.includes("url === '/" + script + "'"), `${script}: browser smoke server routes it`);
    for (const server of workerServers) assert(server.includes("'/" + script + "'"), `${script}: real-worker fixture allows it`);
    new vm.Script(read(script), { filename: script });
}
console.log(`${localScripts.length} local scripts: integration and syntax checks passed`);
