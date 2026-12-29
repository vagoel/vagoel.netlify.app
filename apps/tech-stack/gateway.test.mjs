import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {emptyWorkspace,freshTech,freshCategory,freshBlueprint,pickTechnology,duplicateBlueprint,blueprintMarkdown,exportWorkspace,validateBackup} from './model.mjs';
import {MemoryStackRepository,SqlStackRepository} from './repository.mjs';
import {StackService} from './service.mjs';
import {gateway,BASE} from './gateway.mjs';
import {createD1Query} from '../../packages/storage/d1-http.mjs';
const sql=()=>{const db=new DatabaseSync(':memory:');db.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));return {db,repo:new SqlStackRepository(async(q,p)=>db.prepare(q).all(...p))}};
const sample=()=>({...freshTech(['cat-frontend','cat-ui']),name:'React',purpose:'Component-based UI',version:'19.x',useWhen:'Interactive interface',avoidWhen:'Tiny static site',experience:'Use tested primitives.',licenseCost:'Check license and hosting terms',tags:['UI','Frontend'],links:[{label:'Docs',url:'https://react.dev/'}]});
const put=(w,collection,record)=>({action:'put',collection,record,expectedRevision:w.revision});
for(const [name,create] of [['memory',()=>({repo:new MemoryStackRepository()})],['SQLite',sql]]){
 test(name+' contract: editable registry, multi-role selection, snapshots, CAS, migration, archive, confirmed deletion and lossless portable backup',async()=>{
  const {db,repo}=create();try{const service=new StackService(repo);let w=await service.get();assert.equal(w.revision,0);assert.equal(w.technologies.length,0);
  const c={...freshCategory(99),name:'Data grids',description:'Tabular data'};w=await service.apply(put(w,'categories',c));assert.equal(w.revision,1);
  const tech=sample();w=await service.apply(put(w,'technologies',tech));const t=w.technologies[0];assert.deepEqual(t.categoryIds,['cat-frontend','cat-ui']);
  const b=freshBlueprint(w.categories);b.title='Notes app migration';b.mode='migration';b.goal='Private notes';b.currentStack='Svelte';b.migrationPlan='Preserve Markdown export';b.constraints='No paid services';
  for(const id of ['cat-frontend','cat-ui']){const g=b.groups.find(g=>g.categoryId===id),s=pickTechnology(t);s.rationale='Use for '+g.name;s.instructions='Preserve keyboard access';g.entries.push(s)}
  w=await service.apply(put(w,'blueprints',b));const saved=w.blueprints[0],before=blueprintMarkdown(saved);
  assert.match(before,/Migration/);assert.match(before,/Svelte/);assert.match(before,/Preserve Markdown export/);assert.match(before,/React/);assert.match(before,/https:\/\/react.dev/);assert.match(before,/No paid services/);
  w=await service.apply(put(w,'technologies',{...t,version:'20.x',purpose:'New information'}));assert.equal(blueprintMarkdown(w.blueprints[0]),before);assert.equal(w.blueprints[0].groups.find(g=>g.entries.length).entries[0].snapshot.version,'19.x');
  const copy=duplicateBlueprint(w.blueprints[0]);w=await service.apply(put(w,'blueprints',copy));assert.notEqual(copy.id,saved.id);assert.equal(w.blueprints.length,2);
  await assert.rejects(()=>service.apply({...put(w,'technologies',tech),expectedRevision:w.revision-1}),e=>e.status===409);
  w=await service.apply({action:'archive',collection:'technologies',id:t.id,archived:true,expectedRevision:w.revision});assert.equal(w.technologies[0].archived,true);assert.equal(blueprintMarkdown(w.blueprints[0]),before);
  w=await service.apply({action:'archive',collection:'technologies',id:t.id,archived:false,expectedRevision:w.revision});
  const backup=exportWorkspace(w);assert.deepEqual(validateBackup(JSON.parse(JSON.stringify(backup))),w);
  const dest=name==='memory'?sql():{repo:new MemoryStackRepository()};try{const other=new StackService(dest.repo);let base=await other.get();let imported=await other.apply({action:'import',expectedRevision:base.revision,backup});assert.deepEqual(imported.technologies,w.technologies);assert.deepEqual(imported.blueprints,w.blueprints);base=await other.apply({action:'import',expectedRevision:imported.revision,backup});assert.equal(base.technologies.length,1);assert.equal(base.blueprints.length,2)}finally{dest.db?.close()}
  await assert.rejects(()=>service.apply(put(w,'technologies',{...sample(),name:'Danger',links:[{label:'bad',url:'javascript:alert(1)'}]})),e=>e.status===400);
  await assert.rejects(()=>service.apply(put(w,'technologies',{...sample(),name:'Missing category',categoryIds:['cat-missing']})),e=>e.status===400);
  await assert.rejects(()=>service.apply(put(w,'technologies',{...sample(),name:'react'})),e=>e.status===400);
  const reordered=[...w.categories].reverse().map(x=>x.id);w=await service.apply({action:'reorder',expectedRevision:w.revision,ids:reordered});assert.equal(w.categories.find(c=>c.id===reordered[0]).order,0);
  const deletion={action:'delete',collection:'technologies',id:t.id,expectedRevision:w.revision,confirmed:true};
  await assert.rejects(()=>service.apply({...deletion,confirmed:false}),e=>e.status===400);
  await assert.rejects(()=>service.apply({...deletion,expectedRevision:w.revision-1}),e=>e.status===409);
  await assert.rejects(()=>service.apply({...deletion,collection:'categories',id:c.id}),e=>e.status===400);
  const preserved=structuredClone(w.blueprints);w=await service.apply(deletion);assert.equal(w.technologies.length,0);assert.deepEqual(w.blueprints,preserved);assert.equal(blueprintMarkdown(w.blueprints[0]),before);
  const detachedBackup=exportWorkspace(w);assert.deepEqual(validateBackup(JSON.parse(JSON.stringify(detachedBackup))),w);
  const detachedService=new StackService(new MemoryStackRepository());const importedDetached=await detachedService.apply({action:'import',expectedRevision:0,backup:detachedBackup});assert.equal(importedDetached.technologies.length,0);assert.deepEqual(importedDetached.blueprints,preserved);
  await assert.rejects(()=>service.apply({...deletion,expectedRevision:w.revision}),e=>e.status===404);
  w=await service.apply({action:'delete',collection:'blueprints',id:copy.id,confirmed:true,expectedRevision:w.revision});assert.equal(w.blueprints.length,1);assert.deepEqual(w.blueprints[0],preserved[0]);

  }finally{db?.close()}
 });
}
test('D1 transport queries are parameterized; invalid authorization cannot configure adapter',async()=>{
 const {db}=sql();try{const query=createD1Query({accountId:'a'.repeat(32),databaseId:'11111111-1111-1111-1111-111111111111',token:'synthetic',fetcher:async(_,init)=>{const {sql,params}=JSON.parse(init.body);assert.ok(!sql.includes("Title ' OR"));assert.equal(init.headers.Authorization,'Bearer synthetic');return Response.json({success:true,result:[{success:true,results:db.prepare(sql).all(...params)}]})}}),service=new StackService(new SqlStackRepository(query));let w=await service.get();w=await service.apply(put(w,'technologies',{...sample(),name:"Title ' OR"}));assert.equal((await service.get()).technologies[0].name,"Title ' OR");assert.equal(createD1Query({accountId:'bad',databaseId:'bad',token:'none'}),null)}finally{db.close()}
});
const origin='https://www.vagoel.com',ownerEmail='owner@example.test',ctx={ownerEmail,user:{email:ownerEmail},signIn:()=>new Response('Sign in',{status:401}),repository:new MemoryStackRepository()};
const request=(suffix='',method='GET',body,host=origin,requestOrigin=origin)=>new Request(host+BASE+suffix,{method,headers:body?{'Content-Type':'application/json',Origin:requestOrigin}:{},body:body?JSON.stringify(body):undefined});
test('owner-only exact routes, assets, CSP, strict CSRF and methods, stored data never served publicly',async()=>{
 for(const path of ['', '/app.css','/app.js','/search.js','/api']){
  for(const [user,expected] of [[null,401],[{email:'other@example.test'},403]]){const response=await gateway(request(path),{...ctx,user});assert.equal(response.status,expected);assert.match(response.headers.get('cache-control'),/no-store/);assert.doesNotMatch(await response.text(),/Registry|Blueprints|React/)}
 }
 const w=await (await gateway(request('/api'),ctx)).json();assert.equal(w.schema,1);
 assert.equal((await gateway(request('/api','POST',put(w,'technologies',sample()),origin,'https://evil.test'),ctx)).status,403);
 const deniedDelete={action:'delete',collection:'technologies',id:sample().id,confirmed:true,expectedRevision:w.revision};assert.equal((await gateway(request('/api','POST',deniedDelete),{...ctx,user:null})).status,401);assert.equal((await gateway(request('/api','POST',deniedDelete),{...ctx,user:{email:'other@example.test'}})).status,403);assert.equal((await gateway(request('/api','POST',deniedDelete,origin,'https://evil.test'),ctx)).status,403);

 assert.equal((await gateway(request('/api','POST',put(w,'technologies',sample()),'https://preview.netlify.app'),ctx)).status,404);
 assert.equal((await gateway(request('/api','PUT',put(w,'technologies',sample())),ctx)).status,405);
 assert.equal((await gateway(request('/api','POST',{...put(w,'technologies',sample()),expectedRevision:99}),ctx)).status,409);
 const success=await gateway(request('/api','POST',put(w,'technologies',sample())),ctx);assert.equal(success.status,200);assert.equal((await success.json()).technologies.length,1);
 assert.equal((await gateway(request('/api'),{...ctx,repository:null})).status,503);
 assert.equal((await gateway(request('/api?query=x'),ctx)).status,404);
 const failure=await gateway(request('/api'),{...ctx,repository:{get:async()=>{throw Error('SECRET_TOKEN')}}});assert.equal(failure.status,503);assert.doesNotMatch(await failure.text(),/SECRET_TOKEN/);
});
