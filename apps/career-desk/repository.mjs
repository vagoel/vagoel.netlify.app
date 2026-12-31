import {DeskError} from './model.mjs';
const conflict=()=>new DeskError('Record already exists or changed elsewhere. Reload and try again.',409);
const unpack=r=>r?{id:r.id,kind:r.kind,revision:r.revision,updatedAt:r.updated_at,data:JSON.parse(r.data)}:null;
export class MemoryCareerRepository{
 constructor(){this.rows=new Map()}
 async get(id){return structuredClone(this.rows.get(id)??null)}
 async list(after='',limit=50){return [...this.rows.values()].filter(r=>r.kind==='opportunity'&&r.id>after).sort((a,b)=>a.id.localeCompare(b.id)).slice(0,limit).map(x=>structuredClone(x))}
 async save(r,revision){
  const before=this.rows.get(r.id);if((before?.revision??0)!==revision||[...this.rows.values()].some(x=>x.id!==r.id&&((r.canonical&&x.canonical===r.canonical)||(r.externalKey&&x.externalKey===r.externalKey))))throw conflict();
  const row={...structuredClone(r),revision:revision+1};this.rows.set(r.id,row);return structuredClone(row)
 }
 async delete(id,revision){if(this.rows.get(id)?.revision!==revision)throw conflict();this.rows.delete(id)}
}
export class SqlCareerRepository{
 constructor(query){this.query=query}
 async get(id){return unpack((await this.query('SELECT id,kind,revision,updated_at,data FROM career_records WHERE id=?',[id]))[0])}
 async list(after='',limit=50){return (await this.query("SELECT id,kind,revision,updated_at,data FROM career_records WHERE kind='opportunity' AND id>? ORDER BY id LIMIT ?",[after,limit])).map(unpack)}
 async save(r,revision){
  const params=[r.canonical??null,r.externalKey??null,r.updatedAt,JSON.stringify(r.data)];let rows;
  if(revision===0)rows=await this.query('INSERT INTO career_records(id,kind,canonical,external_key,revision,updated_at,data) VALUES(?,?,?,?,1,?,?) ON CONFLICT DO NOTHING RETURNING revision',[r.id,r.kind,...params]);
  else rows=await this.query('UPDATE OR IGNORE career_records SET canonical=?,external_key=?,updated_at=?,data=?,revision=revision+1 WHERE id=? AND kind=? AND revision=? RETURNING revision',[...params,r.id,r.kind,revision]);
  if(!rows.length)throw conflict();return {...r,revision:revision+1}
 }
 async delete(id,revision){if(!(await this.query("DELETE FROM career_records WHERE id=? AND revision=? AND kind='opportunity' RETURNING id",[id,revision])).length)throw conflict()}
}
