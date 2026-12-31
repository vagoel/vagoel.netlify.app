import {DeskError,profile,opportunity,dedupKey,externalKey,dedupKeys,emptyProfile,profileReady,hasProfileInput,emptyDiscovery,discoveryIntent,discoveryResults,discoveryAnalysis,preparedDraft} from './model.mjs';
const validId=id=>typeof id==='string'&&/^[a-f0-9-]{36}$/.test(id);
const stateRecord=()=>({id:'discovery',kind:'profile',revision:0,data:{...emptyDiscovery}});
const active=s=>s.state==='queued'||(s.state==='running'&&Date.now()-Date.parse(s.startedAt)<60*60*1000);
export class CareerService{
 constructor(repository){this.repository=repository}
 async list(after=''){if(after&&!validId(after))throw new DeskError('Invalid cursor');const p=await this.repository.get('profile'),discovery=await this.repository.get('discovery'),items=await this.repository.list(after,51);return {profile:p?{...p,data:profile(p.data)}:{id:'profile',revision:0,data:profile(emptyProfile)},discovery:discovery??stateRecord(),records:items.slice(0,50),next:items.length>50?items[49].id:''}}
 async all(){const rows=[];let cursor='';for(;;){const group=await this.repository.list(cursor,51);rows.push(...group.slice(0,50));if(group.length<51)break;cursor=group[49].id}return rows}
 async saveState(s,data,now){return this.repository.save({id:'discovery',kind:'profile',canonical:null,updatedAt:now,data},s.revision)}
 async apply(c,{worker=true}={}){if(!c||typeof c!=='object'||!Number.isInteger(c.revision)||c.revision<0)throw new DeskError('Invalid command');
 const now=new Date().toISOString();
 if(c.action==='save-profile')return this.repository.save({id:'profile',kind:'profile',canonical:null,updatedAt:now,data:profile(c.data)},c.revision);
 if(c.action==='save-job'){const existing=c.id?await this.repository.get(c.id):null;if(c.id&&(!validId(c.id)||existing?.kind!=='opportunity'))throw new DeskError('Opportunity not found',404);const p=profile((await this.repository.get('profile'))?.data??emptyProfile),j=opportunity(c.data,p);return this.repository.save({id:c.id||crypto.randomUUID(),kind:'opportunity',canonical:dedupKey(j),externalKey:externalKey(j),updatedAt:now,data:j},c.revision)}
 if(c.action==='delete-job'){if(!validId(c.id))throw new DeskError('Invalid opportunity');await this.repository.delete(c.id,c.revision);return {deleted:c.id}}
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
   const draft=preparedDraft(c.data?.draft,p,row.data),data=opportunity({...row.data,draft,status:row.data.status==='For review'||row.data.status==='Shortlisted'?'Draft ready':row.data.status},p);
   await this.repository.save({id:row.id,kind:'opportunity',canonical:dedupKey(data),externalKey:externalKey(data),updatedAt:now,data},row.revision);
   return this.saveState(s,{...old,state:'completed',completedAt:now,note:'Application draft ready for your review.'},now)
  }
  const {jobs,sourceCount,note}=discoveryResults(c.data,p,old.mode),records=await this.all(),keys=new Map();for(const r of records)for(const k of dedupKeys(r.data))keys.set(k,r);
  let newCount=0,duplicateCount=0;
  for(const j of jobs){
   if(p.excludedCompanies.some(x=>x.toLowerCase()===j.company.toLowerCase()))continue;
   const k=dedupKeys(j),matches=[...new Set(k.map(x=>keys.get(x)).filter(Boolean))];if(matches.length){duplicateCount++;if(matches.length===1){const r=matches[0];if(j.checkedAt>=r.data.checkedAt&&j.sourceStatus==='open'){const data={...r.data,checkedAt:j.checkedAt,sourceStatus:'open',researchPriority:j.researchPriority==='unrated'?r.data.researchPriority:j.researchPriority,rationale:r.data.rationale||j.rationale};const saved=await this.repository.save({id:r.id,kind:'opportunity',canonical:dedupKey(data),externalKey:externalKey(data),updatedAt:now,data},r.revision);for(const key of dedupKeys(saved.data))keys.set(key,saved)}}continue}
   const r=await this.repository.save({id:crypto.randomUUID(),kind:'opportunity',canonical:dedupKey(j),externalKey:externalKey(j),updatedAt:now,data:j},0);for(const key of k)keys.set(key,r);newCount++;
  }
  return this.saveState(s,{...old,state:'completed',completedAt:now,lastDailyAt:old.mode==='daily'?now:old.lastDailyAt,newCount,duplicateCount,sourceCount,note},now)
 }
 throw new DeskError('Unknown action');
 }
}
