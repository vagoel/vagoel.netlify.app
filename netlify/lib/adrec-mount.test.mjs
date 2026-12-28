import test from 'node:test';
import assert from 'node:assert/strict';
import {BASE,UPSTREAM,MOUNT_HEADER,allowedHost,upstreamPath,readUpstream,gateway} from './adrec-mount.mjs';
import {redirectToSignIn} from '@netlify/access';
const owner='owner@example.test',version='a'.repeat(32),token='f'.repeat(64),origin='https://www.vagoel.com';
let calls=[];
const opts={user:{email:owner},ownerEmail:owner,signIn:()=>redirectToSignIn({redirectPath:BASE}),readObject:async(path,method,range)=>{
 calls.push({path,method,range});
 return new Response(method==='HEAD'?null:'0123456789',{status:range?206:200,headers:{'content-length':'10','content-range':'bytes 0-9/10','etag':'"test"','set-cookie':'danger=1','authorization':'no','X-ADREC-Mount-Token':'secret'}});
}};
const request=(path,options={})=>new Request(origin+path,options);
test('owner-only HTML and assets; no redirect after login',async()=>{
 calls=[];
 const anonymous={...opts,user:undefined};
 const login=await gateway(request(BASE),anonymous);
 assert.equal(login.status,401);assert.equal(login.headers.get('x-nf-sign-in'),BASE);
 for(const path of ['/assets/app.js','/data/manifest.json','/data/'+version+'/raw.parquet','/duckdb/v1.4.3/wasm_eh/parquet.duckdb_extension.wasm']){
  assert.equal((await gateway(request(BASE+path),anonymous)).status,401);
  assert.equal((await gateway(request(BASE+path),{...opts,user:{email:'intruder@example.test'}})).status,403);
 }
 assert.equal((await gateway(request(BASE),{...opts,ownerEmail:undefined})).status,503);
 assert.equal(calls.length,0);
 for(const path of [BASE,BASE+'/',BASE+'/index.html']){
  const result=await gateway(request(path),opts);assert.equal(result.status,200);assert.equal(result.headers.get('location'),null);assert.equal(calls.at(-1).path,'/mount/index.html');
 }
 assert.equal((await gateway(request(BASE),{...opts,user:{email:owner.toUpperCase()}})).status,200);
});
test('no arbitrary upstream paths, no existing website/Dubai interception',async()=>{
 calls=[];
 for(const path of ['/','/dubai/realEstate/txns',BASE+'-other',BASE+'/api/adrec-stage',BASE+'/mount/index.html',BASE+'/source.csv',BASE+'/data/raw.parquet',BASE+'/assets/bad.exe',BASE+'/assets/foo..js',BASE+'/data/%2fmanifest.json',BASE+'/..%2fapi/stage',BASE+'/data/manifest.json?key=other'])assert.equal((await gateway(request(path),opts)).status,404,path);
 assert.equal(calls.length,0);
 assert.equal(upstreamPath(BASE+'/data/'+version+'/raw.parquet'),'/data/'+version+'/raw.parquet');
 assert.equal(upstreamPath(BASE+'/assets/index-A.js'),'/assets/index-A.js');
 assert.equal(upstreamPath(BASE+'/duckdb/duckdb-wasm/v1.4.3/wasm_eh/parquet.duckdb_extension.wasm'),'/duckdb/duckdb-wasm/v1.4.3/wasm_eh/parquet.duckdb_extension.wasm');
 assert.equal(allowedHost('www.vagoel.com'),true);
 assert.equal(allowedHost('deploy-preview-6--vagoel.netlify.app'),true);
 assert.equal(allowedHost('www.vagoel.com.attacker.test'),false);
 assert.equal((await gateway(new Request('https://evil.test'+BASE),opts)).status,404);
});
test('range/HEAD streaming and privacy headers, no write support',async()=>{
 calls=[];const path=BASE+'/data/'+version+'/transactions.parquet';
 const result=await gateway(request(path,{headers:{Range:'bytes=0-9'}}),opts);
 assert.equal(result.status,206);assert.equal(await result.text(),'0123456789');assert.equal(result.headers.get('content-range'),'bytes 0-9/10');
 assert.deepEqual(calls[0],{path:'/data/'+version+'/transactions.parquet',method:'GET',range:'bytes=0-9'});
 for(const name of ['cache-control','netlify-cdn-cache-control','cdn-cache-control'])assert.match(result.headers.get(name),/no-store/);
 for(const name of ['authorization','set-cookie','x-adrec-mount-token'])assert.equal(result.headers.get(name),null);
 assert.equal((await gateway(request(path,{method:'HEAD'}),opts)).headers.get('content-length'),'10');
 assert.equal((await gateway(request(path,{method:'PUT'}),opts)).status,405);
 assert.equal((await gateway(request(path,{headers:{Range:'bytes=0-1,2-3'}}),opts)).status,416);
 assert.equal((await gateway(request(BASE+'/assets/app.wasm'),opts)).headers.get('content-type'),'application/wasm');
});
test('upstream failure, redirect, and credentials are never returned',async()=>{
 for(const status of [301,403,500]){
  const result=await gateway(request(BASE),{...opts,readObject:async()=>new Response('private upstream details',{status,headers:{location:'https://evil.test',authorization:'secret'}})});
  assert.equal(result.status,502);assert.equal(result.headers.get('location'),null);assert.equal(await result.text(),'Data temporarily unavailable');
 }
 assert.equal((await gateway(request(BASE),{...opts,readObject:async()=>{throw Error('secret')}})).status,502);
});
test('forward only fixed paths and scoped credential; reject missing or malformed configuration',async()=>{
 let call;
 const fetcher=async (url,options)=>{call={url,options};return new Response('ok')};
 await readUpstream('/data/manifest.json','GET',null,token,fetcher);
 assert.equal(call.url,UPSTREAM+'/data/manifest.json');
 assert.equal(call.options.headers.get(MOUNT_HEADER),token);
 assert.equal(call.options.headers.get('cookie'),null);
 assert.equal(call.options.credentials,'omit');assert.equal(call.options.redirect,'error');
 await readUpstream('/mount/index.html','HEAD','bytes=0-9',token,fetcher);
 assert.equal(call.options.method,'HEAD');assert.equal(call.options.headers.get('range'),'bytes=0-9');
 for(const path of ['/api/adrec-stage','/','//evil.test','/assets/x..js','/data/manifest.json?x=y'])await assert.rejects(()=>readUpstream(path,'GET',null,token,fetcher));
 await assert.rejects(()=>readUpstream('/data/manifest.json','POST',null,token,fetcher));
 await assert.rejects(()=>readUpstream('/data/manifest.json','GET',null,'',fetcher));
});
