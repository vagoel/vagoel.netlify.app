import {emptyWorkspace,validateWorkspace,StackError} from './model.mjs';
// One atomic, versioned portable workspace record. Adapters may map its logical
// entities to separate tables in a future implementation without changing service/UI.
export class MemoryStackRepository {
 constructor(workspace=emptyWorkspace()){this.value=validateWorkspace(workspace)}
 async get(){return structuredClone(this.value)}
 async replace(next,expected){if(this.value.revision!==expected)throw new StackError('Workspace changed elsewhere. Reload before saving.',409);this.value=structuredClone(next);return structuredClone(next)}
}
export class SqlStackRepository {
 constructor(query){this.query=query}
 async get(){const row=(await this.query('SELECT revision,data FROM stack_workspace WHERE id = ?',['owner']))[0];if(!row)return emptyWorkspace();const data=validateWorkspace(JSON.parse(row.data));if(data.revision!==row.revision)throw Error('Invalid stored workspace revision');return data}
 async replace(next,expected){
  const encoded=JSON.stringify(validateWorkspace(next));let rows;
  if(expected===0)rows=await this.query('INSERT INTO stack_workspace (id,revision,data) VALUES (?,?,?) ON CONFLICT(id) DO NOTHING RETURNING revision',['owner',next.revision,encoded]);
  else rows=await this.query('UPDATE stack_workspace SET revision=?,data=? WHERE id=? AND revision=? RETURNING revision',[next.revision,encoded,'owner',expected]);
  if(!rows.length)throw new StackError('Workspace changed elsewhere. Reload before saving.',409);return next;
 }
}
