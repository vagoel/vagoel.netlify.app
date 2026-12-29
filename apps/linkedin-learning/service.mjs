import {LearningError,normalizeRecord,mergeRecord,publicRecord} from './model.mjs';
export class LearningService {
 constructor(repository){this.repository=repository}
 async list(after=''){
  if(typeof after!=='string'||after.length>100||!/^[a-zA-Z0-9_-]*$/.test(after))throw new LearningError('Invalid cursor');
  const rows=await this.repository.list(after,101);
  return {schema:1,records:rows.slice(0,100).map(publicRecord),next:rows.length>100?rows[99].id:null};
 }
 async apply(command){
  const repo=this.repository,action=command?.action;
  if(action==='create'){
   const record=normalizeRecord({...command.record,id:undefined,activity:[...new Set(['manual',...(Array.isArray(command.record?.activity)?command.record.activity:[])])]});
   if(await repo.find(record))throw new LearningError('This learning already exists. Open the existing record to edit it.',409);
   return {record:publicRecord(await repo.insert(record))};
  }
  if(action==='import'){
   if(!Array.isArray(command.records)||!command.records.length||command.records.length>40)throw new LearningError('Import 1–40 records per batch');
   // Validate entire batch before any mutation.
   const records=command.records.map(r=>normalizeRecord(r)),results=[];let inserted=0,merged=0;
   for(const incoming of records){
    let existing=await repo.find(incoming);
    if(!existing){
     // IDs from portable backups may collide with a different record; avoid reusing them.
     if(await repo.get(incoming.id))incoming.id=crypto.randomUUID();
     try{results.push(publicRecord(await repo.insert(incoming)));inserted++;continue}catch(e){if(!(e instanceof LearningError)||e.status!==409)throw e;existing=await repo.find(incoming);if(!existing)throw e}
    }
    const candidate=mergeRecord(existing,incoming);
    // Idempotence: repeated imports with no new content don't churn revisions.
    const comparable=r=>{const {updatedAt,revision,...data}=r;return JSON.stringify(data)};
    if(comparable(candidate)===comparable(existing)){results.push(publicRecord(existing));merged++;continue}
    results.push(publicRecord(await repo.update(candidate,existing.revision)));merged++;
   }
   return {records:results,inserted,merged};
  }
  if(!['update','review','delete'].includes(action))throw new LearningError('Invalid action');
  if(typeof command.id!=='string'||!Number.isSafeInteger(command.revision)||command.revision<1)throw new LearningError('Record revision required',428);
  const current=await repo.get(command.id);if(!current)throw new LearningError('Learning not found',404);
  if(current.revision!==command.revision)throw new LearningError('Learning changed elsewhere. Reload before saving.',409);
  if(action==='delete'){await repo.delete(current.id,current.revision);return {deleted:current.id}}
  if(action==='review'&&typeof command.reviewed!=='boolean')throw new LearningError('Invalid review status');
  const next=normalizeRecord(action==='review'?{...current,reviewed:command.reviewed,updatedAt:new Date().toISOString()}:{...current,...command.record,id:current.id,capturedAt:current.capturedAt,updatedAt:new Date().toISOString()});
  return {record:publicRecord(await repo.update(next,current.revision))};
 }
}
