import {rule,prefs,start,type Grid,type Progress,type Gauge} from './engine'
import {options,sample,render,type Source} from './source'
export type Version={g:Grid,p:Progress,b:typeof rule,l:Source[],o:typeof options,gauge:Gauge}
export type History={past:Version[],future:Version[],back:Progress[],forward:Progress[]}
export function project(name='장미'){
let l=[sample(name)],g=render(l,48,48,options).g
return {id:(crypto.randomUUID?.()||Date.now()+'-'+Math.random()),name:name==='장미'?'장미 모티브':name,created:Date.now(),updated:Date.now(),fav:false,g,l,o:options,gauge:{x:0,y:0,yarn:'',hook:''},b:rule,s:prefs,p:start(),history:{past:[],future:[],back:[],forward:[]} as History,notes:{} as Record<number,string>,marks:[] as number[],seconds:0,color:'#38463e'}
}
export type Project=ReturnType<typeof project>

// Edit undo stacks live only for the current session.
export function snapshot(a:Project):Project {
return {...a,history:{past:[],future:[],back:a.history.back,forward:a.history.forward}}
}
