// Official SDK UI against a synthetic Identity provider, with all HTTP intercepted.
const assert=require('node:assert/strict'),path=require('node:path'),playwright=require(process.env.PLAYWRIGHT_PACKAGE||'playwright'),engine=process.env.CAREER_BROWSER||'chromium';
const origin='https://www.vagoel.com',base='/tools/career-desk',provider='/.netlify/identity',ownerEmail='owner@example.test',collaboratorEmail='candidate@example.test',password='Synthetic-password-123';
const fixtureUser=email=>({id:'synthetic-'+email.replace(/[^a-zA-Z0-9_-]/g,'-'),email,confirmed_at:new Date().toISOString(),created_at:new Date().toISOString(),updated_at:new Date().toISOString(),app_metadata:{provider:'email'},user_metadata:{},role:'authenticated',aud:'authenticated'});
const expiry=Math.floor(Date.now()/1000)+3600;
const tokenFor=email=>{const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');return enc({alg:'HS256',typ:'JWT'})+'.'+enc({sub:'synthetic-'+email.replace(/[^a-zA-Z0-9_-]/g,'-'),email,exp:expiry})+'.fixture-signature'};
const users=[collaboratorEmail,'stranger@example.test'],tokens=new Map(users.map(email=>[tokenFor(email),fixtureUser(email)]));
const issued=email=>({access_token:tokenFor(email),refresh_token:'fixture-refresh',expires_in:3600,token_type:'bearer'});
(async()=>{
 const {gateway}=await import('../apps/career-desk/gateway.mjs'),{verifiedCareerIdentity}=await import('../apps/career-desk/access.mjs'),{gateway:catalog}=await import('../apps/tools/gateway.mjs'),{MemoryCareerRepository}=await import('../apps/career-desk/repository.mjs');
 const browser=await playwright[engine].launch({headless:true,downloadsPath:path.resolve('.scratch','career-downloads')}),page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'}),repo=new MemoryCareerRepository(),errors=[],external=[],calls=[];
 page.on('pageerror',e=>errors.push(e.message));await page.addInitScript(()=>{window.violations=[];document.addEventListener('securitypolicyviolation',e=>window.violations.push(e.violatedDirective+' '+e.blockedURI))});
 page.setDefaultTimeout(8000);await page.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url()),h=await req.allHeaders();if(u.origin!==origin){external.push(u.href);return route.abort()}
  // WebKit may omit Cookie headers on fulfilled test navigation; use the isolated test context's cookie jar as fallback.
  const token=(h.cookie??'').match(/(?:^|;\s*)nf_jwt=([^;]+)/)?.[1]??(await page.context().cookies(origin)).find(c=>c.name==='nf_jwt')?.value;
  if(u.pathname.startsWith(provider)){
   const suffix=u.pathname.slice(provider.length);calls.push(suffix);
   if(suffix==='/token'&&req.method()==='POST'){const b=new URLSearchParams(req.postData());if(b.get('password')!==password||!users.includes(b.get('username')))return route.fulfill({status:401,json:{msg:'Unauthorized'}});return route.fulfill({json:issued(b.get('username'))})}
   if(suffix==='/verify'&&req.method()==='POST'){const b=JSON.parse(req.postData());if(b.token!=='synthetic-invite'||b.password!==password)return route.fulfill({status:400,json:{msg:'Invalid invitation'}});return route.fulfill({json:issued(collaboratorEmail)})}
   if(suffix==='/user'){const data=tokens.get((h.authorization??'').replace(/^Bearer /,''));return route.fulfill(data?{json:data}:{status:401,json:{msg:'Unauthorized'}})}
   if(suffix==='/logout'||suffix==='/recover')return route.fulfill({status:200,json:{}});
   return route.fulfill({status:404,json:{msg:'Unsupported mock endpoint'}});
  }
  // Exercise the same production verifier; the provider below is fully synthetic.
  const identityUser=await verifiedCareerIdentity(decodeURIComponent(token??''),async(url,options)=>{
   assert.equal(url,origin+provider+'/user');assert.equal(options.redirect,'error');assert.equal(options.cache,'no-store');
   const data=tokens.get(options.headers.Authorization.replace(/^Bearer /,''));
   return data?Response.json(data):new Response('',{status:401});
  });
  const ctx={user:null,identityUser,ownerEmail,collaboratorEmail,repository:repo,signIn:()=>new Response('Team login',{status:401})};
  if(u.pathname.startsWith(base)||u.pathname==='/tools'){
   const resp=await (u.pathname==='/tools'?catalog:gateway)(new Request(u.href,{method:req.method(),headers:h,body:req.postData()||undefined}),ctx);
   if(resp.status===303){calls.push('redirect '+u.pathname+' token present '+Boolean(token)+' known '+Boolean(raw));return route.fulfill({status:401,body:'Synthetic fixture redirect'})}return route.fulfill({status:resp.status,headers:Object.fromEntries(resp.headers),body:await resp.text()});
  }
  return route.fulfill({status:403,body:'Not authorized for other tool'});
 });
 const $=id=>page.locator('#'+id),fill=async(e,p)=>{await $('auth-email').fill(e);await $('auth-password').fill(p);await $('auth-submit').click()};
 try{
  const api=await page.goto(origin+base+'/api');assert.equal(api.status(),401);
  await page.goto(origin+base+'/sign-in');await $('auth-form').waitFor();assert.equal(new URL(page.url()).pathname,base+'/sign-in');
  await fill(collaboratorEmail,'Wrong-password-123');await page.getByText('Unable to sign in.',{exact:false}).waitFor();
  await fill('stranger@example.test',password);await page.getByText('Access denied',{exact:true}).waitFor();
  await page.goto(origin+base+'/sign-in');await $('session-panel').waitFor();await $('sign-out').click();await $('auth-form').waitFor();
  await page.goto(origin+base+'/sign-in#invite_token=synthetic-invite');await page.getByText('Invitation received.',{exact:true}).waitFor();assert.equal(new URL(page.url()).hash,'');await $('auth-password').fill(password);await $('auth-submit').click();
  await page.getByText('Career Desk',{exact:true}).first().waitFor();await page.waitForURL(origin+base);await page.locator('#status').getByText(/Private workspace/).waitFor();assert.ok(calls.includes('/verify')&&calls.includes('/token')&&calls.includes('/user'));
  await page.goto(origin+'/tools');await page.getByText('Career Desk',{exact:true}).waitFor();assert.doesNotMatch(await page.locator('body').innerText(),/My Notes|Tech Stack Builder|Dubai Research Desk|LinkedIn Learning/);
  await page.goto(origin+base+'/sign-in');await $('session-panel').waitFor();await $('sign-out').click();await $('auth-form').waitFor();
  assert.equal((await page.goto(origin+base+'/api')).status(),401);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  console.log(engine+' PASS · mock provider invitation, password login denial, exact collaborator allowlist, owner catalog isolation, sign-out');
 }catch(e){console.error('Synthetic auth failure',page.url(),(await page.locator('body').innerText()).slice(0,1500),errors,calls);throw e}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
