import test from 'node:test';
import assert from 'node:assert/strict';
import { BASE,gateway,objectKey,allowedHost,makeR2URL } from './dld-gateway.mjs';
import { redirectToSignIn } from '@netlify/access';
const owner='owner@example.com',version='a'.repeat(32),origin='https://www.vagoel.com';
let calls=[];
const opts={user:{email:owner},ownerEmail:owner,signIn:()=>redirectToSignIn({redirectPath:BASE}),readObject:async(key,method,range)=>{
 calls.push({key,method,range});return new Response(method==='HEAD'?null:'0123456789',{status:range?206:200,headers:{'content-length':'10','content-range':'bytes 0-9/10','etag':'"test"','set-cookie':'danger=1','authorization':'do-not-return'}});
}};
const req=(p,options={})=>new Request(origin+p,options);
test('top-level owner page, no redirect after authentication; missing config and other user fail closed',async()=>{
 calls=[];
 const unauth={...opts,user:undefined};
 const login=await gateway(req(BASE),unauth);assert.equal(login.status,401);assert.equal(login.headers.get('x-nf-sign-in'),BASE);
 assert.equal((await gateway(req(BASE+'/data/manifest.json'),unauth)).status,401);
 assert.equal((await gateway(req(BASE),{...opts,user:{email:'other@example.com'}})).status,403);
 assert.equal((await gateway(req(BASE),{...opts,ownerEmail:undefined})).status,503);
 assert.equal(calls.length,0);
 let r=await gateway(req(BASE),opts);assert.equal(r.status,200);assert.equal(r.headers.get('location'),null);assert.equal(calls[0].key,'web/netlify/index.html');
 assert.equal((await gateway(req(BASE+'/'),opts)).status,200);
 assert.equal((await gateway(req(BASE),{...opts,user:{email:owner.toUpperCase()}})).status,200);
});
test('exact path allowlist; no arbitrary R2 keys or public website interception',async()=>{
 calls=[];
 for(const p of ['/',BASE+'-other',BASE+'/source/a.csv.gz',BASE+'/data/raw.parquet',BASE+'/assets/bad.exe',BASE+'/assets/foo..js',BASE+'/data/%2fmanifest.json',BASE+'/secret',BASE+'/..%2fsource/test'])assert.equal((await gateway(req(p),opts)).status,404,p);
 assert.equal(calls.length,0);
 assert.equal(objectKey(BASE+'/data/'+version+'/raw.parquet'),'data/'+version+'/raw.parquet');
 assert.equal(objectKey(BASE+'/assets/index-A.js'),'web/assets/index-A.js');
 assert.equal(objectKey(BASE+'/duckdb/duckdb-wasm/v1.4.3/wasm_eh/parquet.duckdb_extension.wasm'),'web/duckdb/v1.4.3/wasm_eh/parquet.duckdb_extension.wasm');
 assert.equal(allowedHost('www.vagoel.com'),true);assert.equal(allowedHost('deploy-preview-5--vagoel.netlify.app'),true);assert.equal(allowedHost('www.vagoel.com.attacker.com'),false);
 assert.equal((await gateway(new Request('https://example.com'+BASE),opts)).status,404);
});
test('range and HEAD forwarded; privacy headers and MIME forced; write requests denied',async()=>{
 const p=BASE+'/data/'+version+'/transactions.parquet';calls=[];
 let r=await gateway(req(p,{headers:{Range:'bytes=0-9'}}),opts);assert.equal(r.status,206);assert.equal(r.headers.get('content-range'),'bytes 0-9/10');assert.equal(await r.text(),'0123456789');
 assert.deepEqual(calls[0],{key:'data/'+version+'/transactions.parquet',method:'GET',range:'bytes=0-9'});
 assert.equal(r.headers.get('cache-control'),'private, no-store');assert.equal(r.headers.get('netlify-cdn-cache-control'),'no-store');assert.equal(r.headers.get('set-cookie'),null);assert.equal(r.headers.get('authorization'),null);
 r=await gateway(req(p,{method:'HEAD'}),opts);assert.equal(r.status,200);assert.equal(await r.text(),'');assert.equal(r.headers.get('content-length'),'10');
 assert.equal((await gateway(req(p,{method:'PUT'}),opts)).status,405);
 assert.equal((await gateway(req(p,{headers:{Range:'bytes=0-1,2-3'}}),opts)).status,416);
 assert.equal((await gateway(req(BASE+'/assets/test.wasm'),opts)).headers.get('content-type'),'application/wasm');
});
test('upstream authorization failures, redirects and exceptions are not exposed',async()=>{
 for(const status of [302,403,500]){
  const r=await gateway(req(BASE),{...opts,readObject:async()=>new Response('sensitive response',{status,headers:{location:'https://example.com/secret'}})});assert.equal(r.status,502);assert.equal(r.headers.get('location'),null);assert.equal(await r.text(),'Data temporarily unavailable');
 }
 assert.equal((await gateway(req(BASE),{...opts,readObject:async()=>{throw Error('secret')}})).status,502);
 assert.equal(makeR2URL('a'.repeat(32),'dld-investment-private','web/netlify/index.html').href,'https://'+'a'.repeat(32)+'.r2.cloudflarestorage.com/dld-investment-private/web/netlify/index.html');
 assert.throws(()=>makeR2URL('evil.com','dld-investment-private','x'));
 assert.throws(()=>makeR2URL('a'.repeat(32),'other-bucket','x'));
});
test('rentals: owner-only exact immutable descriptor membership and protected range',async()=>{
 const v='b'.repeat(32),key='data/rentals/'+v+'/',file='rentals-y2026-p08.parquet',path=BASE+'/'+key+file;
 const release={schema:1,version:v,files:{[file]:{bytes:10,sha256:'c'.repeat(64)},'rental-hot.json':{bytes:10,sha256:'d'.repeat(64)}}};
 const seen=[];
 const read=async(k,method,range)=>{
  seen.push([k,method,range]);
  if(k===key+'release.json'){const s=JSON.stringify(release);return new Response(s,{headers:{'content-length':String(new TextEncoder().encode(s).length)}})}
  if(k===key+file)return new Response(method==='HEAD'?null:'0123456789',{status:range?206:200,headers:{'content-length':'10','content-range':'bytes 0-9/10'}});
  if(k==='data/rental-manifest.json')return new Response(JSON.stringify({version:v,schema:2,sample:false}));
  return new Response(null,{status:404});
 };
 const options={...opts,readObject:read};
 for(const p of [path,BASE+'/data/rental-manifest.json']){assert.equal((await gateway(req(p),{...options,user:undefined})).status,401);assert.equal((await gateway(req(p),{...options,user:{email:'other@example.com'}})).status,403)}
 assert.equal(seen.length,0);
 for(const bad of ['release.json','rentals.parquet','rental-raw.parquet','source.csv','rentals-y2026-p32.parquet','../rental-raw.parquet','%2fsecret','rentals-y2026-p08.parquet%2f'])assert.equal((await gateway(req(BASE+'/'+key+bad),options)).status,404,bad);
 assert.equal(seen.length,0);
 assert.equal((await gateway(req(path,{method:'PUT'}),options)).status,405);assert.equal((await gateway(req(path,{headers:{Range:'bytes=0-1,2-3'}}),options)).status,416);
 assert.equal(seen.length,0);
 let r=await gateway(req(path,{headers:{Range:'bytes=0-9'}}),options);assert.equal(r.status,206);assert.equal(await r.text(),'0123456789');assert.equal(r.headers.get('cache-control'),'private, no-store');assert.deepEqual(seen,[[key+'release.json','GET',null],[key+file,'GET','bytes=0-9']]);
 seen.length=0;r=await gateway(req(path,{method:'HEAD'}),options);assert.equal(r.status,200);assert.equal(await r.text(),'');assert.deepEqual(seen,[[key+'release.json','GET',null],[key+file,'HEAD',null]]);
 seen.length=0;assert.equal((await gateway(req(BASE+'/'+key+'rentals-y2026-p09.parquet'),options)).status,404);assert.deepEqual(seen,[[key+'release.json','GET',null]]);
 assert.equal((await gateway(req(BASE+'/data/rentals/'+'f'.repeat(32)+'/'+file),options)).status,404);
 assert.equal((await gateway(req(BASE+'/data/rental-manifest.json'),options)).status,200);
 assert.equal((await gateway(req(path),{...options,readObject:async()=>new Response('bad',{headers:{'content-length':'3'}})})).status,502);
});

test('rental descriptor with streamed/no Content-Length, oversized body and invalid membership fail closed',async()=>{
 const v='e'.repeat(32),file='rental-quality.json',key='data/rentals/'+v+'/',path=BASE+'/'+key+file;
 const doc={schema:1,version:v,files:{[file]:{bytes:2,sha256:'f'.repeat(64)}}};
 const content=new TextEncoder().encode(JSON.stringify(doc));
 const stream=()=>new ReadableStream({start(controller){controller.enqueue(content.slice(0,10));controller.enqueue(content.slice(10));controller.close()}});
 const valid=await gateway(req(path),{...opts,readObject:async(k)=>k.endsWith('release.json')?new Response(stream()):new Response('{}')});
 assert.equal(valid.status,200);assert.equal(await valid.text(),'{}');
 const huge=await gateway(req(path),{...opts,readObject:async()=>new Response(new ReadableStream({start(c){c.enqueue(new Uint8Array(1_000_001));c.close()}}))});assert.equal(huge.status,502);
 const wrong=await gateway(req(path),{...opts,readObject:async()=>new Response(JSON.stringify({...doc,files:{}}))});assert.equal(wrong.status,404);
});
