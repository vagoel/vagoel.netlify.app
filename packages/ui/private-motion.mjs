// Shared private-tool motion. Adapted from the existing 600 ms Research Desk theme transition.
export const ICON_THEME_CSS=String.raw`
:root{--theme-reveal-duration:600ms;--theme-reveal-ease:cubic-bezier(.22,.75,.25,1);--theme-origin-x:0px;--theme-origin-y:0px;--theme-radius:0px}
[data-theme-toggle]{display:grid;place-items:center;position:relative;color:var(--secondary);width:44px;min-width:44px;height:44px;min-height:44px;padding:0}
[data-theme-toggle] svg{width:23px;height:23px;display:block;pointer-events:none}
[data-theme-toggle] > svg { grid-area: 1 / 1; }
:root[data-theme-reveal] * { transition: none !important; }

/* Native same-document theme reveal. Keep the previous root completely opaque
   under the incoming circle, and independently animate the fixed-size icon. */
@media (prefers-reduced-motion: no-preference) {
  :root[data-theme-reveal] [data-theme-reveal-source] > svg:not(.theme-icon-rays) {
    view-transition-name: theme-switch-icon;
  }
  :root[data-theme-reveal] [data-theme-reveal-source] > .theme-icon-rays {
    view-transition-name: theme-switch-rays;
  }
  :root[data-theme-reveal]::view-transition {
    pointer-events: none;
  }
  :root[data-theme-reveal]::view-transition-group(root) {
    animation: none;
  }
  :root[data-theme-reveal]::view-transition-image-pair(root) {
    isolation: isolate;
  }
  :root[data-theme-reveal]::view-transition-old(root),
  :root[data-theme-reveal]::view-transition-new(root) {
    mix-blend-mode: normal;
    animation: none;
    opacity: 1;
  }
  :root[data-theme-reveal]::view-transition-new(root) {
    z-index: 1;
    animation: theme-reveal-circle var(--theme-reveal-duration) var(--theme-reveal-ease) both;
  }
  :root[data-theme-reveal]::view-transition-group(theme-switch-icon) {
    animation: none;
    z-index: 2;
  }
  :root[data-theme-reveal]::view-transition-old(theme-switch-icon),
  :root[data-theme-reveal]::view-transition-new(theme-switch-icon) {
    mix-blend-mode: normal;
    transform-origin: center;
  }
  :root[data-theme-reveal]::view-transition-old(theme-switch-icon) {
    animation: theme-icon-leave calc(var(--theme-reveal-duration) * .45) cubic-bezier(.4,0,.7,1) both;
  }
  :root[data-theme-reveal]::view-transition-new(theme-switch-icon) {
    animation: theme-icon-arrive var(--theme-reveal-duration) cubic-bezier(.22,.75,.25,1) both;
  }
  :root[data-theme-reveal]::view-transition-group(theme-switch-rays) {
    animation: none;
    z-index: 3;
  }
  :root[data-theme-reveal]::view-transition-old(theme-switch-rays) {
    mix-blend-mode: normal;
    transform-origin: center;
    animation: theme-rays-leave calc(var(--theme-reveal-duration) * .40) ease-in both;
  }
  :root[data-theme-reveal]::view-transition-new(theme-switch-rays) {
    mix-blend-mode: normal;
    transform-origin: center;
    animation: theme-rays-arrive var(--theme-reveal-duration) cubic-bezier(.22,.75,.25,1) both;
  }
}
@keyframes theme-reveal-circle {
  from { clip-path: circle(0px at var(--theme-origin-x) var(--theme-origin-y)); }
  to { clip-path: circle(var(--theme-radius) at var(--theme-origin-x) var(--theme-origin-y)); }
}
@keyframes theme-icon-leave {
  from { opacity: 1; transform: rotate(0) scale(1); }
  to { opacity: 0; transform: rotate(56deg) scale(.55); }
}
@keyframes theme-icon-arrive {
  0%, 15% { opacity: 0; transform: rotate(-55deg) scale(.64); }
  68% { opacity: 1; transform: rotate(9deg) scale(1.12); }
  100% { opacity: 1; transform: rotate(0) scale(1); }
}

@keyframes theme-rays-leave {
  from { opacity: 1; transform: rotate(0) scale(1); }
  to { opacity: 0; transform: rotate(28deg) scale(.48); }
}
@keyframes theme-rays-arrive {
  0%, 24% { opacity: 0; transform: rotate(-35deg) scale(.42); }
  72% { opacity: 1; transform: rotate(7deg) scale(1.16); }
  100% { opacity: 1; transform: rotate(0) scale(1); }
}
`;
export const ICON_THEME_JS=String.raw`

// Same 600 ms native reveal and sun/moon choreography as Research Desk.
// Share the portfolio preference but name only the initiating icon so desktop
// and mobile buttons can coexist without duplicate View Transition names.
const iconMoon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.2 15.4A8.5 8.5 0 0 1 8.6 3.8 8.5 8.5 0 1 0 20.2 15.4Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';
const iconSun='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="1.6"/></svg><svg class="theme-icon-rays" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2m10-10 2-2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
const themeRoot=document.documentElement,themeButtons=[...document.querySelectorAll('[data-theme-toggle]')],reducedThemeMotion=matchMedia('(prefers-reduced-motion: reduce)');
const themePreference='portfolio.analytics.theme';
let desiredTheme='light';try{desiredTheme=localStorage.getItem(themePreference)||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')}catch{}
desiredTheme=desiredTheme==='dark'?'dark':'light';
let themeTransition=null,themeGeneration=0;
function applyTheme(theme){themeRoot.dataset.theme=theme;for(const b of themeButtons){b.innerHTML=theme==='dark'?iconSun:iconMoon;b.setAttribute('aria-pressed',String(theme==='dark'));const label=theme==='dark'?'Switch to light mode':'Switch to dark mode';b.title=label;b.setAttribute('aria-label',label)}}
applyTheme(desiredTheme);
function clearThemeReveal(){delete themeRoot.dataset.themeReveal;for(const b of themeButtons)delete b.dataset.themeRevealSource;for(const name of ['--theme-origin-x','--theme-origin-y','--theme-radius'])themeRoot.style.removeProperty(name)}
function finishThemeReveal(){const previous=themeTransition;themeTransition=null;++themeGeneration;previous?.skipTransition();applyTheme(desiredTheme);clearThemeReveal()}
function animateThemeIcon(button){
 if(reducedThemeMotion.matches)return;const duration=parseFloat(getComputedStyle(themeRoot).getPropertyValue('--theme-reveal-duration'))||600;
 const motion=(el,frames)=>{if(el?.animate)el.animate(frames,{duration,easing:'cubic-bezier(.2,.8,.2,1)'})};
 motion(button.querySelector('svg'),[{opacity:.2,transform:'rotate(-55deg) scale(.68)'},{opacity:1,transform:'rotate(9deg) scale(1.10)',offset:.72},{opacity:1,transform:'rotate(0) scale(1)'}]);
 motion(button.querySelector('.theme-icon-rays'),[{opacity:0,transform:'rotate(-30deg) scale(.4)'},{opacity:0,transform:'rotate(-30deg) scale(.4)',offset:.24},{opacity:1,transform:'rotate(8deg) scale(1.15)',offset:.7},{opacity:1,transform:'none'}]);
}
function toggleTheme(button){
 desiredTheme=desiredTheme==='dark'?'light':'dark';const next=desiredTheme;try{localStorage.setItem(themePreference,next)}catch{}
 if(themeTransition){finishThemeReveal();return}
 const generation=++themeGeneration;
 if(reducedThemeMotion.matches||document.visibilityState!=='visible'){applyTheme(next);return}
 if(typeof document.startViewTransition!=='function'){applyTheme(next);animateThemeIcon(button);return}
 const rect=button.getBoundingClientRect(),x=rect.left+rect.width/2,y=rect.top+rect.height/2,radius=Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y))+1;
 for(const [name,value] of [['--theme-origin-x',x],['--theme-origin-y',y],['--theme-radius',radius]])themeRoot.style.setProperty(name,value+'px');
 button.dataset.themeRevealSource='active';themeRoot.dataset.themeReveal='active';
 try{const transition=document.startViewTransition(()=>{if(generation===themeGeneration)applyTheme(next)});themeTransition=transition;transition.ready.catch(()=>{});transition.finished.catch(()=>{}).finally(()=>{if(themeTransition!==transition||generation!==themeGeneration)return;themeTransition=null;applyTheme(next);clearThemeReveal()})}
 catch{applyTheme(next);clearThemeReveal();animateThemeIcon(button)}
}
for(const b of themeButtons)b.addEventListener('click',()=>toggleTheme(b));
window.addEventListener('resize',()=>{if(themeTransition)finishThemeReveal()},{passive:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&themeTransition)finishThemeReveal()});
reducedThemeMotion.addEventListener('change',()=>{if(reducedThemeMotion.matches&&themeTransition)finishThemeReveal()});
`;
