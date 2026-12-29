import test from 'node:test';
import assert from 'node:assert/strict';
import {ownerDenial} from './owner.mjs';
const req=new Request('https://www.vagoel.com/tools');
const ownerEmail='owner@example.test', signIn=()=>new Response('Login',{status:401,headers:{'x-nf-sign-in':'/tools'}});
test('shared private identity guard fails closed and preserves login handshake',async()=>{
 assert.equal(await ownerDenial(req,{ownerEmail,user:{email:'OWNER@example.test'},signIn}),null);
 assert.equal((await ownerDenial(req,{ownerEmail,user:{email:'other@example.test'},signIn})).status,403);
 assert.equal((await ownerDenial(req,{ownerEmail:' ',user:{email:ownerEmail},signIn})).status,503);
 const login=await ownerDenial(req,{ownerEmail,signIn,html:true});
 assert.equal(login.status,401);assert.equal(login.headers.get('x-nf-sign-in'),'/tools');assert.match(login.headers.get('cache-control'),/no-store/);
 assert.equal((await ownerDenial(req,{ownerEmail,signIn})).headers.get('x-nf-sign-in'),null);
});
