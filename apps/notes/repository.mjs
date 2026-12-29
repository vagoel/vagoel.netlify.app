// All application consumers depend on this repository contract, not D1:
// list({after,limit}), get(id), insert(note), replace(note, expectedVersion), insertMissing(notes).
// The service owns validation and versioning; adapters own atomic persistence.
import {NoteError} from './model.mjs';
export class MemoryNotesRepository {
 constructor(notes=[]){this.notes=new Map(notes.map(note=>[note.id,structuredClone(note)]))}
 async list({after='',limit=50}={}){return [...this.notes.values()].filter(n=>n.id>after).sort((a,b)=>a.id.localeCompare(b.id)).slice(0,limit).map(n=>structuredClone(n))}
 async get(id){const n=this.notes.get(id);return n?structuredClone(n):null}
 async insert(note){if(this.notes.has(note.id))throw new NoteError('Note already exists',409);this.notes.set(note.id,structuredClone(note));return structuredClone(note)}
 async insertMissing(notes){let inserted=0;for(const note of notes){if(this.notes.has(note.id))continue;this.notes.set(note.id,structuredClone(note));inserted++}return {inserted,skipped:notes.length-inserted}}
 async replace(note,expectedVersion){if(this.notes.get(note.id)?.version!==expectedVersion)throw new NoteError('Note was changed elsewhere. Reload before saving.',409);this.notes.set(note.id,structuredClone(note));return structuredClone(note)}
}
