import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
import {gateway,BASE} from './gateway.mjs';
import {MemoryLearningRepository,SqlLearningRepository} from './repository.mjs';
import {LearningService} from './service.mjs';
import {linkedinIdentity,normalizeRecord,recordMarkdown} from './model.mjs';
const origin='https://www.vagoel.com',email='owner@example.test';
const example={author:'Sample Author',title:'Offline learning',content:'Portable offline notes',summary:'A synthetic fixture',postUrl:'https://www.linkedin.com/posts/sample_activity-1234567890123456789-abc?trk=test',activity:['reacted'],reaction:'Insightful',tags:['architecture'],links:[{label:'Synthetic reference',url:'https://example.test/doc',source:'post'}],publishedAt:'3 days',capturedAt:'2026-01-01T00:00:00Z',completeness:'partial'};
const sql=await readFile(new URL('./schema.sql',import.meta.url),'utf8');
function getSql(){const db=new DatabaseSync(':memory:');db.exec(sql);return {db,repository:new SqlLearningRepository(async(query,params)=>db.prepare(query).all(...params))}}
test('canonical activity URL aliases, literal short links and validation',()=>{
 const first=linkedinIdentity(example.postUrl),second=linkedinIdentity('https://linkedin.com/feed/update/urn:li:activity:1234567890123456789/');
 assert.equal(first.canonical,second.canonical);assert.equal(first.url,example.postUrl);
 assert.equal(linkedinIdentity('https://lnkd.in/p/dExample123').canonical,'https://lnkd.in/p/dExample123');assert.throws(()=>normalizeRecord({...example,postUrl:'javascript:alert(1)'}));assert.throws(()=>normalizeRecord({...example,links:[{url:'https://a:b@example.test/'}]}));
 const r=normalizeRecord({...example,publishedAt:undefined,postedAge:'4 days',tags:['UI','ui','#UI']});assert.deepEqual(r.tags,['UI']);assert.equal(r.publishedAt,'4 days');
 assert.match(recordMarkdown(r),/Synthetic reference/);assert.match(recordMarkdown(r),/Source|Completeness/);
 const captured=normalizeRecord({...example,completeness:'text captured; media not inspected'});
 assert.equal(captured.completeness,'partial');assert.equal(captured.completenessNote,'text captured; media not inspected');assert.match(recordMarkdown(captured),/text captured; media not inspected/);
 assert.throws(()=>normalizeRecord({...example,completeness:{unexpected:true}}));
});
for(const type of ['memory','sql'])test(type+' CRUD, persisted revision, duplicate merge, safe idempotent import',async()=>{
 const db=type==='sql'?getSql():null,repo=db?.repository??new MemoryLearningRepository(),service=new LearningService(repo);
 try{
  const imported=(await service.apply({action:'import',records:[example]})).records[0];assert.equal(imported.activity[0],'reacted');
  const edited=(await service.apply({action:'update',id:imported.id,revision:imported.revision,record:{summary:'My curated notes',title:'Edited learning'}})).record;
  const reviewed=(await service.apply({action:'review',id:edited.id,revision:edited.revision,reviewed:true})).record;assert.equal(reviewed.reviewed,true);
  const additional={...example,postUrl:'https://lnkd.in/p/dExample123',activity:['reposted'],tags:['sync'],links:[{label:'Author comment',url:'https://example.test/repo',source:'comment'}]};
  const merged=(await service.apply({action:'import',records:[additional]})).records[0];assert.equal(merged.id,reviewed.id);assert.equal(merged.summary,'My curated notes');assert.equal(merged.reviewed,true);assert.equal(merged.title,'Edited learning');assert.deepEqual(merged.activity,['reacted','reposted']);assert.equal(merged.links.length,2);
  const repeat=(await service.apply({action:'import',records:[additional]})).records[0];assert.equal(repeat.revision,merged.revision);
  await assert.rejects(service.apply({action:'create',record:example}),e=>e.status===409);
  await assert.rejects(service.apply({action:'update',id:merged.id,revision:1,record:{title:'stale'}}),e=>e.status===409);
  const manual=(await service.apply({action:'create',record:{author:'Other',title:'Manual lesson',summary:'Notes'}})).record;assert.deepEqual(manual.activity,['manual']);
  // Invalid row in import must prevent any writes from that batch.
  await assert.rejects(service.apply({action:'import',records:[{author:'Valid',title:'Another'}, {title:'Missing author'}]}));
  assert.equal((await service.list()).records.length,2);
  await service.apply({action:'delete',id:repeat.id,revision:repeat.revision});assert.equal((await service.list()).records.length,1);
  const changed=(await service.apply({action:'update',id:manual.id,revision:manual.revision,record:{title:'Manual edited'}})).record;assert.equal(changed.title,'Manual edited');
  await service.apply({action:'delete',id:changed.id,revision:changed.revision});assert.equal((await service.list()).records.length,0);
 }finally{db?.db.close()}
});
test('cursor paging includes every record exactly once',async()=>{
 const repo=new MemoryLearningRepository(),service=new LearningService(repo);
 for(let i=0;i<205;i++)await repo.insert(normalizeRecord({id:'record-'+String(i).padStart(3,'0'),author:'Fixture',title:'Topic '+i}));
 let after='',seen=new Set(),pages=0;do{const result=await service.list(after);pages++;for(const r of result.records){assert.ok(!seen.has(r.id));seen.add(r.id)}after=result.next}while(after);
 assert.equal(pages,3);assert.equal(seen.size,205);
});
test('owner-only gateway, exact routes, CSP, no CSRF, fail closed without storage',async()=>{
 const repository=new MemoryLearningRepository(),owner={user:{email},ownerEmail:email,signIn:()=>new Response('Sign in',{status:401}),repository};
 const request=(path,method='GET',body,originHeader=origin)=>new Request(origin+BASE+path,{method,body:body&&JSON.stringify(body),headers:body?{'content-type':'application/json',origin:originHeader}:{}});
 for(const path of ['','/app.css','/app.js','/search.js','/api']){assert.equal((await gateway(request(path),{...owner,user:null})).status,401);assert.equal((await gateway(request(path),{...owner,user:{email:'other@example.test'}})).status,403);const r=await gateway(request(path),owner);assert.equal(r.status,200);assert.match(r.headers.get('cache-control'),/no-store/);assert.equal(r.headers.get('x-robots-tag'),'noindex, nofollow');assert.equal(r.headers.get('access-control-allow-origin'),null)}
 assert.equal((await gateway(request('/api','GET'),{...owner,repository:null})).status,503);
 assert.equal((await gateway(request('/api','POST',{action:'create',record:example},'https://attacker.example'),owner)).status,403);
 assert.equal((await gateway(request('/unknown'),owner)).status,404);
 assert.equal((await gateway(request('/api?token=secret'),owner)).status,404);
 assert.equal((await gateway(request('/api','POST',{action:'create',record:example}),owner)).status,200);
 assert.equal((await gateway(request('/api','PUT',{action:'create',record:example}),owner)).status,405);
 assert.equal((await gateway(new Request('https://vagoel.netlify.app'+BASE),owner)).status,404);
});
