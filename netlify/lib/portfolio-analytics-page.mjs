// Private analytics assets served only by the owner-authenticated Edge gateway.
// Kept outside public/ and the Vite portfolio bundle.
export const HTML = `<!doctype html>
<html lang="en" data-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Portfolio analytics · Varun Goel</title><link rel="stylesheet" href="/analytics/app.css"><script defer src="/analytics/app.js"></script></head>
<body><a class="skip" href="#dashboard">Skip to analytics</a>
<header class="header"><a class="home" href="/">← Portfolio</a><div class="header-right"><span class="private">Private workspace</span><button type="button" id="theme" class="quiet" aria-label="Switch theme">Dark</button></div></header>
<main id="dashboard">
<section class="intro"><div><p class="eyebrow">www.vagoel.com</p><h1>Portfolio analytics</h1><p class="muted">Public résumé traffic and real-user performance.</p></div>
<div class="controls"><div class="segment" role="group" aria-label="Time range"><button type="button" data-days="1" aria-pressed="false">24h</button><button type="button" data-days="7" aria-pressed="true">7d</button><button type="button" data-days="30" aria-pressed="false">30d</button></div><button type="button" id="refresh" class="quiet">Refresh</button></div></section>
<div class="status-line"><p id="period" class="muted">Time range · UTC</p><p id="status" role="status" aria-live="polite"></p></div>
<section id="content" aria-busy="true">
<div class="metrics"><div><span>Visits</span><strong id="visits">—</strong><small>Direct or external arrivals</small></div><div><span>Page views</span><strong id="views">—</strong><small>Public HTML page loads</small></div><div><span>Views per visit</span><strong id="ratio">—</strong><small>Aggregate, not a user count</small></div></div>
<section class="panel traffic"><div class="section-head"><div><h2>Traffic over time</h2><p class="muted">Registered visits and page views by UTC interval.</p></div><div class="legend"><span><i class="swatch visits"></i>Visits</span><span><i class="swatch views"></i>Page views</span></div></div>
<div class="chart" id="chart" role="img" aria-label="Traffic chart loading"><div class="skeleton"></div></div>
<details id="series-detail"><summary>View exact values</summary><div class="table-scroll"><table><thead><tr><th scope="col">Period UTC</th><th scope="col">Visits</th><th scope="col">Views</th></tr></thead><tbody id="series"></tbody></table></div></details></section>
<div class="breakdowns">
<section class="panel"><h2>Countries</h2><p class="muted">Where traffic comes from</p><ul class="rank-list" id="countries"></ul></section>
<section class="panel"><h2>Referrers</h2><p class="muted">External sources or direct</p><ul class="rank-list" id="referrers"></ul></section>
<section class="panel"><h2>Public pages</h2><p class="muted">Portfolio paths only</p><ul class="rank-list" id="paths"></ul></section>
<section class="panel"><h2>Devices</h2><p class="muted">How the résumé is viewed</p><ul class="rank-list" id="devices"></ul></section></div>
<section class="panel"><div class="section-head"><div><h2>Core Web Vitals</h2><p class="muted">Share of eligible observations rated Good by Cloudflare. Missing samples are shown as unavailable.</p></div></div><div class="vitals">
<div><span>Largest Contentful Paint</span><strong id="lcp">—</strong><small id="lcp-note">Loading</small></div><div><span>Interaction to Next Paint</span><strong id="inp">—</strong><small id="inp-note">Responsiveness</small></div><div><span>Cumulative Layout Shift</span><strong id="cls">—</strong><small id="cls-note">Visual stability</small></div></div></section>
</section>
<footer><p>Source: Cloudflare Web Analytics (browser measurements, not server requests or unique people). Sampling, opt-outs and blockers can affect counts. UTC periods; top breakdowns are limited to 10. Private research routes and this dashboard are excluded. <a href="https://developers.cloudflare.com/web-analytics/data-metrics/high-level-metrics/" rel="noopener noreferrer">Metric definitions</a>.</p></footer>
</main></body></html>`;

export const CSS = String.raw`
:root{color-scheme:light;--base:#f8f8f6;--ink:#222725;--secondary:#656d67;--line:#e0e3df;--surface:#eeefeb;--hover:#e7eae5;--focus:#456a58;--green:#527b67;--blue:#8a9fb2;--warn:#94712f;--bad:#9c4b47;--radius:10px;--control:40px;--gap:14px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif}
:root[data-theme=dark]{color-scheme:dark;--base:#131722;--ink:#e1e5ed;--secondary:#a5afbf;--line:#303746;--surface:#242a37;--hover:#2d3647;--focus:#a1b9ff;--green:#88ac99;--blue:#90ace4;--warn:#dbc28a;--bad:#e2a29b}
*{box-sizing:border-box}body{margin:0;background:var(--base);color:var(--ink);font-size:14px;line-height:1.5}a{color:inherit;text-decoration:none}a:hover{text-decoration:underline}button{font:inherit;color:inherit;min-height:var(--control);background:transparent;border:0;border-radius:var(--radius);cursor:pointer;padding:8px 12px}button:hover:not(:disabled){background:var(--hover)}button:disabled{opacity:.5;cursor:wait}button:focus-visible,a:focus-visible,summary:focus-visible{outline:2px solid var(--focus);outline-offset:2px}button:active:not(:disabled){background:var(--surface)}.skip{position:absolute;top:0;left:0;transform:translateY(-110%);padding:12px;background:var(--base);z-index:5}.skip:focus{transform:none}.header{display:flex;justify-content:space-between;align-items:center;gap:12px;max-width:1280px;margin:auto;padding:18px clamp(16px,4vw,48px)}.home{font-weight:600}.header-right{display:flex;align-items:center;gap:10px}.private,.muted{color:var(--secondary);font-size:13px}.private{white-space:nowrap}.quiet{font-weight:600;white-space:nowrap}main{max-width:1280px;margin:auto;padding:clamp(18px,4vw,50px) clamp(16px,4vw,48px) 40px}.intro{display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:var(--gap)}h1,h2,p{margin:0}h1{letter-spacing:-.045em;line-height:1.15;font-size:clamp(28px,4vw,44px);font-weight:680}h2{font-size:17px;font-weight:650;letter-spacing:-.025em}.eyebrow{font-size:12px;color:var(--secondary);font-weight:600;margin-bottom:4px}.intro .muted{margin-top:6px}.controls{display:flex;gap:6px;align-items:center;max-width:100%}.segment{display:flex;background:var(--surface);border-radius:var(--radius);padding:3px;gap:2px}.segment button{min-width:48px;min-height:34px;padding:6px 10px;font-weight:600}.segment button[aria-pressed=true]{background:var(--base);color:var(--ink)}.status-line{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:64px;font-size:12px;color:var(--secondary)}#status{text-align:right;max-width:65%;overflow-wrap:anywhere}.metrics,.vitals{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0;border-block:1px solid var(--line);padding-block:16px}.metrics>div,.vitals>div{display:grid;gap:5px;min-width:0;padding:2px 18px}.metrics>div:first-child,.vitals>div:first-child{padding-left:0}.metrics>div+div,.vitals>div+div{border-left:1px solid var(--line)}.metrics span,.vitals span{font-weight:550;color:var(--secondary);font-size:13px}.metrics strong,.vitals strong{font-variant-numeric:tabular-nums;font-size:clamp(26px,3.5vw,38px);line-height:1.15;font-weight:680;letter-spacing:-.045em;overflow-wrap:anywhere}.metrics small,.vitals small{color:var(--secondary);font-size:12px}.panel{padding:24px 0;border-bottom:1px solid var(--line);min-width:0}.section-head{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px}.legend{display:flex;gap:14px;align-items:center;color:var(--secondary);font-size:12px}.legend span{display:flex;align-items:center;gap:5px}.swatch{display:inline-block;width:9px;height:9px;border-radius:2px}.swatch.visits{background:var(--green)}.swatch.views{background:var(--blue)}.chart{position:relative;height:280px;margin:16px 0;overflow:hidden;display:grid;place-items:center;border-bottom:1px solid var(--line)}.chart svg{display:block;width:100%;height:100%}.chart svg text{fill:var(--secondary);font-size:11px;font-variant-numeric:tabular-nums}.chart svg .axis{stroke:var(--line);stroke-width:1}.chart svg .visit{fill:var(--green)}.chart svg .view{fill:var(--blue)}.skeleton{width:100%;height:82%;background:repeating-linear-gradient(to bottom,transparent 0,transparent calc(25% - 1px),var(--line) calc(25% - 1px),var(--line) 25%);opacity:.7}.empty{color:var(--secondary);padding:12px 0;text-align:left;max-width:100%;overflow-wrap:anywhere}.chart .empty{text-align:center}details summary{cursor:pointer;font-weight:600;font-size:13px;padding:6px 0;color:var(--focus)}.table-scroll{overflow:auto;max-height:300px}table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums;font-size:13px}th,td{padding:8px 10px;border-bottom:1px solid var(--line);text-align:right;white-space:nowrap}th:first-child,td:first-child{text-align:left}.breakdowns{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:32px}.rank-list{list-style:none;margin:12px 0 0;padding:0;height:150px;overflow:auto;scrollbar-width:thin}.rank-row{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:8px;padding:10px 0;border-bottom:1px solid var(--line);font-variant-numeric:tabular-nums;align-items:center}.rank-row span:first-child{overflow-wrap:anywhere;font-weight:550}.rank-row span:not(:first-child){color:var(--secondary);font-size:12px;white-space:nowrap}.rank-head{font-size:11px;color:var(--secondary);font-weight:550}.vitals{border:0}.vitals [data-tone=good]{color:var(--green)}.vitals [data-tone=warn]{color:var(--warn)}.vitals [data-tone=poor]{color:var(--bad)}footer{padding-top:20px;font-size:12px;color:var(--secondary);max-width:82ch}footer a{text-decoration:underline;text-underline-offset:2px}
@media(max-width:650px){.header{padding:12px 16px}.metrics,.vitals{grid-template-columns:1fr}.metrics>div,.vitals>div{padding:12px 0!important;grid-template-columns:minmax(0,1fr) auto;align-items:center}.metrics>div+div,.vitals>div+div{border-left:0;border-top:1px solid var(--line)}.metrics small,.vitals small{grid-column:1/-1}.metrics strong,.vitals strong{font-size:28px}.breakdowns{grid-template-columns:1fr}.chart{height:235px}.private{display:none}.panel{padding:20px 0}.rank-list{height:132px}.status-line{min-height:56px}}
main:has(#content[aria-busy=true]) #status::before{content:"";display:inline-block;width:12px;height:12px;margin-right:6px;border:2px solid var(--line);border-top-color:var(--focus);border-radius:50%;vertical-align:-2px}
@media(prefers-reduced-motion:no-preference){button{transition:background-color 120ms ease}main:has(#content[aria-busy=true]) #status::before{animation:turn .9s linear infinite}}
@keyframes turn{to{transform:rotate(360deg)}}
`;

export const JS = String.raw`
'use strict';
const $=id=>document.getElementById(id);
const number=new Intl.NumberFormat('en-GB',{maximumFractionDigits:0});
const decimal=new Intl.NumberFormat('en-GB',{maximumFractionDigits:2});
const axisNumber=new Intl.NumberFormat('en-GB',{notation:'compact',maximumFractionDigits:1});
const format=v=>Number.isFinite(v)?number.format(v):'—';
const day=v=>{const d=new Date(v);return Number.isFinite(+d)?d.toLocaleDateString('en-GB',{day:'2-digit',month:'2-digit',year:'2-digit',timeZone:'UTC'}):'—'};
const periodLabel=(v,hourly)=>{const d=new Date(v);return hourly?d.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',timeZone:'UTC'}):d.toLocaleDateString('en-GB',{day:'2-digit',month:'short',timeZone:'UTC'})};
let theme='light';try{theme=localStorage.getItem('portfolio.analytics.theme')||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')}catch{}
function setTheme(value){theme=value==='dark'?'dark':'light';document.documentElement.dataset.theme=theme;$('theme').textContent=theme==='dark'?'Light':'Dark';$('theme').setAttribute('aria-label','Switch to '+(theme==='dark'?'light':'dark')+' mode');try{localStorage.setItem('portfolio.analytics.theme',theme)}catch{}}
setTheme(theme);$('theme').onclick=()=>setTheme(theme==='dark'?'light':'dark');
let days=7,controller=null,generation=0,last=null;
const ranges=[...document.querySelectorAll('[data-days]')];
for(const b of ranges)b.onclick=()=>{days=Number(b.dataset.days);for(const el of ranges)el.setAttribute('aria-pressed',String(el===b));load()};
$('refresh').onclick=()=>load();
function empty(el,message){el.replaceChildren();const p=document.createElement('p');p.className='empty';p.textContent=message;el.append(p)}
function rowList(id,data){
 const target=$(id);target.replaceChildren();if(!Array.isArray(data)||!data.length){const li=document.createElement('li');li.className='empty';li.textContent='No recorded traffic for this range.';target.append(li);return}
 const head=document.createElement('li');head.className='rank-row rank-head';for(const word of ['Source','Visits','Views']){const span=document.createElement('span');span.textContent=word;head.append(span)}target.append(head);
 for(const r of data){const li=document.createElement('li');li.className='rank-row';for(const word of [r.label,format(r.visits),format(r.pageviews)]){const span=document.createElement('span');span.textContent=word;li.append(span)}target.append(li)}
}
function metric(id,sample){
 const el=$(id),note=$(id+'-note');if(!sample||!Number.isFinite(sample.good)||!Number.isFinite(sample.total)||sample.total<=0){el.textContent='—';el.removeAttribute('data-tone');note.textContent='Not available';return}
 const percent=sample.good/sample.total*100;el.textContent=decimal.format(percent)+'%';el.dataset.tone=percent>=75?'good':percent>=50?'warn':'poor';note.textContent=format(sample.good)+' of '+format(sample.total)+' rated Good';
}
const ns='http://www.w3.org/2000/svg';
function svgEl(name,attrs,text){const el=document.createElementNS(ns,name);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));if(text!==undefined)el.textContent=text;return el}
function chart(data){
 const parent=$('chart'),series=$('series');parent.replaceChildren();series.replaceChildren();
 if(!data||!data.length||data.every(d=>!d.pageviews&&!d.visits)){parent.setAttribute('aria-label','No recorded traffic for this range');empty(parent,'No recorded traffic for this range.');return}
 const W=Math.max(260,parent.clientWidth),H=Math.max(200,parent.clientHeight),left=42,right=12,top=12,bottom=H-30,step=(W-left-right)/data.length;
 const maximum=Math.max(1,...data.flatMap(d=>[d.pageviews,d.visits])),unit=Math.pow(10,Math.floor(Math.log10(maximum/4))),ceiling=Math.max(4,Math.ceil(maximum/(4*unit))*4*unit),scale=v=>bottom-(Number(v)||0)/ceiling*(bottom-top);
 const svg=svgEl('svg',{viewBox:'0 0 '+W+' '+H,'aria-hidden':'true',preserveAspectRatio:'none'});parent.append(svg);parent.setAttribute('aria-label','Visits and page views, '+data.length+' periods. Exact values available below.');
 for(let i=0;i<=4;i++){const v=ceiling*i/4,y=scale(v);svg.append(svgEl('line',{x1:left,y1:y,x2:W-right,y2:y,class:'axis'}),svgEl('text',{x:left-5,y:y+4,'text-anchor':'end'},axisNumber.format(v)))}
 const width=Math.max(1,Math.min(20,step*.32));for(let i=0;i<data.length;i++){const d=data[i],center=left+(i+.5)*step;for(const [val,x,kind] of [[d.visits,center-width,'visit'],[d.pageviews,center+1,'view']]){const y=scale(val);const rect=svgEl('rect',{x,y,width,height:Math.max(0,bottom-y),rx:Math.min(2,width/2),class:kind});rect.append(svgEl('title',{},periodLabel(d.date,days===1)+' · '+kind+' '+format(val)));svg.append(rect)}
 if(i%Math.max(1,Math.ceil(data.length/(W<500?4:7)))===0){svg.append(svgEl('text',{x:center,y:H-7,'text-anchor':'middle'},periodLabel(d.date,days===1)))}
 const tr=document.createElement('tr');for(const [j,value] of [day(d.date)+(days===1?' '+periodLabel(d.date,true):''),format(d.visits),format(d.pageviews)].entries()){const cell=document.createElement(j===0?'th':'td');if(j===0)cell.scope='row';cell.textContent=value;tr.append(cell)}series.append(tr)}
}
const ro=new ResizeObserver(()=>{if(last)chart(last.trend)});ro.observe($('chart'));
function clear(message){last=null;for(const id of ['visits','views','ratio'])$(id).textContent='—';for(const id of ['countries','referrers','paths','devices']){$(id).replaceChildren();const li=document.createElement('li');li.className='empty';li.textContent=message;$(id).append(li)}$('series').replaceChildren();empty($('chart'),message);$('chart').setAttribute('aria-label',message);for(const id of ['lcp','inp','cls'])metric(id,null)}
function render(d){
 last=d;$('visits').textContent=format(d.totals.visits);$('views').textContent=format(d.totals.pageviews);$('ratio').textContent=d.totals.visits>0?decimal.format(d.totals.pageviews/d.totals.visits):'—';
 $('period').textContent=day(d.start)+' – '+day(d.end)+' · UTC';chart(d.trend);for(const id of ['countries','referrers','paths','devices'])rowList(id,d[id]);
 metric('lcp',d.vitals?.lcp);metric('inp',d.vitals?.inp);metric('cls',d.vitals?.cls);
 $('status').textContent=d.totals.pageviews?'Updated just now'+(d.vitals===null?' · Vitals unavailable':''):'No recorded traffic yet';
}
async function load(){
 const token=++generation;controller?.abort();controller=new AbortController();last=null;$('content').setAttribute('aria-busy','true');$('refresh').disabled=true;$('status').textContent='Loading analytics…';clear('Loading…');$('period').textContent='Selected '+(days===1?'24 hours':days+' days')+' · UTC';
 try{const response=await fetch('/analytics/api?days='+days,{credentials:'same-origin',cache:'no-store',signal:controller.signal});
 if(!response.ok){const error=response.status===503?'Analytics is not configured yet.':response.status===401||response.status===403?'Sign in again to view analytics.':'Analytics is temporarily unavailable. Try refreshing.';throw Error(error)}
 const data=await response.json();if(token!==generation)return;if(data.schema!==1||data.days!==days||!data.totals)throw Error('Analytics response is unavailable.');render(data)
 }catch(e){if(token!==generation||e.name==='AbortError')return;clear('Unavailable');$('status').textContent=e.message==='Failed to fetch'?'Analytics is temporarily unavailable.':e.message}
 finally{if(token===generation){$('content').setAttribute('aria-busy','false');$('refresh').disabled=false}}
}
load();
`;
