// Generates a static Netlify redirect for just the requested path. No proxy or data upload.
import {writeFile,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
export function makeRedirect(value){
 if(!value)return '';
 const url=new URL(value);
 if(url.protocol!=='https:'||url.username||url.password||url.port||url.search||url.hash||url.pathname!=='/'||!/^dld-investment-intelligence\.[a-z0-9-]+\.workers\.dev$/.test(url.hostname))throw Error('DLD_DASHBOARD_URL must be the verified HTTPS dashboard Worker origin');
 return '/dubai/realEstate/txns '+url.href+' 302!\n/dubai/realEstate/txns/ '+url.href+' 302!\n';
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const rules=makeRedirect(process.env.DLD_DASHBOARD_URL);
 if(!rules){console.log('DLD_DASHBOARD_URL not set; no dashboard route added.');}
 else{
  const target=resolve('dist/_redirects');let existing='';
  try{existing=await readFile(target,'utf8')}catch(e){if(e.code!=='ENOENT')throw e}
  await writeFile(target,rules+(existing?existing:''));
  console.log('Dashboard route generated. Existing site assets unchanged.');
 }
}
