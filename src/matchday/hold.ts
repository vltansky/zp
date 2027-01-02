import * as T from 'three'

// Moves the recorded clips of the footballer do not have, worked out from his
// joints: a low walk with bent knees, and two arms that hold something in front of
// the chest. Rows as in assets/footballer.glb: for every bone the first three rows
// of the matrix that takes the body at rest to the pose.

export type Joint=[number,number,number]
const waist:Joint=[0,.9655,.0067],neck:Joint=[0,1.5209,.0151]
/** Joints of the left side; x changes its sign for the right one. */
const limb={shoulder:[.2075,1.4168,.0217],elbow:[.3742,1.2261,.0192],palm:[.515,1.045,.27],hip:[.1098,.9597,-.0038],knee:[.15,.5305,.0307],ankle:[.1964,.0887,.019]} satisfies Record<string,Joint>
/** How far the hips come down, and how long a whole low step is, in metres. */
const crouchDrop=.52
export const crouchCycle=1.1
/** The arms turn up and down about this point between the shoulders. */
export const holdPivot:Joint=[0,1.42,.02]
/** Where the hands are, right and left, seen from the body at rest. */
const grip:Joint=[-.1,1.345,.33],front:Joint=[-.035,1.375,.5]
/** Order of bones: body, then the left limbs, then the right ones. */
const arm=[6,7,8],leg=[10,11]

const vec=(j:Joint,side=1)=>new T.Vector3(j[0]*side,j[1],j[2])
const about=(from:T.Vector3,to:T.Vector3,q:T.Quaternion)=>new T.Matrix4().makeTranslation(to).multiply(new T.Matrix4().makeRotationFromQuaternion(q)).multiply(new T.Matrix4().makeTranslation(from.clone().negate()))
/** Two bones from `a` over `b` to `c`, moved so that they start at `start` and end at `end`, bent towards `pole`. */
function bend(a:T.Vector3,b:T.Vector3,c:T.Vector3,start:T.Vector3,end:T.Vector3,pole:T.Vector3){
  const one=a.distanceTo(b),two=b.distanceTo(c),way=end.clone().sub(start),d=Math.min(way.length(),(one+two)*.995)
  way.normalize()
  const along=(one*one-two*two+d*d)/(2*d),out=Math.sqrt(Math.max(0,one*one-along*along))
  const side=pole.clone().addScaledVector(way,-pole.dot(way)).normalize(),mid=start.clone().addScaledVector(way,along).addScaledVector(side,out)
  const turn=(p:T.Vector3,q:T.Vector3,r:T.Vector3,s:T.Vector3)=>new T.Quaternion().setFromUnitVectors(q.clone().sub(p).normalize(),s.clone().sub(r).normalize())
  return [about(a,start,turn(a,b,start,mid)),about(b,mid,turn(b,c,mid,end))] as const
}
function write(rows:Float32Array,row:number,bones:number,bone:number,m:T.Matrix4){
  const e=m.elements
  for(let r=0;r<3;r++)for(let c=0;c<4;c++)rows[(row*bones+bone)*12+r*4+c]=e[c*4+r]
}
/** `frames` rows of the low walk, then two equal rows with the arms that hold. */
export function heldRows(bones:number,frames:number){
  const rows=new Float32Array((frames+2)*bones*12),axis=new T.Vector3(1,0,0),lean=.3
  for(let f=0;f<frames+2;f++)for(let b=0;b<bones;b++)write(rows,f,bones,b,new T.Matrix4())
  for(let f=0;f<frames;f++){
    const t=f/(frames-1)*Math.PI*2,move=new T.Vector3(0,-crouchDrop+.012*Math.cos(t*2),-.1)
    const body=about(vec(waist),vec(waist).add(move),new T.Quaternion().setFromAxisAngle(axis,lean))
    for(const b of [0,1,2,5,6,7,8,12,13,14,15])write(rows,f,bones,b,body)
    // The head stays up.
    const head=about(vec(neck),vec(neck).applyMatrix4(body),new T.Quaternion().setFromAxisAngle(axis,.04))
    for(const b of [3,4])write(rows,f,bones,b,head)
    for(const side of [1,-1]){
      const s=t+(side<0?Math.PI:0),ankle=vec(limb.ankle,side),foot=ankle.clone().add(new T.Vector3(-.03*side,.09*Math.max(0,-Math.sin(s)),crouchCycle/4*Math.cos(s)))
      const hip=vec(limb.hip,side),[thigh,calf]=bend(hip,vec(limb.knee,side),ankle,hip.clone().applyMatrix4(body),foot,new T.Vector3(.25*side,.15,1)),k=side<0?7:0
      write(rows,f,bones,leg[0]+k-1,thigh);write(rows,f,bones,leg[1]+k-1,calf)
      // The heel of the foot behind comes off the ground.
      write(rows,f,bones,leg[1]+k,about(ankle,foot,new T.Quaternion().setFromAxisAngle(axis,Math.max(0,-Math.cos(s))*.55)))
    }
  }
  for(const side of [1,-1]){
    const shoulder=vec(limb.shoulder,side),[upper,lower]=bend(shoulder,vec(limb.elbow,side),vec(limb.palm,side),shoulder,vec(side<0?grip:front),new T.Vector3(.75*side,-1,-.1)),k=side<0?7:0
    for(const f of [frames,frames+1]){
      write(rows,f,bones,arm[0]+k,upper);write(rows,f,bones,arm[1]+k,lower);write(rows,f,bones,arm[2]+k,lower)
    }
  }
  return rows
}
