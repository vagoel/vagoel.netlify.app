import test from 'node:test';
import assert from 'node:assert/strict';
import {getUser} from '@netlify/identity';
import {careerAllowed,careerWorkspace,resolveCareerIdentity,verifiedCareerIdentity} from './access.mjs';

const endpoint='https://www.vagoel.com/.netlify/identity/user';
const owner='owner@example.test',email='candidate@example.test',allowlist=email+',second@example.test';
const token='synthetic.user.signature',operator='synthetic.operator.signature';
const raw={id:'synthetic-user-1',email,confirmed_at:'2026-12-31T10:00:00Z'};
const fixture=(body=raw,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}});

test('reproduce Netlify Identity 2.0.1 issue #814 and verify the actual session instead',async()=>{
 const previous={context:globalThis.netlifyIdentityContext,Netlify:globalThis.Netlify,fetch:globalThis.fetch};
 const calls=[];
 try{
  globalThis.netlifyIdentityContext={url: 'https://synthetic.invalid/.netlify/identity', token:operator,user:{sub:raw.id,email}};
  globalThis.Netlify={context:{cookies:{get:name=>name==='nf_jwt'?token:null}}};
  globalThis.fetch=async(url,options)=>{calls.push({url,authorization:options.headers.Authorization});return options.headers.Authorization==='Bearer '+token?fixture():fixture({},401)};
  const incomplete=await getUser();
  assert.equal(calls[0].authorization,'Bearer '+operator);
  assert.equal(incomplete.id,raw.id);
  assert.equal(incomplete.confirmedAt,undefined);
  assert.equal(careerAllowed(null,owner,allowlist,incomplete),false);
  const identity=await resolveCareerIdentity(null,owner,()=>verifiedCareerIdentity(token));
  assert.equal(calls[1].url,endpoint);
  assert.equal(calls[1].authorization,'Bearer '+token);
  assert.deepEqual(identity,{id:raw.id,email,confirmedAt:raw.confirmed_at});
  assert.equal(careerWorkspace(null,owner,allowlist,identity),'identity:'+raw.id);
 }finally{
  globalThis.fetch=previous.fetch;
  if(previous.Netlify===undefined)delete globalThis.Netlify;else globalThis.Netlify=previous.Netlify;
  if(previous.context===undefined)delete globalThis.netlifyIdentityContext;else globalThis.netlifyIdentityContext=previous.context;
 }
});

test('provider verification is constrained to the exact HTTPS endpoint, without redirect or cache',async()=>{
 let calls=0;
 const result=await verifiedCareerIdentity(token,async(url,options)=>{
  calls++;assert.equal(url,endpoint);assert.equal(options.method,'GET');
  assert.equal(options.headers.Authorization,'Bearer '+token);
  assert.equal(options.redirect,'error');assert.equal(options.cache,'no-store');assert.equal(options.credentials,'omit');
  assert.ok(options.signal instanceof AbortSignal);
  return fixture();
 });
 assert.equal(calls,1);
 assert.equal(careerAllowed(null,owner,allowlist,result),true);
 assert.equal(careerAllowed(null,owner,'second@example.test',result),false);
});

test('missing, malformed, forged, expired, redirected and failed sessions do not authorize access',async()=>{
 const fail=()=>{throw new Error('No provider call expected')};
 for(const invalid of [null,undefined,'','not-a-session','part.part.part.extra','a.b.c\r\n','a'.repeat(8200)+'.b.c'])assert.equal(await verifiedCareerIdentity(invalid,fail),null);
 for(const status of [401,403,404,429,500])assert.equal(await verifiedCareerIdentity(token,()=>fixture({},status)),null);
 assert.equal(await verifiedCareerIdentity(token,()=>Promise.reject(new Error('provider unreachable'))),null);
 assert.equal(await verifiedCareerIdentity(token,()=>new Response('not json')),null);
 assert.equal(await verifiedCareerIdentity(token,()=>({status:200,redirected:true,json:async()=>raw})),null);
 assert.equal(await verifiedCareerIdentity(token,()=>fixture({email,confirmed_at:raw.confirmed_at})),null);
 assert.equal(careerAllowed(null,owner,allowlist,await verifiedCareerIdentity('forged.jwt.signature',()=>fixture({},401))),false);
});

test('only confirmed, allowlisted provider accounts enter their immutable, non-owner workspace',async()=>{
 for(const bad of [{...raw,confirmed_at:null},{...raw,confirmed_at:'invalid'},{...raw,email:'stranger@example.test'},{...raw,email:owner}])assert.equal(careerAllowed(null,owner,allowlist,await verifiedCareerIdentity(token,()=>fixture(bad))),false);
 const first=await verifiedCareerIdentity(token,()=>fixture());
 const second=await verifiedCareerIdentity(token,()=>fixture({...raw,id:'another-subject',email:'second@example.test'}));
 assert.equal(careerWorkspace(null,owner,allowlist,first),'identity:synthetic-user-1');
 assert.equal(careerWorkspace(null,owner,allowlist,second),'identity:another-subject');
 assert.notEqual(careerWorkspace(null,owner,allowlist,first),careerWorkspace(null,owner,allowlist,second));
 assert.equal(await resolveCareerIdentity({email:owner},owner,()=>{throw new Error('Owner must not use Identity lookup')}),null);
});
