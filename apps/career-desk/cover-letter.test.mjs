import test from 'node:test';
import assert from 'node:assert/strict';
import {unzipSync,strFromU8,strToU8,zipSync} from 'fflate';
import {professionalCover,editorialCover,coverStyle,coverTemplateSample,validateCoverTemplate,fillCoverTemplate,coverSignature,COVER_TEMPLATE,coverPackId} from './cover-letter.mjs';
import {encode,hash,validateWord} from './resume-assets.mjs';
import {CareerService} from './service.mjs';
import {MemoryCareerRepository,SqlCareerRepository} from './repository.mjs';
const details={name:'Alex Example',headline:'Delivery lead',contact:'alex@example.test',date:'01 January 2027',company:'Example Systems',location:'Dubai',role:'Project Lead',body:'Dear Hiring Team,\n\nReduced processing time by 30% & delivered <scope>.\n\nKind regards,\nAlex Example'};
const xml=bytes=>strFromU8(unzipSync(bytes)['word/document.xml']);
const pdf=encode(strToU8('%PDF-1.4\nSynthetic cover PDF\n%%EOF'));
test('professional cover Word is deterministic, structured, formatted and escapes supplied text',async()=>{
 const a=professionalCover(details),b=professionalCover(details);
 validateWord(a);assert.equal(await hash(a),await hash(b));const x=xml(a);
 for(const value of ['Alex Example','w:pBdr','18365E','Re: Project Lead','Hiring Team','Reduced processing time by 30% &amp; delivered &lt;scope&gt;','w:pgSz'])assert.ok(x.includes(value),value);
 assert.doesNotMatch(x,/\{\{.*\}\}/);
});
test('custom template requires standalone body marker and preserves non-document package parts',()=>{
 const sample=coverTemplateSample(),parsed=unzipSync(sample);validateCoverTemplate(sample);
 assert.throws(()=>validateCoverTemplate(professionalCover(details)),/standalone/);
 const split=xml(sample).replace('{{cover_letter}}','{{cover_</w:t></w:r><w:r><w:t>letter}}');
 const parts={...parsed,'word/document.xml':strToU8(split)};
 const input=zipSync(parts),output=fillCoverTemplate(input,details),out=unzipSync(output);
 assert.match(xml(output),/Reduced processing time by 30% &amp; delivered &lt;scope&gt;/);assert.doesNotMatch(xml(output),/\{\{.*\}\}/);
 for(const key of Object.keys(parsed).filter(k=>k!=='word/document.xml'))assert.deepEqual(out[key],parsed[key]);
 assert.throws(()=>validateCoverTemplate(zipSync({...parsed,'word/document.xml':strToU8(xml(sample).replace('{{role}}','{{unknown}}'))})),/Unsupported/);
});
test('cover exports preserve published versions, reject stale source, isolate workspaces and allow explicit regeneration',async()=>{
 const {DatabaseSync}=await import('node:sqlite'),{readFileSync}=await import('node:fs'),db=new DatabaseSync(':memory:');db.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));
 for(const owner of [new MemoryCareerRepository(),new SqlCareerRepository(async(sql,p)=>db.prepare(sql).all(...p))]){
  const other=owner.scope('identity:cover-fixture'),s=new CareerService(owner),otherService=new CareerService(other);await other.register('cover@example.test');
  const p={name:details.name,headline:details.headline,coverContact:details.contact,summary:'Synthetic only',roles:['Delivery'],locations:['Dubai'],dailyDiscovery:false};
  await s.apply({action:'save-profile',revision:0,data:p});await otherService.apply({action:'save-profile',revision:0,data:{...p,name:'Isolated candidate'}});
  const d={cover:details.body,resume:'Synthetic resume',email:'Draft only',subject:'Application',recipient:'',evidenceIds:[]},row=await s.apply({action:'save-job',revision:0,data:{title:details.role,company:details.company,location:details.location,jd:'Synthetic job',draft:d}});
  const source=await s.apply({action:'get-cover-source',id:row.id,revision:0});
  assert.equal(source.templateName,'Professional default');assert.match(xml(source.bytes),/alex@example.test/);
  await assert.rejects(otherService.apply({action:'get-cover-source',id:row.id,revision:0}),/not found/);
  const cmd={action:'save-formatted-cover',id:row.id,revision:row.revision,data:{draftHash:await coverSignature(row.data),sourceHash:source.sourceHash,pdf}};
  await assert.rejects(s.apply(cmd,{worker:false}),/Only the authorized/);
  await assert.rejects(s.apply({...cmd,data:{...cmd.data,sourceHash:'wrong'}}),/changed/);
  const a=await s.apply(cmd);assert.ok(a.pdfHash);assert.ok(a.docxHash);assert.ok(!a.pdf);assert.equal(a.templateName,'Professional default');
  const t=await s.apply({action:'save-cover-template',revision:0,data:{name:'Custom.docx',docx:encode(coverTemplateSample())}},{worker:false});
  assert.equal((await s.apply({action:'get-formatted-cover',id:row.id,revision:0})).data.templateName,'Professional default');
  assert.equal((await other.get(COVER_TEMPLATE)),null);
  await assert.rejects(s.apply(cmd),/already formatted/);
  const queued=await s.apply({action:'request-cover-format',id:row.id,revision:row.revision},{worker:false});assert.equal(queued.pending,true);
  assert.equal((await s.apply({action:'get-formatted-cover',id:row.id,revision:0})).data.templateName,'Professional default');
  const newSource=await s.apply({action:'get-cover-source',id:row.id,revision:0});assert.equal(newSource.templateName,'Custom.docx');
  const updated=await s.apply({...cmd,data:{...cmd.data,sourceHash:newSource.sourceHash}});assert.equal(updated.templateName,'Custom.docx');assert.equal(updated.pending,false);
  const metadata=(await s.list()).assets;assert.ok(metadata.some(x=>x.id===coverPackId(row.id)));assert.ok(metadata.every(x=>!x.pdf&&!x.docx));
  await s.apply({action:'set-cover-template-active',revision:t.revision,data:{active:false}},{worker:false});assert.equal((await s.apply({action:'get-cover-source',id:row.id,revision:0})).templateName,'Professional default');
  assert.equal((await s.apply({action:'get-formatted-cover',id:row.id,revision:0})).data.templateName,'Custom.docx');
  await s.apply({action:'save-job',id:row.id,revision:row.revision,data:{...row.data,draft:{...d,cover:'Different cover text'}}});
  await assert.rejects(s.apply({action:'get-formatted-cover',id:row.id,revision:0}),/not ready/);
  await s.apply({action:'delete-job',id:row.id,revision:row.revision+1});assert.equal(await owner.get(coverPackId(row.id)),null);
 }
});

test('Editorial is a deterministic editable 36 pt design with ivory paper and intact letter text',async()=>{
 const a=editorialCover(details),b=editorialCover(details),x=xml(a);
 assert.equal(await hash(a),await hash(b));validateWord(a);
 for(const value of ['w:background w:color="F3F0E9"','w:tblLayout w:type="fixed"','w:sz w:val="72"','w:br/','Alex','Example','Reduced processing time by 30% &amp; delivered &lt;scope&gt;'])assert.ok(x.includes(value),value);
 assert.doesNotMatch(x,/\{\{.*\}\}/);
 const sample=coverTemplateSample('editorial');validateCoverTemplate(sample);
 const filled=fillCoverTemplate(sample,details);assert.match(xml(filled),/Reduced processing time by 30% &amp; delivered &lt;scope&gt;/);assert.doesNotMatch(xml(filled),/\{\{.*\}\}/);
 assert.equal(coverStyle({templateHash:'legacy',active:true}),'custom');
 assert.equal(coverStyle({templateHash:'legacy',active:0}),'professional');
});
test('each workspace can choose either built-in without attaching a custom file',async()=>{
 const {DatabaseSync}=await import('node:sqlite'),{readFileSync}=await import('node:fs'),db=new DatabaseSync(':memory:');db.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));
 for(const owner of [new MemoryCareerRepository(),new SqlCareerRepository(async(sql,p)=>db.prepare(sql).all(...p))]){
  const s=new CareerService(owner),other=owner.scope('identity:editorial-fixture'),otherService=new CareerService(other);await other.register('editorial@example.test');
  const p={name:details.name,headline:details.headline,summary:'Synthetic',roles:['Delivery'],locations:['Dubai'],dailyDiscovery:false};
  await s.apply({action:'save-profile',revision:0,data:p});await otherService.apply({action:'save-profile',revision:0,data:p});
  const row=await s.apply({action:'save-job',revision:0,data:{title:details.role,company:details.company,location:details.location,jd:'Synthetic',draft:{cover:details.body,email:'Draft only',subject:'Application'}}});
  const initial=await s.apply({action:'get-cover-source',id:row.id,revision:0});
  const cmd={action:'save-formatted-cover',id:row.id,revision:row.revision,data:{draftHash:await coverSignature(row.data),sourceHash:initial.sourceHash,pdf}};
  await s.apply(cmd);
  const pref=await s.apply({action:'set-cover-template-style',revision:0,data:{style:'editorial'}},{worker:false});
  assert.equal(pref.style,'editorial');assert.equal((await s.list()).assets.find(x=>x.id===COVER_TEMPLATE).style,'editorial');assert.equal(await other.get(COVER_TEMPLATE),null);
  await assert.rejects(s.apply({action:'get-cover-template',revision:0}),/No custom/);
  await assert.rejects(s.apply({action:'set-cover-template-style',revision:pref.revision,data:{style:'custom'}}),/available/);
  const source=await s.apply({action:'get-cover-source',id:row.id,revision:0});assert.equal(source.templateName,'Editorial');assert.equal(source.templateHash,'editorial-v1');
  assert.equal((await s.apply({action:'get-formatted-cover',id:row.id,revision:0})).data.templateName,'Professional default');
  await s.apply({action:'request-cover-format',id:row.id,revision:row.revision});
  await assert.rejects(s.apply(cmd),/changed/);await s.apply({...cmd,data:{...cmd.data,sourceHash:source.sourceHash}});
  assert.equal((await s.apply({action:'get-formatted-cover',id:row.id,revision:0})).data.templateName,'Editorial');
  const custom=await s.apply({action:'save-cover-template',revision:pref.revision,data:{name:'Custom.docx',docx:encode(coverTemplateSample())}});
  const professional=await s.apply({action:'set-cover-template-style',revision:custom.revision,data:{style:'professional'}});
  assert.equal((await s.apply({action:'get-cover-source',id:row.id,revision:0})).templateName,'Professional default');
  assert.equal((await s.apply({action:'get-cover-template',revision:0})).data.templateHash,custom.templateHash);
  await s.apply({action:'set-cover-template-style',revision:professional.revision,data:{style:'custom'}});
  assert.equal((await s.apply({action:'get-cover-source',id:row.id,revision:0})).templateName,'Custom.docx');
 }
});
