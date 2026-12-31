import {isOwner} from '../../packages/auth/owner.mjs';
export function careerConfigured(ownerEmail,collaboratorEmail){
 return typeof ownerEmail==='string'&&typeof collaboratorEmail==='string'&&!!ownerEmail.trim()&&!!collaboratorEmail.trim()&&ownerEmail.toLowerCase()!==collaboratorEmail.toLowerCase()
}
// Team identity is trusted only for the existing owner. An application identity
// is trusted only for the invited collaborator, and only with a provider-confirmed email.
export function careerCollaborator(identityUser,collaboratorEmail){
 return typeof identityUser?.id==='string'&&!!identityUser.id.trim()&&typeof identityUser.confirmedAt==='string'&&Number.isFinite(Date.parse(identityUser.confirmedAt))&&isOwner(identityUser,collaboratorEmail)
}
export function careerAllowed(teamUser,ownerEmail,collaboratorEmail,identityUser){
 return careerConfigured(ownerEmail,collaboratorEmail)&&(isOwner(teamUser,ownerEmail)||careerCollaborator(identityUser,collaboratorEmail))
}
// Obtain application identity from server-side provider verification only. Never
// interpret raw cookies, headers or browser-provided user JSON as an identity.
export async function resolveCareerIdentity(teamUser,ownerEmail,getIdentity){
 if(isOwner(teamUser,ownerEmail))return null;
 try{return await getIdentity()}catch{return null}
}
