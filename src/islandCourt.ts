import type {City,Point,Road} from './types.ts'

// Origin at the planted island between 5A and 7A. Align both inner walls
// to the game footprints, keeping the two ends of OSM way 130036894 fixed.
export function yard(u:number,v:number):Point{
  return [171.575+.78*u-.626*v,-220.3+.626*u+.78*v]
}
const points=(ps:Point[])=>ps.map(([u,v])=>yard(u,v))
// The municipal contract gives eight stairs at 7A. Keep the existing
// central entrance and distribute the others along the inner brick wings.
const sevenWall=[-32,-20,-10,0,12,28]
const sevenReturns=[-1,1].map((side):Point=>[20,side*40])
export const steps=new Map<number,Point[]>([
  [118587479,points([[-33,-12.4],[-33,12.4]])],
  [118587482,points([...sevenWall.map((v):Point=>[33,v]),...sevenReturns])]
])
export const courtLights=points([[-6.5,-17.7],[6.5,-17.7],[-6.5,17.7],[6.5,17.7],[-5.3,49],[-5.3,-43]])
export const vergeTrees=points([[-7.2,-34.1],[-7.3,33.5],[-2.2,-4.9]])
// Benches face the pedestrian loop and stay outside its clear width.
export const islandSeats=points([[-15,-21],[16,20],[-27,23],[27,-22]])
export const island=points([[-3,-5],[-2,-6.2],[2,-6.2],[3,-5],[3,5],[2,6.2],[-2,6.2],[-3,5]])
export const square=points([[-12,-14],[-10,-16],[-6,-16],[-2,-21],[2,-21],[6,-16],[10,-16],[12,-14],
  [12,14],[10,16],[6,16],[2,21],[-2,21],[-6,16],[-10,16],[-12,14]])
export function courtRoads(city:City){
  const drive=city.roads.find(r=>r.id===130036894)
  if(!drive||drive.p.length!==2||city.roads.some(r=>r.id===-130036894)||![...steps.keys()].every(id=>city.buildings.some(b=>b.id===id)))return city.roads
  const fork=yard(0,20),merge=yard(0,-20)
  const side=(s:number)=>points([[6*s,14],[6*s,-14]])
  const lane:Road={...drive,p:[drive.p[0],yard(0,65),fork,...side(-1),merge,drive.p[1]]}
  // Negative IDs mark local reconstruction so the source extract stays intact.
  const extra:Road[]=[{...drive,id:-130036894,p:[fork,...side(1),merge]}]
  const walk=(w:number,...ps:Point[])=>extra.push({type:'footway',id:-1185874800-extra.length,p:points(ps),w})
  walk(1.9,[-19,-23],[-14,-27],[17,-27],[20,-23],[20,23],[16,27],[-14,27],[-19,23],[-19,-23])
  for(const v of [-12.4,12.4])walk(2.03,[-32.4,v],[-10,v])
  walk(2.1,[-26.6,-12.4],[-26.6,12.4])
  walk(6.4,[10,0],[33,0])
  walk(2.7,[-30.7,-36.6],[-31.1,36.6])
  walk(2.7,[30.7,-36.6],[31.3,36.6])
  for(const v of sevenWall)walk(1.8,[29.5,v],[33+.01*v,v])
  for(const [u,v] of sevenReturns)walk(2.1,[u,v*.915],[u,v*.97])
  for(const s of [-1,1]){
    walk(2.6,[s<0?-30.7:-31.1,s*36.6],[-7,s*36.6],[0,s*36.6],[7,s*36.6],[s<0?30.7:31.3,s*36.6])
    walk(2.6,[-7,s*36.6],[-7,s*54])
    walk(2.6,[7,s*36.6],[7,s*54])
  }
  return [...city.roads.map(r=>r===drive?lane:r),...extra]
}
