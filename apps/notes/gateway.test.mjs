import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {MemoryNotesRepository} from './repository.mjs';
import {SqlNotesRepository,d1Repository} from './sql-repository.mjs';
import {NotesService} from './service.mjs';
import {newNote,noteMarkdown,exportBackup,validateBackup} from './model.mjs';
import {gateway,BASE} from './gateway.mjs';
const origin='https://www.vagoel.com',email='owner@example.test';
const input={title:'CSS Grid',description:'Responsive layouts',content:'## Framework\n\nUse Grid.',tags:['CSS','css','Layout'],links:[{label:'MDN',url:'https://developer.mozilla.org/'}],pinned:false};
const create=()=>new MemoryNotesRepository();
const sqlite=()=>{const db=new DatabaseSync(':memory:');db.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));db.exec(readFileSync(new URL('./migrations/001-public-links.sql',import.meta.url),'utf8'));return {db,repo:new SqlNotesRepository(async(sql,params)=>db.prepare(sql).all(...params))}};
for(const [name,make] of [['memory',()=>({repo:create()})],['SQLite',sqlite]]){
 test(name+' repository contract: CRUD, optimistic versioning, trash, restore, lossless portable migration',async()=>{
  const {repo,db}=make();try{const s=new NotesService(repo),n=await s.create(input);assert.deepEqual(n.tags,['CSS','Layout']);assert.equal(n.version,1);assert.equal((await s.get(n.id)).description,input.description);
  const updated=await s.update(n.id,1,{...input,title:'Updated',pinned:true});assert.equal(updated.version,2);assert.equal(updated.pinned,true);
  await assert.rejects(()=>s.update(n.id,1,input),e=>e.status===409);assert.equal((await s.get(n.id)).title,'Updated');
  const deleted=await s.update(n.id,2,{},'trash');assert.ok(deleted.deletedAt);await assert.rejects(()=>s.update(n.id,3,input),e=>e.status===409);
  const restored=await s.update(n.id,3,{},'restore');assert.equal(restored.deletedAt,null);assert.equal(restored.version,4);
  const backup=exportBackup([restored]),round=validateBackup(JSON.parse(JSON.stringify(backup)));assert.deepEqual(round,[restored]);
  const dest=name==='memory'?sqlite():{repo:create()};try{const other=new NotesService(dest.repo);assert.deepEqual(await other.importBackup(backup),{inserted:1,skipped:0});assert.deepEqual(await other.importBackup(backup),{inserted:0,skipped:1});assert.deepEqual(await other.get(restored.id),restored)}finally{dest.db?.close()}
  assert.match(noteMarkdown(restored),/^---\nid: /);assert.match(noteMarkdown(restored),/https:\/\/developer.mozilla.org/);
 }finally{db?.close()}
 });
}
test('D1 REST adapter uses parameters, bounded HTTP and returns the same repository contract',async()=>{
 const {db}=sqlite(),calls=[];
 try{const repo=d1Repository({accountId:'a'.repeat(32),databaseId:'b'.repeat(8)+'-bbbb-bbbb-bbbb-'+ 'b'.repeat(12),token:'fake-token',fetcher:async(url,init)=>{
  assert.match(url,/^https:\/\/api\.cloudflare\.com\/client\/v4\/accounts\/a+\/d1\/database\/[a-f-]+\/query$/);const {sql,params}=JSON.parse(init.body);calls.push({sql,params});assert.equal(init.headers.Authorization,'Bearer fake-token');return Response.json({success:true,result:[{success:true,results:db.prepare(sql).all(...params)}]});
 }}),service=new NotesService(repo);const note=await service.create({...input,title:"Test ' OR 1=1"});assert.match(calls[0].sql,/VALUES \(\?,/);assert.ok(!calls[0].sql.includes('OR 1=1'));assert.equal((await service.get(note.id)).title,note.title);assert.equal((await service.update(note.id,1,input)).version,2);
 const share=await service.share(note.id);assert.match(share,/^[0-9a-f]{64}$/);
 const shared=await service.getShared(share);assert.equal(shared.id,note.id);
 assert.ok(calls.some(c=>c.params.includes(share)));assert.ok(calls.every(c=>!c.sql.includes(share)));
 await service.revoke(note.id);await assert.rejects(()=>service.getShared(share),e=>e.status===404);
 }finally{db.close()}
});
const auth=repository=>({user:{email},ownerEmail:email,signIn:()=>new Response('Sign in',{status:401}),repository});
function req(path='',method='GET',value,host=origin,requestOrigin=origin){return new Request(host+BASE+path,{method,headers:value?{'Content-Type':'application/json',Origin:requestOrigin}:{},body:value?JSON.stringify(value):undefined})}
test('owner-only API, private Markdown, strict method/origin, no-store, error sanitization',async()=>{
 const repo=create(),ctx=auth(repo);
 const n=await gateway(req('/api','POST',input),ctx);assert.equal(n.status,201);const record=await n.json(),id=record.id;
 for(const path of ['', '/app.css','/app.js','/search.js','/api','/api/'+id,'/note/'+id+'.md']){
  const anonymous=await gateway(req(path),{...ctx,user:null}),other=await gateway(req(path),{...ctx,user:{email:'other@example.test'}});assert.equal(anonymous.status,401);assert.equal(other.status,403);
  assert.match(anonymous.headers.get('cache-control'),/no-store/);assert.doesNotMatch(await anonymous.text(),/CSS Grid|Responsive layouts/);
 }
 assert.equal((await gateway(req('/api','POST',input,origin,'https://evil.test'),ctx)).status,403);
 assert.equal((await gateway(req('/api','POST',input, 'https://preview.netlify.app'),ctx)).status,404);
 assert.equal((await gateway(req('/api','PUT',input),ctx)).status,405);
 assert.equal((await gateway(req('/api','POST',{...input,links:[{label:'bad',url:'javascript:alert(1)'}]}),ctx)).status,400);
 assert.equal((await gateway(req('/api','POST',{...input,content:'x'.repeat(32769)}),ctx)).status,400);
 const markdown=await gateway(req('/note/'+id+'.md'),ctx);assert.equal(markdown.status,200);assert.match(markdown.headers.get('content-type'),/text\/plain/);assert.match(await markdown.text(),/CSS Grid/);
 assert.equal((await gateway(req('/note/'+id+'.md','HEAD'),ctx)).body,null);
 assert.equal((await gateway(req('/api/'+id,'PATCH',{...input,version:1,title:'Different'}),ctx)).status,200);
 assert.equal((await gateway(req('/api/'+id,'PATCH',{...input,version:1}),ctx)).status,409);
 assert.equal((await gateway(req('/api/'+id,'DELETE',{version:2}),ctx)).status,200);
 assert.equal((await gateway(req('/note/'+id+'.md'),ctx)).status,404);
 assert.equal((await gateway(req('/api/'+id+'/restore','POST',{version:3}),ctx)).status,200);
 assert.equal((await gateway(req('/api'),{...ctx,repository:null})).status,503);
 const bad={list:async()=>{throw Error('SECRET_TOKEN')}};const failure=await gateway(req('/api'),auth(bad));assert.equal(failure.status,503);assert.doesNotMatch(await failure.text(),/SECRET_TOKEN/);
 assert.equal((await gateway(req('/api/import','POST',exportBackup([record])),ctx)).status,200);
 assert.equal((await gateway(req('/api/import','POST',{schema:999,notes:[]}),ctx)).status,400);
 assert.equal((await gateway(req('/api?x=1'),ctx)).status,404);
 assert.equal((await gateway(req('/api?after=invalid'),ctx)).status,400);
});
test('paginated index covers all notes, no duplicates; malformed backups fail before any write',async()=>{
 const seed=Array.from({length:123},(_,i)=>newNote({...input,title:'Note '+i}));const service=new NotesService(new MemoryNotesRepository(seed));let after='',all=[];do{const result=await service.list(after);all.push(...result.notes);after=result.next}while(after);assert.equal(all.length,123);assert.equal(new Set(all.map(n=>n.id)).size,123);
 const archive=exportBackup([seed[0],{...seed[1],id:seed[0].id}]);const empty=new NotesService(create());await assert.rejects(()=>empty.importBackup(archive));assert.equal((await empty.list()).notes.length,0);
});

for(const [name,make] of [['memory',()=>({repo:create()})],['SQLite',sqlite]]){
 test(name+' public share is opt-in, single-note, revocable, live, read-only and never restored from Trash',async()=>{
  const {repo,db}=make();
  try{
   const ctx=auth(repo),anon={...ctx,user:null},other={...ctx,user:{email:'other@example.test'}};
   const service=new NotesService(repo),n=await service.create(input),unshared=await service.create({...input,title:'Secret sibling'});
   const endpoint='/api/'+n.id+'/share',privatePath='/note/'+n.id+'.md',confirmed={confirmed:true};
   assert.deepEqual(await (await gateway(req(endpoint),ctx)).json(),{url:null});
   for(const unauth of [anon,other]){
    for(const method of ['GET','POST','DELETE']){
     assert.equal((await gateway(req(endpoint,method,method==='GET'?undefined:confirmed),unauth)).status,unauth.user?403:401);
    }
   }
   assert.equal((await gateway(req(endpoint,'POST',confirmed,origin,'https://evil.test'),ctx)).status,403);
   assert.equal((await gateway(req(endpoint,'POST',{}),ctx)).status,400);
   assert.equal((await gateway(new Request(origin+BASE+endpoint,{method:'POST',headers:{Origin:origin}}),ctx)).status,415);
   assert.deepEqual(await (await gateway(req(endpoint),ctx)).json(),{url:null});
   assert.equal((await gateway(req('/share/'+n.id+'.md'),anon)).status,404);
   const created=await gateway(req(endpoint,'POST',confirmed),ctx);assert.equal(created.status,200);
   const {url}=await created.json();assert.match(url,/^https:\/\/www\.vagoel\.com\/tools\/notes\/share\/[a-f0-9]{64}\.md$/);
   const publicPath=new URL(url).pathname.slice(BASE.length);
   assert.deepEqual(await (await gateway(req(endpoint,'POST',confirmed),ctx)).json(),{url});
   assert.deepEqual(await (await gateway(req(endpoint),ctx)).json(),{url});
   const res=await gateway(req(publicPath),anon);assert.equal(res.status,200);
   assert.match(res.headers.get('content-type'),/text\/plain/);
   assert.match(res.headers.get('cache-control'),/no-store/);assert.equal(res.headers.get('cdn-cache-control'),'no-store');
   assert.match(res.headers.get('x-robots-tag'),/noindex/);assert.equal(res.headers.get('referrer-policy'),'no-referrer');
   assert.equal(res.headers.get('x-content-type-options'),'nosniff');assert.equal(res.headers.get('content-disposition'),'inline');
   const raw=await res.text();assert.match(raw,/CSS Grid/);assert.match(raw,/Responsive layouts/);assert.match(raw,/tags: \["CSS","Layout"\]/);assert.match(raw,/https:\/\/developer.mozilla.org/);assert.doesNotMatch(raw,/Secret sibling|^id: |^version: |^pinned: /m);
   assert.equal((await gateway(req(publicPath,'HEAD'),anon)).body,null);
   for(const method of ['POST','PUT','PATCH','DELETE','OPTIONS'])assert.equal((await gateway(req(publicPath,method,confirmed),anon)).status,405);
   assert.equal((await gateway(req(publicPath+'?foo=1'),anon)).status,404);
   assert.equal((await gateway(req(publicPath,'GET',undefined,'https://preview.netlify.app'),anon)).status,404);
   assert.equal((await gateway(req('/share/'+ 'f'.repeat(64)+'.md'),anon)).status,404);
   assert.equal((await gateway(req(privatePath),anon)).status,401);
   assert.equal((await gateway(req('/api/'+unshared.id),anon)).status,401);
   assert.deepEqual(await (await gateway(req('/api/'+unshared.id+'/share'),ctx)).json(),{url:null});
   assert.doesNotMatch(JSON.stringify(await service.list()),/share|token/i);
   assert.ok(!JSON.stringify(exportBackup(await repo.list())).includes(url));
   const update=await service.update(n.id,n.version,{...input,content:'Latest Markdown'});
   assert.match(await (await gateway(req(publicPath),anon)).text(),/Latest Markdown/);
   assert.equal((await gateway(req(endpoint,'DELETE',{}),ctx)).status,400);
   assert.equal((await gateway(req(endpoint,'DELETE',confirmed),ctx)).status,200);
   assert.equal((await gateway(req(publicPath),anon)).status,404);
   const second=await (await gateway(req(endpoint,'POST',confirmed),ctx)).json();assert.notEqual(second.url,url);
   const secondPath=new URL(second.url).pathname.slice(BASE.length);
   const trashed=await service.update(n.id,update.version,{},'trash');
   assert.equal((await gateway(req(secondPath),anon)).status,404);
   assert.equal((await gateway(req(endpoint,'POST',confirmed),ctx)).status,404);
   await service.update(n.id,trashed.version,{},'restore');
   assert.equal((await gateway(req(secondPath),anon)).status,404);
   assert.deepEqual(await (await gateway(req(endpoint),ctx)).json(),{url:null});
   const failure=await gateway(req(publicPath),{...anon,repository:{getShared:async()=>{throw Error('SECRET_TOKEN')}}});
   assert.equal(failure.status,503);assert.doesNotMatch(await failure.text(),/SECRET_TOKEN/);
  }finally{db?.close()}
 });
}
test('share migration is additive, repeatable and preserves existing private notes',async()=>{
 const db=new DatabaseSync(':memory:');
 try{
  db.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));
  const repo=new SqlNotesRepository(async(sql,params)=>db.prepare(sql).all(...params)),service=new NotesService(repo),n=await service.create(input);
  const migration=readFileSync(new URL('./migrations/001-public-links.sql',import.meta.url),'utf8');
  db.exec(migration);db.exec(migration);
  assert.deepEqual(await service.get(n.id),n);assert.equal(await service.shareStatus(n.id),null);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM note_shares').get().n,0);
 }finally{db.close()}
});
