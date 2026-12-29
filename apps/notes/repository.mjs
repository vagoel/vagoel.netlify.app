// All application consumers depend on this repository contract, not D1:
// list({after,limit}), get(id), insert(note), replace(note, expectedVersion), insertMissing(notes), getShare(id), createShare(id,token), revokeShare(id), getShared(token).
// The service owns validation and versioning; adapters own atomic persistence.
import {NoteError} from './model.mjs';
export class MemoryNotesRepository {
 constructor(notes=[]){this.shares=new Map();this.notes=new Map(notes.map(note=>[note.id,structuredClone(note)]))}
 async list({after='',limit=50}={}){return [...this.notes.values()].filter(n=>n.id>after).sort((a,b)=>a.id.localeCompare(b.id)).slice(0,limit).map(n=>structuredClone(n))}
 async get(id){const n=this.notes.get(id);return n?structuredClone(n):null}
 async insert(note){if(this.notes.has(note.id))throw new NoteError('Note already exists',409);this.notes.set(note.id,structuredClone(note));return structuredClone(note)}
 async insertMissing(notes){let inserted=0;for(const note of notes){if(this.notes.has(note.id))continue;this.notes.set(note.id,structuredClone(note));inserted++}return {inserted,skipped:notes.length-inserted}}
 async replace(note,expectedVersion){if(this.notes.get(note.id)?.version!==expectedVersion)throw new NoteError('Note was changed elsewhere. Reload before saving.',409);this.notes.set(note.id,structuredClone(note));if(note.deletedAt)this.shares.delete(note.id);return structuredClone(note)}
 async getShare(id){return this.notes.get(id)?.deletedAt?null:this.shares.get(id)??null}
 async createShare(id,token){const note=this.notes.get(id);if(!note||note.deletedAt)throw new NoteError('Not found',404);if(!this.shares.has(id)){if([...this.shares.values()].includes(token))throw new NoteError('Sharing temporarily unavailable',503);this.shares.set(id,token)}return this.shares.get(id)}
 async revokeShare(id){this.shares.delete(id)}
 async getShared(token){for(const [id,value] of this.shares){if(value===token){const note=await this.get(id);return note&&!note.deletedAt?note:null}}return null}
}
