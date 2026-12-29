// Test other buildings' near triangles in slab-local coordinates. The footprint
// bounds only select meshes. A low roof can pass entirely below a balcony.
import {Box3,Triangle,Vector3} from 'three'

function cells(x,z,X,Z,visit){
  for(let i=Math.floor(x/32);i<=Math.floor(X/32);i++){
    for(let j=Math.floor(z/32);j<=Math.floor(Z/32);j++)visit(i+','+j)
  }
}

export function candidates(buildings,records){
  const grid=new Map(),pairs=new Map()
  for(const b of buildings){
    const xs=b.p.map(p=>p[0]),zs=b.p.map(p=>p[1])
    const x=Math.min(...xs),X=Math.max(...xs),z=Math.min(...zs),Z=Math.max(...zs)
    if(![x,X,z,Z].every(Number.isFinite))throw Error('Invalid outline '+b.id)
    cells(x,z,X,Z,key=>{
      if(!grid.has(key))grid.set(key,[])
      grid.get(key).push({b,x,z,X,Z})
    })
  }
  for(const rec of records){
    for(const site of rec.slabs){
      const {x,z,u,v,width,depth}=site
      if(!Object.values(site).every(Number.isFinite)||Math.abs(Math.hypot(u,v)-1)>1e-5||
          width<=.04||depth<=.04)throw Error('Invalid slab '+rec.id)
      const cx=x-v*depth/2,cz=z+u*depth/2
      const dx=(Math.abs(u)*width+Math.abs(v)*depth)/2+1
      const dz=(Math.abs(v)*width+Math.abs(u)*depth)/2+1
      const seen=new Set()
      cells(cx-dx,cz-dz,cx+dx,cz+dz,key=>{
        for(const t of grid.get(key)||[]){
          if(seen.has(t.b)||t.b.id===rec.id||t.x>cx+dx||t.X<cx-dx||t.z>cz+dz||t.Z<cz-dz)continue
          seen.add(t.b)
          if(!pairs.has(t.b))pairs.set(t.b,[])
          pairs.get(t.b).push({rec,site})
        }
      })
    }
  }
  return pairs
}

export function intersectSlab(mesh,{x,y,z,u,v,width,depth}){
  // Exclude contact at the edges and the wall attachment.
  const box=new Box3(new Vector3(-width/2+.01,-.13,.02),new Vector3(width/2-.01,-.002,depth-.01))
  const p=new Vector3(),tri=new Triangle()
  let hits=0
  mesh.traverse(m=>{
    if(!m.isMesh)return
    if(m.isInstancedMesh||m.isSkinnedMesh)throw Error('Expected static building mesh')
    const g=m.geometry,points=g.attributes.position
    function project(j,out){
      p.fromBufferAttribute(points,g.index?g.index.getX(j):j).applyMatrix4(m.matrixWorld)
      out.set((p.x-x)*u+(p.z-z)*v,p.y-y,(p.z-z)*u-(p.x-x)*v)
    }
    for(let j=0;j<(g.index||points).count;j+=3){
      project(j,tri.a)
      project(j+1,tri.b)
      project(j+2,tri.c)
      if(box.intersectsTriangle(tri))hits++
    }
  })
  return hits
}
