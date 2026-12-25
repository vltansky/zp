import {Species} from './treeSurvey.ts'
import type {Point} from './types.ts'

// Запорізька гімназія №50, вул. Богдана Хмельницького, 22, at the corner of
// проспект Металургів. Classroom block: OSM way 901653413; campus: OSM way
// 154388619 (© OpenStreetMap contributors, ODbL). Typical school project
// No. 102 (1936): three storeys, flat roof behind a parapet, end and central
// risalits on the street front. Facade rhythm, colours, portal, plaque and
// fence follow dated photographs listed in data/SOURCES.md. Risalit depths,
// floor height and the yard surfaces are estimates from Esri World Imagery.
export const gymnasiumId=901653413
export const gymnasiumNumber=50

// Local frame of the street front: s runs along the facade from the north-west
// corner, o points out of the facade towards вул. Б. Хмельницького.
// Origin is the mapped north-west front corner; the axis runs to -682.7,-663.4.
const origin:Point=[-750.9,-718.4]
const axis:Point=[.778413,.627752]
const normal:Point=[axis[1],-axis[0]]
export const length=87.61,depth=12.37
export const at=(s:number,o:number):Point=>[origin[0]+axis[0]*s+normal[0]*o,origin[1]+axis[1]*s+normal[1]*o]
export const local=([x,z]:Point):Point=>{
  const dx=x-origin[0],dz=z-origin[1]
  return [dx*axis[0]+dz*axis[1],dx*normal[0]+dz*normal[1]]
}

// Storeys read from the 2014 and 2020 street photos; 4 m floors suit the
// 1930s classroom section. The central risalit rises above the main parapet.
export const levels=3,rise=4,crown=1.85
// Risalits project from the mapped wall; the ordinary bays sit on the outline.
export type Risalit={from:number;to:number;out:number}
export const ends:Risalit[]=[{from:0,to:9.8,out:1},{from:length-9.8,to:length,out:1}]
export const centre:Risalit={from:length/2-8.1,to:length/2+8.1,out:1.45}
export const middle=length/2
export const portal={width:3.6,out:centre.out+1.05,landing:2.3}

// Ordinary bays between the risalits, one window per bay on each floor.
export function wingBays(){
  const bays:number[]=[]
  for(const [a,b] of [[ends[0].to,centre.from],[centre.to,ends[1].from]]){
    const n=Math.round((b-a)/3.22)
    for(let i=0;i<n;i++)bays.push(a+(b-a)*(i+.5)/n)
  }
  return bays
}

// Pale cream risalits and a slightly pinker wing plaster (2014), white bands,
// red-brown plinth. The 2020 salmon repaint is later than the period.
export const palette={risalit:0xe9dcbf,wing:0xdec5b0,band:0xf1ece0,plinth:0x6f3b31,frame:0xf4f4ef,rustic:0xc2b39b}

// Blue board with gold lettering in a timber frame above the door (2011
// photo; a board of the same size and colour is visible in 2014).
export const plaque=['УКРАЇНА','ШКОЛА-ГІМНАЗІЯ','ГУМАНІТАРНОГО ПРОФІЛЮ №50','З ПОГЛИБЛЕНИМ ВИВЧЕННЯМ','ФРАНЦУЗЬКОЇ МОВИ','М. ЗАПОРІЖЖЯ']

// Campus edges in the local frame (OSM way 154388619). Grey steel bar
// panels run along the pavement; the side edges are assumed to match.
export const campus={west:-31.2,east:98.4,street:21.5,back:-45.8}
export const entryGate={s:middle,width:1.8}
export const serviceGate={o:-31,width:4.2}
export const panel=2.5,fenceHeight=1.72
type Run=[a:Point,b:Point]
export function fenceRuns():Run[]{
  const {west,east,street,back}=campus
  return [
    [[west,street],[entryGate.s-entryGate.width/2,street]],
    [[entryGate.s+entryGate.width/2,street],[east,street]],
    [[east,street],[east,serviceGate.o+serviceGate.width/2]],
    [[east,serviceGate.o-serviceGate.width/2],[east,back]],
    [[west,street],[west,back]],
  ].map(([a,b])=>[at(...a as Point),at(...b as Point)])
}

// The service gate stands open, both leaves swung into the yard.
export function gateLeaves():Run[]{
  const half=serviceGate.width/2
  return [-1,1].map(k=>[at(campus.east,serviceGate.o+k*half),at(campus.east-half+.1,serviceGate.o+k*half)])
}

// Asphalt: the rear yard behind the block, a turning strip at the service
// gate, the forecourt under the risalit and the walk to the street gate.
const ring=(...p:Point[])=>p.map(q=>at(...q))
export const yardSurfaces:Point[][]=[
  ring([-31.2,-12.37],[98.4,-12.37],[98.4,-45.8],[28.6,-45.8],[28.3,-54.6],[-31.2,-54.6]),
  ring([length,0],[98.4,0],[98.4,-12.37],[length,-12.37]),
  ring([centre.from-1,0],[centre.to+1,0],[centre.to+1,7.5],[centre.from-1,7.5]),
  ring([middle-1.6,7.5],[middle+1.6,7.5],[middle+1.6,campus.street+.6],[middle-1.6,campus.street+.6]),
]

// Lombardy poplars along the street fence and two smaller birch-like
// crowns from the 2020 view, plus the three yard crowns on the imagery.
// Positions are estimates; heights from the photo against the 12.7 m
// parapet. [x,z,height,species,clearance,width]
type Planting=[x:number,z:number,height:number,species:number,clearance:number,width?:number]
export const schoolTrees:Planting[]=[
  ...[5,19,31,57,70,83].map((s):Planting=>[...at(s,17.4),19,Species.poplar,1.4,5]),
  ...[13,64].map((s):Planting=>[...at(s,11),11.5,Species.birch,3.1]),
  ...[[30,-19.5,11.5,0],[63,-19.5,10,1],[70,-20.5,9,1]].map(([s,o,h,k]):Planting=>[...at(s,o),h,k,2.8]),
]

export function gymnasiumBarriers(line:(p:Point,q:Point,r:number,bridge?:boolean,fence?:number)=>void){
  for(const [a,b] of [...fenceRuns(),...gateLeaves()])line(a,b,.06,false,fenceHeight)
  // Risalits, portal piers and the landing stand proud of the mapped wall.
  for(const r of [...ends,centre])line(at(r.from+.3,r.out/2),at(r.to-.3,r.out/2),r.out/2)
  for(const side of [-1,1]){
    const s=middle+side*(portal.width/2+.12)
    line(at(s,centre.out),at(s,portal.out-.15),.24)
  }
}
