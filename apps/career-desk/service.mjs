import {DeskError,profile,opportunity,dedupKey,externalKey,emptyProfile} from './model.mjs';
const validId=id=>typeof id==='string'&&/^[a-f0-9-]{36}$/.test(id);
export class CareerService{
 constructor(repository){this.repository=repository}
 async list(after=''){if(after&&!validId(after))throw new DeskError('Invalid cursor');const p=await this.repository.get('profile'),items=await this.repository.list(after,51);return {profile:p??{id:'profile',revision:0,data:profile(emptyProfile)},records:items.slice(0,50),next:items.length>50?items[49].id:''}}
 async apply(c){if(!c||typeof c!=='object'||!Number.isInteger(c.revision)||c.revision<0)throw new DeskError('Invalid command');
 const now=new Date().toISOString();
 if(c.action==='save-profile')return this.repository.save({id:'profile',kind:'profile',canonical:null,updatedAt:now,data:profile(c.data)},c.revision);
 if(c.action==='save-job'){const existing=c.id?await this.repository.get(c.id):null;if(c.id&&(!validId(c.id)||existing?.kind!=='opportunity'))throw new DeskError('Opportunity not found',404);const p=(await this.repository.get('profile'))?.data??emptyProfile,j=opportunity(c.data,p);return this.repository.save({id:c.id||crypto.randomUUID(),kind:'opportunity',canonical:dedupKey(j),externalKey:externalKey(j),updatedAt:now,data:j},c.revision)}
 if(c.action==='delete-job'){if(!validId(c.id))throw new DeskError('Invalid opportunity');await this.repository.delete(c.id,c.revision);return {deleted:c.id}}
 throw new DeskError('Unknown action');
 }
}
