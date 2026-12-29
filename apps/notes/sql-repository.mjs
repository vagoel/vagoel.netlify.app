import {createD1Query} from '../../packages/storage/d1-http.mjs';
import {NoteError} from './model.mjs';
const cols='id,title,description,content,tags,links,pinned,created_at,updated_at,version,deleted_at';
function decode(r){return r?{id:r.id,title:r.title,description:r.description,content:r.content,tags:JSON.parse(r.tags),links:JSON.parse(r.links),pinned:r.pinned===1,createdAt:r.created_at,updatedAt:r.updated_at,version:r.version,deletedAt:r.deleted_at}:null}
function values(n){return [n.id,n.title,n.description,n.content,JSON.stringify(n.tags),JSON.stringify(n.links),n.pinned?1:0,n.createdAt,n.updatedAt,n.version,n.deletedAt]}
// SQL adapter only needs an async query(sql, bound parameters) returning rows.
// Local SQLite, D1 REST and future SQLite-compatible hosts use identical contract.
export class SqlNotesRepository {
 constructor(query){this.query=query}
 async list({after='',limit=50}={}){return (await this.query('SELECT '+cols+' FROM notes WHERE id > ? ORDER BY id LIMIT ?',[after,limit])).map(decode)}
 async get(id){return decode((await this.query('SELECT '+cols+' FROM notes WHERE id = ?',[id]))[0])}
 async insert(note){const result=await this.query('INSERT INTO notes ('+cols+') VALUES (?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING RETURNING '+cols,values(note));if(!result.length)throw new NoteError('Note already exists',409);return decode(result[0])}
 async insertMissing(notes){
  let inserted=0;
  // D1 accepts up to 100 bound parameters per statement; 8 x 11 stays below it.
  for(let i=0;i<notes.length;i+=8){
   const batch=notes.slice(i,i+8), placeholders=batch.map(()=>'(?,?,?,?,?,?,?,?,?,?,?)').join(',');
   const rows=await this.query('INSERT INTO notes ('+cols+') VALUES '+placeholders+' ON CONFLICT(id) DO NOTHING RETURNING id',batch.flatMap(values));inserted+=rows.length;
  }
  return {inserted,skipped:notes.length-inserted};
 }
 async replace(note,version){const v=values(note);const result=await this.query('UPDATE notes SET title=?,description=?,content=?,tags=?,links=?,pinned=?,created_at=?,updated_at=?,version=?,deleted_at=? WHERE id=? AND version=? RETURNING '+cols,[...v.slice(1),note.id,version]);if(!result.length)throw new NoteError('Note was changed elsewhere. Reload before saving.',409);return decode(result[0])}
 async getShare(id){return (await this.query('SELECT s.token FROM note_shares s JOIN notes n ON n.id=s.note_id WHERE s.note_id=? AND n.deleted_at IS NULL',[id]))[0]?.token??null}
 async createShare(id,token){
  // One atomic statement; repeated requests reuse the existing link. No link for Trash.
  const rows=await this.query('INSERT INTO note_shares (note_id,token) SELECT id,? FROM notes WHERE id=? AND deleted_at IS NULL ON CONFLICT(note_id) DO UPDATE SET token=note_shares.token RETURNING token',[token,id]);
  if(!rows.length)throw new NoteError('Not found',404);return rows[0].token;
 }
 async revokeShare(id){await this.query('DELETE FROM note_shares WHERE note_id=?',[id])}
 async getShared(token){return decode((await this.query('SELECT '+cols+' FROM notes WHERE id=(SELECT note_id FROM note_shares WHERE token=?) AND deleted_at IS NULL',[token]))[0])}
}
// Only this function knows Cloudflare's REST API. No secrets ever go to clients.
export function d1Repository(config={}){const query=createD1Query(config);return query?new SqlNotesRepository(query):null}
