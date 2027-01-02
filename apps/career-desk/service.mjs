import {DeskError,profile,opportunity,dedupKey,externalKey,dedupKeys,emptyProfile,profileReady,hasProfileInput,emptyDiscovery,discoveryIntent,discoveryResults,discoveryAnalysis,preparedDraft,mergeCvEvidence} from './model.mjs';
import {MAX_TEMPLATE,MAX_PACK,encode,decode,validateWord,validatePDF,assertTemplatePreserved,hash,signature,templateId,packId,assetMetadata} from './resume-assets.mjs';
import {assertQuantifiedDraftFacts,sourceParagraphs} from './resume-facts.mjs';
import {COVER_TEMPLATE,coverPackId,coverSignature,coverSource,validateCoverTemplate} from './cover-letter.mjs';
const validId=id=>typeof id==='string'&&/^[a-f0-9-]{36}$/.test(id);
const stateRecord=()=>({id:'discovery',kind:'profile',revision:0,data:{...emptyDiscovery}});
const active=s=>s.state==='queued'||(s.state==='running'&&Date.now()-Date.parse(s.startedAt)<60*60*1000);
export class CareerService{
 constructor(repository){this.repository=repository}
 async list(after=''){if(after&&!validId(after))throw new DeskError('Invalid cursor');const p=await this.repository.get('profile'),discovery=await this.repository.get('discovery'),items=await this.repository.list(after,51);return {profile:p?{...p,data:profile(p.data)}:{id:'profile',revision:0,data:profile(emptyProfile)},discovery:discovery??stateRecord(),assets:after?[]:await this.repository.assets(),records:await Promise.all(items.slice(0,50).map(async r=>({...r,draftHash:r.data.draft?await signature(r.data.draft):'',coverHash:r.data.draft?.cover?await coverSignature(r.data):''}))),next:items.length>50?items[49].id:''}}
 async all(){const rows=[];let cursor='';for(;;){const group=await this.repository.list(cursor,51);rows.push(...group.slice(0,50));if(group.length<51)break;cursor=group[49].id}return rows}
 async saveState(s,data,now){return this.repository.save({id:'discovery',kind:'profile',canonical:null,updatedAt:now,data},s.revision)}
 async apply(c,{worker=true}={}){if(!c||typeof c!=='object'||!Number.isInteger(c.revision)||c.revision<0)throw new DeskError('Invalid command');
 if(!worker&&['start-discovery','complete-discovery','fail-discovery','save-formatted-resume','save-formatted-cover'].includes(c.action))throw new DeskError('Only the authorized worker may perform this operation',403);
 const now=new Date().toISOString();
 if(['get-cover-template','save-cover-template','set-cover-template-active','set-cover-template-style'].includes(c.action)){
  const existing=await this.repository.get(COVER_TEMPLATE);
  if(c.action==='get-cover-template'){if(!existing?.data?.docx)throw new DeskError('No custom cover template attached',404);return existing}
  if((existing?.revision??0)!==c.revision)throw new DeskError('Cover template changed. Refresh and retry.',409);
  if(c.action==='set-cover-template-active'||c.action==='set-cover-template-style'){
   const style=c.action==='set-cover-template-active'?(typeof c.data?.active==='boolean'?(c.data.active?'custom':'professional'):''):c.data?.style;
   if(!['professional','editorial','custom'].includes(style)||style==='custom'&&!existing?.data?.docx)throw new DeskError('Choose an available cover template');
   return assetMetadata(await this.repository.save({id:COVER_TEMPLATE,kind:'profile',updatedAt:now,data:{...existing?.data,style,active:style==='custom'}},c.revision))
  }
  const name=String(c.data?.name||'').trim();if(!name.toLowerCase().endsWith('.docx')||name.length>200)throw new DeskError('Choose a DOCX cover letter template');
  const bytes=validateCoverTemplate(decode(c.data.docx,MAX_TEMPLATE));
  return assetMetadata(await this.repository.save({id:COVER_TEMPLATE,kind:'profile',updatedAt:now,data:{name,style:'custom',active:true,templateHash:await hash(bytes),size:bytes.length,docx:c.data.docx}},c.revision))
 }
 if(['get-formatted-cover','get-cover-source','request-cover-format','save-formatted-cover'].includes(c.action)){
  const r=validId(c.id)?await this.repository.get(c.id):null;
  if(r?.kind!=='opportunity'||!r.data.draft?.cover)throw new DeskError('Cover letter draft not found',404);
  const id=coverPackId(r.id),existing=await this.repository.get(id),draftHash=await coverSignature(r.data),ready=existing?.data.pdfHash&&existing.data.draftHash===draftHash;
  if(c.action==='get-formatted-cover'){if(!ready)throw new DeskError('Formatted cover letter is not ready',409);return existing}
  const p=profile((await this.repository.get('profile'))?.data??emptyProfile);
  if(c.action==='get-cover-source')return await coverSource(this.repository,r,p);
  if(c.revision!==r.revision)throw new DeskError('Cover draft changed. Refresh and retry.',409);
  if(c.action==='request-cover-format'){
   if(existing?.data.pending===true)return assetMetadata(existing);
   return assetMetadata(await this.repository.save({id,kind:'profile',updatedAt:now,data:{...existing?.data,name:existing?.data.name||'Cover letter',pending:true}},existing?.revision??0))
  }
  if(!worker)throw new DeskError('Only the authorized worker can publish formatted cover letters',403);
  if(ready&&!existing.data.pending)throw new DeskError('Cover letter is already formatted; request regeneration first',409);
  const source=await coverSource(this.repository,r,p);
  if(c.data?.draftHash!==draftHash||c.data?.sourceHash!==source.sourceHash)throw new DeskError('Cover draft or template changed. Regenerate before publishing.',409);
  const pdf=validatePDF(decode(c.data.pdf,MAX_PACK));if(pdf.length+source.bytes.length>MAX_PACK)throw new DeskError('Formatted cover letter exceeds storage limit');
  const saved=await this.repository.save({id,kind:'profile',updatedAt:now,data:{name:'Cover letter',templateName:source.templateName,templateHash:source.templateHash,sourceHash:source.sourceHash,draftHash,docxHash:source.sourceHash,pdfHash:await hash(pdf),size:source.bytes.length+pdf.length,docx:encode(source.bytes),pdf:c.data.pdf,pending:false}},existing?.revision??0);
  return assetMetadata(saved)
 }
 if(['get-template','save-template'].includes(c.action)){
  const p=profile((await this.repository.get('profile'))?.data??emptyProfile),variant=p.resumes.find(r=>r.id===c.id);
  if(!variant)throw new DeskError('CV variant not found',404);
  const id=templateId(variant.id),existing=await this.repository.get(id);
  if(c.action==='get-template'){if(!existing)throw new DeskError('No editable source attached',404);return existing}
  if((existing?.revision??0)!==c.revision)throw new DeskError('Template changed. Refresh and retry.',409);
  const name=String(c.data?.name||'').trim();if(!name.toLowerCase().endsWith('.docx')||name.length>200)throw new DeskError('Choose a DOCX template');
  const bytes=validateWord(decode(c.data.docx,MAX_TEMPLATE)),templateHash=await hash(bytes);
  const saved=await this.repository.save({id,kind:'profile',updatedAt:now,data:{name,variantId:variant.id,templateHash,size:bytes.length,docx:c.data.docx}},c.revision);
  return assetMetadata(saved)
 }
 if(['get-formatted-resume','save-formatted-resume'].includes(c.action)){
  const r=validId(c.id)?await this.repository.get(c.id):null;if(r?.kind!=='opportunity'||!r.data.draft)throw new DeskError('Application draft not found',404);
  const d=r.data.draft,id=packId(r.id),existing=await this.repository.get(id),draftHash=await signature(d),template=await this.repository.get(templateId(d.resumeVariantId));
  if(!template)throw new DeskError('Attach the original editable CV first',409);
  if(c.action==='get-formatted-resume'){if(!existing||existing.data.draftHash!==draftHash||existing.data.templateHash!==template.data.templateHash)throw new DeskError('Formatted files are not ready for this draft',409);return existing}
  if(!worker)throw new DeskError('Only the private worker can publish formatted files',403);
  if(c.revision!==r.revision||c.data?.draftHash!==draftHash||c.data?.templateHash!==template.data.templateHash)throw new DeskError('Draft or template changed. Regenerate before publishing.',409);
  const word=validateWord(decode(c.data.docx,MAX_TEMPLATE)),pdf=validatePDF(decode(c.data.pdf,MAX_PACK));
  const original=decode(template.data.docx,MAX_TEMPLATE);
  await assertTemplatePreserved(original,word);
  assertQuantifiedDraftFacts(sourceParagraphs(original),d.resume,r.data.title);
  if(word.length+pdf.length>MAX_PACK)throw new DeskError('Formatted pair exceeds 1 MB. Use a compact PDF export.');
  const saved=await this.repository.save({id,kind:'profile',updatedAt:now,data:{name:'Tailored resume',variantId:d.resumeVariantId,templateHash:template.data.templateHash,draftHash,docxHash:await hash(word),pdfHash:await hash(pdf),size:word.length+pdf.length,docx:c.data.docx,pdf:c.data.pdf}},existing?.revision??0);
  return assetMetadata(saved)
 }
 if(c.action==='save-profile'){const before=await this.repository.get('profile'),next=profile(c.data),saved=await this.repository.save({id:'profile',kind:'profile',canonical:null,updatedAt:now,data:next},c.revision);for(const old of before?.data?.resumes||[])if(!next.resumes.some(x=>x.id===old.id)){const a=await this.repository.get(templateId(old.id));if(a)await this.repository.delete(a.id,a.revision)}return saved}
 if(c.action==='save-job'){const existing=c.id?await this.repository.get(c.id):null;if(c.id&&(!validId(c.id)||existing?.kind!=='opportunity'))throw new DeskError('Opportunity not found',404);const p=profile((await this.repository.get('profile'))?.data??emptyProfile),j=opportunity(c.data,p);return this.repository.save({id:c.id||crypto.randomUUID(),kind:'opportunity',canonical:dedupKey(j),externalKey:externalKey(j),updatedAt:now,data:j},c.revision)}
 if(c.action==='delete-job'){if(!validId(c.id))throw new DeskError('Invalid opportunity');const row=await this.repository.get(c.id);if(row?.kind!=='opportunity')throw new DeskError('Opportunity not found',404);await this.repository.delete(c.id,c.revision);const a=await this.repository.get(packId(c.id));if(a)await this.repository.delete(a.id,a.revision);const cover=await this.repository.get(coverPackId(c.id));if(cover)await this.repository.delete(cover.id,cover.revision);return {deleted:c.id}}
 if(['request-discovery','start-discovery','complete-discovery','fail-discovery'].includes(c.action)){
  const stored=await this.repository.get('profile'),p=profile(stored?.data??emptyProfile),s=await this.repository.get('discovery')??stateRecord(),old=s.data;
  if(c.revision!==s.revision)throw new DeskError('Search status changed. Refresh and retry.',409);
  if(c.action==='request-discovery'){
   const intent=discoveryIntent(c.data);if(intent.mode==='profile'?!hasProfileInput(p):!profileReady(p))throw new DeskError('Complete your profile and search preferences first');
   if(active(old)&&old.profileRevision===(stored?.revision??0)){if(JSON.stringify(old.intent)===JSON.stringify(intent))return s;throw new DeskError('A search is already pending. Wait for it to finish.',409)}
   let opportunityRevision=null;
   if(intent.mode==='tailor'){
    const row=await this.repository.get(intent.opportunityId);
    if(row?.kind!=='opportunity')throw new DeskError('Opportunity not found',404);
    if(row.data.draft)throw new DeskError('An application draft already exists. Edit it instead.',409);
    if(!p.resumes.length&&!p.summary&&!p.evidence.some(e=>e.verified))throw new DeskError('Add a CV or professional summary before preparing an application');
    opportunityRevision=row.revision;
   }
   return this.saveState(s,{...old,state:'queued',runId:crypto.randomUUID(),mode:intent.mode,intent,requestedAt:now,startedAt:'',completedAt:'',profileRevision:stored?.revision??0,opportunityRevision,newCount:0,duplicateCount:0,sourceCount:0,note:'',analysis:null},now)
  }
  if(!worker)throw new DeskError('Only the authorized discovery worker can update search status',403);
  if(c.action==='start-discovery'){
   if(old.state==='running'&&active(old))throw new DeskError('Search already running',409);
   const intent=old.state==='queued'?old.intent:discoveryIntent(c.data??{mode:'daily'});
   if(intent.mode==='profile'?!hasProfileInput(p):!profileReady(p))throw new DeskError('Profile is not ready');
   if(old.state!=='queued'&&intent.mode!=='daily')throw new DeskError('No queued request');
   if(intent.mode==='tailor'){
    if(old.profileRevision!==(stored?.revision??0))throw new DeskError('Profile changed. Request preparation again.',409);
    const row=await this.repository.get(intent.opportunityId);
    if(row?.kind!=='opportunity'||row.revision!==old.opportunityRevision||row.data.draft)throw new DeskError('Opportunity changed. Request preparation again.',409);
   }
   if(old.state!=='queued'&&!p.dailyDiscovery)throw new DeskError('Daily discovery is disabled');
   return this.saveState(s,{...old,state:'running',runId:old.state==='queued'?old.runId:crypto.randomUUID(),mode:intent.mode,intent,requestedAt:old.state==='queued'?old.requestedAt:now,startedAt:now,completedAt:'',profileRevision:stored?.revision??0,newCount:0,duplicateCount:0,sourceCount:0,note:'',analysis:null},now)
  }
  if((old.state!=='running'&&!(c.action==='fail-discovery'&&old.state==='queued'))||c.runId!==old.runId)throw new DeskError('No matching active search',409);
  if(c.action==='fail-discovery'){const note=typeof c.data?.note==='string'?c.data.note.trim().slice(0,1000):'';if(!note)throw new DeskError('Provide a short blocker');return this.saveState(s,{...old,state:'failed',completedAt:now,note},now)}
  if(old.profileRevision!==(stored?.revision??0))throw new DeskError('Profile changed during search. Report the blocker and request a fresh search.',409);
  if(old.mode==='profile')return this.saveState(s,{...old,state:'completed',completedAt:now,analysis:discoveryAnalysis(c.data?.analysis),note:'Profile reviewed. Confirm your search preferences.'},now);
  if(old.mode==='tailor'){
   const row=await this.repository.get(old.intent.opportunityId);
   if(row?.kind!=='opportunity'||row.revision!==old.opportunityRevision||row.data.draft)throw new DeskError('Opportunity changed. Existing edits were preserved.',409);
   const draft=preparedDraft(c.data?.draft,p,row.data);
   const variant=p.resumes.find(v=>v.id===draft.resumeVariantId),template=variant?await this.repository.get(templateId(variant.id)):null;
   if(variant)assertQuantifiedDraftFacts(template?sourceParagraphs(validateWord(decode(template.data.docx,MAX_TEMPLATE))):variant.text.split(/\r?\n/),draft.resume,row.data.title);
   const data=opportunity({...row.data,draft,status:row.data.status==='For review'||row.data.status==='Shortlisted'?'Draft ready':row.data.status},p);
   await this.repository.save({id:row.id,kind:'opportunity',canonical:dedupKey(data),externalKey:externalKey(data),updatedAt:now,data},row.revision);
   return this.saveState(s,{...old,state:'completed',completedAt:now,note:'Application draft ready for your review.'},now)
  }
  const backed=mergeCvEvidence(p,c.data?.evidence),{jobs,sourceCount,note,report}=discoveryResults(c.data,backed,old.mode);
  if(sourceCount===0&&report?.sourceCoverage.length)return this.saveState(s,{...old,state:'failed',completedAt:now,note:note||'All saved sources were blocked. No vacancies checked.',lastScan:{...report,completedAt:now,mode:old.mode,sourceCount:0,newCount:0,duplicateCount:0,state:'failed'}},now);
  const records=await this.all(),keys=new Map();for(const r of records)for(const k of dedupKeys(r.data))keys.set(k,r);
  let newCount=0,duplicateCount=0,profileRevision=stored?.revision??0;
  // Additive, exact source-backed evidence only; no profile facts, CV text, or
  // existing evidence are overwritten by the discovery worker.
  if(backed.evidence.length!==p.evidence.length){const updated=await this.repository.save({id:'profile',kind:'profile',canonical:null,updatedAt:now,data:backed},profileRevision);profileRevision=updated.revision}
  for(const j of jobs){
   if(p.excludedCompanies.some(x=>x.toLowerCase()===j.company.toLowerCase()))continue;
   const k=dedupKeys(j),matches=[...new Set(k.map(x=>keys.get(x)).filter(Boolean))];if(matches.length){duplicateCount++;if(matches.length===1){const r=matches[0];if(j.checkedAt>=r.data.checkedAt&&j.sourceStatus==='open'){const requirements=r.data.requirements.map(q=>{if(q.state!=='unknown')return q;const match=j.requirements.find(next=>next.text===q.text&&next.kind===q.kind&&next.state==='met');return match??q});const data={...r.data,requirements,checkedAt:j.checkedAt,sourceStatus:'open',researchPriority:j.researchPriority==='unrated'?r.data.researchPriority:j.researchPriority,rationale:r.data.rationale||j.rationale};const saved=await this.repository.save({id:r.id,kind:'opportunity',canonical:dedupKey(data),externalKey:externalKey(data),updatedAt:now,data},r.revision);for(const key of dedupKeys(saved.data))keys.set(key,saved)}}continue}
   const r=await this.repository.save({id:crypto.randomUUID(),kind:'opportunity',canonical:dedupKey(j),externalKey:externalKey(j),updatedAt:now,data:j},0);for(const key of k)keys.set(key,r);newCount++;
  }
  return this.saveState(s,{...old,state:'completed',completedAt:now,lastDailyAt:old.mode==='daily'?now:old.lastDailyAt,profileRevision,newCount,duplicateCount,sourceCount,note,...(report?{lastScan:{...report,completedAt:now,mode:old.mode,sourceCount,newCount,duplicateCount,state:report.sourceCoverage.some(e=>e.status==='blocked')?'partial':'completed'}}:{})},now)
 }
 throw new DeskError('Unknown action');
 }
}
