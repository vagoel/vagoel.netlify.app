// Bounded, deterministic text comparison. No network, AI, or persisted state.
const MAX_CELLS=2000000;
function anchors(a,b){
 const n=a.length,m=b.length;
 if((n+1)*(m+1)>MAX_CELLS){
  const out=[];let first=0;
  while(first<n&&first<m&&a[first]===b[first]){out.push([first,first]);first++}
  let i=n-1,j=m-1,tail=[];
  while(i>=first&&j>=first&&a[i]===b[j]){tail.push([i,j]);i--;j--}
  return out.concat(tail.reverse());
 }
 const stride=m+1,dp=new Uint16Array((n+1)*stride);
 for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)dp[i*stride+j]=a[i]===b[j]?1+dp[(i+1)*stride+j+1]:Math.max(dp[(i+1)*stride+j],dp[i*stride+j+1]);
 const out=[];let i=0,j=0;
 while(i<n&&j<m){if(a[i]===b[j]){out.push([i++,j++]);continue}if(dp[(i+1)*stride+j]>=dp[i*stride+j+1])i++;else j++}
 return out;
}
const tokens=s=>s.match(/\s+|[\p{L}\p{N}\p{M}_]+|[^\p{L}\p{N}\p{M}_\s]/gu)||[];
export function wordParts(before,after){
 const a=tokens(before),b=tokens(after),matches=anchors(a,b),left=new Set(matches.map(x=>x[0])),right=new Set(matches.map(x=>x[1]));
 const parts=(t,set)=>{const out=[];for(const [i,text] of t.entries()){const changed=!set.has(i),last=out.at(-1);if(last&&last.changed===changed)last.text+=text;else out.push({text,changed})}return out};
 return [parts(a,left),parts(b,right)];
}
function paragraphs(value){
 const lines=(Array.isArray(value)?value:String(value??'').replace(/\r\n?/g,'\n').split('\n')).map(String);
 if(lines.length>5000||lines.reduce((n,s)=>n+s.length,0)>150000)throw Error('This document is too large to compare here.');
 return lines.map((text,index)=>({text,line:index+1})).filter(x=>x.text.trim());
}
export function compareResumeText(original,tailored){
 const a=paragraphs(original),b=paragraphs(tailored),matches=anchors(a.map(x=>x.text),b.map(x=>x.text));let i=0,j=0,added=0,removed=0;const groups=[];
 const push=(kind,row)=>{const g=groups.at(-1);if(g?.kind===kind)g.rows.push(row);else groups.push({kind,rows:[row]})};
 const changed=(ai,bj)=>{while(i<ai||j<bj){
  const before=i<ai?a[i++]:null,after=j<bj?b[j++]:null;
  const [left,right]=wordParts(before?.text??'',after?.text??'');
  if(before)removed++;if(after)added++;
  push('change',{before:before?{...before,parts:left}:null,after:after?{...after,parts:right}:null});
 }};
 for(const [ai,bj] of matches){changed(ai,bj);push('equal',{before:a[i++],after:b[j++]})}
 changed(a.length,b.length);
 return {groups,added,removed,changes:groups.filter(x=>x.kind==='change').length};
}
