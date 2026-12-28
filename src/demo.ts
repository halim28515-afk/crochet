import {project} from './model'
import {row} from './engine'
const a=project()
document.body.style.cssText='background:#faf9f6;text-align:center;color:#364537;font:16px sans-serif'
document.body.innerHTML='<h1><img width="38" src="/yarn.svg"> Stitch Studio</h1><p>장미 모티브 · 48 × 48 모눈 변환 결과</p><canvas width="528" height="528" style="max-width:70vh"></canvas>'
const c=document.querySelector('canvas')!.getContext('2d')!
a.g.forEach((r,y)=>r.forEach((v,x)=>{c.fillStyle=v?a.color:'white';c.fillRect(x*11,y*11,11,11);c.strokeStyle='#cacbc5';c.lineWidth=.5;c.strokeRect(x*11,y*11,11,11)}))
for(let i=1;i<=5;i++)document.body.insertAdjacentHTML('beforeend','<p>R'+i+' '+row(a.g,a.b,i).arrow+'　'+row(a.g,a.b,i).text+'</p>')
