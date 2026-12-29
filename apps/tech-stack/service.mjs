import {applyCommand,StackError} from './model.mjs';
export class StackService {
 constructor(repo){this.repo=repo}
 async get(){return this.repo.get()}
 async apply(command){
  if(!Number.isSafeInteger(command?.expectedRevision)||command.expectedRevision<0)throw new StackError('Workspace revision is required',428);
  const current=await this.repo.get();if(current.revision!==command.expectedRevision)throw new StackError('Workspace changed elsewhere. Reload before saving.',409);
  return this.repo.replace(applyCommand(current,command),current.revision);
 }
}
