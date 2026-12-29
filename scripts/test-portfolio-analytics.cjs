/* Actual built public portfolio and private Edge route in Playwright,
   intercepted entirely in memory with an explicit authenticated test fixture.
   Never sends Cloudflare beacons, uses credentials, or touches a live site. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const playwright=require(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const engine=process.env.ANALYTICS_BROWSER||'chromium';
const root=path.resolve(__dirname,'..'),origin='https://www.vagoel.com';
const contentTypes={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.woff2':'font/woff2','.svg':'image/svg+xml','.png':'image/png','.txt':'text/plain; charset=utf-8'};
const csp=fs.readFileSync(path.join(root,'netlify.toml'),'utf8').match(/Content-Security-Policy = "([^"]+)"/)[1];
const owner='owner@example.test';
function fixture(days,empty=false){
 const start='2026-12-01T00:00:00.000Z',end='2026-12-28T18:00:00.000Z';
 const points=Array.from({length:days===1?24:days},(_,i)=>({date:new Date(Date.parse(start)+i*(days===1?3600000:86400000)).toISOString(),visits:empty?0:i%4+1,pageviews:empty?0:i%6+2}));
 return {schema:1,days,start,end,totals:{visits:empty?0:111,pageviews:empty?0:173},trend:points,countries:empty?[]:[{label:'United Arab Emirates',visits:67,pageviews:90}],paths:empty?[]:[{label:'/',visits:111,pageviews:173}],referrers:empty?[]:[{label:'Direct / unknown',visits:34,pageviews:66}],devices:empty?[]:[{label:'desktop',visits:78,pageviews:119}],vitals:empty?null:{lcp:{good:90,total:100},inp:{good:30,total:40},cls:null}};
}
(async()=>{
 const {gateway}=await import(pathToFileURL(path.join(root,'apps/analytics/gateway.mjs')).href);
 const {gateway:toolsGateway}=await import(pathToFileURL(path.join(root,'apps/tools/gateway.mjs')).href);
 const browser=await playwright[engine].launch({headless:true});const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
 const errors=[],external=[],beacons=[],apiCalls=[];let auth='owner',mode='data',release;
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{window.__violations=[];document.addEventListener('securitypolicyviolation',e=>window.__violations.push(e.violatedDirective+' '+e.blockedURI))});
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.origin==='https://static.cloudflareinsights.com'&&url.pathname==='/beacon.min.js'){beacons.push(url.href);return route.fulfill({contentType:'text/javascript',headers:{'access-control-allow-origin':'*'},body:'globalThis.__fixtureBeaconLoaded = true;'})}
  if(url.origin!==origin){external.push(url.href);return route.abort()}
  if(url.pathname==='/tools'||url.pathname.startsWith('/tools/')){
   const response=await toolsGateway(new Request(url.href),{user:auth==='none'?null:{email:auth==='owner'?owner:'other@example.test'},ownerEmail:owner,signIn:()=>new Response('Sign in',{status:401,headers:{'x-nf-sign-in':'/tools'}})});
   return route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:await response.text()});
  }
  if(url.pathname==='/analytics'||url.pathname.startsWith('/analytics/')){
   const response=await gateway(new Request(url.href),{user:auth==='none'?null:{email:auth==='owner'?owner:'other@example.test'},ownerEmail:owner,
    signIn:()=>new Response('Sign in',{status:401,headers:{'x-nf-sign-in':'/analytics'}}),
    readAnalytics:async days=>{apiCalls.push(days);if(mode==='error')throw Error('test only');if(mode==='delayed'&&days===30)await new Promise(resolve=>release=resolve);return fixture(days,mode==='empty')}
   });
   return route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:await response.text()});
  }
  const file=path.join(root,'dist',url.pathname==='/'?'index.html':url.pathname.slice(1));if(!file.startsWith(path.join(root,'dist')+path.sep)||!fs.existsSync(file))return route.fulfill({status:404,body:'Not found'});
  const headers=url.pathname==='/'||url.pathname==='/index.html'?{'Content-Security-Policy':csp}:{};
  return route.fulfill({contentType:contentTypes[path.extname(file)]||'application/octet-stream',headers,body:fs.readFileSync(file)});
 });
 try{
  await page.goto(origin+'/?view=classic');await page.locator('html.is-classic').waitFor();await page.waitForFunction(()=>window.__fixtureBeaconLoaded===true);
  assert.equal(await page.locator('[data-portfolio-beacon]').count(),1);assert.equal(JSON.parse(await page.locator('[data-portfolio-beacon]').getAttribute('data-cf-beacon')).spa,false);
  assert.ok(await page.getByRole('link',{name:'Privacy details'}).isVisible());assert.deepEqual(await page.evaluate(()=>window.__violations),[]);
  const priorBeacon=beacons.length;
  for(const suffix of ['/?private_token=should-not-track','/#sensitive','/privacy.html','/analytics']){
   await page.goto(origin+suffix);await page.waitForTimeout(150);assert.equal(await page.locator('[data-portfolio-beacon]').count(),0,suffix);assert.equal(beacons.length,priorBeacon,suffix);
  }
  // Actual owner-only response through the tested gateway at the canonical path.
  assert.equal(new URL(page.url()).pathname,'/analytics');await page.locator('#content[aria-busy=false]').waitFor();
  assert.equal(await page.locator('#theme[data-theme-toggle] svg').count(),1);assert.equal(await page.getByRole('img',{name:'Private workspace'}).count(),1);assert.ok(await page.getByRole('img',{name:'Private workspace'}).isVisible());assert.ok(!(await page.locator('.header').innerText()).includes('Private workspace'));assert.equal(await page.locator('#visits').innerText(),'111');assert.equal(await page.locator('#views').innerText(),'173');assert.equal(await page.locator('#lcp').innerText(),'90%');assert.equal(await page.locator('#inp').innerText(),'75%');assert.equal(await page.locator('#cls').innerText(),'—');
  await page.locator('#series-detail summary').click();assert.equal(await page.locator('#series tr').count(),7);await page.locator('#series-detail summary').click();
  const count=apiCalls.length;await page.waitForTimeout(600);assert.equal(apiCalls.length,count,'no polling');
  for(const width of [1440,768,390,320]){
   await page.setViewportSize({width,height:900});await page.waitForTimeout(100);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,width);
   if(width===390){await page.locator('#theme').click();assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');assert.equal(await page.locator('#theme svg').count(),2);assert.ok(await page.getByRole('img',{name:'Private workspace'}).isVisible())}
   if(process.env.ANALYTICS_SCREENSHOTS==='1'&&(width===1440||width===390))await page.screenshot({path:path.join(root,'.scratch','analytics-'+engine+'-'+width+'.png'),fullPage:true,caret:"initial"});
  }
  // Same production reveal duration and initiating icon as Tools.
  const supportsReveal=await page.evaluate(()=>typeof document.startViewTransition==='function'),beforeThemeRequests=apiCalls.length;await page.emulateMedia({reducedMotion:'no-preference'});await page.locator('#theme').click();if(supportsReveal){await page.waitForFunction(()=>document.documentElement.dataset.themeReveal==='active'&&getComputedStyle(document.documentElement,'::view-transition-new(root)').animationName==='theme-reveal-circle');assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement,'::view-transition-new(root)').animationDuration),'0.6s');assert.equal(await page.locator('#theme').getAttribute('data-theme-reveal-source'),'active')}await page.waitForFunction(()=>document.documentElement.dataset.theme==='light'&&!document.documentElement.dataset.themeReveal);await page.emulateMedia({reducedMotion:'reduce'});await page.locator('#theme').click();await page.waitForFunction(()=>document.documentElement.dataset.theme==='dark');assert.equal(apiCalls.length,beforeThemeRequests);
  const before=await page.locator('.breakdowns').boundingBox();await page.locator('[data-days="1"]').click();await page.locator('#content[aria-busy=false]').waitFor();assert.equal(apiCalls.at(-1),1);assert.equal(await page.locator('#series tr').count(),24);const after=await page.locator('.breakdowns').boundingBox();assert.ok(Math.abs(before.y-after.y)<=1,'chart/date switch shifts layout');
  mode='delayed';await page.locator('[data-days="30"]').click();await page.waitForFunction(()=>document.querySelector('#content').getAttribute('aria-busy')==='true');await page.locator('[data-days="7"]').click();await page.locator('#content[aria-busy=false]').waitFor();assert.equal(apiCalls.at(-1),7);if(release)release();
  mode='empty';await page.locator('#refresh').click();await page.locator('#content[aria-busy=false]').waitFor();assert.equal(await page.locator('#visits').innerText(),'0');assert.match(await page.locator('#chart').innerText(),/No recorded traffic/);
  mode='error';await page.locator('#refresh').click();await page.locator('#content[aria-busy=false]').waitFor();assert.match(await page.locator('#status').innerText(),/temporarily unavailable/);assert.equal(await page.locator('#views').innerText(),'—');
  assert.deepEqual(await page.evaluate(()=>window.__violations),[]);
  auth='none';const denied=await page.goto(origin+'/analytics');assert.equal(denied.status(),401);
  const deniedApi=await page.goto(origin+'/analytics/api?days=7');assert.equal(deniedApi.status(),401);
  auth='other';assert.equal((await page.goto(origin+'/analytics')).status(),403);
  // The public catalog never contains private tool names, links or keywords.
  for(const identity of ['other','none']){
   auth=identity;assert.equal((await page.goto(origin+'/tools')).status(),200);
   await page.getByText('No public tools published yet.',{exact:true}).waitFor();
   assert.equal(await page.locator('[data-tool]').count(),0);
   assert.equal(await page.getByRole('link',{name:'Owner sign-in'}).getAttribute('href'),'/tools/sign-in');
   assert.doesNotMatch(await page.locator('body').innerText(),/Dubai Research Desk|Abu Dhabi Research Desk|My Notes|Tech Stack Builder/);
  }
  assert.equal((await page.goto(origin+'/tools/sign-in')).status(),401);
  auth='owner';assert.equal((await page.goto(origin+'/tools')).status(),200);
  await page.getByRole('heading',{name:'Tools',exact:true}).waitFor();
  assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
  assert.equal(await page.getByRole('link',{name:/Dubai Research Desk/}).getAttribute('href'),'/dubai/realEstate/txns');
  assert.equal(await page.getByRole('link',{name:/Abu Dhabi Research Desk/}).getAttribute('href'),'/abudhabi/realEstate/txns');
  await page.locator('#tool-search').fill('adrec');
  assert.equal(await page.locator('[data-tool]:visible').count(),1);
  assert.match(await page.locator('[data-tool]:visible').innerText(),/Abu Dhabi Research Desk/);
  await page.locator('#tool-search').fill('real estate');
  assert.equal(await page.locator('[data-tool]:visible').count(),2);
  await page.locator('#tool-search').fill('not a tool');
  assert.equal(await page.locator('[data-tool]:visible').count(),0);
  assert.match(await page.locator('#empty').innerText(),/No matching tools/);
  await page.locator('#clear-search').click();
  await page.getByRole('button',{name:'Public',exact:true}).click();
  assert.equal(await page.locator('[data-tool]:visible').count(),0);
  await page.getByRole('button',{name:'Private',exact:true}).click();
  assert.equal(await page.locator('[data-tool]:visible').count(),4);
  for(const width of [1440,1024,768,760,390,320]){
   await page.setViewportSize({width,height:900});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'Tools '+width);
   assert.equal(await page.locator('.tool-list').evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length),width>760?2:1);
  }
  await page.setViewportSize({width:1440,height:900});const secondCard=page.locator('[data-tool]').nth(1),beforeCard=await secondCard.boundingBox();await page.locator('[data-tool]').first().hover();await page.waitForTimeout(200);assert.deepEqual(await secondCard.boundingBox(),beforeCard,'hover shifted adjacent card');await page.mouse.move(5,250);await page.waitForTimeout(210);const resting=await secondCard.evaluate(e=>getComputedStyle(e).backgroundColor);await page.locator('[data-tool]').first().locator('a').focus();await page.keyboard.press('Tab');if(engine==='webkit'&&!await secondCard.locator('a').evaluate(e=>document.activeElement===e))await secondCard.locator('a').focus();assert.ok(await secondCard.locator('a').evaluate(e=>document.activeElement===e&&e.matches(':focus-visible')));assert.equal(await secondCard.locator('a').evaluate(e=>getComputedStyle(e).outlineStyle),'none');await page.waitForTimeout(210);assert.notEqual(await secondCard.evaluate(e=>getComputedStyle(e).backgroundColor),resting);
  const native=await page.evaluate(()=>typeof document.startViewTransition==='function');await page.emulateMedia({reducedMotion:'no-preference'});await page.locator('#theme').click();if(native){await page.waitForFunction(()=>document.documentElement.dataset.themeReveal==='active');assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement,'::view-transition-new(root)').animationDuration),'0.6s')};await page.waitForFunction(()=>document.documentElement.dataset.theme==='light'&&!document.documentElement.dataset.themeReveal);await page.emulateMedia({reducedMotion:'reduce'});await page.locator('#theme').click();await page.waitForFunction(()=>document.documentElement.dataset.theme==='dark');
  await page.locator('#theme').click();assert.equal(await page.locator('html').getAttribute('data-theme'),'light');
  await page.getByRole('link',{name:'Analytics',exact:true}).click();
  await page.locator('#content[aria-busy=false]').waitFor();
  assert.equal(await page.locator('html').getAttribute('data-theme'),'light');
  assert.deepEqual(await page.evaluate(()=>window.__violations),[]);
  // Existing 3D route still boots/falls back legitimately under the public CSP.
  await page.setViewportSize({width:1440,height:900});await page.goto(origin+'/?view=3d');await page.waitForFunction(()=>document.documentElement.classList.contains('is-3d')||document.documentElement.classList.contains('is-classic'),null,{timeout:60000});await page.waitForTimeout(1000);assert.deepEqual(await page.evaluate(()=>window.__violations),[]);
  assert.equal(beacons.length,priorBeacon+1,'public document only');assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
  console.log(engine,'public-only beacon, privacy/CSP, authenticated exact route + API, real-data fixture, 4 widths, theme, refresh/error/empty/stale request, mixed-visibility searchable Tools catalog, shared theme, 3D route PASS');
 }finally{if(release)release();await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
