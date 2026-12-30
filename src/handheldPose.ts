import {Quaternion,Vector3,type Object3D} from 'three'
import {reachFor,rotate} from './stride.ts'

// Standing poses with something in the hand, laid over the idle so that the
// weight still shifts. The umbrella keeps only its right arm: below it the
// crowd shader plays the ordinary walk.
export const holdFrames=12
const strip=holdFrames+1,poses=['phone','photo','umbrella','sky','throw'] as const
type Pose=typeof poses[number]
export const holdRows=strip*poses.length
export const holdRow=(first:number,pose:Pose,rest:number)=>first+poses.indexOf(pose)*strip+Math.min(.9999,rest)*holdFrames

const across=new Vector3(1,0,0)
// Where the wrists go and where the fingers point: right hand, then left. The
// body faces +z and its right is -x.
const hands:Record<Pose,{wrist:[number,number,number];fingers:[number,number,number]}[]>={
  phone:[{wrist:[-.13,1.16,.27],fingers:[.45,.62,.5]}],
  photo:[{wrist:[-.115,1.46,.33],fingers:[.3,.9,.2]},{wrist:[.115,1.46,.33],fingers:[-.3,.9,.2]}],
  sky:[],throw:[],
  umbrella:[{wrist:[-.23,1.17,.2],fingers:[.3,.35,.8]}]
}
const nod={phone:.42,photo:.04,umbrella:0,sky:-.54,throw:-.1}

export function holdStrips(body:Object3D,first:number){
  const bone=(name:string)=>body.getObjectByName(name)!
  const neck=bone('neck_01'),head=bone('head')
  const arms=['_r','_l'].map(s=>({arm:bone('upperarm'+s),elbow:bone('lowerarm'+s),hand:bone('hand'+s),palm:bone('middle_01'+s)}))
  const saved=[neck,head,...arms.flatMap(a=>[a.arm,a.elbow,a.hand])].map(node=>({node,q:new Quaternion()}))
  return function bake(sample:(row:number,t:number,apply:()=>void)=>void){
    poses.forEach((pose,k)=>{
      for(let i=0;i<=holdFrames;i++){
        sample(first+k*strip+i,i%holdFrames/holdFrames,()=>{
          body.updateMatrixWorld(true)
          for(const {node,q} of saved)q.copy(node.quaternion)
          if(nod[pose]){
            const turn=new Quaternion().setFromAxisAngle(across,nod[pose]/2)
            rotate(neck,turn);rotate(head,turn)
          }
          if(pose==='throw'){
            const {arm,elbow,hand,palm}=arms[0],s=i/holdFrames
            const reach=Math.sin(s*Math.PI),swing=Math.sin((s-.3)*Math.PI)
            reachFor(arm,elbow,hand,palm,new Vector3(-.28,.87+.78*reach,.13+.51*swing),
              new Vector3(-1,-.3,-.4),new Vector3(0,.3,1),reach)
          }
          hands[pose].forEach(({wrist,fingers},side)=>{
            const {arm,elbow,hand,palm}=arms[side],out=side?1:-1
            reachFor(arm,elbow,hand,palm,new Vector3(...wrist),new Vector3(out*.45,-1,-.35),new Vector3(...fingers),1)
          })
        })
        // The mixer skips channels whose input did not change.
        for(const {node,q} of saved)node.quaternion.copy(q)
      }
    })
  }
}
