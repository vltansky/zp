import * as T from 'three'

// Where the shoulder straps of a rucksack lie on a scanned body: over the
// shoulder, down the chest, and round the ribs under the arm. Every body has
// a depth of its own, so the cloth is asked instead of guessed.
const unit=1/8000
type Point=[number,number,number]

/** Points of the left strap in bind space; the right one is its mirror. `poses`
 *  holds the bone matrices of a few moments of a step, `back` the bone that
 *  carries the pack: seen from it, the cloth shifts while its owner walks. */
export function strapPath(body:T.BufferGeometry,poses:Float32Array[],back:number):Point[]{
  const {position:p,skinIndex:joint,skinWeight:weight}=body.attributes
  const trunk:number[]=[],rest=new T.Vector3(),moved=new T.Vector3(),part=new T.Vector3(),bone=new T.Matrix4()
  const home=poses.map(pose=>new T.Matrix4().fromArray(pose,back*16).invert())
  for(let i=0;i<p.count;i++){
    const y=p.getY(i)*unit
    if(y<1.02||y>1.6)continue
    // Arms and head move apart from the strap: pelvis to chest, and the collarbones.
    let held=0
    for(let k=0;k<4;k++){
      const j=joint.getComponent(i,k)
      if(j<5||j===7||j===8||j===29||j===30)held+=weight.getComponent(i,k)
    }
    if(held<=.6)continue
    rest.fromBufferAttribute(p as T.BufferAttribute,i).multiplyScalar(unit)
    poses.forEach((pose,n)=>{
      let sum=0
      moved.set(0,0,0)
      for(let k=0;k<4;k++){
        const w=weight.getComponent(i,k)
        if(!w)continue
        sum+=w
        moved.addScaledVector(part.copy(rest).applyMatrix4(bone.fromArray(pose,joint.getComponent(i,k)*16)),w)
      }
      moved.divideScalar(sum).applyMatrix4(home[n])
      trunk.push(Math.abs(moved.x),moved.y,moved.z)
    })
  }
  // The cloth nearest to the outside among what a strap of this width would touch.
  const outermost=(near:(x:number,y:number,z:number)=>boolean,far:(x:number,y:number,z:number)=>number,otherwise:number)=>{
    let best=-Infinity
    for(let i=0;i<trunk.length;i+=3)if(near(trunk[i],trunk[i+1],trunk[i+2]))best=Math.max(best,far(trunk[i],trunk[i+1],trunk[i+2]))
    return best===-Infinity?otherwise:best
  }
  const lift=.011
  const over=(x:number,z:number):Point=>[x,outermost((a,_,c)=>Math.abs(a-x)<.025&&Math.abs(c-z)<.025,(_,b)=>b,1.47)+lift,z]
  const down=(x:number,y:number):Point=>[x,y,outermost((a,b,c)=>c>0&&Math.abs(a-x)<.028&&Math.abs(b-y)<.025,(_a,_b,c)=>c,.1)+lift]
  const round=(degrees:number,y:number):Point=>{
    const s=Math.sin(degrees*Math.PI/180),c=Math.cos(degrees*Math.PI/180)
    const r=outermost((a,b,z)=>Math.abs(b-y)<.03&&a*s+z*c>0&&Math.abs(a*c-z*s)<.03,(a,_,z)=>a*s+z*c,.13)+lift
    return [r*s,y,r*c]
  }
  return [[.096,1.38,-.165],over(.1,-.06),over(.103,-.02),down(.106,1.44),down(.108,1.39),down(.111,1.33),
    down(.117,1.275),round(52,1.225),round(75,1.18),round(100,1.145),[.13,1.11,-.165]]
}
