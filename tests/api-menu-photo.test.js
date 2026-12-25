// Constrained same-origin transport for official IFE images; no live SQ dependency.
const fs=require('fs'),path=require('path'),{R}=require('./_harness');
const src=fs.readFileSync(path.resolve(__dirname,'../api/menu-photo.js'),'utf8');
const mockRes=()=>{const r={statusCode:0,headers:{},body:null,status(n){this.statusCode=n;return this},json(x){this.body=x;return this},send(x){this.body=x;return this},setHeader(k,v){this.headers[k.toLowerCase()]=v}};return r};
(async()=>{const handler=(await import('data:text/javascript,'+encodeURIComponent(src))).default;const real=global.fetch;let calls=[];
 try {
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==','base64');
  global.fetch=async(u,o)=>{calls.push({u,o});return new Response(png,{status:200,headers:{'content-type':'image/png'}})};
  const path='/fabs/IFE/INFM/JCL/HIGH/DH021259_JCL.png';
  let r=await handler({method:'GET',query:{path}},mockRes());R.eq(r.statusCode,200,'valid official image succeeds');R.eq(r.headers['content-type'],'image/png','returns PNG type');R.eq(r.headers['x-content-type-options'],'nosniff','prevents content sniffing');R.eq(calls[0].u,'https://inflightmenu.singaporeair.com'+path,'fixed official host only');R.eq(calls[0].o.redirect,'manual','redirects are never followed');R.ok(calls[0].o.headers.Accept.includes('image/png') && calls[0].o.headers['User-Agent'].startsWith('Mozilla/5.0'),'official image request uses standard browser-compatible headers');
  for(const p of ['https://evil.example/a','//evil/a','/fabs/IFE/INFM/JCL/HIGH/DH021259_FCL.png','/fabs/IFE/INFM/JCL/HIGH/../../test.png','/fabs/IFE/INFM/JCL/HIGH/DH021259_JCL.svg']){r=await handler({method:'GET',query:{path:p}},mockRes());R.eq(r.statusCode,400,'rejects invalid path '+p)}
  r=await handler({method:'POST',query:{path}},mockRes());R.eq(r.statusCode,405,'GET only');R.eq(calls.length,1,'invalid requests never reach upstream');
  global.fetch=async()=>new Response('blocked',{status:403});r=await handler({method:'GET',query:{path}},mockRes());R.eq(r.statusCode,502,'upstream rejection is reported as a fetch failure, not a missing photo');R.eq(r.headers['x-menu-photo-result'],'upstream-http-403','diagnostic reports upstream status without photo information');R.eq(r.headers['cache-control'],'no-store','error diagnostic is not cached');
  global.fetch=async()=>new Response('<html>missing</html>',{status:200,headers:{'content-type':'text/html'}});r=await handler({method:'GET',query:{path}},mockRes());R.eq(r.statusCode,404,'SQ HTML fallback is not a photo');R.eq(r.headers['x-menu-photo-result'],'upstream-not-png','diagnostic distinguishes non-PNG response');R.eq(r.headers['x-menu-photo-detail'],'mime-html','non-PNG header reports only a MIME category');
  global.fetch=async()=>new Response('secret',{status:200,headers:{'content-type':'application/private-flight-info'}});r=await handler({method:'GET',query:{path}},mockRes());R.eq(r.headers['x-menu-photo-detail'],'mime-other','unknown MIME is not copied into diagnostic');
  global.fetch=async()=>new Response('not PNG',{status:200,headers:{'content-type':'image/png'}});r=await handler({method:'GET',query:{path}},mockRes());R.eq(r.statusCode,404,'invalid image signature rejected');R.eq(r.headers['x-menu-photo-detail'],'other-under-24b','short invalid data gets safe category and size');
  for (const [body,detail] of [
   [Buffer.alloc(0),'empty-empty'],
   [Buffer.from([137,80,78]),'png-prefix-under-24b'],
   [Buffer.from([137,80,78,71,13,10,26,10]),'png-header-under-24b'],
   [Buffer.concat([Buffer.from([255,216,255]),Buffer.alloc(40)]),'jpeg-under-1k'],
   [Buffer.from('RIFF1234WEBPabcdefghijklmnop'),'webp-under-1k'],
   [Buffer.from('GIF89aabcdefghijklmnopqrstuv'),'gif-under-1k'],
   [Buffer.concat([Buffer.from([31,139]),Buffer.alloc(40)]),'gzip-under-1k'],
   [Buffer.from('<html>private example text</html>'),'markup-under-1k'],
   [Buffer.alloc(1024,1),'other-under-64k'],
   [Buffer.alloc(65536,1),'other-under-1m'],
   [Buffer.alloc(1048576,1),'other-at-least-1m']
  ]) {
   global.fetch=async()=>new Response(body,{status:200,headers:{'content-type':'image/png'}});
   r=await handler({method:'GET',query:{path}},mockRes());
   R.eq(r.statusCode,404,'unrecognised PNG still rejected');R.eq(r.headers['x-menu-photo-detail'],detail,'safe format and size classification '+detail);
  }
  global.fetch=async()=>new Response(png,{status:200,headers:{'content-type':'image/png','content-length':String(5*1024*1024)}});r=await handler({method:'GET',query:{path}},mockRes());R.eq(r.statusCode,413,'oversized response rejected');
  const huge=Buffer.from(png);huge.writeUInt32BE(100000,16);huge.writeUInt32BE(100000,20);
  global.fetch=async()=>new Response(huge,{status:200,headers:{'content-type':'image/png'}});r=await handler({method:'GET',query:{path}},mockRes());R.eq(r.statusCode,413,'huge decoded dimensions rejected before browser decoding');
  global.fetch=async()=>{throw new Error('offline')};r=await handler({method:'GET',query:{path}},mockRes());R.eq(r.statusCode,502,'network failure returns unavailable');R.eq(r.headers['x-menu-photo-result'],'upstream-network-error','network reason carries no upstream error text');
 }finally{global.fetch=real}process.exit(R.done()?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
