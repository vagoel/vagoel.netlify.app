import test from 'node:test';
import assert from 'node:assert/strict';
import {gateway} from './gateway.mjs';
import {visibleTools} from './registry.mjs';
import {renderPage} from './page.mjs';
const ownerEmail='owner@example.test',origin='https://www.vagoel.com';
const auth={ownerEmail,user:{email:ownerEmail},signIn:()=>new Response('Login',{status:401,headers:{'x-nf-sign-in':'/tools'}})};
const request=(path,init)=>new Request(origin+path,init);
const anonymous={...auth,user:null}, other={...auth,user:{email:'other@example.test'}};
const privatePattern=/Dubai Research Desk|Abu Dhabi Research Desk|My Notes|Tech Stack Builder|LinkedIn Learning|\/tools\/linkedin-learning|\/tools\/notes|\/dubai\/realEstate|\/abudhabi\/realEstate|ADREC|DLD|owner@example.test/;
test('catalog filters private metadata server-side for anonymous or other account',async()=>{
 for(const context of [anonymous,other,{...auth,ownerEmail:null}]){
  for(const path of ['/tools','/tools/','/tools/app.css','/tools/app.js']){
   const response=await gateway(request(path),context);
   assert.equal(response.status,200);assert.match(response.headers.get('cache-control'),/no-store/);
   assert.doesNotMatch(await response.text(),privatePattern);
   assert.equal(response.headers.get('access-control-allow-origin'),null);
   assert.equal(await (await gateway(request(path,{method:'HEAD'}),context)).text(),'');
  }
  const response=await gateway(request('/tools'),context);const html=await response.text();
  assert.match(html,/Owner sign-in/);assert.match(html,/No public tools published yet/);assert.doesNotMatch(html,/href="\/analytics"/);
 }
 const owner=await gateway(request('/tools'),auth);
 assert.equal(owner.status,200);assert.match(owner.headers.get('cache-control'),/no-store/);assert.equal(owner.headers.get('x-robots-tag'),'noindex, nofollow');
 const html=await owner.text();for(const route of ['/dubai/realEstate/txns','/abudhabi/realEstate/txns','/analytics','/tools/notes','/tools/tech-stack','/tools/linkedin-learning'])assert.ok(html.includes('href="'+route+'"'));
 assert.match(html,/data-visibility="private"/);assert.doesNotMatch(html,/reading-list|static.cloudflareinsights|token|owner@example.test/);
 assert.equal((await gateway(request('/tools/sign-in'),anonymous)).headers.get('x-nf-sign-in'),'/tools');
 assert.equal((await gateway(request('/tools/sign-in'),other)).status,403);
 assert.equal((await gateway(request('/tools/sign-in'),auth)).headers.get('location'),'/tools');
});
test('registry supports future public tools, fails closed on unknown classifications, escapes HTML',()=>{
 const registry=[{id:'public-test',visibility:'public',category:'Utility',name:'Public calculator',description:'A <test> tool',keywords:'math',href:'/tools/calculator'},{id:'private-test',visibility:'private',category:'Private',name:'Secret fixture',description:'private',keywords:'private',href:'/tools/secret'},{id:'unclassified',visibility:'unknown',name:'Unknown'}];
 assert.deepEqual(visibleTools(false,registry).map(tool=>tool.id),['public-test']);assert.deepEqual(visibleTools(true,registry).map(tool=>tool.id),['public-test','private-test']);
 const publicPage=renderPage(visibleTools(false,registry),false);
 assert.match(publicPage,/Public calculator/);assert.match(publicPage,/&lt;test&gt;/);assert.doesNotMatch(publicPage,/Secret fixture|Unknown/);
});
test('tools route exact origin, no writes or wildcard private files',async()=>{
 for(const path of ['/tools/unknown','/tools/private.json','/tools/app.js?x=1','/analytics','/tools-extra','/'])assert.equal((await gateway(request(path),auth)).status,404);
 assert.equal((await gateway(new Request('https://vagoel.netlify.app/tools'),auth)).status,404);
 assert.equal((await gateway(request('/tools',{method:'POST'}),auth)).status,405);
 assert.equal((await gateway(request('/tools/sign-in',{method:'HEAD'}),auth)).status,405);
});
