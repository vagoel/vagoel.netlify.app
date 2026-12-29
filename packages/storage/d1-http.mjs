// Shared D1 transport only; app repositories own queries and schemas.
export function createD1Query({accountId,databaseId,token,fetcher=fetch}={}){
 if(!/^[a-f0-9]{32}$/i.test(accountId??'')||!/^[a-f0-9-]{36}$/i.test(databaseId??'')||!token)return null;
 const endpoint='https://api.cloudflare.com/client/v4/accounts/'+accountId+'/d1/database/'+databaseId+'/query';
 return async(sql,params)=>{
  const response=await fetcher(endpoint,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({sql,params}),signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw new Error('Storage unavailable');
  const payload=await response.json(),result=payload.result?.[0];
  if(!payload.success||!result?.success||!Array.isArray(result.results))throw new Error('Storage unavailable');
  return result.results;
 };
}
