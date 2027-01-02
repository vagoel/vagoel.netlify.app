// Official SDK UI against a synthetic Identity provider, with all HTTP intercepted.
const assert=require('node:assert/strict'),path=require('node:path'),playwright=require(process.env.PLAYWRIGHT_PACKAGE||'playwright'),engine=process.env.CAREER_BROWSER||'chromium';
const origin='https://www.vagoel.com',base='/tools/career-desk',provider='/.netlify/identity',ownerEmail='owner@example.test',collaboratorEmail='candidate@example.test';
const fixtureUser=email=>({id:'synthetic-'+email.replace(/[^a-zA-Z0-9_-]/g,'-'),email,confirmed_at:new Date().toISOString(),created_at:new Date().toISOString(),updated_at:new Date().toISOString(),app_metadata:{provider:'email'},user_metadata:{},role:'authenticated',aud:'authenticated'});
const expiry=Math.floor(Date.now()/1000)+3600;
const tokenFor=email=>{const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');return enc({alg:'HS256',typ:'JWT'})+'.'+enc({sub:'synthetic-'+email.replace(/[^a-zA-Z0-9_-]/g,'-'),email,exp:expiry})+'.fixture-signature'};
const users=[collaboratorEmail,'stranger@example.test'],tokens=new Map(users.map(email=>[tokenFor(email),fixtureUser(email)]));
const issued=email=>({access_token:tokenFor(email),refresh_token:'fixture-refresh',expires_in:3600,token_type:'bearer'});
let nextEmail=collaboratorEmail,cancel=false;
(async()=>{
 const {gateway}=await import('../apps/career-desk/gateway.mjs'),{verifiedCareerIdentity}=await import('../apps/career-desk/access.mjs'),{gateway:catalog}=await import('../apps/tools/gateway.mjs'),{MemoryCareerRepository}=await import('../apps/career-desk/repository.mjs');
 const browser=await playwright[engine].launch({headless:true,downloadsPath:path.resolve('.scratch','career-downloads')}),page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'}),repo=new MemoryCareerRepository(),errors=[],external=[],calls=[];
 page.on('pageerror',e=>errors.push(e.stack||e.message));await page.addInitScript(()=>{window.violations=[];document.addEventListener('securitypolicyviolation',e=>window.violations.push(e.violatedDirective+' '+e.blockedURI))});
 page.setDefaultTimeout(8000);await page.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url()),h=await req.allHeaders();if(u.origin!==origin){external.push(u.href);return route.abort()}
  // WebKit may omit Cookie headers on fulfilled test navigation; use the isolated test context's cookie jar as fallback.
  const token=(h.cookie??'').match(/(?:^|;\s*)nf_jwt=([^;]+)/)?.[1]??(await page.context().cookies(origin)).find(c=>c.name==='nf_jwt')?.value;
  if(u.pathname.startsWith(provider)){
   const suffix=u.pathname.slice(provider.length);calls.push(suffix);
   if(suffix==='/authorize'&&req.method()==='GET'){
    assert.equal(u.searchParams.get('provider'),'google');
    const fragment=cancel?'error=access_denied&error_description=cancelled':new URLSearchParams(issued(nextEmail)).toString();
    return route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><script>location.replace('+JSON.stringify(origin+base+'/sign-in#'+fragment)+')</script>'});
   }
   if(suffix==='/user'){const data=tokens.get((h.authorization??'').replace(/^Bearer /,''));return route.fulfill(data?{json:data}:{status:401,json:{msg:'Unauthorized'}})}
   if(suffix==='/logout')return route.fulfill({status:200,json:{}});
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
   if(resp.status===303){calls.push('redirect '+u.pathname+' token present '+Boolean(token)+' known '+Boolean(tokens.get(token)));return route.fulfill({status:401,body:'Synthetic fixture redirect'})}return route.fulfill({status:resp.status,headers:Object.fromEntries(resp.headers),body:await resp.text()});
  }
  return route.fulfill({status:403,body:'Not authorized for other tool'});
 });
 const $=id=>page.locator('#'+id),google=$('google-login'),signIn=origin+base+'/sign-in';
 try{
  const api=await page.goto(origin+base+'/api');assert.equal(api.status(),401);
  await page.goto(signIn);await google.waitFor();assert.equal(new URL(page.url()).pathname,base+'/sign-in');
  assert.equal(await google.getAttribute('href'),provider+'/authorize?provider=google');
  assert.equal(await page.locator('input[type=password],#auth-form,#forgot').count(),0);
  // Real provider callback shape, but only synthetic credentials and local fixtures.
  cancel=true;await google.click();await page.getByText('Google sign-in was cancelled or denied.',{exact:false}).waitFor();assert.equal(new URL(page.url()).hash,'');cancel=false;
  nextEmail='stranger@example.test';await google.click();await page.getByText('This Google account is not invited.',{exact:false}).waitFor();assert.equal(new URL(page.url()).hash,'');await $('sign-out').click();await page.getByText('Signed out.',{exact:true}).waitFor();await google.waitFor();
  assert.equal((await page.goto(origin+base+'/api')).status(),401);
  await page.goto(signIn+'#recovery_token=obsolete');await page.getByText('No application password is needed.',{exact:false}).last().waitFor();assert.equal(new URL(page.url()).hash,'');
  await page.goto(signIn+'#invite_token=synthetic-invite');await page.getByText('Invitation received.',{exact:false}).waitFor();assert.equal(new URL(page.url()).hash,'');nextEmail=collaboratorEmail;await google.click();
  await page.getByText('Career Desk',{exact:true}).first().waitFor();await page.waitForURL(origin+base);await page.locator('#status').getByText(/Private workspace/).waitFor();assert.ok(calls.includes('/authorize')&&calls.includes('/user'));
  await page.goto(origin+'/tools');await page.getByText('Career Desk',{exact:true}).waitFor();assert.doesNotMatch(await page.locator('body').innerText(),/My Notes|Tech Stack Builder|Dubai Research Desk|LinkedIn Learning/);
  await page.goto(signIn);await $('session-panel').waitFor();assert.equal(await $('open-workspace').isVisible(),true);await $('sign-out').click();await page.getByText('Signed out.',{exact:true}).waitFor();await google.waitFor();
  assert.equal((await page.goto(origin+base+'/api')).status(),401);
  await page.setViewportSize({width:1280,height:900});await page.goto(signIn);await google.waitFor();assert.equal(await page.locator('input[type=password]').count(),0);
  await google.click();await page.waitForURL(origin+base);await page.locator('#status').getByText(/Private workspace/).waitFor();
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  console.log(engine+' PASS · mock Google callback and invitation, denied account, cancellation, recovery removal, mobile + desktop, owner catalog isolation, sign-out');
 }catch(e){console.error('Synthetic auth failure',page.url(),(await page.locator('body').innerText()).slice(0,1500),errors,calls);throw e}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
