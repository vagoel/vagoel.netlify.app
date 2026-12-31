import {isOwner} from '../../packages/auth/owner.mjs';
export function careerAllowed(user,ownerEmail,collaboratorEmail){
 return typeof ownerEmail==='string'&&typeof collaboratorEmail==='string'&&!!ownerEmail.trim()&&!!collaboratorEmail.trim()&&ownerEmail.toLowerCase()!==collaboratorEmail.toLowerCase()&&(isOwner(user,ownerEmail)||isOwner(user,collaboratorEmail))
}
