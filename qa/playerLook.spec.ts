import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {hem} from '../src/hem.ts'
import {vessel} from '../src/cafeGlass.ts'

test('a cut sleeve ends in one straight cuff instead of torn triangles',()=>{
  // A sleeve around Sam's arm, with rings that do not line up with the cut.
  const shoulder=new T.Vector3(.1943,1.4049,.0144),elbow=new T.Vector3(.3636,1.2106,.012)
  const axis=elbow.clone().sub(shoulder),length=axis.length()
  axis.normalize()
  const tube=new T.CylinderGeometry(.06,.06,length*1.4,17,9,true)
  tube.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis))
  tube.translate(...shoulder.clone().addScaledVector(axis,length*.7).toArray())
  tube.rotateY(.02)
  const n=tube.attributes.position.count
  tube.setAttribute('skinIndex',new T.Uint16BufferAttribute(new Uint16Array(n*4),4))
  tube.setAttribute('skinWeight',new T.Float32BufferAttribute(Float32Array.from({length:n*4},(_,i)=>Number(i%4===0)),4))
  const bones=[['upperarm_l',shoulder],['lowerarm_l',elbow]].map(([name,p])=>{
    const b=new T.Bone()
    b.name=name as string
    b.position.copy(p as T.Vector3)
    b.updateMatrixWorld()
    return b
  })
  const mesh=new T.SkinnedMesh(tube)
  mesh.bind(new T.Skeleton(bones))
  const cut=hem(mesh),p=cut.attributes.position,along=(v:number)=>new T.Vector3().fromBufferAttribute(p,v).sub(shoulder).dot(axis)
  const used=[...new Set(cut.index!.array)],end=Math.max(...used.map(along))
  assert.ok(end<length*.75&&end>length*.6,`cuff at ${end}`)
  // Weld the seam and walk the open edges: the lower ones share one plane.
  const edges=new Map<string,number[]>(),key=(v:number)=>[p.getX(v),p.getY(v),p.getZ(v)].map(x=>x.toFixed(5)).join()
  const index=cut.index!.array
  for(let i=0;i<index.length;i++){
    const a=index[i],b=index[i%3===2?i-2:i+1],k=[key(a),key(b)].sort().join('/')
    edges.set(k,[...edges.get(k)??[],a,b])
  }
  const cuff=[...edges.values()].filter(e=>e.length===2).flat().filter(v=>along(v)>length*.4)
  assert.ok(cuff.length>=34)
  for(const v of cuff)assert.ok(Math.abs(along(v)-end)<1e-5)
  for(let v=0;v<cut.attributes.skinWeight.count;v++)assert.equal(cut.attributes.skinWeight.getX(v),1)
})

test('beer and its head stay inside the mug at every level and tilt',()=>{
  const mug=vessel('beer'),q=new T.Quaternion(),v=new T.Vector3()
  const glass=new T.Box3().setFromObject(mug.group.getObjectByName('Glass')!)
  assert.ok(Math.abs(glass.max.y-mug.h)<.001&&glass.min.y>=0&&glass.max.x>mug.grip.x)
  for(const level of [1,.55,.1,.03])for(const tilt of [0,.3,.7,1.1]){
    mug.fill(level,q.setFromAxisAngle(new T.Vector3(1,0,0),tilt))
    {
      const mesh=mug.group.getObjectByName('Foam') as T.Mesh
      if(!mesh.visible)continue
      const p=mesh.geometry.attributes.position
      for(let i=0;i<p.count;i++){
        v.fromBufferAttribute(p,i)
        assert.ok(Math.hypot(v.x,v.z)<mug.r-.003&&v.y<mug.h&&v.y>.01,`${level} ${tilt} ${v.toArray()}`)
      }
    }
  }
})
