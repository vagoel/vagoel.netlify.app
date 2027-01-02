import {DeskError} from './model.mjs';
import {assetMetadata} from './resume-assets.mjs';
import {OWNER_WORKSPACE,validCareerWorkspace} from './access.mjs';
const conflict=()=>new DeskError('Record already exists or changed elsewhere. Reload and try again.',409);
const identityConflict=()=>new DeskError('This email is already bound to a different workspace. Contact the owner before proceeding.',409);
const unpack=r=>r?{id:r.id,kind:r.kind,revision:r.revision,updatedAt:r.updated_at,data:JSON.parse(r.data)}:null;
export class MemoryCareerRepository{
 constructor(workspace=OWNER_WORKSPACE,store={rows:new Map(),accounts:new Map()}){
  if(!validCareerWorkspace(workspace))throw new DeskError('Invalid workspace',403);
  this.workspace=workspace;this.store=store;
  if(!store.rows.has(workspace))store.rows.set(workspace,new Map());
  this.rows=store.rows.get(workspace)
 }
 scope(workspace){return new MemoryCareerRepository(workspace,this.store)}
 async register(email){if(this.workspace!==OWNER_WORKSPACE){for(const [workspace,current] of this.store.accounts)if(current===email&&workspace!==this.workspace)throw identityConflict();this.store.accounts.set(this.workspace,email)}}
 async accounts(){return [...this.store.accounts].map(([workspace,email])=>({workspace,email}))}

 async get(id){return structuredClone(this.rows.get(id)??null)}
 async assets(){return [...this.rows.values()].filter(r=>r.id.startsWith('cv-template:')||r.id.startsWith('cv-formatted:')||r.id.startsWith('cover-template:')||r.id.startsWith('cover-formatted:')).map(assetMetadata)}
 async list(after='',limit=50){return [...this.rows.values()].filter(r=>r.kind==='opportunity'&&r.id>after).sort((a,b)=>a.id.localeCompare(b.id)).slice(0,limit).map(x=>structuredClone(x))}
 async save(r,revision){
  const before=this.rows.get(r.id);if((before?.revision??0)!==revision||[...this.rows.values()].some(x=>x.id!==r.id&&((r.canonical&&x.canonical===r.canonical)||(r.externalKey&&x.externalKey===r.externalKey))))throw conflict();
  const row={...structuredClone(r),revision:revision+1};this.rows.set(r.id,row);return structuredClone(row)
 }
 async delete(id,revision){if(this.rows.get(id)?.revision!==revision)throw conflict();this.rows.delete(id)}
}
export class SqlCareerRepository{
 constructor(query,workspace=OWNER_WORKSPACE){
  if(!validCareerWorkspace(workspace))throw new DeskError('Invalid workspace',403);
  this.query=query;this.workspace=workspace;this.owner=workspace===OWNER_WORKSPACE;
  this.table=this.owner?'career_records':'career_user_records';
  this.filter=this.owner?'':'workspace_id=? AND ';this.scopeParams=this.owner?[]:[workspace]
 }
 scope(workspace){return new SqlCareerRepository(this.query,workspace)}
 async register(email){
  if(this.owner)return;
  const old=(await this.query('SELECT email FROM career_workspace_accounts WHERE workspace_id=?',[this.workspace]))[0];
  if(old?.email!==email){const rows=await this.query('INSERT INTO career_workspace_accounts(workspace_id,email) SELECT ?,? WHERE NOT EXISTS (SELECT 1 FROM career_workspace_accounts WHERE email=? AND workspace_id<>?) ON CONFLICT(workspace_id) DO UPDATE SET email=excluded.email RETURNING workspace_id',[this.workspace,email,email,this.workspace]);if(!rows.length)throw identityConflict()}
 }
 async accounts(){return await this.query('SELECT workspace_id AS workspace,email FROM career_workspace_accounts ORDER BY workspace_id',[])}
 async get(id){return unpack((await this.query('SELECT id,kind,revision,updated_at,data FROM '+this.table+' WHERE '+this.filter+'id=?',[...this.scopeParams,id]))[0])}
 async assets(){return await this.query("SELECT id,revision,updated_at AS updatedAt,json_extract(data,'$.name') AS name,json_extract(data,'$.templateHash') AS templateHash,json_extract(data,'$.draftHash') AS draftHash,json_extract(data,'$.variantId') AS variantId,json_extract(data,'$.docxHash') AS docxHash,json_extract(data,'$.pdfHash') AS pdfHash,json_extract(data,'$.size') AS size,json_extract(data,'$.pending') AS pending,json_extract(data,'$.active') AS active,json_extract(data,'$.sourceHash') AS sourceHash,json_extract(data,'$.templateName') AS templateName,json_extract(data,'$.style') AS style FROM "+this.table+" WHERE "+this.filter+"(id LIKE 'cv-template:%' OR id LIKE 'cv-formatted:%' OR id LIKE 'cover-template:%' OR id LIKE 'cover-formatted:%')",this.scopeParams)}
 async list(after='',limit=50){return (await this.query("SELECT id,kind,revision,updated_at,data FROM "+this.table+" WHERE "+this.filter+"kind='opportunity' AND id>? ORDER BY id LIMIT ?",[...this.scopeParams,after,limit])).map(unpack)}
 async save(r,revision){
  const params=[r.canonical??null,r.externalKey??null,r.updatedAt,JSON.stringify(r.data)];let rows;
  if(revision===0)rows=await this.query('INSERT INTO '+this.table+'('+(this.owner?'':'workspace_id,')+'id,kind,canonical,external_key,revision,updated_at,data) VALUES('+(this.owner?'':'?,')+'?,?,?,?,1,?,?) ON CONFLICT DO NOTHING RETURNING revision',[...this.scopeParams,r.id,r.kind,...params]);
  else rows=await this.query('UPDATE OR IGNORE '+this.table+' SET canonical=?,external_key=?,updated_at=?,data=?,revision=revision+1 WHERE '+this.filter+'id=? AND kind=? AND revision=? RETURNING revision',[...params,...this.scopeParams,r.id,r.kind,revision]);
  if(!rows.length)throw conflict();return {...r,revision:revision+1}
 }
 async delete(id,revision){if(!(await this.query("DELETE FROM "+this.table+" WHERE "+this.filter+"id=? AND revision=? AND (kind='opportunity' OR id LIKE 'cv-template:%' OR id LIKE 'cv-formatted:%' OR id LIKE 'cover-template:%' OR id LIKE 'cover-formatted:%') RETURNING id",[...this.scopeParams,id,revision])).length)throw conflict()}
}
