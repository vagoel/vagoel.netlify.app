import { redirectToSignIn } from '@netlify/access';
import { AwsClient } from 'aws4fetch';
import { BASE, gateway, makeR2URL } from '../lib/dld-gateway.mjs';
export default async function handler(request,context) {
 const ownerEmail=Netlify.env.get('DLD_OWNER_EMAIL');
 return gateway(request,{
  user:context.user, ownerEmail,
  signIn:()=>redirectToSignIn({redirectPath:BASE}),
  readObject:async(key,method,range)=>{
   const account=Netlify.env.get('DLD_R2_ACCOUNT_ID'),bucket=Netlify.env.get('DLD_R2_BUCKET');
   const accessKeyId=Netlify.env.get('DLD_R2_ACCESS_KEY_ID'),secretAccessKey=Netlify.env.get('DLD_R2_SECRET_ACCESS_KEY');
   if(!accessKeyId||!secretAccessKey)throw Error('R2 credential unavailable');
   const client=new AwsClient({accessKeyId,secretAccessKey,service:'s3',region:'auto',retries:0});
   const signed=await client.sign(makeR2URL(account,bucket,key),{method,headers:range?{Range:range}:{},redirect:'error'});
   return fetch(signed,{redirect:'error'});
  }
 });
}
export const config={path:['/dubai/realEstate/txns','/dubai/realEstate/txns/*']};
