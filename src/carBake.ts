// Per-vertex ambient occlusion and cavity for one car, without three.js so it
// runs in a worker. Every part is in the car frame: metres, +Y up, the tyres
// resting on the lowest point. The triangles are voxelised and short rays are
// marched through the grid, with the road as an infinite plane underneath.
// Mesh-local buffers with the column-major matrix into the car frame.
// `twoSided` parts render both faces, so their normals may point inward.
// Glass and lenses are baked but never block the rays (`occluder` false).
export type BakePart={position:Float32Array;normal:Float32Array|null;index:ArrayLike<number>|null;matrix:number[];wheel:boolean;twoSided:boolean;occluder:boolean}
type Placed={position:Float32Array;normal:Float32Array|null;index:ArrayLike<number>|null;hub:[number,number]|null;twoSided:boolean;occluder:boolean}

// Into the car frame, without touching the source buffers. Normals use the
// inverse transpose so mirrored or scaled parts stay correct.
function place({position,normal,index,matrix:e,wheel,twoSided,occluder}:BakePart):Placed{
  const p=new Float32Array(position.length),n=normal?new Float32Array(normal.length):null
  const a=e[0],b=e[4],c=e[8],d=e[1],f=e[5],g=e[9],h=e[2],k=e[6],l=e[10]
  // Cofactors of the upper 3×3, signed by the determinant: a mirrored part
  // must keep its normals pointing out.
  const m=[f*l-g*k,g*h-d*l,d*k-f*h,c*k-b*l,a*l-c*h,b*h-a*k,b*g-c*f,c*d-a*g,a*f-b*d]
  if(a*m[0]+b*m[1]+c*m[2]<0)for(let i=0;i<9;i++)m[i]=-m[i]
  let y0=Infinity,y1=-Infinity,z0=Infinity,z1=-Infinity
  for(let i=0;i<position.length;i+=3){
    const x=position[i],y=position[i+1],z=position[i+2]
    p[i]=a*x+b*y+c*z+e[12];p[i+1]=d*x+f*y+g*z+e[13];p[i+2]=h*x+k*y+l*z+e[14]
    y0=Math.min(y0,p[i+1]);y1=Math.max(y1,p[i+1]);z0=Math.min(z0,p[i+2]);z1=Math.max(z1,p[i+2])
    if(n&&normal){
      const u=normal[i],v=normal[i+1],w=normal[i+2]
      n[i]=m[0]*u+m[1]*v+m[2]*w;n[i+1]=m[3]*u+m[4]*v+m[5]*w;n[i+2]=m[6]*u+m[7]*v+m[8]*w
    }
  }
  return {position:p,normal:n,index,twoSided,occluder,hub:wheel?[(y0+y1)/2,(z0+z1)/2]:null}
}

const fine=.03,reach=.9,crease=.14,rays=14

// Cosine-weighted directions about +Z (Hammersley), shared by every vertex
// and rotated by a per-vertex angle so the pattern never bands.
const pattern=new Float32Array(rays*3)
for(let i=0;i<rays;i++){
  let bits=i,radical=0,f=.5
  while(bits){radical+=(bits&1)*f;bits>>=1;f/=2}
  const r=Math.sqrt((i+.5)/rays),a=2*Math.PI*radical
  pattern.set([r*Math.cos(a),r*Math.sin(a),Math.sqrt(1-r*r)],i*3)
}

class Grid{
  readonly nx:number;readonly ny:number;readonly nz:number;readonly cells:Uint8Array;readonly min:number[];readonly size:number
  constructor(min:number[],max:number[],size:number){
    this.min=min;this.size=size
    this.nx=Math.ceil((max[0]-min[0])/size)+1;this.ny=Math.ceil((max[1]-min[1])/size)+1;this.nz=Math.ceil((max[2]-min[2])/size)+1
    this.cells=new Uint8Array(this.nx*this.ny*this.nz).fill(255)
  }
  key(x:number,y:number,z:number){
    const i=Math.floor((x-this.min[0])/this.size),j=Math.floor((y-this.min[1])/this.size),k=Math.floor((z-this.min[2])/this.size)
    return i<0||j<0||k<0||i>=this.nx||j>=this.ny||k>=this.nz?-1:i+this.nx*(j+this.ny*k)
  }
  mark(x:number,y:number,z:number){const k=this.key(x,y,z);if(k>=0)this.cells[k]=0}
  // Two-pass 3-4-5 chamfer distance, in thirds of a voxel, so rays can
  // leap through empty space instead of stepping voxel by voxel.
  chamfer(){
    const {nx,ny,nz,cells}=this,offsets:number[]=[],weights:number[]=[]
    for(let k=-1;k<=0;k++)for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
      if(k===0&&(j>0||(j===0&&i>=0)))continue
      offsets.push(i+nx*(j+ny*k));weights.push([0,3,4,5][Math.abs(i)+Math.abs(j)+Math.abs(k)])
    }
    // The one-voxel border stays empty, so neighbours need no bounds checks.
    const n=offsets.length
    for(const dir of [1,-1])for(let z=1;z<nz-1;z++)for(let y=1;y<ny-1;y++){
      const zz=dir>0?z:nz-1-z,yy=dir>0?y:ny-1-y,row=nx*(yy+ny*zz)
      for(let x=1;x<nx-1;x++){
        const at=row+(dir>0?x:nx-1-x)
        let best=cells[at]
        if(best===0)continue
        for(let q=0;q<n;q++){
          const v=cells[at+dir*offsets[q]]+weights[q]
          if(v<best)best=v
        }
        cells[at]=best
      }
    }
  }
}

// `roof` is the mean occlusion of upward faces within 10 cm of the top,
// which must stay open: QA's check that no shell came out inverted.
export function bakeOcclusion(source:BakePart[]):{bytes:Uint8Array[];roof:number}{
  const parts=source.map(place)
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity]
  for(const {position} of parts)for(let i=0;i<position.length;i+=3)for(let k=0;k<3;k++){
    min[k]=Math.min(min[k],position[i+k]);max[k]=Math.max(max[k],position[i+k])
  }
  if(!(min[0]<=max[0]))return {bytes:parts.map(p=>new Uint8Array(p.position.length/3*2)),roof:0}
  const ground=min[1],top=max[1]
  let roof=0,roofCount=0
  for(let k=0;k<3;k++){min[k]-=4*fine;max[k]+=4*fine}
  const grid=new Grid(min,max,fine)
  // Sample each triangle finer than a voxel so no shell has holes.
  const corner=(p:Float32Array,i:number,out:number[])=>{out[0]=p[i*3];out[1]=p[i*3+1];out[2]=p[i*3+2]}
  const a=[0,0,0],b=[0,0,0],c=[0,0,0]
  for(const {position,index,occluder} of parts){
    if(!occluder)continue
    const count=index?index.length:position.length/3
    for(let t=0;t+2<count;t+=3){
      corner(position,index?index[t]:t,a);corner(position,index?index[t+1]:t+1,b);corner(position,index?index[t+2]:t+2,c)
      const edge=Math.max(Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]),Math.hypot(c[0]-a[0],c[1]-a[1],c[2]-a[2]),Math.hypot(c[0]-b[0],c[1]-b[1],c[2]-b[2]))
      const n=Math.min(400,Math.ceil(edge/(fine*.6)))
      for(let i=0;i<=n;i++)for(let j=0;j<=n-i;j++){
        const u=i/n,v=j/n
        grid.mark(a[0]+(b[0]-a[0])*u+(c[0]-a[0])*v,a[1]+(b[1]-a[1])*u+(c[1]-a[1])*v,a[2]+(b[2]-a[2])*u+(c[2]-a[2])*v)
      }
    }
  }
  grid.chamfer()
  const {cells,nx,ny,nz}=grid,sxy=nx*ny
  const out:Uint8Array[]=[]
  const d=[0,0,0]
  let road=false
  // Sphere-trace the distance field. Returns the distance to the first
  // occupied voxel or the road, or -1. Outside the grid only the road remains.
  function march(ox:number,oy:number,oz:number){
    const toRoad=d[1]<-1e-3?Math.max(0,oy-ground)/-d[1]:Infinity
    road=toRoad<reach
    let t=0
    while(t<reach&&t<toRoad){
      const i=Math.floor((ox+d[0]*t-min[0])/fine),j=Math.floor((oy+d[1]*t-min[1])/fine),k=Math.floor((oz+d[2]*t-min[2])/fine)
      if(i<0||j<0||k<0||i>=nx||j>=ny||k>=nz)break
      const gap=cells[i+nx*j+sxy*k]
      if(gap===0){road=false;return t}
      t+=Math.max(.8,gap/3-1)*fine
    }
    return road?toRoad:-1
  }
  for(const {position,normal,index,hub,twoSided} of parts){
    const count=position.length/3,result=new Float32Array(count*2)
    // UV and material seams repeat a vertex. Bake each position and normal once.
    const seen=new Map<string,number>()
    for(let i=0;i<count;i++){
      const px=position[i*3],py=position[i*3+1],pz=position[i*3+2]
      let nx=normal?normal[i*3]:0,ny=normal?normal[i*3+1]:1,nz=normal?normal[i*3+2]:0
      const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l
      if(normal){normal[i*3]=nx;normal[i*3+1]=ny;normal[i*3+2]=nz}
      const key=Math.round(px*500)+','+Math.round(py*500)+','+Math.round(pz*500)+','+Math.round(nx*8)+','+Math.round(ny*8)+','+Math.round(nz*8)
      const twin=seen.get(key)
      if(twin!==undefined){result[i*2]=result[twin*2];result[i*2+1]=result[twin*2+1];continue}
      seen.set(key,i)
      // Tangent frame, rotated by a hashed angle.
      const sx=Math.abs(nx)<.9?1:0,sy=1-sx
      let tx=sy*nz,ty=-sx*nz,tz=sx*ny-sy*nx
      const tl=Math.hypot(tx,ty,tz);tx/=tl;ty/=tl;tz/=tl
      let bx=ny*tz-nz*ty,by=nz*tx-nx*tz,bz=nx*ty-ny*tx
      const spin=((Math.sin(px*12.9898+py*78.233+pz*37.719)*43758.5453)%1)*2*Math.PI,cs=Math.cos(spin),sn=Math.sin(spin)
      ;[tx,bx]=[tx*cs+bx*sn,bx*cs-tx*sn];[ty,by]=[ty*cs+by*sn,by*cs-ty*sn];[tz,bz]=[tz*cs+bz*sn,bz*cs-tz*sn]
      // A double-sided part may carry inward normals. Bake both sides and keep
      // the open one, which for a thin panel is the outside the camera sees.
      let best=Infinity,bestCrease=0
      for(const s of twoSided?[1,-1]:[1]){
        const ox=px+s*nx*fine*1.6,oy=py+s*ny*fine*1.6,oz=pz+s*nz*fine*1.6
        let occ=0,cav=0
        for(let r=0;r<rays;r++){
          const u=pattern[r*3],v=pattern[r*3+1],w=pattern[r*3+2]*s
          d[0]=tx*u+bx*v+nx*w;d[1]=ty*u+by*v+ny*w;d[2]=tz*u+bz*v+nz*w
          const t=march(ox,oy,oz)
          if(t<0)continue
          occ+=1-(t/reach)**2
          if(t<crease&&!road)cav+=1-t/crease
        }
        if(occ<best){best=occ;bestCrease=cav}
      }
      result[i*2]=best/rays;result[i*2+1]=bestCrease/rays
    }
    // Wheels roll, so the arch shadow cannot stay painted on one side of
    // the tyre. Average around the axle by radius and offset along it.
    if(hub){
      const bins=new Map<number,number[]>()
      for(let i=0;i<count;i++){
        const r=Math.round(Math.hypot(position[i*3+1]-hub[0],position[i*3+2]-hub[1])/.01),x=Math.round(position[i*3]/.008)
        const key=r*4096+x+2048,bin=bins.get(key)??[0,0,0]
        bin[0]+=result[i*2];bin[1]+=result[i*2+1];bin[2]++;bins.set(key,bin)
        result[i*2]=key
      }
      for(let i=0;i<count;i++){
        const bin=bins.get(result[i*2])!
        result[i*2]=bin[0]/bin[2];result[i*2+1]=bin[1]/bin[2]
      }
    }
    // A handful of rays per vertex can leave triangular patches on a
    // smooth door. Filter the broad sky occlusion over connected faces
    // only. Never cross a panel gap, tight fold or a deep shadow edge.
    if(!hub&&normal&&index){
      const total=new Float32Array(count),weight=new Float32Array(count)
      for(let t=0;t<index.length;t+=3)for(let k=0;k<3;k++){
        const a=index[t+k],b=index[t+(k+1)%3],i=a*3,j=b*3
        const dot=normal[i]*normal[j]+normal[i+1]*normal[j+1]+normal[i+2]*normal[j+2]
        if(dot<.94)continue
        const delta=result[2*b]-result[2*a]
        const w=Math.min(1,(dot-.94)/.06)*Math.max(0,1-9*delta*delta)
        total[a]+=delta*w;total[b]-=delta*w
        weight[a]+=w;weight[b]+=w
      }
      for(let i=0;i<count;i++)result[2*i]+=total[i]/(weight[i]+2)
    }
    const bytes=new Uint8Array(count*2)
    for(let i=0;i<bytes.length;i++)bytes[i]=Math.round(Math.min(1,result[i])*255)
    out.push(bytes)
    for(let i=0;i<count;i++)if(position[i*3+1]>top-.1&&normal&&normal[i*3+1]>.6*Math.hypot(normal[i*3],normal[i*3+1],normal[i*3+2])){roof+=result[i*2];roofCount++}
  }
  return {bytes:out,roof:roofCount?roof/roofCount:0}
}
