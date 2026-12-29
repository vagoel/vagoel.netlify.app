import {newNote,nextNote,NoteError,PAGE_SIZE,isId,validateBackup} from './model.mjs';
export class NotesService {
 constructor(repository){this.repository=repository}
 async list(after=''){if(after&&!isId(after))throw new NoteError('Invalid cursor');const notes=await this.repository.list({after,limit:PAGE_SIZE+1});return {notes:notes.slice(0,PAGE_SIZE),next:notes.length>PAGE_SIZE?notes[PAGE_SIZE-1].id:null}}
 async get(id){if(!isId(id))throw new NoteError('Not found',404);const note=await this.repository.get(id);if(!note)throw new NoteError('Not found',404);return note}
 async create(input){return this.repository.insert(newNote(input))}
 async update(id,version,input,action='edit'){
  if(!Number.isSafeInteger(version)||version<1)throw new NoteError('A valid revision is required',428);
  const before=await this.get(id);if(before.version!==version)throw new NoteError('Note was changed elsewhere. Reload before saving.',409);
  return this.repository.replace(nextNote(before,input,{action}),version);
 }
 // Safe import/migration: validate entire archive first, then insert missing IDs.
 // Existing records are never overwritten. Retry is idempotent; partial progress is explicit.
 async importBackup(archive){
  const incoming=validateBackup(archive);return this.repository.insertMissing(incoming);
 }
}
