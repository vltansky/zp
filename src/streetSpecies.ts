import {distance,isDrive,nearest} from './geography.ts'
import type {Edge} from './geography.ts'
import {Species} from './treeSurvey.ts'

const {linden,chestnut,acacia,maple,elm,poplar,birch}=Species
type Mix=readonly (readonly [species:number,percent:number])[]
type View=[x:number,z:number,heading:number,left:Mix,right:Mix]
const all=(species:number):Mix=>[[species,100]]

// Street trees read from the August 2016 (outer districts: autumn) street
// panoramas: where the viewer stood, the compass heading and what grows on
// each kerb. Shares are estimates by eye, not counts. See docs/street-species.md.
const views:Record<string,View[]>={
  'проспект Металургів':[
    [-297,-1098,218,[[poplar,60],[maple,40]],all(poplar)],
    [17,-1483,221,[[elm,60],[maple,40]],[[poplar,75],[acacia,25]]]],
  'вулиця Незалежної України':[
    [254,-560,265,all(maple),[[birch,70],[poplar,30]]],
    [-689,-1436,309,[[poplar,40],[acacia,30],[elm,30]],[[acacia,60],[poplar,40]]]],
  'вулиця Перемоги':[
    [1079,1489,345,all(poplar),[[chestnut,70],[maple,30]]],
    [-501,105,129,all(acacia),all(poplar)]],
  'бульвар Шевченка':[
    [268,170,39,all(maple),[[chestnut,60],[poplar,20],[acacia,20]]],
    [-214,692,39,all(poplar),[[acacia,60],[maple,25],[chestnut,15]]]],
  'вулиця Гоголя':[[5540,3929,142,all(poplar),all(poplar)]],
  'вулиця Патріотична':[
    [1477,1192,309,[[poplar,60],[acacia,40]],[[poplar,80],[elm,20]]],
    [-6,-9,309,[[elm,70],[acacia,30]],[[poplar,50],[acacia,50]]]],
  'бульвар Вінтера':[
    [-2188,-2896,201,all(elm),all(elm)],
    [-3370,-1898,241,[[maple,60],[elm,40]],[[elm,60],[maple,40]]]],
  'вулиця Поштова':[[3964,2574,141,all(elm),all(acacia)]],
  'вулиця Сталеварів':[[1097,519,219,all(elm),all(acacia)]],
  'вулиця Олександрівська':[[4906,3337,321,all(linden),all(linden)]],
  'вулиця Рекордна':[[1016,-314,129,[[acacia,50],[poplar,30],[elm,20]],[[maple,70],[acacia,30]]]],
  'Південне шосе':[[3753,-931,268,[[acacia,50],[elm,50]],[[acacia,60],[poplar,40]]]],
  'вулиця Героїв Крут':[[-59,-260,38,[[poplar,50],[acacia,50]],all(linden)]],
  'вулиця Українська':[[5045,1894,351,all(poplar),[[elm,60],[acacia,40]]]],
  'вулиця Леоніда Жаботинського':[[214,-22,308,[[maple,75],[poplar,25]],all(elm)]],
  'бульвар Марії Примаченко':[[1274,704,218,all(linden),all(maple)]]
}
// A row is taken to continue this far from the spot where it was seen.
const viewReach=500
export const viewedStreets=Object.keys(views)

// The species seen on this kerb, or undefined away from every viewed row.
export function roadsideSpecies(edges:readonly Edge[],x:number,z:number,h:number,seed:number){
  let street:View[]|undefined,least=7
  for(const e of edges){
    if(!isDrive(e.r))continue
    const d=distance([x,z],nearest(x,z,e.a,e.b))-e.r.w/2
    if(d<least){least=d;street=views[e.r.name??'']}
  }
  const seen=street?.filter(v=>Math.hypot(x-v[0],z-v[1])<viewReach)
    .sort((a,b)=>Math.hypot(x-a[0],z-a[1])-Math.hypot(x-b[0],z-b[1]))[0]
  if(!seen)return
  // The side comes from the road itself, turned to agree with the heading.
  const e=edges.filter(o=>views[o.r.name??'']===street&&isDrive(o.r))
    .sort((a,b)=>distance([x,z],nearest(x,z,a.a,a.b))-distance([x,z],nearest(x,z,b.a,b.b)))[0]
  const angle=seen[2]*Math.PI/180,ux=e.b[0]-e.a[0],uz=e.b[1]-e.a[1]
  const forward=Math.sign(ux*Math.sin(angle)-uz*Math.cos(angle))||1
  const right=forward*(ux*(z-e.a[1])-uz*(x-e.a[0]))>0
  const mix=seen[right?4:3]
  let pick=(seed>>>0)%100,found=mix[0][0]
  for(const [species,share] of mix){
    if(pick<share){found=species;break}
    pick-=share
  }
  // Low crowns between the old poplars are young broadleaf replacements.
  return found===poplar&&h<9?maple:found
}
