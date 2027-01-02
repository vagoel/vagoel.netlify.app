import test from 'node:test';import assert from 'node:assert/strict';
import {gateway} from './gateway.mjs';import {resolveCareerIdentity} from './access.mjs';import {MemoryCareerRepository,SqlCareerRepository} from './repository.mjs';
import {opportunity,profile,fit,dedupKey,emptyProfile,mailto,taskBundle,isActiveOpportunity} from './model.mjs';
import {docx,zip} from './documents.mjs';import {gateway as catalog} from '../tools/gateway.mjs';
const origin='https://www.vagoel.com',base='/tools/career-desk',repo=new MemoryCareerRepository(),ownerEmail='owner@example.test',collaboratorEmail='candidate@example.test',auth={ownerEmail,collaboratorEmail,repository:repo,user:{email:ownerEmail},signIn:()=>new Response('Login',{status:401,headers:{'x-nf-sign-in':base}})},candidate={...auth,user:null,identityUser:{id:'identity-candidate',email:collaboratorEmail,confirmedAt:new Date().toISOString()}},other={...auth,user:{email:'stranger@example.test'}},anonymous={...auth,user:null};
const get=(path='/api',a=auth)=>gateway(new Request(origin+base+path),a);
const post=(data,a=auth,from=origin)=>gateway(new Request(origin+base+'/api',{method:'POST',headers:{'Content-Type':'application/json',origin:from},body:JSON.stringify(data)}),a);
const evidence={id:'claim-1',claim:'Led a synthetic delivery project.',source:'Fictional CV',verified:true};
const job={title:'Synthetic delivery lead',company:'Example employer',location:'Abu Dhabi',url:'https://example.test/jobs/123?utm_source=test',jd:'A fictional opportunity.',checkedAt:new Date().toISOString().slice(0,10),sourceStatus:'open',requirements:[{text:'Delivery leadership',kind:'required',state:'met',evidenceIds:['claim-1']}]};
test('two independently authenticated accounts only; ACL is fail closed',async()=>{
 for(const path of ['', '/api','/app.css','/app.js','/pdf.mjs','/pdf.worker.mjs']){assert.equal((await get(path)).status,200);assert.equal((await get(path,candidate)).status,200);assert.equal((await get(path,other)).status,403);assert.equal((await get(path,anonymous)).status,path===''?303:401);assert.equal((await get(path,{...auth,collaboratorEmail:''})).status,503)}
 assert.equal((await get('/api',{...auth,collaboratorEmail:ownerEmail})).status,503);
 assert.equal((await get('/api',{...auth,user:{email:collaboratorEmail}})).status,403,'collaborator cannot authenticate via team identity');
 assert.equal((await get('/api',{...candidate,identityUser:{...candidate.identityUser,confirmedAt:undefined}})).status,403,'unconfirmed or offline-claim fallback identity denied');
 assert.equal((await get('/api',{...candidate,identityUser:{...candidate.identityUser,email:'stranger@example.test'}})).status,403);
 assert.equal((await get('/api',{...candidate,identityUser:{...candidate.identityUser,email:ownerEmail}})).status,403,'app identity cannot impersonate team owner');
 assert.equal((await get('/api',{...candidate,identityUser:{...candidate.identityUser,id:''}})).status,403);
 const spoof=await gateway(new Request(origin+base+'/api',{headers:{'X-User-Email':collaboratorEmail,'X-Netlify-Identity':JSON.stringify(candidate.identityUser),Cookie:'nf_jwt=forged'}}),anonymous);assert.equal(spoof.status,401);
 for(const path of ['/sign-in','/sign-in/app.css','/sign-in/app.js']){const r=await get(path,anonymous);assert.equal(r.status,200);assert.doesNotMatch(await r.text(),/owner@example.test|candidate@example.test|Synthetic delivery lead/);assert.equal(r.headers.get('cache-control'),'private, no-store')}
 assert.equal((await get('/owner-sign-in',anonymous)).headers.get('x-nf-sign-in'),base);
 assert.equal((await get('/owner-sign-in',other)).status,403);
 assert.equal((await get('/owner-sign-in',auth)).headers.get('location'),base);
 assert.equal(await resolveCareerIdentity(auth.user,ownerEmail,()=>{throw Error('Owner should not fetch identity')}),null);
 assert.equal(await resolveCareerIdentity(null,ownerEmail,()=>{throw Error('Backend failure')}),null);
 assert.deepEqual(await resolveCareerIdentity(null,ownerEmail,async()=>candidate.identityUser),candidate.identityUser);
 assert.equal((await get('/api')).headers.get('cache-control'),'private, no-store');assert.equal((await get('/api')).headers.get('access-control-allow-origin'),null);
 const html=await (await get('')).text();assert.doesNotMatch(html,/owner@example|candidate@example|Synthetic delivery lead/);
 const c=await (await catalog(new Request(origin+'/tools'),candidate)).text();assert.match(c,/Career Desk/);assert.doesNotMatch(c,/Dubai Research Desk|Abu Dhabi Research Desk|My Notes|Tech Stack Builder|LinkedIn Learning|href="\/analytics"/);
 const {gateway:notes}=await import('../notes/gateway.mjs'),{gateway:stack}=await import('../tech-stack/gateway.mjs'),{gateway:learning}=await import('../linkedin-learning/gateway.mjs');
 for(const [handle,path] of [[notes,'/tools/notes/api'],[stack,'/tools/tech-stack/api'],[learning,'/tools/linkedin-learning/api']])assert.notEqual((await handle(new Request(origin+path),candidate)).status,200);
 const a=await (await catalog(new Request(origin+'/tools'),anonymous)).text();assert.doesNotMatch(a,/Career Desk|\/tools\/career-desk/);
 const stranger=await (await catalog(new Request(origin+'/tools'),other)).text();assert.doesNotMatch(stranger,/Career Desk/);
});
test('CSRF, origin, query and method deny',async()=>{
 assert.equal((await post({action:'save-profile',revision:0,data:{}},auth,'https://other.test')).status,403);
 assert.equal((await gateway(new Request('https://example.test'+base+'/api'),auth)).status,404);
 assert.equal((await get('/api?x=1')).status,404);assert.equal((await get('/private.json')).status,404);
 assert.equal((await gateway(new Request(origin+base+'/api',{method:'DELETE'}),auth)).status,405)
});
test('CRUD profile and opportunities, conflict protection and per-user dedup',async()=>{
 const initial=await (await get()).json();assert.equal(initial.profile.revision,0);assert.deepEqual(initial.records,[]);
 let r=await post({action:'save-profile',revision:0,data:{name:'Synthetic candidate',evidence:[evidence],roles:['Delivery leadership'],locations:['UAE']}});assert.equal(r.status,200);assert.equal((await r.json()).revision,1);
 r=await post({action:'save-job',revision:0,data:job});assert.equal(r.status,200);let item=await r.json();assert.equal(item.data.requirements[0].state,'met');
 assert.equal((await post({action:'save-job',revision:0,data:{...job,url:'https://example.test/jobs/123?utm_source=another'}})).status,409);
 assert.equal((await post({action:'save-job',id:item.id,revision:0,data:job})).status,409);
 r=await post({action:'save-job',id:item.id,revision:1,data:{...item.data,status:'Shortlisted',draft:{resume:'Synthetic proof',cover:'Draft only',email:'Please review',recipient:'someone@example.test',subject:'Draft',evidenceIds:['claim-1']}}});assert.equal(r.status,200);item=await r.json();assert.equal(item.revision,2);
 assert.deepEqual((await (await get('/api',candidate)).json()).records,[]);
 assert.equal((await post({action:'delete-job',id:item.id,revision:1})).status,409);assert.equal((await post({action:'delete-job',id:item.id,revision:2})).status,200);assert.deepEqual((await (await get()).json()).records,[]);
});
test('matching cannot credit unverified evidence; closed and excluded sources excluded',()=>{
 const p=profile({...emptyProfile,evidence:[evidence]});assert.equal(fit(job,p).eligible,true);
 const q=profile({...emptyProfile,evidence:[{...evidence,verified:false}]});assert.equal(opportunity(job,q).requirements[0].state,'unknown');assert.equal(fit(job,q).eligible,false);
 assert.equal(fit({...job,sourceStatus:'closed'},p).eligible,false);assert.equal(fit(job,{...p,excludedCompanies:['Example employer']}).eligible,false);
 assert.throws(()=>opportunity({...job,url:'javascript:alert(1)'},p));assert.throws(()=>opportunity({...job,checkedAt:''},p));assert.throws(()=>opportunity({...job,postedAt:'2026-02-31'},p));
 assert.equal(dedupKey(job),'https://example.test/jobs/123');assert.match(mailto({recipient:'a@example.test',subject:'Example & test',email:'Line 1\nLine 2'}),/Example%20%26%20test/);
 assert.equal(taskBundle(p,[job]).type,'career-desk-task');
});
test('minimal DOCX and ZIP generated offline',()=>{const d=docx('A & B\nSynthetic CV');assert.equal(new DataView(d.buffer).getUint32(0,true),0x04034b50);assert.match(new TextDecoder().decode(d),/A &amp; B/);assert.match(new TextDecoder().decode(zip({'resume.docx':d,'email.txt':'draft'})),/email.txt/)});
test('SQLite adapter exercises actual schema, CAS and both duplicate constraints',async()=>{
 const {DatabaseSync}=await import('node:sqlite'),{readFileSync}=await import('node:fs'),db=new DatabaseSync(':memory:');
 db.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));
 const repo=new SqlCareerRepository(async(sql,params)=>db.prepare(sql).all(...params));
 const {CareerService}=await import('./service.mjs'),s=new CareerService(repo);
 await s.apply({action:'save-profile',revision:0,data:{evidence:[evidence]}});
 const r=await s.apply({action:'save-job',revision:0,data:{...job,externalId:'E-123'}});
 await assert.rejects(s.apply({action:'save-job',revision:0,data:{...job,url:'https://example.test/alternate',externalId:'E-123'}}),/already exists/);
 await assert.rejects(s.apply({action:'save-job',revision:0,data:{...job,url:'https://example.test/jobs/123?utm_source=else'}}),/already exists/);
 assert.equal((await s.list()).records.length,1);
 const u=await s.apply({action:'save-job',id:r.id,revision:1,data:{...r.data,status:'Shortlisted'}});
 assert.equal(u.revision,2);await assert.rejects(s.apply({action:'delete-job',id:r.id,revision:1}),/changed elsewhere/);
 await s.apply({action:'delete-job',id:r.id,revision:2});assert.equal((await s.list()).records.length,0);db.close();
});

test('onboarding accepts any single source without inventing roles, suggests CV-based tracks',async()=>{
 const {hasProfileInput,profileReady,suggestRoleTracks,discoveryRank}=await import('./model.mjs');
 for(const data of [{linkedinUrl:'https://www.linkedin.com/in/example/?trk=x'},{summary:'Enterprise observability solution consultant'},{resumes:[{id:'cv',name:'Resume',text:'Senior BI and analytics delivery manager'}]}])assert.equal(hasProfileInput(profile(data)),true);
 assert.equal(hasProfileInput(profile({})),false);assert.equal(profileReady(profile({summary:'A summary'})),false);
 assert.equal(profile({linkedinUrl:'https://www.linkedin.com/in/example/?trk=x'}).linkedinUrl,'https://www.linkedin.com/in/example/');
 assert.throws(()=>profile({linkedinUrl:'https://example.test/in/other'}),/LinkedIn profile/);
 assert.ok(suggestRoleTracks(profile({summary:'Enterprise observability and platform engineering; client engagement and data analytics'})).includes('Enterprise platforms & automation'));
 assert.equal(profileReady(profile({summary:'A summary',roles:['Analyst'],locations:['Dubai'],onboarded:true})),true);
 const p=profile({summary:'Project delivery',evidence:[{...evidence,verified:false}]});
 assert.equal(discoveryRank({...job,researchPriority:'promising'},p).label,'Promising · review');
 assert.equal(fit(job,p).eligible,false);
});
test('authenticated discovery queue, owner-only worker, source verification, dedup, resume and profile analysis',async()=>{
 const repo=new MemoryCareerRepository(),a={...auth,repository:repo},b={...candidate,repository:repo};
 let r=await post({action:'request-discovery',revision:0,data:{mode:'daily'}},a);assert.equal(r.status,400);
 await post({action:'save-profile',revision:0,data:{summary:'Synthetic delivery CV',roles:['Delivery'],locations:['UAE'],onboarded:true}},a);
 r=await post({action:'request-discovery',revision:0,data:{mode:'daily'}},a);assert.equal(r.status,200);let d=await r.json();assert.equal(d.data.state,'queued');
 assert.equal((await post({action:'start-discovery',revision:d.revision},b)).status,403);
 r=await post({action:'start-discovery',revision:d.revision},a);assert.equal(r.status,200);d=await r.json();assert.equal(d.data.state,'running');
 assert.equal((await post({action:'complete-discovery',revision:d.revision,runId:'wrong',data:{opportunities:[],sourceCount:1}},a)).status,409);
 assert.equal((await post({action:'complete-discovery',revision:d.revision,runId:d.data.runId,data:{opportunities:[{...job,sourceStatus:'unverified'}],sourceCount:1}},a)).status,400);
 assert.equal((await post({action:'complete-discovery',revision:d.revision,runId:d.data.runId,data:{opportunities:[job],sourceCount:1}},b)).status,403);
 r=await post({action:'complete-discovery',revision:d.revision,runId:d.data.runId,data:{opportunities:[{...job,researchPriority:'promising'},job],sourceCount:2}},a);assert.equal(r.status,200);d=await r.json();assert.equal(d.data.newCount,1);assert.equal(d.data.duplicateCount,1);assert.ok(d.data.lastDailyAt);
 const result=await(await get('/api',a)).json();assert.equal(result.records.length,1);assert.equal(result.discovery.data.state,'completed');assert.equal(result.records[0].data.researchPriority,'promising');
 assert.equal((await get('/api',{...anonymous,repository:repo})).status,401);
 const row=await repo.get('profile');await post({action:'save-profile',revision:row.revision,data:{linkedinUrl:'https://www.linkedin.com/in/example/',onboarded:false}},a);
 r=await post({action:'request-discovery',revision:d.revision,data:{mode:'profile'}},a);d=await r.json();assert.equal(d.data.mode,'profile');
 d=await(await post({action:'start-discovery',revision:d.revision},a)).json();
 r=await post({action:'complete-discovery',revision:d.revision,runId:d.data.runId,data:{analysis:{summary:'Public synthetic profile',roles:['Delivery'],headline:'Project manager'}}},a);assert.equal(r.status,200);assert.deepEqual((await r.json()).data.analysis.roles,['Delivery']);
});

test('CV match separates full matches, partial context, gaps and unknown criteria',async()=>{
 const {matchCoverage}=await import('./model.mjs');
 const p=profile({evidence:[evidence,{id:'unconfirmed',claim:'CV mentions data engineering',source:'CV',verified:false}]});
 const input={...job,requirements:[...job.requirements,{text:'Data engineering',kind:'required',state:'unknown',evidenceIds:['unconfirmed']},{text:'Specialized certification',kind:'required',state:'gap',evidenceIds:['unconfirmed']},{text:'Another requirement',kind:'required',state:'unknown',evidenceIds:['missing']},{text:'Nice to have',kind:'preferred',state:'unknown',evidenceIds:['unconfirmed']}]};
 const f=matchCoverage(input,p);assert.equal(f.percent,38);assert.equal(f.provisional,1);assert.equal(f.met,1);assert.equal(f.linked,1);assert.equal(f.gaps,1);assert.equal(f.unknown,2);assert.equal(f.eligible,false);
 assert.equal(matchCoverage({...job,requirements:[]},p).percent,null);
 assert.equal(matchCoverage({...job,requirements:[{text:'Undocumented',kind:'required',state:'unknown',evidenceIds:[]}]},p).percent,null);
});

test('application preparation is queued by owner, worker completes only selected job and preserves existing work',async()=>{
 const repo=new MemoryCareerRepository(),a={...auth,repository:repo},b={...candidate,repository:repo};
 const p={summary:'Synthetic candidate',roles:['Delivery'],locations:['UAE'],onboarded:true,evidence:[evidence,{id:'u',claim:'Unconfirmed',source:'CV',verified:false}],resumes:[{id:'cv-1',name:'Delivery CV',text:'Synthetic delivery experience'}]};
 await post({action:'save-profile',revision:0,data:p},a);
 const row=await(await post({action:'save-job',revision:0,data:job},a)).json();
 const otherRow=await(await post({action:'save-job',revision:0,data:{...job,url:'https://example.test/jobs/456'}},a)).json();
 const draft={resume:'Synthetic CV',cover:'Synthetic cover',email:'Synthetic email',subject:'Application',recipient:'',resumeVariantId:'cv-1',evidenceIds:['claim-1']};
 assert.equal((await post({action:'request-discovery',revision:0,data:{mode:'tailor',opportunityId:'bad'}},a)).status,400);
 let d=await(await post({action:'request-discovery',revision:0,data:{mode:'tailor',opportunityId:row.id}},a)).json();
 assert.equal(d.data.state,'queued');assert.equal(d.data.mode,'tailor');assert.equal(d.data.opportunityRevision,row.revision);
 assert.equal((await post({action:'request-discovery',revision:d.revision,data:{mode:'daily'}},a)).status,409);
 assert.equal((await post({action:'start-discovery',revision:d.revision},b)).status,403);
 d=await(await post({action:'start-discovery',revision:d.revision},a)).json();
 const complete=(v,actor=a)=>post({action:'complete-discovery',revision:d.revision,runId:d.data.runId,data:{draft:v}},actor);
 assert.equal((await complete(draft,b)).status,403);
 assert.equal((await complete({...draft,resumeVariantId:'missing'})).status,400);
 assert.equal((await complete({...draft,evidenceIds:['u']})).status,400);
 assert.equal((await complete({...draft,recipient:'someone@example.test'})).status,400);
 assert.equal((await complete({...draft,cover:''})).status,400);
 let response=await complete(draft);assert.equal(response.status,200);d=await response.json();assert.equal(d.data.state,'completed');assert.equal(d.data.lastDailyAt,'');
 assert.equal((await repo.get(row.id)).data.draft.resumeVariantId,'cv-1');assert.equal((await repo.get(row.id)).data.status,'Draft ready');assert.equal((await repo.get(otherRow.id)).data.draft,null);
 assert.equal((await post({action:'request-discovery',revision:d.revision,data:{mode:'tailor',opportunityId:row.id}},a)).status,409);
 d=await(await post({action:'request-discovery',revision:d.revision,data:{mode:'tailor',opportunityId:otherRow.id}},a)).json();
 d=await(await post({action:'start-discovery',revision:d.revision},a)).json();
 await post({action:'save-job',id:otherRow.id,revision:otherRow.revision,data:{...otherRow.data,rationale:'Candidate edit'}},a);
 assert.equal((await complete(draft)).status,409);assert.equal((await repo.get(otherRow.id)).data.rationale,'Candidate edit');assert.equal((await repo.get(otherRow.id)).data.draft,null);
 response=await post({action:'fail-discovery',revision:d.revision,runId:d.data.runId,data:{note:'Opportunity changed'}},a);assert.equal(response.status,200);
});

test('active scope retains reviewable jobs and excludes historical and closed roles',()=>{
 const preferences=profile({...emptyProfile,excludedCompanies:['Example Excluded']});
 for(const status of ['For review','Shortlisted','Draft ready'])assert.equal(isActiveOpportunity({...job,status},preferences),true);
 for(const status of ['Applied','Rejected','Archived'])assert.equal(isActiveOpportunity({...job,status},preferences),false);
 assert.equal(isActiveOpportunity({...job,status:'For review',sourceStatus:'closed'},preferences),false);
 assert.equal(isActiveOpportunity({...job,status:'For review',sourceStatus:'unverified'},preferences),true);
 assert.equal(isActiveOpportunity({...job,status:'For review',company:'EXAMPLE EXCLUDED'},preferences),false);
});

test('private original template and formatted exports retain source styles and reject stale work',async()=>{
 const {CareerService}=await import('./service.mjs'),{encode,signature}=await import('./resume-assets.mjs');
 const repo=new MemoryCareerRepository(),s=new CareerService(repo);
 const word=(value,style='original')=>encode(zip({'[Content_Types].xml':'<Types/>','word/styles.xml':'<styles>'+style+'</styles>','word/document.xml':'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:pPr><w:spacing w:after="10"/></w:pPr><w:r><w:rPr><w:b/></w:rPr><w:t>'+value+'</w:t></w:r></w:p><w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr></w:body></w:document>'}));
 const src=word('Candidate source'),out=word('Tailored source'),pdf=encode(new TextEncoder().encode('%PDF-1.4\nSynthetic PDF test\n%%EOF'));
 const variant={id:'cv1',name:'Fictional CV',text:'Fictional experience only'};await s.apply({action:'save-profile',revision:0,data:{...emptyProfile,name:'Example',resumes:[variant]}});
 const t=await s.apply({action:'save-template',id:'cv1',revision:0,data:{name:'source.docx',docx:src}});
 assert.equal(t.name,'source.docx');assert.ok(t.templateHash);assert.equal('docx' in t,false);
 assert.equal((await s.apply({action:'get-template',id:'cv1',revision:0})).data.docx,src);
 await assert.rejects(s.apply({action:'save-template',id:'cv1',revision:0,data:{name:'other.docx',docx:src}}),/Template changed/);
 const draft={resume:'Fictional tailored text',resumeVariantId:'cv1',cover:'Cover',email:'Email',subject:'Application',recipient:'',evidenceIds:[]};
 const row=await s.apply({action:'save-job',revision:0,data:{...job,draft}}),draftHash=await signature(draft);
 const command={action:'save-formatted-resume',id:row.id,revision:row.revision,data:{draftHash,templateHash:t.templateHash,docx:out,pdf}};
 await assert.rejects(s.apply(command,{worker:false}),/Only the authorized worker/);
 await assert.rejects(s.apply({...command,data:{...command.data,docx:word('Tailored','changed styles')}}),/Original styling/);
 const saved=await s.apply(command);assert.ok(saved.docxHash&&saved.pdfHash);assert.equal('pdf' in saved,false);
 assert.equal((await s.apply({action:'get-formatted-resume',id:row.id,revision:0})).data.pdf,pdf);
 const feed=await s.list();assert.equal(feed.records[0].draftHash,draftHash);assert.equal(feed.assets.length,2);assert.ok(feed.assets.every(a=>!('docx' in a)&&!('pdf' in a)));assert.doesNotMatch(JSON.stringify(feed),new RegExp(src.slice(0,70)));
 const beforeProfile=await repo.get('profile'),beforeJob=await repo.get(row.id),replacement=word('Replacement original');
 const nextTemplate=await s.apply({action:'save-template',id:'cv1',revision:t.revision,data:{name:'replacement.docx',docx:replacement}});
 assert.notEqual(nextTemplate.templateHash,t.templateHash);assert.deepEqual(await repo.get('profile'),beforeProfile);assert.deepEqual(await repo.get(row.id),beforeJob);
 assert.equal((await s.apply({action:'get-template',id:'cv1',revision:0})).data.docx,replacement);
 await assert.rejects(s.apply({action:'get-formatted-resume',id:row.id,revision:0}),/not ready/);await assert.rejects(s.apply(command),/Draft or template changed/);
 await assert.rejects(s.apply({action:'remove-template',id:'cv1',revision:nextTemplate.revision}),/Unknown action/);
 assert.equal((await s.list()).assets.length,2);
 const edited=await s.apply({action:'save-job',id:row.id,revision:row.revision,data:{...row.data,draft:{...draft,resume:'Changed'}}});
 await assert.rejects(s.apply({action:'get-formatted-resume',id:row.id,revision:0}),/not ready/);await assert.rejects(s.apply(command),/Draft or template changed/);
 await s.apply({action:'delete-job',id:row.id,revision:edited.revision});assert.equal((await s.list()).assets.length,1);
 await s.apply({action:'save-profile',revision:beforeProfile.revision,data:{...beforeProfile.data,resumes:[]}});
 assert.equal((await s.list()).assets.length,0);
});


test('mobile HTTP downloads deliver exact verified bytes, enforce authentication and reject stale versions',async()=>{
 const {CareerService}=await import('./service.mjs'),{encode,signature}=await import('./resume-assets.mjs'),{unzipSync,strFromU8}=await import('fflate');
 const repo=new MemoryCareerRepository(),service=new CareerService(repo),a={...auth,repository:repo},b={...candidate,repository:repo};
 const word=content=>zip({'[Content_Types].xml':'<Types/>','word/styles.xml':'<styles/>','word/document.xml':'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>'+content+'</w:t></w:r></w:p></w:body></w:document>'});
 const original=word('Synthetic original'),formatted=word('Synthetic formatted'),pdf=new TextEncoder().encode('%PDF-1.4\nSynthetic PDF test\n%%EOF');
 await service.apply({action:'save-profile',revision:0,data:{...emptyProfile,resumes:[{id:'cv-1',name:'Example CV',text:'Synthetic only'}]}});
 const template=await service.apply({action:'save-template',id:'cv-1',revision:0,data:{name:'Example CV.docx',docx:encode(original)}});
 const d={resume:'Tailored CV',cover:'Dear Hiring Team,\nExample & <text>',email:'Line 1\nLine 2',subject:'Example & test',recipient:'hello@example.test',resumeVariantId:'cv-1',evidenceIds:[]},row=await service.apply({action:'save-job',revision:0,data:{...job,draft:d}}),path='/documents/'+row.id;
 assert.equal((await get(path+'/resume.pdf',a)).status,409,'pending returns a clear response rather than a fake PDF');
 const pendingZip=unzipSync(new Uint8Array(await(await get(path+'/application-pack.zip',a)).arrayBuffer()));assert.ok(pendingZip['resume-draft.txt']);assert.ok(!pendingZip['resume.pdf']);
 await service.apply({action:'save-formatted-resume',id:row.id,revision:row.revision,data:{draftHash:await signature(d),templateHash:template.templateHash,docx:encode(formatted),pdf:encode(pdf)}});
 for(const actor of [a]){
  for(const [name,type,expected] of [['resume.docx','application/vnd.openxmlformats-officedocument.wordprocessingml.document',formatted],['resume.pdf','application/pdf',pdf],['resume-preview.pdf','application/pdf',pdf]]){
   const response=await get(path+'/'+name,actor);assert.equal(response.status,200);assert.equal(response.headers.get('content-type'),type);assert.equal(response.headers.get('cache-control'),'private, no-store');assert.equal(response.headers.get('vary'),'Cookie');
   assert.match(response.headers.get('content-disposition'),name==='resume-preview.pdf'?/^inline; filename="[^"]+\.pdf"$/:/^attachment; filename="[^"]+\.(?:docx|pdf)"$/);assert.equal(Number(response.headers.get('content-length')),expected.length);
   assert.deepEqual(new Uint8Array(await response.arrayBuffer()),expected);
  }
  const url=origin+base+path+'/resume-preview.pdf';
  const ranged=await gateway(new Request(url,{headers:{Range:'bytes=0-4'}}),actor);assert.equal(ranged.status,206);assert.equal(ranged.headers.get('content-range'),'bytes 0-4/'+pdf.length);assert.equal(await ranged.text(),'%PDF-');
  const suffix=await gateway(new Request(url,{headers:{Range:'bytes=-5'}}),actor);assert.equal(suffix.status,206);assert.equal(await suffix.text(),'%%EOF');
  const invalid=await gateway(new Request(url,{headers:{Range:'bytes=999999-'}}),actor);assert.equal(invalid.status,416);
  const head=await gateway(new Request(url,{method:'HEAD'}),actor);assert.equal(head.status,200);assert.equal(Number(head.headers.get('content-length')),pdf.length);assert.equal(await head.text(),'');
  const wordRes=await get('/templates/cv-1/original.docx',actor);assert.ok(wordRes.headers.get('content-disposition').endsWith('Example-CV.docx"'));assert.deepEqual(new Uint8Array(await wordRes.arrayBuffer()),original);
  const cover=await get(path+'/cover-letter.docx',actor);assert.equal(cover.status,200);assert.match(strFromU8(unzipSync(new Uint8Array(await cover.arrayBuffer()))['word/document.xml']),/Example &amp; &lt;text&gt;/);
  assert.equal((await get(path+'/cover-letter.pdf',actor)).status,409);assert.equal((await get(path+'/cover-letter-print.html',actor)).status,404);const html=await(await get('/cover-templates/default/preview.html',actor)).text();assert.match(html,/Example only/);
  assert.equal(await(await get(path+'/email.txt',actor)).text(),'To: hello@example.test\r\nSubject: Example & test\r\n\r\nLine 1\r\nLine 2');
  const files=unzipSync(new Uint8Array(await(await get(path+'/application-pack.zip',actor)).arrayBuffer()));assert.deepEqual(files['resume.docx'],formatted);assert.deepEqual(files['resume.pdf'],pdf);assert.notEqual(files['cover-letter.docx'],undefined);assert.ok(!files['resume-draft.txt']);
 }
 for(const pathToFile of [path+'/resume.docx',path+'/resume.pdf',path+'/application-pack.zip',path+'/email.txt','/templates/cv-1/original.docx']){
  assert.equal((await get(pathToFile,b)).status,404);assert.equal((await get(pathToFile,{...anonymous,repository:repo})).status,401);assert.equal((await get(pathToFile,{...other,repository:repo})).status,403);
  assert.equal((await get(pathToFile+'?token=guess',a)).status,404);
  assert.equal((await gateway(new Request(origin+base+pathToFile,{method:'POST'}),a)).status,405)
 }
 assert.equal((await get(path+'/resumeXpdf',a)).status,404);
 assert.equal(mailto(d),'mailto:hello@example.test?subject=Example%20%26%20test&body=Line%201%0D%0ALine%202');
 await service.apply({action:'save-job',id:row.id,revision:row.revision,data:{...row.data,draft:{...d,resume:'Changed'}}});
 assert.equal((await get(path+'/resume.pdf',a)).status,409);
 await service.apply({action:'delete-job',id:row.id,revision:row.revision+1});assert.equal((await get(path+'/resume.docx',a)).status,404);
});


test('cover letter HTTP files and template endpoints are authenticated and workspace scoped',async()=>{
 const {CareerService}=await import('./service.mjs'),{encode}=await import('./resume-assets.mjs'),{coverSignature,coverTemplateSample}=await import('./cover-letter.mjs'),{unzipSync}=await import('fflate');
 const repo=new MemoryCareerRepository(),s=new CareerService(repo),a={...auth,repository:repo},b={...candidate,repository:repo};
 await s.apply({action:'save-profile',revision:0,data:{...emptyProfile,name:'Synthetic candidate'}});
 await s.apply({action:'save-cover-template',revision:0,data:{name:'Custom.docx',docx:encode(coverTemplateSample())}});
 const row=await s.apply({action:'save-job',revision:0,data:{...job,draft:{cover:'Dear Hiring Team,\nExample',email:'Text',subject:'Application'}}}),path='/documents/'+row.id;
 const sample=await get('/cover-templates/default/original.docx',a);assert.equal(sample.status,200);
 const editorial=await get('/cover-templates/editorial/original.docx',a);assert.equal(editorial.status,200);assert.equal((await get('/cover-templates/editorial/original.docx',{...anonymous,repository:repo})).status,401);assert.match(await(await get('/cover-templates/editorial/preview.html',b)).text(),/class="editorial"/);
 const source=await s.apply({action:'get-cover-source',id:row.id,revision:0}),pdf=new TextEncoder().encode('%PDF-1.4\nSynthetic PDF\n%%EOF');
 assert.equal((await get(path+'/cover-letter.pdf',a)).status,409);
 await s.apply({action:'save-formatted-cover',id:row.id,revision:row.revision,data:{draftHash:await coverSignature(row.data),sourceHash:source.sourceHash,pdf:encode(pdf)}});
 for(const [name,kind,bytes] of [['cover-letter.docx','attachment',source.bytes],['cover-letter.pdf','attachment',pdf],['cover-preview.pdf','inline',pdf]]){
  const response=await get(path+'/'+name,a);assert.equal(response.status,200);assert.ok(response.headers.get('content-disposition').startsWith(kind));assert.deepEqual(new Uint8Array(await response.arrayBuffer()),bytes);assert.equal(response.headers.get('cache-control'),'private, no-store');
  assert.equal((await get(path+'/'+name,b)).status,404);assert.equal((await get(path+'/'+name,{...anonymous,repository:repo})).status,401);
 }
 assert.equal((await get('/cover-templates/custom/original.docx',b)).status,404);
 const pack=unzipSync(new Uint8Array(await(await get(path+'/application-pack.zip',a)).arrayBuffer()));assert.deepEqual(pack['cover-letter.pdf'],pdf);assert.deepEqual(pack['cover-letter.docx'],source.bytes);
});

test('independent confirmed accounts: SQL and memory enforce tenant isolation including assets, dedup and requests',async()=>{
 const {DatabaseSync}=await import('node:sqlite'),{readFileSync}=await import('node:fs'),{encode}=await import('./resume-assets.mjs');
 const db=new DatabaseSync(':memory:');db.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));
 // Legacy data remains accessible only to the owner even after additive schema setup.
 for(const repo of [new MemoryCareerRepository(),new SqlCareerRepository(async(sql,params)=>db.prepare(sql).all(...params))]){
  const allow='candidate@example.test, alternate@example.test',a={...candidate,collaboratorEmail:allow,repository:repo},b={...a,identityUser:{...a.identityUser,id:'identity-other',email:'alternate@example.test'}},o={...auth,collaboratorEmail:allow,repository:repo};
  const resume=(text)=>({summary:text,roles:['Delivery'],locations:['UAE'],onboarded:true,resumes:[{id:'cv-1',name:text,text}]});
  for(const [actor,name] of [[o,'Owner legacy'],[a,'Candidate Alpha'],[b,'Candidate Beta']]){
   assert.equal((await get('/api',actor)).status,200);
   assert.equal((await post({action:'save-profile',revision:0,data:resume(name)},actor)).status,200);
  }
  const sampleDocx=label=>zip({'[Content_Types].xml':'<Types/>','word/styles.xml':'<styles/>','word/document.xml':'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>'+label+'</w:t></w:r></w:p></w:body></w:document>'});
  for(const [actor,name] of [[o,'Owner template'],[a,'Alpha template'],[b,'Beta template']]){
   const r=await post({action:'save-template',id:'cv-1',revision:0,data:{name:name+'.docx',docx:encode(sampleDocx(name))}},actor);assert.equal(r.status,200,await r.clone().text());
  }
  const j1=await(await post({action:'save-job',revision:0,data:{...job,externalId:'same-job',title:'Alpha job'}},a)).json();
  const j2=await(await post({action:'save-job',revision:0,data:{...job,externalId:'same-job',title:'Beta job'}},b)).json();
  assert.notEqual(j1.id,j2.id);assert.equal((await post({action:'save-job',revision:0,data:{...job,externalId:'same-job'}},a)).status,409);
  assert.equal((await post({action:'save-job',id:j1.id,revision:1,data:job},b)).status,404);
  assert.equal((await post({action:'delete-job',id:j1.id,revision:1},b)).status,404);
  assert.equal((await get('/documents/'+j1.id+'/resume-draft.txt',b)).status,404);
  assert.equal((await get('/api?workspace=identity:identity-candidate',b)).status,404);
  const template=await get('/templates/cv-1/original.docx',b);assert.deepEqual(new Uint8Array(await template.arrayBuffer()),sampleDocx('Beta template'));
  const q=await post({action:'request-discovery',revision:0,data:{mode:'tailor',opportunityId:j1.id}},a);assert.equal(q.status,200);
  assert.equal((await post({action:'request-discovery',revision:0,data:{mode:'tailor',opportunityId:j1.id}},b)).status,404);
  for(const [actor,name,j] of [[o,'Owner legacy',null],[a,'Candidate Alpha',j1],[b,'Candidate Beta',j2]]){
   const data=await(await get('/api',actor)).json();assert.equal(data.profile.data.summary,name);assert.deepEqual(data.records.map(r=>r.id),j?[j.id]:[]);assert.equal(data.discovery.data.state,actor===a?'queued':'idle');assert.equal(data.assets.length,1);
  }
  // Renamed, allowlisted email preserves the same account; recreated provider
  // subject reusing an email cannot inherit the old user's records.
  const renamed={...a,collaboratorEmail:'renamed@example.test',identityUser:{...a.identityUser,email:'renamed@example.test'}};
  assert.equal((await(await get('/api',renamed)).json()).profile.data.summary,'Candidate Alpha');
  const recreated={...a,identityUser:{...a.identityUser,id:'new-subject'}};
  assert.equal((await(await get('/api',recreated)).json()).profile.revision,0);
  assert.equal((await get('/api',{...a,collaboratorEmail:'alternate@example.test'})).status,403);
 }
 db.close();
});


test('explicit owner-operated worker selects only authorized task and cannot edit candidate records',async()=>{
 const {DatabaseSync}=await import('node:sqlite'),{readFileSync}=await import('node:fs');
 const db=new DatabaseSync(':memory:');db.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));
 for(const repository of [new MemoryCareerRepository(),new SqlCareerRepository(async(sql,params)=>db.prepare(sql).all(...params))]){
  const emails='candidate@example.test,alternate@example.test',o={...auth,repository,collaboratorEmail:emails,multiWorker:true},a={...candidate,repository,collaboratorEmail:emails,multiWorker:true},b={...a,identityUser:{...a.identityUser,id:'identity-beta',email:'alternate@example.test'}};
  const route=(path,actor,c)=>gateway(new Request(origin+base+path,c?{method:'POST',headers:{'Content-Type':'application/json',origin},body:JSON.stringify(c)}:{}),actor);
  const scope='?worker='+encodeURIComponent('identity:identity-candidate'),scopeB='?worker='+encodeURIComponent('identity:identity-beta');
  const p=name=>({name,summary:name+' delivery experience',roles:['Delivery'],locations:['UAE'],onboarded:true,dailyDiscovery:false});
  for(const [actor,name] of [[a,'Alpha'],[b,'Beta']])assert.equal((await post({action:'save-profile',revision:0,data:p(name)},actor)).status,200);
  const row=await(await post({action:'save-job',revision:0,data:job},a)).json();
  assert.equal((await get('/api'+scope,o)).status,403);
  assert.equal((await get('/worker-workspaces',a)).status,403);
  assert.equal((await get('/api'+scope,a)).status,403);
  assert.equal((await get('/api'+scope,b)).status,403);
  assert.equal((await get('/api'+scope,{...o,multiWorker:false})).status,403);
  assert.equal((await get('/api'+scope,{...anonymous,repository})).status,401);
  assert.equal((await post({action:'request-discovery',revision:0,data:{mode:'tailor',opportunityId:row.id}},a)).status,200);
  const index=(await(await get('/worker-workspaces',o)).json()).workspaces;
  assert.equal(index.length,1);assert.equal(index[0].workspace,'identity:identity-candidate');assert.doesNotMatch(JSON.stringify(index),/Alpha delivery experience|Beta/);
  const owner=(await(await get('/api',o)).json());assert.equal(owner.profile.revision,0);assert.deepEqual(owner.records,[]);
  const scoped=(await(await get('/api'+scope,o)).json());assert.equal(scoped.profile.data.name,'Alpha');assert.equal(scoped.records[0].id,row.id);assert.equal(scoped.discovery.data.state,'queued');
  assert.equal((await get('/api'+scopeB,o)).status,403);
  assert.equal((await route('/api'+scope,o,{action:'save-profile',revision:scoped.profile.revision,data:p('Unauthorized edit')})).status,403);
  assert.equal((await route('/api'+scope,o,{action:'delete-job',id:row.id,revision:row.revision})).status,403);
  assert.equal((await route('/api'+scope,b,{action:'start-discovery',revision:scoped.discovery.revision})).status,403);
  let d=await(await route('/api'+scope,o,{action:'start-discovery',revision:scoped.discovery.revision})).json();assert.equal(d.data.state,'running');
  const draft={resume:'Alpha source grounded CV',cover:'Alpha letter',email:'Alpha email',subject:'Application for synthetic delivery lead',recipient:'',resumeVariantId:'',evidenceIds:[]};
  d=await(await route('/api'+scope,o,{action:'complete-discovery',revision:d.revision,runId:d.data.runId,data:{draft}})).json();assert.equal(d.data.state,'completed');
  assert.equal((await(await get('/api',a)).json()).records[0].data.draft.resume,draft.resume);
  assert.equal((await(await get('/api',b)).json()).records.length,0);
  assert.equal((await get('/documents/'+row.id+'/resume-draft.txt',b)).status,404);
  assert.equal((await get('/documents/'+row.id+'/resume-draft.txt'+scope,b)).status,403);
  assert.equal(await(await get('/documents/'+row.id+'/resume-draft.txt'+scope,o)).text(),draft.resume);
  assert.equal((await get('/api'+scope,{...o,collaboratorEmail:'alternate@example.test'})).status,404);
  assert.equal((await get('/api'+scope+'&worker=identity:identity-beta',o)).status,404);
  assert.match(await(await get(scope,o)).text(),/data-worker-target="true"/);
  const newId={...a,identityUser:{...a.identityUser,id:'replacement-subject'}};
  assert.equal((await get('/api',newId)).status,409,'new subject cannot replace an existing email binding');
  assert.equal((await(await get('/api',a)).json()).profile.data.name,'Alpha');
  assert.ok((await repository.accounts()).some(x=>x.workspace==='identity:identity-candidate'&&x.email==='candidate@example.test'));
  assert.ok(!(await repository.accounts()).some(x=>x.workspace==='identity:replacement-subject'));
 }
 db.close()
});


test('additive D1 migration is repeatable and does not copy or change owner trial',async()=>{
 const {DatabaseSync}=await import('node:sqlite'),{readFileSync}=await import('node:fs'),db=new DatabaseSync(':memory:');
 const schema=readFileSync(new URL('./schema.sql',import.meta.url),'utf8'),migration=readFileSync(new URL('./migrate-user-isolation.sql',import.meta.url),'utf8');
 db.exec(schema.split('-- Additive, backward-compatible isolation.')[0]);
 const repo=new SqlCareerRepository(async(sql,params)=>db.prepare(sql).all(...params));
 await repo.save({id:'profile',kind:'profile',updatedAt:'2026-12-31T00:00:00Z',data:{summary:'Private synthetic legacy'}},0);
 const before=await repo.get('profile');db.exec(migration);db.exec(migration);
 assert.deepEqual(await repo.get('profile'),before);
 assert.equal(db.prepare('SELECT count(*) AS count FROM career_user_records').get().count,0);
 const fresh=repo.scope('identity:new-user');await fresh.register('new@example.test');assert.equal(await fresh.get('profile'),null);
 await fresh.save({id:'profile',kind:'profile',updatedAt:'2027-01-01T00:00:00Z',data:{summary:'Independent synthetic user'}},0);
 db.exec(migration);assert.deepEqual(await repo.get('profile'),before);assert.equal((await fresh.get('profile')).data.summary,'Independent synthetic user');db.close()
});

test('worker cannot publish a draft or formatted Word that strips quantified CV context',async()=>{
 const {CareerService}=await import('./service.mjs'),{encode,signature}=await import('./resume-assets.mjs');
 const repo=new MemoryCareerRepository(),service=new CareerService(repo);
 const claim='Reduced incident investigation time by 40% and false positives by 35%.';
 const variant={id:'cv1',name:'Synthetic CV',text:claim+'\nWorked with stakeholders.'};
 const p={summary:'Synthetic delivery professional',roles:['Delivery'],locations:['UAE'],onboarded:true,resumes:[variant]};
 const word=text=>encode(zip({'[Content_Types].xml':'<Types/>','word/styles.xml':'<styles/>','word/document.xml':'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>'+text+'</w:t></w:r></w:p></w:body></w:document>'}));
 await service.apply({action:'save-profile',revision:0,data:p});
 const template=await service.apply({action:'save-template',id:'cv1',revision:0,data:{name:'original.docx',docx:word(claim)}});
 const row=await service.apply({action:'save-job',revision:0,data:job});
 let state=await service.apply({action:'request-discovery',revision:0,data:{mode:'tailor',opportunityId:row.id}});
 state=await service.apply({action:'start-discovery',revision:state.revision});
 const draft={resume:'Increased adoption by 40%.',cover:'Cover',email:'Email',subject:'Application',resumeVariantId:'cv1',evidenceIds:[]};
 const complete={action:'complete-discovery',revision:state.revision,runId:state.data.runId,data:{draft}};
 await assert.rejects(service.apply(complete),/Quantified CV facts/);
 assert.equal((await repo.get(row.id)).data.draft,null);
 const corrected={...draft,resume:claim+'\nWorked with cross-functional stakeholders.'};
 await service.apply({...complete,data:{draft:corrected}});
 const saved=await repo.get(row.id),pdf=encode(new TextEncoder().encode('%PDF-1.4\nSynthetic test\n%%EOF'));
 const cmd={action:'save-formatted-resume',id:row.id,revision:saved.revision,data:{docx:word('Improved incident investigation.'),pdf,draftHash:await signature(saved.data.draft),templateHash:template.templateHash}};
 await assert.rejects(service.apply(cmd),/Quantified CV facts/);
 assert.equal(await repo.get('cv-formatted:'+row.id),null);
 await service.apply({...cmd,data:{...cmd.data,docx:word(claim)}});
 assert.ok(await repo.get('cv-formatted:'+row.id));
});

test('CV quotations verify automatically, exact boundaries and source edits matter',async()=>{
 const {mergeCvEvidence,matchCoverage}=await import('./model.mjs');
 const cv={id:'cv-1',name:'Example CV',text:'Led a delivery programme. Automated 60%+ of repetitive tasks.\nSupported JavaScript, Azure and cloud migration.'};
 const p=profile({resumes:[cv],evidence:[
 {id:'e1',claim:'Automated 60%+ of repetitive tasks.',source:'Example CV.docx'},
 {id:'e2',claim:'Java',source:'Example CV',verified:false},
 {id:'e3',claim:'Automated 60% of repetitive tasks.',source:'Example CV',verified:false},
 {id:'e4',claim:'Azure',source:'Example CV',verified:false}]});
 assert.equal(p.evidence[0].basis,'cv-backed');assert.equal(p.evidence[0].verified,true);
 assert.equal(p.evidence[1].verified,false);assert.equal(p.evidence[2].verified,false);assert.equal(p.evidence[3].verified,true);
 const q=mergeCvEvidence(p,[{id:'e5',cvProof:[{resumeId:'cv-1',quote:'Led a delivery programme.'}]}]);
 assert.equal(q.evidence.at(-1).basis,'cv-backed');
 assert.throws(()=>mergeCvEvidence(q,[{id:'fake',cvProof:[{resumeId:'cv-1',quote:'Managed 50 employees.'}]}]),/does not match/);
 assert.throws(()=>mergeCvEvidence(q,[{id:'e5',cvProof:[{resumeId:'cv-1',quote:'Azure'}]}]),/already exists/);
 assert.throws(()=>mergeCvEvidence(q,[{id:'dupe',cvProof:[{resumeId:'cv-1',quote:'Led a delivery programme.'}]}]),/Reuse/);
 assert.equal(profile({...q,resumes:[]}).evidence[0].verified,false);
 assert.equal(profile({...q,evidence:[{...q.evidence[0],claim:'Increased profits 60%'}]}).evidence[0].verified,false);
 const f=matchCoverage({...job,requirements:[{text:'Delivery experience',kind:'required',state:'met',evidenceIds:['e5']},{text:'UAE permit',kind:'required',state:'unknown',evidenceIds:['e1']}]},q);assert.equal(f.percent,75);assert.equal(f.linked,1);assert.equal(f.eligible,false);
});
test('worker can auto-register exact CV evidence only in its own task and link full matches',async()=>{
 const r=new MemoryCareerRepository(),a={...auth,repository:r},b={...candidate,repository:r};
 const p={summary:'Synthetic delivery',roles:['Delivery'],locations:['UAE'],onboarded:true,resumes:[{id:'cv-1',name:'Fictional CV',text:'Led delivery of an enterprise platform.'}]};
 assert.equal((await post({action:'save-profile',revision:0,data:p},a)).status,200);
 let q=await(await post({action:'request-discovery',revision:0,data:{mode:'daily'}},a)).json();
 q=await(await post({action:'start-discovery',revision:q.revision},a)).json();
 const j={...job,requirements:[{text:'Enterprise platform delivery',kind:'required',state:'met',evidenceIds:['e-resource']}]};
 const result={action:'complete-discovery',revision:q.revision,runId:q.data.runId,data:{sourceCount:1,opportunities:[j],evidence:[{id:'e-resource',cvProof:[{resumeId:'cv-1',quote:'Led delivery of an enterprise platform.'}]}]}};
 assert.equal((await post({...result,data:{...result.data,evidence:[{id:'e-resource',cvProof:[{resumeId:'cv-1',quote:'Led 100 employees.'}]}]}},a)).status,400);
 assert.equal((await r.get('profile')).data.evidence.length,0);
 assert.equal((await post(result,b)).status,403);
 assert.equal((await post(result,a)).status,200);
 const saved=await(await get('/api',a)).json();assert.equal(saved.profile.data.evidence[0].basis,'cv-backed');assert.equal(saved.records[0].data.requirements[0].state,'met');assert.equal(saved.discovery.data.profileRevision,saved.profile.revision);
 assert.equal((await(await get('/api',b)).json()).profile.data.evidence.length,0);
 const old=saved.records[0];const existing=await(await post({action:'save-job',id:old.id,revision:old.revision,data:{...old.data,status:'Shortlisted',requirements:[{text:'Enterprise platform delivery',kind:'required',state:'unknown',evidenceIds:['e-resource']},{text:'Manual gap',kind:'required',state:'gap',evidenceIds:[]}] }},a)).json();
 q=await(await post({action:'request-discovery',revision:saved.discovery.revision,data:{mode:'daily'}},a)).json();
 q=await(await post({action:'start-discovery',revision:q.revision},a)).json();
 assert.equal((await post({action:'complete-discovery',revision:q.revision,runId:q.data.runId,data:{sourceCount:1,opportunities:[{...j,requirements:[...j.requirements,{text:'Manual gap',kind:'required',state:'met',evidenceIds:['e-resource']}]}]}},a)).status,200);
 const revisit=await r.get(existing.id);assert.equal(revisit.data.status,'Shortlisted');assert.equal(revisit.data.requirements[0].state,'met');assert.equal(revisit.data.requirements[1].state,'gap');
});

test('weighted match credits partial evidence proportionally while keeping mandatory eligibility separate',async()=>{
 const {matchCoverage,discoveryRank,requirementCredit}=await import('./model.mjs');
 const p=profile({evidence:[evidence]});
 const q=(partialCredit)=>({text:'Partly supported criterion',kind:'required',state:'unknown',evidenceIds:['claim-1'],partialCredit});
 const unknown={text:'Unproven authorization',kind:'required',state:'unknown',evidenceIds:[],partialCredit:0};
 const legacy={...job,requirements:[...Array.from({length:8},()=>q(null)),unknown,unknown]};
 assert.equal(matchCoverage(legacy,p).percent,40);
 assert.equal(matchCoverage(legacy,p).provisional,8);
 assert.equal(matchCoverage(legacy,p).eligible,false);
 const mixed={...job,researchPriority:'stretch',requirements:[...job.requirements,q(25),q(75),unknown,{...q(75),kind:'preferred'}]};
 const f=matchCoverage(mixed,p);
 assert.equal(f.percent,50);assert.equal(f.linked,2);assert.equal(f.provisional,0);assert.equal(f.eligible,false);
 assert.ok(discoveryRank(mixed,p).score>discoveryRank(legacy,p).score);
 assert.equal(requirementCredit({...q(75),evidenceIds:['missing']},p),0);
 assert.equal(requirementCredit({...q(75),state:'gap'},p),0);
 assert.equal(requirementCredit(q(0),p),0);
 assert.throws(()=>opportunity({...job,requirements:[q(125)]},p),/Invalid selection/);
 const revoked=profile({resumes:[{id:'cv1',name:'CV',text:'Different text'}],evidence:[{id:'cvclaim',claim:'Prior claim',source:'CV',cvProof:[{resumeId:'cv1',quote:'Prior claim'}]}]});
 assert.equal(requirementCredit({...q(null),evidenceIds:['cvclaim']},revoked),0);
 assert.equal(requirementCredit({...q(75),evidenceIds:['cvclaim']},revoked),0);
});
