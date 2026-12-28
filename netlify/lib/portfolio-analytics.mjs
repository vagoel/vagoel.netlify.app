// Owner-only portfolio analytics. No browser-supplied GraphQL, account/site
// identifiers, arbitrary filters, cross-origin requests, or public cache.
import {HTML,CSS,JS} from './portfolio-analytics-page.mjs';
export const BASE='/analytics';
export const ORIGIN='https://www.vagoel.com';
export const ENDPOINT='https://api.cloudflare.com/client/v4/graphql';
const DAYS=new Set([1,7,30]);
const PUBLIC_PATHS=new Set(['/','/index.html']);
const ASSETS=new Map([[BASE, [HTML,'text/html; charset=utf-8']],[BASE+'/',[HTML,'text/html; charset=utf-8']],[BASE+'/app.css',[CSS,'text/css; charset=utf-8']],[BASE+'/app.js',[JS,'text/javascript; charset=utf-8']]]);
export const SECURITY={
 'Cache-Control':'private, no-store','Netlify-CDN-Cache-Control':'no-store','CDN-Cache-Control':'no-store',
 'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; font-src 'self'; frame-ancestors 'none'; form-action 'none'; object-src 'none'; base-uri 'none'",
 'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','X-Robots-Tag':'noindex, nofollow'
};
const plain=(message,status,extra={})=>new Response(message,{status,headers:{...SECURITY,'Content-Type':'text/plain; charset=utf-8',...extra}});
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{...SECURITY,'Content-Type':'application/json; charset=utf-8'}});
class NotConfigured extends Error {}
export async function gateway(request,{user,ownerEmail,signIn,readAnalytics:read}){
 const url=new URL(request.url),asset=ASSETS.get(url.pathname),api=url.pathname===BASE+'/api';
 if(url.origin!==ORIGIN||(!asset&&!api))return plain('Not found',404);
 if(!(api?request.method==='GET':['GET','HEAD'].includes(request.method)))return plain('Method not allowed',405,{Allow:api?'GET':'GET, HEAD'});
 if((asset&&url.search)||url.username||url.password)return plain('Not found',404);
 if(typeof ownerEmail!=='string'||!ownerEmail.trim())return plain('Dashboard not configured',503);
 if(!user){
  if(asset?.[0]===HTML&&request.method==='GET'){
   const login=await signIn(),headers=new Headers(login.headers);
   for(const [name,value] of Object.entries(SECURITY))headers.set(name,value);
   return new Response(login.body,{status:login.status,headers});
  }
  return plain('Authentication required',401);
 }
 if(typeof user.email!=='string'||user.email.toLowerCase()!==ownerEmail.toLowerCase())return plain('Access denied',403);
 if(asset)return new Response(request.method==='HEAD'?null:asset[0],{headers:{...SECURITY,'Content-Type':asset[1]}});
 const parameters=[...url.searchParams];
 if(parameters.length>1||(parameters.length===1&&(parameters[0][0]!=='days'||!['1','7','30'].includes(parameters[0][1]))))return plain('Invalid date range',400);
 const days=Number(url.searchParams.get('days')||7);
 try{return json(await read(days))}catch(error){
  if(error instanceof NotConfigured)return plain('Analytics not configured',503);
  return plain('Analytics temporarily unavailable',502);
 }
}
const COUNT='count sum { visits }';
const q=(v)=>JSON.stringify(v);
function accountScope(accountId,siteTag,start,end) {
 // The input literals are validated server-only identifiers and ISO dates from
 // a bounded preset. This fixed filter excludes every private dashboard path.
 return {account:'accounts(filter:{accountTag:'+q(accountId)+'})',
 filter:'filter:{siteTag:'+q(siteTag)+',requestHost:"www.vagoel.com",datetime_geq:'+q(start)+',datetime_leq:'+q(end)+',OR:[{requestPath:"/"},{requestPath:"/index.html"}]}'};
}
export function makeQueries(days,accountId,siteTag,start,end){
 if(!DAYS.has(days)||!/^([a-f0-9]{32})$/.test(accountId||'')||!/^([a-f0-9]{32})$/.test(siteTag||'')||[start,end].some(v=>typeof v!=='string'||!Number.isFinite(Date.parse(v))))throw new NotConfigured('Invalid configuration');
 const {account,filter}=accountScope(accountId,siteTag,start,end);
 const dataset='rumPageloadEventsAdaptiveGroups';
 const top=(alias,field)=>alias+':'+dataset+'('+filter+',limit:10,orderBy:[count_DESC]){'+COUNT+' dimensions { '+field+' }}';
 const dateField=days===1?'datetimeHour':'date';
 return {
  traffic:'query PortfolioTraffic { viewer { '+account+' { total:'+dataset+'('+filter+',limit:1){'+COUNT+'} trend:'+dataset+'('+filter+',limit:64){'+COUNT+' dimensions { '+dateField+' }} '+top('countries','countryName')+' '+top('paths','requestPath')+' '+top('referrers','refererHost')+' '+top('devices','deviceType')+' } } }',
  vitals:'query PortfolioVitals { viewer { '+account+' { vitals:rumWebVitalsEventsAdaptiveGroups('+filter+',limit:1){sum { lcpGood lcpTotal inpGood inpTotal clsGood clsTotal }} } } }'
 };
}
async function graph(query,apiToken,fetcher){
 const r=await fetcher(ENDPOINT,{method:'POST',headers:{Authorization:'Bearer '+apiToken,'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({query}),redirect:'error',cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error('Analytics request failed');
 const payload=await r.json();
 if(payload.errors?.length||!Array.isArray(payload.data?.viewer?.accounts)||payload.data.viewer.accounts.length!==1)throw Error('Analytics unavailable');
 return payload.data.viewer.accounts[0];
}
const number=(v)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<0)throw Error('Invalid measurement');return v};
const counts=row=>({pageviews:number(row.count),visits:number(row.sum?.visits)});
const zero=()=>({pageviews:0,visits:0});
function list(rows,key,normalize){
 if(!Array.isArray(rows)||rows.length>10)throw Error('Invalid analytics breakdown');
 return rows.map(row=>{const label=normalize(row.dimensions?.[key]);if(label===null)throw Error('Unexpected analytics dimension');return {label,...counts(row)}});
}
function safeLabel(value){return typeof value==='string'?value.replace(/[\u0000-\u001f\u007f]/g,'').slice(0,100)||'Unknown':'Unknown'}
function safeReferrer(host){if(!host)return 'Direct / unknown';return typeof host==='string'&&/^[a-z0-9.-]{1,253}$/i.test(host)?host.toLowerCase():'Other source'}
function bucket(value,days){const d=Date.parse(value);if(!Number.isFinite(d))throw Error('Invalid period');const size=days===1?3600000:86400000;return Math.floor(d/size)*size}
function dailyTrend(data,days,start,end){
 if(!Array.isArray(data)||data.length>64)throw Error('Invalid analytics trend');
 const first=bucket(start,days),last=bucket(end,days),interval=days===1?3600000:86400000,periods=new Map();
 for(let date=first;date<=last;date+=interval)periods.set(date,zero());
 for(const row of data){const key=bucket(row.dimensions?.[days===1?'datetimeHour':'date'],days);if(!periods.has(key))throw Error('Unexpected period');const v=counts(row);const current=periods.get(key);periods.set(key,{pageviews:current.pageviews+v.pageviews,visits:current.visits+v.visits})}
 return [...periods].map(([date,counts])=>({date:new Date(date).toISOString(),...counts}));
}
function readVitals(data){
 if(!Array.isArray(data?.vitals)||data.vitals.length>1||!data.vitals.length)return null;
 const row=data.vitals[0]?.sum;if(!row)return null;
 const sample=(good,total)=>{try{const g=number(row[good]),t=number(row[total]);return t>0&&g<=t?{good:g,total:t}:null}catch{return null}};
 return {lcp:sample('lcpGood','lcpTotal'),inp:sample('inpGood','inpTotal'),cls:sample('clsGood','clsTotal')};
}
export async function readAnalytics(days,config,fetcher=fetch,now=new Date()){
 const {accountId,siteTag,apiToken}=config||{};
 if(!DAYS.has(days)||typeof apiToken!=='string'||!(/^[a-z0-9_-]{20,256}$/i.test(apiToken)))throw new NotConfigured('Analytics not configured');
 const end=new Date(Math.floor(+now/1000)*1000).toISOString(),start=new Date(Date.parse(end)-days*86400000).toISOString(),queries=makeQueries(days,accountId,siteTag,start,end);
 const [result,vitals]=await Promise.all([graph(queries.traffic,apiToken,fetcher),graph(queries.vitals,apiToken,fetcher).then(readVitals).catch(()=>null)]);
 if(!Array.isArray(result.total)||result.total.length>1)throw Error('Invalid analytics summary');
 return {schema:1,days,start,end,totals:result.total.length?counts(result.total[0]):zero(),
 trend:dailyTrend(result.trend,days,start,end),
 countries:list(result.countries,'countryName',safeLabel),paths:list(result.paths,'requestPath',v=>PUBLIC_PATHS.has(v)?v:null),
 referrers:list(result.referrers,'refererHost',safeReferrer),devices:list(result.devices,'deviceType',safeLabel),vitals};
}
