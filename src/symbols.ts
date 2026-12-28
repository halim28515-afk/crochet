import type {CrochetRule} from './engine'

// Each mesh owns its outgoing post. Only the starting mesh draws the leading boundary.
export function meshSymbol(ctx:CanvasRenderingContext2D,b:CrochetRule,filled:boolean,reverse:boolean,first:boolean,x:number,y:number,w:number,h:number,color:string){
const sign=reverse?-1:1,begin=reverse?x+w:x,span=w*sign
ctx.strokeStyle=color
ctx.lineWidth=Math.max(.5,Math.min(w/(Math.max(b.solid,b.chains)+1)*.13,h*.055))
ctx.beginPath()
function line(x1:number,y1:number,x2:number,y2:number){ctx.moveTo(x1,y1);ctx.lineTo(x2,y2)}
function chain(cx:number,cy:number,rx:number,ry:number){
ctx.moveTo(cx+rx,cy)
ctx.ellipse(cx,cy,rx,ry,0,0,Math.PI*2)
}
function post(cx:number){
const d=w/(b.solid+1)*.33
line(cx,y+h*.05,cx,y+h*.95)
if(b.post==='sc'){line(cx-d,y+h*.5,cx+d,y+h*.5);return}
line(cx-d,y+h*.06,cx+d,y+h*.06)
const bars=b.post==='tr'?2:b.post==='dc'?1:0
for(let i=0;i<bars;i++){
const a=y+h*(.41+.18*i)
line(cx-d,a+h*.06,cx+d,a-h*.06)
}
}
if(first){
if(!b.counts)post(begin)
for(let j=0;j<b.rise;j++)chain(begin+(b.counts?0:-sign*w*.22),y+(j+.5)*h/b.rise,w*.05,h*.41/b.rise)
}
if(filled){
for(let j=1;j<=b.solid;j++)post(begin+span*j/(b.solid+1))
}else{
for(let j=0;j<b.chains;j++)chain(begin+span*(j+.5)/b.chains,y+h*.12,w*.34/b.chains,h*.075)
}
post(begin+span)
ctx.stroke()
}
