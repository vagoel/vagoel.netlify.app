import {redirectToSignIn} from '@netlify/access';
import {BASE,gateway} from '../../apps/tools/gateway.mjs';
import {BASE as NOTES_BASE,gateway as notesGateway} from '../../apps/notes/gateway.mjs';
import {d1Repository} from '../../apps/notes/sql-repository.mjs';
import {BASE as STACK_BASE,gateway as stackGateway} from '../../apps/tech-stack/gateway.mjs';
import {SqlStackRepository} from '../../apps/tech-stack/repository.mjs';
import {createD1Query} from '../../packages/storage/d1-http.mjs';
import {BASE as LEARNING_BASE,gateway as learningGateway} from '../../apps/linkedin-learning/gateway.mjs';
import {SqlLearningRepository} from '../../apps/linkedin-learning/repository.mjs';
import {BASE as CAREER_BASE,gateway as careerGateway} from '../../apps/career-desk/gateway.mjs';
import {SqlCareerRepository} from '../../apps/career-desk/repository.mjs';
export default function handler(request,context){
 const path=new URL(request.url).pathname;
 const collaboratorEmail=Netlify.env.get('CAREER_COLLABORATOR_EMAIL');
 if(path===CAREER_BASE||path.startsWith(CAREER_BASE+'/')){
  const query=createD1Query({accountId:Netlify.env.get('CAREER_D1_ACCOUNT_ID'),databaseId:Netlify.env.get('CAREER_D1_DATABASE_ID'),token:Netlify.env.get('CAREER_D1_TOKEN')});
  return careerGateway(request,{user:context.user,ownerEmail:Netlify.env.get('DLD_OWNER_EMAIL'),collaboratorEmail,signIn:()=>redirectToSignIn({redirectPath:CAREER_BASE}),repository:query?new SqlCareerRepository(query):null});
 }
 if(path===LEARNING_BASE||path.startsWith(LEARNING_BASE+'/')){
  const query=createD1Query({accountId:Netlify.env.get('LEARNING_D1_ACCOUNT_ID'),databaseId:Netlify.env.get('LEARNING_D1_DATABASE_ID'),token:Netlify.env.get('LEARNING_D1_TOKEN')});
  return learningGateway(request,{user:context.user,ownerEmail:Netlify.env.get('DLD_OWNER_EMAIL'),signIn:()=>redirectToSignIn({redirectPath:LEARNING_BASE}),repository:query?new SqlLearningRepository(query):null});
 }
 if(path===STACK_BASE||path.startsWith(STACK_BASE+'/')){
  const query=createD1Query({accountId:Netlify.env.get('STACK_D1_ACCOUNT_ID'),databaseId:Netlify.env.get('STACK_D1_DATABASE_ID'),token:Netlify.env.get('STACK_D1_TOKEN')});
  return stackGateway(request,{user:context.user,ownerEmail:Netlify.env.get('DLD_OWNER_EMAIL'),signIn:()=>redirectToSignIn({redirectPath:STACK_BASE}),repository:query?new SqlStackRepository(query):null});
 }
 if(path===NOTES_BASE||path.startsWith(NOTES_BASE+'/')){
  const repository=d1Repository({accountId:Netlify.env.get('NOTES_D1_ACCOUNT_ID'),databaseId:Netlify.env.get('NOTES_D1_DATABASE_ID'),token:Netlify.env.get('NOTES_D1_TOKEN')});
  return notesGateway(request,{user:context.user,ownerEmail:Netlify.env.get('DLD_OWNER_EMAIL'),signIn:()=>redirectToSignIn({redirectPath:NOTES_BASE}),repository});
 }
 return gateway(request,{user:context.user,ownerEmail:Netlify.env.get('DLD_OWNER_EMAIL'),collaboratorEmail,signIn:()=>redirectToSignIn({redirectPath:BASE})});
}
export const config={path:['/tools','/tools/*']};
