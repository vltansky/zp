import * as T from 'three'

// Cut the long sleeves across in one clean line. Dropping whole triangles
// left a torn edge that showed the arm inside.
export function hem(mesh:T.SkinnedMesh<T.BufferGeometry>){
  const top=mesh.geometry,{bones,boneInverses}=mesh.skeleton
  const bind=(name:string)=>new T.Vector3().setFromMatrixPosition(boneInverses[bones.findIndex(b=>b.name===name)].clone().invert())
  const shoulder=bind('upperarm_l'),elbow=bind('lowerarm_l')
  const axis=elbow.clone().sub(shoulder),length=axis.length()
  axis.normalize()
  const names=Object.keys(top.attributes),src=top.index!.array
  const data=Object.fromEntries(names.map(k=>{
    const a=top.attributes[k]
    return [k,{size:a.itemSize,values:Array.from({length:a.count*a.itemSize},(_,i)=>a.getComponent(Math.floor(i/a.itemSize),i%a.itemSize))}]
  }))
  const p=new T.Vector3(),count=top.attributes.position.count,line=.71*length
  const past=Float32Array.from({length:count},(_,v)=>{
    p.fromBufferAttribute(top.attributes.position,v)
    p.x=Math.abs(p.x)
    return p.x<shoulder.x?-1:p.sub(shoulder).dot(axis)-line
  })
  const index:number[]=[],made=new Map<string,number>()
  let next=count
  const between=(a:number,b:number)=>{
    if(a>b)[a,b]=[b,a]
    const key=a+','+b,known=made.get(key)
    if(known!==undefined)return known
    const t=past[a]/(past[a]-past[b])
    for(const {size,values} of Object.values(data))for(let i=0;i<size;i++)
      values.push(T.MathUtils.lerp(values[a*size+i],values[b*size+i],t))
    // Joint numbers cannot be blended. Take the nearer end's whole set.
    const near=t<.5?a:b
    for(const k of ['skinIndex','skinWeight']){
      const d=data[k]
      if(d)for(let i=0;i<d.size;i++)d.values[next*d.size+i]=d.values[near*d.size+i]
    }
    made.set(key,next)
    return next++
  }
  for(let i=0;i<src.length;i+=3){
    const t=[src[i],src[i+1],src[i+2]],inside=t.filter(v=>past[v]<=0).length
    if(inside===3)index.push(...t)
    if(inside===3||!inside)continue
    // Rotate the lone corner to the front, keeping the winding.
    const lone=t.findIndex(v=>(past[v]<=0)===(inside===1)),[a,b,c]=[t[lone],t[(lone+1)%3],t[(lone+2)%3]]
    const ab=between(a,b),ac=between(a,c)
    if(inside===1)index.push(a,ab,ac)
    else index.push(ab,b,c,ab,c,ac)
  }
  const g=new T.BufferGeometry()
  for(const k of names){
    const {size,values}=data[k],a=top.attributes[k]
    g.setAttribute(k,k==='skinIndex'?new T.Uint16BufferAttribute(values,size):
      a.normalized?new T.BufferAttribute(new Float32Array(values),size):new T.Float32BufferAttribute(values,size))
  }
  // Loosen the cuff so it stands off the arm.
  const q=g.attributes.position
  for(let v=0;v<q.count;v++){
    p.fromBufferAttribute(q,v)
    const side=Math.sign(p.x)
    p.x=Math.abs(p.x)
    if(p.x<shoulder.x+.02)continue
    p.sub(shoulder)
    const t=p.dot(axis),k=T.MathUtils.smoothstep(t/line,.25,1)
    const out=p.clone().addScaledVector(axis,-t)
    p.addScaledVector(out.normalize(),.0045*k).add(shoulder)
    q.setXYZ(v,p.x*side,p.y,p.z)
  }
  g.setIndex(index)
  return g
}
