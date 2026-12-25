import * as T from 'three'
import {figure} from './riverGranite.ts'

// Coins left on the flat stone before the figure above Зміїна печера. The
// custom in the game is an idea of a player (issue #211), not a survey.
const store='zp-coins',most=60,reach=3.4
/** Flat stone facing the path: middle offset, height over the ground and size. */
export const ledge={z:.86,top:.44,width:.92,depth:.36}
function kept(){
  try{return Math.max(0,Math.min(most,Math.floor(Number(localStorage.getItem(store)))||0))}catch{return 0}
}
let count:number|undefined,pile:T.InstancedMesh|undefined
export const byFigure=(p:{x:number;z:number;drive:boolean;trip?:unknown;craft?:unknown})=>
  !p.drive&&!p.trip&&Math.hypot(p.x-figure[0],p.z-figure[1])<reach

/** Adds one coin and says how many lie there now. */
export function leaveCoin(){
  count=Math.min(most,(count??kept())+1)
  try{localStorage.setItem(store,String(count))}catch{/* It stays for this visit. */}
  if(pile){pile.count=count;pile.visible=true}
  return count
}

export function coinPile(y:number){
  const mesh=new T.InstancedMesh(new T.CylinderGeometry(.5,.5,1,12),new T.MeshStandardMaterial({metalness:.75,roughness:.38}),most)
  const m=new T.Matrix4(),q=new T.Quaternion(),tint=new T.Color()
  for(let i=0;i<most;i++){
    // A golden-angle scatter never repeats a place. Later coins lie on earlier ones.
    const a=i*2.39996,r=Math.sqrt((i%30+.5)/30),d=i%3?.021:.026
    q.setFromEuler(new T.Euler(i<30?0:.12*Math.sin(i),a,i<30?0:.1*Math.cos(i*3)))
    m.compose(new T.Vector3(figure[0]+Math.cos(a)*r*ledge.width*.42,y+ledge.top+.003+Math.floor(i/30)*.004,figure[1]+ledge.z+Math.sin(a)*r*ledge.depth*.4),
      q,new T.Vector3(d,.0032,d))
    mesh.setMatrixAt(i,m)
    mesh.setColorAt(i,tint.set(i%3===0?0xd2a640:i%3===1?0xb9bcbc:0xb87a4a))
  }
  mesh.computeBoundingSphere()
  mesh.name='figure-coins'
  mesh.receiveShadow=true
  mesh.count=count??=kept()
  mesh.visible=mesh.count>0
  return pile=mesh
}
