import * as T from 'three'

// The 2109 export is a 1041-triangle shell in which every face carries its own
// normal. Up close the bonnet and doors read as flat plates of cut glass. This
// rebuilds such a shell once, at load: edges that bend less than `crease` share
// a normal, and every face is split into `cuts`² curved ones (PN triangles,
// Vlachos et al. 2001) that keep the hard folds and the outline in one piece.
// `bulge` caps how far a new point may leave its flat face, so lamps, seals
// and panes fixed to the old shell stay outside it.
export function smoothBody(source:T.BufferGeometry,{crease=32,cuts=3,bulge=.012}={}){
  const at=source.attributes.position,authored=source.attributes.normal,uv=source.attributes.uv,index=source.index
  const n=(index?.count??at.count)/3|0,corner=(i:number)=>index?index.getX(i):i
  // Weld by place. A tenth of a millimetre separates no two real vertices.
  const places=new Map<string,number>(),weld=new Int32Array(n*3),point:T.Vector3[]=[]
  for(let i=0;i<n*3;i++){
    const v=new T.Vector3().fromBufferAttribute(at,corner(i)),key=`${Math.round(v.x*1e4)},${Math.round(v.y*1e4)},${Math.round(v.z*1e4)}`
    let id=places.get(key)
    if(id===undefined){places.set(key,id=point.length);point.push(v)}
    weld[i]=id
  }
  // Some faces are wound backwards, so the authored normal decides the side.
  const face:T.Vector3[]=[],area=new Float64Array(n),sum=new T.Vector3()
  for(let t=0;t<n;t++){
    const [a,b,c]=[0,1,2].map(k=>point[weld[t*3+k]])
    const f=b.clone().sub(a).cross(c.clone().sub(a))
    area[t]=f.length()
    sum.set(0,0,0)
    for(let k=0;k<3;k++)sum.add(new T.Vector3().fromBufferAttribute(authored,corner(t*3+k)))
    if(area[t]<1e-10)f.copy(sum)
    f.normalize()
    if(f.dot(sum)<0)f.negate()
    face.push(f)
  }
  const edges=new Map<string,number[]>()
  for(let t=0;t<n;t++)for(let k=0;k<3;k++){
    const a=weld[t*3+k],b=weld[t*3+(k+1)%3]
    if(a===b)continue
    const key=a<b?a+','+b:b+','+a,list=edges.get(key)
    if(list)list.push(t*3+k)
    else edges.set(key,[t*3+k])
  }
  // Corners joined across smooth edges share one normal, so both faces of
  // such an edge curve it alike.
  const group=Int32Array.from({length:n*3},(_,i)=>i)
  const root=(i:number)=>{while(group[i]!==i)i=group[i]=group[group[i]];return i}
  const next=(i:number)=>i%3===2?i-2:i+1
  const limit=Math.cos(crease*Math.PI/180),smooth=new Uint8Array(n*3)
  // Folds and borders meeting at a place: the neighbours along the line.
  const line=new Map<number,number[]>()
  for(const list of edges.values()){
    const [i,j]=list,a=weld[i],b=weld[next(i)]
    if(list.length===2&&face[i/3|0].dot(face[j/3|0])>limit){
      const same=weld[j]===a
      smooth[i]=smooth[j]=1
      group[root(i)]=root(same?j:next(j))
      group[root(next(i))]=root(same?next(j):j)
    }else for(const [p,q] of [[a,b],[b,a]]){
      const ends=line.get(p)
      if(ends)ends.push(q)
      else line.set(p,[q])
    }
  }
  const normals=new Map<number,T.Vector3>()
  for(let i=0;i<n*3;i++){
    const r=root(i),t=i/3|0
    let v=normals.get(r)
    if(!v)normals.set(r,v=new T.Vector3())
    // Weighed by area: large panels stay flat and narrow ones take the bend.
    v.addScaledVector(face[t],area[t]+1e-9)
  }
  for(const v of normals.values())v.normalize()
  const normal=(i:number)=>{
    const v=normals.get(root(i))!
    // A group that wraps all the way round has no common side.
    return v.dot(face[i/3|0])>.2?v:face[i/3|0]
  }
  // A fold or border bends with its own line: an arch becomes round, a corner
  // sharper than 40° stays a corner.
  function along(p:number,q:number){
    const a=point[p],b=point[q],ahead=b.clone().sub(a),ends=line.get(p)
    if(ends?.length===2){
      const back=a.clone().sub(point[ends[0]===q?ends[1]:ends[0]])
      const len=ahead.length(),cos=back.length()>1e-6?back.normalize().dot(ahead)/len:0
      if(cos>.766)return ahead.normalize().add(back).normalize().multiplyScalar(len)
    }
    return ahead
  }
  // Bézier control point a third of the way from corner i to corner j.
  const third=(i:number,j:number,curved:boolean)=>{
    const a=point[weld[i]],d=point[weld[j]].clone().sub(a)
    if(!curved)d.copy(along(weld[i],weld[j]))
    else{
      const m=normal(i)
      d.addScaledVector(m,-d.dot(m))
    }
    const flat=point[weld[j]].clone().sub(a).divideScalar(3),off=d.divideScalar(3).sub(flat),len=off.length()
    if(len>bulge)off.multiplyScalar(bulge/len)
    return a.clone().add(flat).add(off)
  }
  const position:number[]=[],shade:number[]=[],tex:number[]=[],order:number[]=[]
  const p=new T.Vector3(),m=new T.Vector3()
  for(let t=0;t<n;t++){
    const i=t*3,j=i+1,k=i+2,A=point[weld[i]],B=point[weld[j]],C=point[weld[k]]
    const N=[normal(i),normal(j),normal(k)]
    const ab=third(i,j,!!smooth[i]),ba=third(j,i,!!smooth[i]),bc=third(j,k,!!smooth[j]),cb=third(k,j,!!smooth[j]),ca=third(k,i,!!smooth[k]),ac=third(i,k,!!smooth[k])
    const E=new T.Vector3();for(const v of [ab,ba,bc,cb,ca,ac])E.addScaledVector(v,1/6)
    const mid=E.clone().multiplyScalar(1.5).addScaledVector(A,-1/6).addScaledVector(B,-1/6).addScaledVector(C,-1/6)
    const row:number[]=[]
    for(let r=0;r<=cuts;r++){
      row.push(position.length/3)
      for(let s=0;s<=cuts-r;s++){
        const v=s/cuts,w=r/cuts,u=1-v-w
        p.set(0,0,0).addScaledVector(A,u*u*u).addScaledVector(B,v*v*v).addScaledVector(C,w*w*w)
          .addScaledVector(ab,3*u*u*v).addScaledVector(ba,3*u*v*v).addScaledVector(bc,3*v*v*w).addScaledVector(cb,3*v*w*w)
          .addScaledVector(ca,3*w*w*u).addScaledVector(ac,3*w*u*u).addScaledVector(mid,6*u*v*w)
        m.set(0,0,0).addScaledVector(N[0],u).addScaledVector(N[1],v).addScaledVector(N[2],w).normalize()
        position.push(p.x,p.y,p.z);shade.push(m.x,m.y,m.z)
        if(uv)tex.push(...[0,1].map(c=>u*uv.getComponent(corner(i),c)+v*uv.getComponent(corner(j),c)+w*uv.getComponent(corner(k),c)))
      }
    }
    for(let r=0;r<cuts;r++)for(let s=0;s<cuts-r;s++){
      const a=row[r]+s,b=row[r+1]+s
      order.push(a,a+1,b)
      if(s<cuts-r-1)order.push(a+1,b+1,b)
    }
  }
  // Join equal vertices again, so the simplifier sees one connected skin.
  const known=new Map<string,number>(),P:number[]=[],S:number[]=[],U:number[]=[],remap:number[]=[]
  for(let i=0;i*3<position.length;i++){
    const values=[...position.slice(i*3,i*3+3),...shade.slice(i*3,i*3+3)],key=values.map(v=>Math.round(v*2e4)).join()+(uv?tex.slice(i*2,i*2+2).map(v=>Math.round(v*4e3)):'')
    let id=known.get(key)
    if(id===undefined){
      known.set(key,id=P.length/3)
      P.push(...values.slice(0,3));S.push(...values.slice(3))
      if(uv)U.push(tex[i*2],tex[i*2+1])
    }
    remap.push(id)
  }
  const out=new T.BufferGeometry()
  out.setAttribute('position',new T.Float32BufferAttribute(P,3))
  out.setAttribute('normal',new T.Float32BufferAttribute(S,3))
  if(uv)out.setAttribute('uv',new T.Float32BufferAttribute(U,2))
  out.setIndex(order.map(i=>remap[i]))
  return out
}
