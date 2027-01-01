import {isOwner} from '../../packages/auth/owner.mjs';
export const OWNER_WORKSPACE='owner';
export function careerInviteEmails(value){
 if(typeof value!=='string')return [];
 return [...new Set(value.split(',').map(x=>x.trim().toLowerCase()).filter(Boolean))];
}
export function careerConfigured(ownerEmail,collaboratorEmail){
 const emails=careerInviteEmails(collaboratorEmail);
 return typeof ownerEmail==='string'&&!!ownerEmail.trim()&&emails.length>0&&emails.every(e=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)&&e!==ownerEmail.trim().toLowerCase());
}
// Only provider-confirmed app identities may enter. Email authorizes entry; the
// immutable identity-provider subject determines the workspace, not the email.
export function careerCollaborator(identityUser,collaboratorEmail){
 return typeof identityUser?.id==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(identityUser.id)&&typeof identityUser.confirmedAt==='string'&&Number.isFinite(Date.parse(identityUser.confirmedAt))&&typeof identityUser.email==='string'&&careerInviteEmails(collaboratorEmail).includes(identityUser.email.trim().toLowerCase());
}
export function careerWorkspace(teamUser,ownerEmail,collaboratorEmail,identityUser){
 if(!careerConfigured(ownerEmail,collaboratorEmail))return null;
 if(isOwner(teamUser,ownerEmail))return OWNER_WORKSPACE;
 return careerCollaborator(identityUser,collaboratorEmail)?'identity:'+identityUser.id:null;
}
export function careerAllowed(teamUser,ownerEmail,collaboratorEmail,identityUser){
 return careerWorkspace(teamUser,ownerEmail,collaboratorEmail,identityUser)!==null;
}
export function validCareerWorkspace(value){return value===OWNER_WORKSPACE||typeof value==='string'&&/^identity:[a-zA-Z0-9_-]{1,128}$/.test(value)}
// Obtain application identity from server-side provider verification only. Never
// interpret raw cookies, headers or browser-provided user JSON as an identity.
export async function resolveCareerIdentity(teamUser,ownerEmail,getIdentity){
 if(isOwner(teamUser,ownerEmail))return null;
 try{return await getIdentity()}catch{return null}
}
