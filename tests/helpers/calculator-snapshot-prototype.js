// TEST-ONLY prototype, not an app interface. Controlled fixtures explicitly
// synchronize the stored profile, clock and rate state before using it.
const attrs=['data-dep-airport','data-arr-airport','data-dep-hm','data-arr-hm','data-arr-ymd'];
const copy=x=>JSON.parse(JSON.stringify(x));
function capture(w,id,mode){
 const d=w.document, el=s=>d.getElementById(id+s), read=s=>{const x=el(s);return x?x.value:null}, tick=s=>{const x=el(s);return x?x.checked:null};
 const root=el('-btn-calc').closest('[data-calc-card]');
 const sectors=Array.from(root.querySelectorAll('[data-ifa-sector]'),node=>{
  const i=node.getAttribute('data-ifa-sector');
  return {index:i,flight:read('-ifa-fn'+i),date:read('-ifa-d'+i),duration:read('-ifa-t'+i),directUs:tick('-ifa-us'+i),paxing:tick('-ifa-px'+i),attributes:Object.fromEntries(attrs.map(a=>[a,node.getAttribute(a)]))};
 });
 const stations=Array.from(el('-lma-sectors').querySelectorAll('.ui-input.uppercase'),node=>{
  const match=node.id.match(/-lma-iata(\d+)$/);if(!match)throw Error('Unexpected station ID');const i=match[1];
  return {index:i,iata:node.value,arrivalDate:read('-lma-a'+i),arrivalTime:read('-lma-at'+i),departureDate:read('-lma-d'+i),departureTime:read('-lma-dt'+i),shuttle:tick('-lma-sh'+i)};
 });
 return {version:1,mode,type:read('-flight-type'),sectorCount:read('-sector-count'),sectors,stations,dutyEnd:root.getAttribute('data-duty-end'),profile:JSON.parse(w.localStorage.getItem('crewAssist.profile')||'null'),timeline:copy(w.RATES_TIMELINE),engine:copy(w.snapshotEngineRates()),clock:w.Date.now(),timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone};
}
function restore(w,id,s){
 const d=w.document,el=x=>d.getElementById(id+x);
 if(s.profile===null)w.localStorage.removeItem('crewAssist.profile');else w.localStorage.setItem('crewAssist.profile',JSON.stringify(s.profile));w.initData();
 w.RATES_TIMELINE=copy(s.timeline);w.restoreEngineRates(copy(s.engine));
 const change=(suffix,value)=>{const x=el(suffix);if(!x)throw Error('Missing '+suffix);x.value=value;x.dispatchEvent(new w.Event('change',{bubbles:true}));};
 change('-flight-type',s.type);change('-sector-count',s.sectorCount);
 while(el('-lma-sectors').querySelectorAll('.ui-input.uppercase').length<s.stations.length)el('-btn-add-lma').click();
 const put=(suffix,value)=>{const x=el(suffix);if(value===null){if(x)throw Error('Expected absent '+suffix);return;}if(!x)throw Error('Missing '+suffix);x.value=value;};
 const check=(suffix,value)=>{const x=el(suffix);if(value===null){if(x)throw Error('Expected absent '+suffix);return;}if(!x)throw Error('Missing '+suffix);x.checked=value;};
 for(const sector of s.sectors){const i=sector.index;put('-ifa-fn'+i,sector.flight);put('-ifa-d'+i,sector.date);put('-ifa-t'+i,sector.duration);check('-ifa-us'+i,sector.directUs);check('-ifa-px'+i,sector.paxing);const node=el('-ifa-sectors').querySelector('[data-ifa-sector="'+i+'"]');for(const [a,v] of Object.entries(sector.attributes)){if(v===null)node.removeAttribute(a);else node.setAttribute(a,v);}}
 for(const station of s.stations){const i=station.index;put('-lma-iata'+i,station.iata);put('-lma-a'+i,station.arrivalDate);put('-lma-at'+i,station.arrivalTime);put('-lma-d'+i,station.departureDate);put('-lma-dt'+i,station.departureTime);check('-lma-sh'+i,station.shuttle);}
 const root=el('-btn-calc').closest('[data-calc-card]');if(s.dutyEnd===null)root.removeAttribute('data-duty-end');else root.setAttribute('data-duty-end',s.dutyEnd);
}
module.exports={capture,restore};
