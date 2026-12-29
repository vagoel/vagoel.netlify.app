import test from 'node:test';
import assert from 'node:assert/strict';
import {gateway} from './gateway.mjs';
const ownerEmail='owner@example.test', origin='https://www.vagoel.com';
const auth={ownerEmail,user:{email:ownerEmail},signIn:()=>new Response('Login',{status:401,headers:{'x-nf-sign-in':'/tools'}})};
const request=(path,init)=>new Request(origin+path,init);
test('tools index and assets: authenticated, no cache, no private data embedded',async()=>{
 for(const route of ['/tools','/tools/','/tools/app.css','/tools/app.js']){
  const response=await gateway(request(route),auth);
  assert.equal(response.status,200);assert.match(response.headers.get('cache-control'),/no-store/);
  assert.equal(response.headers.get('access-control-allow-origin'),null);
  assert.equal((await gateway(request(route),{...auth,user:null})).status,401);
  assert.equal((await gateway(request(route),{...auth,user:{email:'other@example.test'}})).status,403);
  assert.equal((await gateway(request(route),{...auth,ownerEmail:null})).status,503);
  assert.equal(await (await gateway(request(route,{method:'HEAD'}),auth)).text(),'');
 }
 const html=await (await gateway(request('/tools'),auth)).text();
 for(const route of ['/dubai/realEstate/txns','/abudhabi/realEstate/txns','/analytics'])assert.ok(html.includes('href="'+route+'"'));
 assert.doesNotMatch(html,/reading-list|static.cloudflareinsights|token|owner@example.test/);
 const login=await gateway(request('/tools'),{...auth,user:null});assert.equal(login.headers.get('x-nf-sign-in'),'/tools');
});
test('tools route has exact origin, path, no writes or wildcard static files',async()=>{
 for(const path of ['/tools/unknown','/tools/private.json','/tools/app.js?x=1','/analytics','/tools-extra','/']){
  assert.equal((await gateway(request(path),auth)).status,404);
 }
 assert.equal((await gateway(new Request('https://vagoel.netlify.app/tools'),auth)).status,404);
 assert.equal((await gateway(request('/tools',{method:'POST'}),auth)).status,405);
});
