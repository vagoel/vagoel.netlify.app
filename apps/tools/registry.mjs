// Server-only catalog. Never import this registry into a public browser bundle.
// Add an explicitly classified tool here only after its own route is secured.
export const TOOLS=Object.freeze([
 Object.freeze({id:'dubai-research',visibility:'private',category:'Real estate',name:'Dubai Research Desk',description:'Registered property sales, rentals and investment analysis.',keywords:'Dubai DLD property real estate transactions rentals price trends yield',href:'/dubai/realEstate/txns'}),
 Object.freeze({id:'adrec-research',visibility:'private',category:'Real estate',name:'Abu Dhabi Research Desk',description:'Registered sales, price trends and deal evaluation.',keywords:'Abu Dhabi ADREC property real estate transactions registered sales deal evaluator',href:'/abudhabi/realEstate/txns'}),
 Object.freeze({id:'my-notes',visibility:'private',category:'Productivity',name:'My Notes',description:'Your searchable Markdown engineering knowledge base.',keywords:'notes tags skills prompts markdown knowledge reference',href:'/tools/notes'}),
 Object.freeze({id:'tech-stack-builder',visibility:'private',category:'Productivity',name:'Tech Stack Builder',description:'Curate technology research and compose reusable project blueprints.',keywords:'technology registry architecture scaffold migration markdown blueprint frameworks libraries database',href:'/tools/tech-stack'}),
 Object.freeze({id:'linkedin-learning',visibility:'private',category:'Productivity',name:'LinkedIn Learning',description:'Collect, search and review posts worth revisiting.',keywords:'LinkedIn learning reacted reposted notes tags posts reading knowledge',href:'/tools/linkedin-learning'})
]);
export const CAREER_TOOL=Object.freeze({id:'career-desk',visibility:'private',category:'Productivity',name:'Career Desk',description:'Discover verified roles and prepare application packs.',keywords:'career job opportunities resume cover letter application',href:'/tools/career-desk'});
export function visibleTools(owner=false,registry=TOOLS){
 return registry.filter(tool=>tool.visibility==='public'||(owner===true&&tool.visibility==='private'));
}
