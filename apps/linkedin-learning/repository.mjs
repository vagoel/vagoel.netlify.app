import {LearningError,normalizeRecord} from './model.mjs';
const conflict=()=>new LearningError('Learning changed elsewhere or already exists. Reload before saving.',409);
const unpack=row=>row?{...normalizeRecord(JSON.parse(row.data)),revision:row.revision}:null;
export class MemoryLearningRepository {
 constructor(){this.rows=new Map()}
 async list(after='',limit=100){return [...this.rows.values()].filter(x=>x.id>after).sort((a,b)=>a.id<b.id?-1:1).slice(0,limit).map(x=>structuredClone(x))}
 async get(id){const r=this.rows.get(id);return r?structuredClone(r):null}
 async find(record){for(const x of this.rows.values())if((record.canonical&&x.canonical===record.canonical)||x.fingerprint===record.fingerprint)return structuredClone(x);return null}
 async insert(record){if(this.rows.has(record.id)||await this.find(record))throw conflict();const r={...record,revision:1};this.rows.set(record.id,r);return structuredClone(r)}
 async update(record,revision){const current=this.rows.get(record.id),same=await this.find(record);if(!current||current.revision!==revision||same&&same.id!==record.id)throw conflict();const r={...record,revision:revision+1};this.rows.set(record.id,r);return structuredClone(r)}
 async delete(id,revision){if(this.rows.get(id)?.revision!==revision)throw conflict();this.rows.delete(id)}
}
export class SqlLearningRepository {
 constructor(query){this.query=query}
 async list(after='',limit=100){return (await this.query('SELECT data,revision FROM learning_records WHERE id>? ORDER BY id LIMIT ?',[after,limit])).map(unpack)}
 async get(id){return unpack((await this.query('SELECT data,revision FROM learning_records WHERE id=?',[id]))[0])}
 async find(record){return unpack((await this.query('SELECT data,revision FROM learning_records WHERE canonical=? OR fingerprint=? ORDER BY canonical=? DESC LIMIT 1',[record.canonical||null,record.fingerprint,record.canonical||null]))[0])}
 async insert(record){
  const rows=await this.query('INSERT INTO learning_records(id,canonical,fingerprint,revision,data) VALUES (?,?,?,?,?) ON CONFLICT DO NOTHING RETURNING revision',[record.id,record.canonical||null,record.fingerprint,1,JSON.stringify(record)]);
  if(!rows.length)throw conflict();return {...record,revision:1};
 }
 async update(record,revision){
  // Single-record compare-and-swap; no overwriting a concurrent edit.
  const duplicate=await this.find(record);if(duplicate&&duplicate.id!==record.id)throw conflict();
  const next=revision+1,rows=await this.query('UPDATE learning_records SET canonical=?,fingerprint=?,revision=?,data=? WHERE id=? AND revision=? RETURNING revision',[record.canonical||null,record.fingerprint,next,JSON.stringify(record),record.id,revision]);
  if(!rows.length)throw conflict();return {...record,revision:next};
 }
 async delete(id,revision){if(!(await this.query('DELETE FROM learning_records WHERE id=? AND revision=? RETURNING id',[id,revision])).length)throw conflict()}
}
