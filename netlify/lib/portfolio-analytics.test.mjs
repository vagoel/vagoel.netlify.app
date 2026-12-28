import test from 'node:test';
import assert from 'node:assert/strict';
import {redirectToSignIn} from '@netlify/access';
import {BASE,ORIGIN,ENDPOINT,gateway,readAnalytics,makeQueries} from './portfolio-analytics.mjs';
import {HTML,JS,CSS} from './portfolio-analytics-page.mjs';

const owner='owner@example.test',config={accountId:'a'.repeat(32),siteTag:'b'.repeat(32),apiToken:'fixture_private_token_only'};
const now=new Date('2026-12-28T16:30:00Z');
const req=(path,options)=>new Request(ORIGIN+path,options);
const opts={user:{email:owner},ownerEmail:owner,signIn:()=>redirectToSignIn({redirectPath:BASE}),readAnalytics:async days=>({schema:1,days})};
const body=account=>new Response(JSON.stringify({data:{viewer:{accounts:[account]}}}),{headers:{'Content-Type':'application/json'}});
const row=(count,visits,dimensions={})=>({count,sum:{visits},dimensions});
const fixture={
 total:[row(24,15)],trend:[row(9,5,{date:'2026-12-24'}),row(15,10,{date:'2026-12-28'})],
 countries:[row(12,7,{countryName:'United Arab Emirates'})],paths:[row(24,15,{requestPath:'/'})],
 referrers:[row(9,5,{refererHost:''}),row(15,10,{refererHost:'example.com'})],devices:[row(24,15,{deviceType:'desktop'})]
};
test('strict owner-only page, assets and API; login handshake; no cache or public aliases',async()=>{
 let reads=0;const o={...opts,readAnalytics:async days=>{reads++;return {schema:1,days}}};
 const anonymous={...o,user:undefined};const login=await gateway(req(BASE),anonymous);
 assert.equal(login.status,401);assert.equal(login.headers.get('x-nf-sign-in'),BASE);assert.match(login.headers.get('cache-control'),/no-store/);
 for(const p of ['/analytics/app.css','/analytics/app.js','/analytics/api?days=7']){
  assert.equal((await gateway(req(p),anonymous)).status,401);
  assert.equal((await gateway(req(p),{...o,user:{email:'someone@example.test'}})).status,403);
 }
 assert.equal((await gateway(req(BASE),{...o,ownerEmail:undefined})).status,503);
 for(const url of ['https://vagoel.com/analytics','https://vagoel.netlify.app/analytics','https://www.vagoel.com.attacker.test/analytics','http://www.vagoel.com/analytics','https://www.vagoel.com:444/analytics','https://www.vagoel.com/.netlify/functions/portfolio-analytics'])assert.equal((await gateway(new Request(url),o)).status,404);
 for(const p of ['/','/analytics-other','/analytics/private.json','/analytics/api/','/analytics/app.js?x=1','/dubai/realEstate/txns','/abudhabi/realEstate/txns'])assert.equal((await gateway(req(p),o)).status,404,p);
 assert.equal(reads,0);
 for(const p of [BASE,BASE+'/','/analytics/app.css','/analytics/app.js']){const response=await gateway(req(p),o);assert.equal(response.status,200);assert.match(response.headers.get('cache-control'),/no-store/);assert.equal(response.headers.get('location'),null);assert.equal(response.headers.get('access-control-allow-origin'),null);assert.doesNotMatch(await response.text(),/fixture_private_token_only|CLOUDFLARE_ANALYTICS_API_TOKEN|static.cloudflareinsights.com/)}
 assert.equal((await gateway(req(BASE,{method:'HEAD'}),o)).status,200);
 assert.equal((await gateway(req('/analytics/api',{method:'POST'}),o)).status,405);
 assert.equal((await gateway(req('/analytics/api',{method:'HEAD'}),o)).status,405);
 for(const p of ['/analytics/api?days=31','/analytics/api?days=7&days=1','/analytics/api?query=hello','/analytics/api?days=7&siteTag=x','/analytics/api?days=007'])assert.equal((await gateway(req(p),o)).status,400);
 const response=await gateway(req('/analytics/api?days=30'),o);assert.deepEqual(await response.json(),{schema:1,days:30});assert.equal(reads,1);
});
test('scope, bounded fixed queries, no private path/request parameters or secret output',async()=>{
 const calls=[];
 const fetcher=async(url,request)=>{
  calls.push({url,request,query:JSON.parse(request.body).query});
  return calls.at(-1).query.includes('PortfolioVitals')?body({vitals:[{sum:{lcpGood:18,lcpTotal:20,inpGood:8,inpTotal:10,clsGood:14,clsTotal:15}}]}):body(fixture);
 };
 const data=await readAnalytics(7,config,fetcher,now);
 assert.equal(calls.length,2);
 for(const c of calls){assert.equal(c.url,ENDPOINT);assert.equal(c.request.method,'POST');assert.equal(c.request.redirect,'error');assert.equal(c.request.credentials,'omit');assert.equal(c.request.headers.Authorization,'Bearer '+config.apiToken);assert.ok(c.query.includes('siteTag:"'+config.siteTag+'"'));assert.match(c.query,/requestHost:"www.vagoel.com"/);assert.match(c.query,/OR:\[\{requestPath:"\/"\},\{requestPath:"\/index.html"\}\]/);assert.doesNotMatch(c.query,/apiToken|analytics\/api|refererPath|queryString|visitorId/)}
 assert.deepEqual(data.totals,{pageviews:24,visits:15});assert.equal(data.trend.length,8);assert.deepEqual(data.trend.find(d=>d.date.startsWith('2026-12-24')),{date:'2026-12-24T00:00:00.000Z',pageviews:9,visits:5});
 assert.deepEqual(data.vitals.lcp,{good:18,total:20});assert.equal(data.referrers[0].label,'Direct / unknown');
 assert.doesNotMatch(JSON.stringify(data),new RegExp(config.apiToken));
 assert.doesNotMatch(JSON.stringify(data),new RegExp(config.accountId));
 assert.throws(()=>makeQueries(100,config.accountId,config.siteTag,now.toISOString(),now.toISOString()));
});
test('no-data, malformed metrics, missing configuration and private-path failure closed',async()=>{
 const empty={total:[],trend:[],countries:[],paths:[],referrers:[],devices:[]};
 const data=await readAnalytics(30,config,async(_,o)=>body(JSON.parse(o.body).query.includes('PortfolioVitals')?{vitals:[]}:empty),now);
 assert.deepEqual(data.totals,{pageviews:0,visits:0});assert.equal(data.trend.length,31);assert.equal(data.vitals,null);
 let attempts=0;
 const notConfigured=await gateway(req(BASE+'/api'),{...opts,readAnalytics:days=>readAnalytics(days,{},()=>{attempts++;throw Error('no')},now)});
 assert.equal(notConfigured.status,503);assert.equal(attempts,0);
 for(const result of [{...fixture,total:[row(-1,5)]},{...fixture,paths:[row(1,1,{requestPath:'/analytics'})]},{...fixture,trend:undefined}]){
  const response=await gateway(req(BASE+'/api'),{...opts,readAnalytics:days=>readAnalytics(days,config,async(_,o)=>JSON.parse(o.body).query.includes('PortfolioVitals')?body({vitals:[]}):body(result),now)});
  assert.equal(response.status,502);assert.equal(await response.text(),'Analytics temporarily unavailable');
 }
 const response=await gateway(req(BASE+'/api'),{...opts,readAnalytics:async()=>{throw Error('secret raw upstream body')}});
 assert.equal(response.status,502);assert.equal(await response.text(),'Analytics temporarily unavailable');
 assert.match(HTML,/Portfolio analytics/);assert.match(CSS,/prefers-reduced-motion/);assert.match(JS,/\/analytics\/api\?days=/);
});
