import test from 'node:test';
import assert from 'node:assert/strict';
import {profile,normalizeSearchPreferences,discoveryResults,taskBundle} from './model.mjs';
import {CareerService} from './service.mjs';
import {MemoryCareerRepository,SqlCareerRepository} from './repository.mjs';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
const a='https://careers.example.com/jobs',b='https://jobs.example.org';
const candidate={summary:'Synthetic delivery candidate',roles:['Delivery'],locations:['Dubai'],onboarded:true};
const preferences={sources:[a,b],broaderSearch:false,instructions:'Prioritize technology delivery; avoid pure coding.'};
const opportunity={title:'Delivery lead',company:'Synthetic company',location:'Dubai',url:'https://employer.example.com/job/123',jd:'Synthetic delivery role',sourceStatus:'open',checkedAt:new Date().toISOString().slice(0,10),discoveredFrom:a};
const covered=[{url:a,status:'checked',matches:1,detail:''},{url:b,status:'blocked',matches:0,detail:'Sign-in required'}];
const result={opportunities:[opportunity],sourceCount:1,sourceCoverage:covered,instructionsApplied:'Filtered for delivery, excluded pure coding.'};
test('legacy preferences keep broad discovery, normalization deduplicates by canonical URL and rejects unsafe links',()=>{
 assert.deepEqual(profile(candidate).searchPreferences,{sources:[],broaderSearch:true,instructions:''});
 assert.deepEqual(normalizeSearchPreferences({sources:[a+'/?utm_source=footer#jobs'],instructions:'  Test  '}),{sources:[a],broaderSearch:true,instructions:'Test'});
 assert.throws(()=>normalizeSearchPreferences({sources:[a,a+'/?utm_medium=x']}),/Duplicate/);
 assert.throws(()=>normalizeSearchPreferences({broaderSearch:false}),/Add a source/);
 for(const url of ['http://example.com','https://user:pass@example.com','https://localhost','https://192.168.1.1','https://[::1]','https://0x7f000001','https://example.com:8080','https://foo.internal','https://example.com/?access_token=secret','file:///etc/passwd'])assert.throws(()=>normalizeSearchPreferences({sources:[url]}),url);
});
test('only discovery modes receive instructions; source-only validates every source before jobs',()=>{
 const p=profile({...candidate,searchPreferences:preferences});
 for(const mode of ['daily','company']){const task=taskBundle(p,[],{mode});assert.deepEqual(task.searchPreferences,preferences);assert.ok(task.discoveryInstructions.some(x=>x.includes('discoveredFrom')));}
 for(const mode of ['specific','tailor','profile']){const task=taskBundle(p,[],{mode});assert.equal(task.searchPreferences,undefined);assert.equal(task.profile.searchPreferences,undefined);}
 const normalized=discoveryResults(result,p);assert.equal(normalized.report.savedChecked,1);assert.equal(normalized.report.otherSourcesChecked,0);assert.equal(normalized.jobs[0].discoveredFrom,a);
 for(const patch of [{sourceCoverage:[]},{sourceCoverage:[covered[0],covered[0]]},{sourceCount:2},{opportunities:[{...opportunity,discoveredFrom:''}]},{opportunities:[{...opportunity,discoveredFrom:b}]},{instructionsApplied:''}])assert.throws(()=>discoveryResults({...result,...patch},p));
 const broad=profile({...candidate,searchPreferences:{...preferences,broaderSearch:true}});
 assert.equal(discoveryResults({...result,sourceCount:3,opportunities:[{...opportunity,discoveredFrom:''}]},broad).report.otherSourcesChecked,2);
 assert.equal(discoveryResults({opportunities:[],sourceCount:1},profile(candidate)).report.savedChecked,0);
});
test('isolated SQLite workspaces, queue revision, last scan and blocked outcome',async()=>{
 const db=new DatabaseSync(':memory:');db.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));const repo=new SqlCareerRepository(async(sql,args)=>db.prepare(sql).all(...args));
 const s=new CareerService(repo),otherRepo=repo.scope('identity:independent'),other=new CareerService(otherRepo);await otherRepo.register('candidate@example.test');
 const save=(svc,data,rev=0)=>svc.apply({action:'save-profile',revision:rev,data});
 await save(s,{...candidate,searchPreferences:preferences});await save(other,candidate);
 assert.deepEqual((await other.list()).profile.data.searchPreferences,{sources:[],broaderSearch:true,instructions:''});
 assert.deepEqual((await s.list()).profile.data.searchPreferences,preferences);
 const queue=async(svc,rev,mode='daily')=>{const q=await svc.apply({action:'request-discovery',revision:rev,data:{mode}});return svc.apply({action:'start-discovery',revision:q.revision})};
 const complete=(svc,run,data)=>svc.apply({action:'complete-discovery',revision:run.revision,runId:run.data.runId,data});
 let run=await queue(s,0);
 await assert.rejects(complete(s,run,{...result,sourceCoverage:[]}),/every saved source/);assert.equal((await s.list()).records.length,0);
 let done=await complete(s,run,result);assert.equal(done.data.lastScan.state,'partial');assert.equal(done.data.lastScan.newCount,1);assert.equal((await other.list()).records.length,0);
 run=await queue(s,done.revision);done=await complete(s,run,result);assert.equal(done.data.lastScan.duplicateCount,1);assert.equal((await s.list()).records.length,1);
 const before=done.data.lastDailyAt;run=await queue(s,done.revision);
 done=await complete(s,run,{opportunities:[],sourceCount:0,sourceCoverage:covered.map(x=>({...x,status:'blocked',matches:0,detail:'Portal unavailable'})),instructionsApplied:'No matching listings could be evaluated.'});assert.equal(done.data.state,'failed');assert.equal(done.data.lastScan.state,'failed');assert.equal(done.data.lastDailyAt,before);assert.equal((await s.list()).records.length,1);
 run=await queue(s,done.revision);await save(s,{...candidate,searchPreferences:{...preferences,instructions:'New instructions'}},1);
 await assert.rejects(complete(s,run,result),/Profile changed during search/);
 assert.equal((await other.list()).discovery.data.state,'idle');db.close();
});
test('source outcomes are not falsely published when all sources unverified',async()=>{
 const s=new CareerService(new MemoryCareerRepository());await s.apply({action:'save-profile',revision:0,data:{...candidate,searchPreferences:preferences}});const run=await s.apply({action:'start-discovery',revision:0,data:{mode:'daily'}});await assert.rejects(s.apply({action:'complete-discovery',revision:run.revision,runId:run.data.runId,data:{...result,sourceCount:0}}),/Record at least one checked source/);
});
