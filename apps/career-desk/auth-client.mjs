import {getUser,logout,handleAuthCallback} from '@netlify/identity';
const $=id=>document.getElementById(id),base='/tools/career-desk',google=$('google-login'),session=$('session-panel'),open=$('open-workspace'),status=$('auth-status');
function message(value,error=false){status.textContent=value;status.classList.toggle('error',error)}
function clearHash(){history.replaceState(null,'',location.pathname)}
function ready(value='',error=false){google.hidden=false;session.hidden=true;open.hidden=true;message(value,error)}
async function verify(redirect=false){
 const res=await fetch(base,{method:'HEAD',cache:'no-store',credentials:'same-origin',redirect:'error'});
 if(res.ok){if(redirect){location.replace(base);return}google.hidden=true;session.hidden=false;open.hidden=false;message('You are signed in.')}
 else{ready(res.status===403?'This Google account is not invited. Choose the email address used for your invitation.':'Unable to verify your workspace. Please try again.',true);session.hidden=false;}
}
$('sign-out').onclick=async()=>{try{await logout();ready('Signed out.')}catch{message('Sign-out could not be completed. Please retry.',true)}};
let initializing=false;
async function initialize(){
 if(initializing)return;initializing=true;
 try{
  const p=new URLSearchParams(location.hash.slice(1));
  if(p.has('error')){clearHash();ready(p.get('error')==='access_denied'?'Google sign-in was cancelled or denied. Use your invited email and try again.':'Google sign-in could not be completed. Please try again.',true);return}
  if(p.has('recovery_token')||p.has('confirmation_token')||p.has('email_change_token')){clearHash();ready('Use Google sign-in with your invited email. No application password is needed.');return}
  if(p.has('invite_token')&&!p.has('access_token')){clearHash();ready('Invitation received. Continue with the Google account matching your invitation.');return}
  if(p.has('access_token')){const result=await handleAuthCallback();if(result?.type!=='oauth'||!result.user)throw Error('Invalid callback');await verify(true);return}
  if(await getUser())await verify();else ready();
 }catch{clearHash();ready('Unable to complete sign-in. Please retry with your invited Google account.',true)}finally{initializing=false}
}
window.addEventListener('hashchange',()=>{void initialize()});void initialize();
