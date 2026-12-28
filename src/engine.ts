export type Grid=number[][]
export const grid=(w:number,h:number,f=(x:number,y:number)=>0):Grid=>Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>f(x,y)))
export const rule={inside:2,chains:2,solid:2,post:'dc',rise:3,counts:true,left:false,reverse:false,turn:true,space:true,base:false,finish:false}
export type CrochetRule=typeof rule
export const dictionary:Record<string,string>={ch:'사슬뜨기',sc:'짧은뜨기',hdc:'긴뜨기',dc:'한길긴뜨기',tr:'두길긴뜨기',sk:'건너뛰기',st:'코',sp:'사슬 공간',turn:'편물 돌리기','sl st':'빼뜨기',inc:'늘려뜨기',dec:'줄여뜨기',join:'실 끊고 시작점에 다시 연결'}
export type Settings={abbr:Record<string,string>,prefix:boolean}
export type Gauge={x:number,y:number,yarn:string,hook:string}
export type Progress={r:number,i:number,done:Record<number,string>}
export const start=():Progress=>({r:0,i:0,done:{}})
export function rtl(r:number,b:CrochetRule){return (!b.left!==b.reverse)!==(b.turn&&r%2===0)}
export function foundation(w:number,b:CrochetRule){return w*(b.inside+1)+Number(b.base||!b.counts)}
export type Stitch={id:string,r:number,x:number,i:number,k:string,skip:number,made:number,at:number[],area:number[],group:number,rep:number,into:string,done:boolean}
export type PatternGroup={first:number,end:number,count:number,unit:number,label:string,x:number,last:number}
export function row(g:Grid,b:CrochetRule,r:number,s:Settings={abbr:{},prefix:false},done=''){
const w=g[0].length,y=g.length-r,dir=rtl(r,b)?-1:1,n=b.inside+1
let commands:Stitch[]=[],groups:PatternGroup[]=[]
const name=(k:string)=>s.abbr[k]||k
function times(k:string,m:number){return m===1?name(k):s.prefix?m+name(k):name(k)+(k==='ch'||k==='sk'?'':'*')+m}
function add(k:string,x:number,at:number[]=[],into='',edge=false){
const i=commands.length
commands.push({id:r+'-'+i,r,x,i,k,skip:k==='sk'?at.length:0,made:+!['turn','join','sk'].includes(k),at,area:edge&&g[y]?.[x+dir]!=null?[x,x+dir]:[x],group:groups.length,rep:0,into,done:done[i]==='1'})
}
function group(first:number,label:string,count=1){
const end=commands.length,unit=(end-first)/count
if(!unit)return
for(let i=first;i<end;i++)commands[i].rep=Math.floor((i-first)/unit)
groups.push({first,end,count,unit,label,x:commands[first].x,last:commands[end-1].x})
}
const x0=dir===1?0:w-1
if(!r){
const m=foundation(w,b)
for(let j=0;j<m;j++)add('ch',-1)
group(0,times('ch',m),m)
}else{
const boundary=(x:number)=>dir===1?x*n:(x+1)*n
for(let j=0;j<b.rise;j++)add('ch',x0,j===0&&b.counts?[boundary(x0)]:[])
group(0,times('ch',b.rise))
if(!b.counts){add(b.post,x0,[boundary(x0)]);group(commands.length-1,name(b.post))}
const kind=(x:number)=>g[y][x]?(g[y+1]?.[x]===0?'gap':'solid'):'open'
for(let a=0;a<w;){
let x=x0+a*dir,key=kind(x),m=1
while(a+m<w&&kind(x+dir*m)===key)m++
const first=commands.length
for(let j=0;j<m;j++){
const c=x+j*dir,p=boundary(c),inner=Array.from({length:b.inside},(_,i)=>p+dir*(i+1))
if(key==='open'){
for(let l=0;l<b.chains;l++)add('ch',c)
add('sk',c,inner)
}else for(let l=0;l<b.solid;l++)add(b.post,c,key==='gap'&&b.space?inner:[inner[l]],key==='gap'?(b.space?'sp':'ch'):'')
add(b.post,c,[p+dir*n],'',true)
}
let token=key==='open'?[times('ch',b.chains),times('sk',b.inside),name(b.post)].join(' '):key==='gap'?times(b.post,b.solid)+' in '+name(b.space?'sp':'ch')+' '+name(b.post):''
group(first,token?(m===1?token:'('+token+')*'+m):times(b.post,m*(b.solid+1)),m)
a+=m
}
if(r<g.length||b.finish){let k=r===g.length?'sl st':b.turn?'turn':'join';add(k,x0+(w-1)*dir);group(commands.length-1,name(k))}
}
return {commands,groups,arrow:r?(dir===1?'→':'←'):'',made:commands.reduce((v,c)=>v+c.made,0),skipped:commands.reduce((v,c)=>v+c.skip,0),text:groups.map(t=>t.label).join(' - ')}
}
export type Row=ReturnType<typeof row>
export function totals(g:Grid,b:CrochetRule,p:Progress){
let w=g[0].length,h=g.length,f=foundation(w,b),filled=g.reduce((v,a)=>v+a.reduce((x,y)=>x+y,0),0),open=w*h-filled
let ch=f+b.rise*h+b.chains*open,post=filled*b.solid+w*h+(b.counts?0:h),made=ch+post+Number(b.finish),all=made+open+h-1
let done=Object.values(p.done).reduce((a,t)=>a+t.split('1').length-1,0)
return {ch,post,made,filled,open,f,all,done,percent:done===all?100:Math.floor(done*1000/all)/10}
}
export function advance(g:Grid,b:CrochetRule,p:Progress,mode:string){
let {r,i}=p,done={...p.done},a=row(g,b,r),c=a.commands[i],q=a.groups[c.group]
let from=mode==='row'?0:i,end=mode==='row'?a.commands.length:mode==='repeat'?q.first+(c.rep+1)*q.unit:i+1
if(mode==='cell'&&r)while(end<a.commands.length&&a.commands[end].x===c.x&&!['turn','join'].includes(a.commands[end].k))end++
const bits=(done[r]||'').padEnd(a.commands.length,'0')
done[r]=bits.slice(0,from)+'1'.repeat(end-from)+bits.slice(end)
if(end<a.commands.length)return {r,i:end,done}
for(let j=1;j<=g.length+1;j++){
const next=(r+j)%(g.length+1),s=done[next]||''
if(!s||s.includes('0'))return {r:next,i:Math.max(0,s.indexOf('0')),done}
}
return {r,i:end-1,done}
}
export function reconcile(old:Grid,g:Grid,b:CrochetRule,p:Progress){
const done:Progress['done']={}
for(let k of Object.keys(p.done)){
const r=+k
if(r>g.length||old[0].length!==g[0].length)continue
const prev=row(old,b,r,prefs,p.done[r]).commands
const ids=new Set(prev.filter(c=>c.done).map(key))
function key(c:Stitch){return [c.x,c.k,c.into,c.at,c.i-(prev.find(t=>t.x===c.x)?.i||0)].join('/')}
const next=row(g,b,r).commands
const map=new Map<number,number>()
done[r]=next.map(c=>{if(!map.has(c.x))map.set(c.x,c.i)
return ids.has([c.x,c.k,c.into,c.at,c.i-map.get(c.x)!].join('/'))?'1':'0'}).join('')
}
let r=Math.min(p.r,g.length)
const x=row(old,b,p.r).commands[p.i]?.x
return {done,r,i:Math.max(0,row(g,b,r).commands.findIndex(c=>c.x===x))}
}
export const prefs:Settings={abbr:{},prefix:false}
