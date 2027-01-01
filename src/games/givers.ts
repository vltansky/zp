import {tr} from '../i18n.ts'
import {key,size,type Cell} from '../geography.ts'
import type {FootEdge} from '../footPaths.ts'
import type {Post} from '../curbPlan.ts'
import type {Point} from '../types.ts'
import {before,type Stars} from './progress.ts'

// The people of the campaign stand in the city and offer their own tasks.
// This ships with the start-up code, so it holds places and ids only.
// The texts stay in missions.ts and load with the games.
export interface Giver{
  who:string
  p:Point
  // Which way they face, as a map point.
  to:Point
  // The crowd reads age, build and clothes from it.
  seed:number
  tasks:string[]
  // Knows about every task, so there is always something to ask.
  host?:true
}
// Kerb points checked against the map by qa/gamesGivers.spec.ts.
export const givers:readonly Giver[]=[
  {who:tr('Оленка'),p:[82.6,-455],to:[78,-463],seed:33763,tasks:['yard-3','round-3'],host:true},
  {who:tr('Сержантка Ірина'),p:[160,-390],to:[155,-399],seed:3811248,tasks:['chase-1','chase-2']},
  {who:tr('Тітка Люба'),p:[617,1027],to:[621,1018],seed:1451386,tasks:['kiosk-1','kiosk-2']},
  {who:tr('Сусід Вітя'),p:[366,850],to:[371,846],seed:1308844,tasks:['yard-1']},
  {who:tr('Баба Галя'),p:[365,847.6],to:[371,846],seed:2425423,tasks:['round-2']},
  {who:tr('Дядько Микола'),p:[-702,-1673],to:[-700,-1665],seed:2742183,tasks:['port-1','port-3']},
  {who:tr('Диспетчерка Світлана'),p:[-1003,-1333],to:[-997,-1340],seed:100032,tasks:['shift-1']},
  {who:tr('Студентка Настя'),p:[468,7],to:[462,4],seed:131704,tasks:['phone-1']},
  {who:tr('Рома'),p:[2283.5,1294.9],to:[2278.4,1301.1],seed:130881,tasks:['duel-1','duel-2']}
]
// Open and not yet done.
const offers=(g:Giver,stars:Stars)=>g.tasks.filter(id=>!stars(id)&&(!before(id)||!!stars(before(id)!)))
// Anyone with something to offer. The host greets a newcomer as well.
export const waiting=(g:Giver,stars:Stars)=>offers(g,stars).length>0||!!g.host&&givers.some(o=>offers(o,stars).length)

const posts=new Map<ReturnType<typeof key>,Post[]>()
for(const g of givers){
  const [x,z]=g.p,dx=g.to[0]-x,dz=g.to[1]-z,cell=key(Math.floor(x/size),Math.floor(z/size))
  // They never walk, so the path under them is only a stand-in.
  const b:Point=[x+1,z],edge:FootEdge={a:g.p,b,len:1,start:0,total:1,r:{id:g.seed,w:1.5,type:'footway',p:[g.p,b]}}
  posts.set(cell,[...posts.get(cell)??[],{x,z,heading:Math.atan2(dx,dz),seed:g.seed,edge,named:true}])
}
export const allGiverPosts=()=>[...posts.values()].flat()
const none:Post[]=[]
export const giverPosts=(c:Cell)=>posts.get(key(c.i,c.j))??none
