// Planar vehicle contacts only. Keep the grid and footprint tests on the
// ordinary driving path. These calculations run after a blocked step.
export type Hull={
  id:object;x:number;z:number;u:number;v:number
  discs?:readonly number[];radius:number
  spin:number;inertia:number
}
export type Patch={x:number;z:number;nx:number;nz:number}
export const carInertia=1.7
// Suspension and tyre grip resist rotation. Use the same effective inertia
// to calculate the impulse and to apply it on both sides.
export const rotationGain=.7

// The source is a line of probe discs. Targets are traffic discs, parked
// page discs or the oriented box used by mapped and released cars.
export function contactPatch(x:number,z:number,u:number,v:number,offsets:readonly number[],radius:number,b:Hull,moveX=0,moveZ=0):Patch|undefined{
  let best=Infinity,px=0,pz=0,dx=0,dz=0,count=0
  const discs=b.discs
  for(let i=0;i<offsets.length;i++){
    const ax=x+u*offsets[i],az=z+v*offsets[i],rx=ax-b.x,rz=az-b.z
    let bx=0,bz=0,d=Infinity
    if(discs){
      for(let j=0;j<discs.length;j++){
        const sx=b.u*discs[j]-rx,sz=b.v*discs[j]-rz,q=sx*sx+sz*sz
        if(q<d){bx=sx;bz=sz;d=q}
      }
    }else{
      const along=Math.max(-2.24,Math.min(2.24,rx*b.u+rz*b.v))
      const across=Math.max(-.93,Math.min(.93,rz*b.u-rx*b.v))
      bx=along*b.u-across*b.v-rx;bz=along*b.v+across*b.u-rz
      d=bx*bx+bz*bz
    }
    // A flat side can meet two or three probes at once. Average ties
    // instead of inventing a turning moment at whichever end came first.
    if(d>best+.0001)continue
    if(d<best-.0001){px=pz=dx=dz=count=0}
    best=Math.min(d,best)
    px+=ax;pz+=az;dx+=bx;dz+=bz;count++
  }
  // For a secondary strike the trial pose can already be a fraction of
  // a metre inside the other car. Rewind this disc pair to first touch.
  const step=moveX*moveX+moveZ*moveZ
  if(discs&&count===1&&step>1e-10){
    const depth=(radius+b.radius)**2-best
    const approach=dx*moveX+dz*moveZ
    if(depth>0&&approach>0){
      const back=Math.min(1,depth/(Math.sqrt(approach*approach+step*depth)+approach))
      px-=back*moveX;pz-=back*moveZ
      dx+=back*moveX;dz+=back*moveZ
    }
  }
  const length=Math.sqrt(dx*dx+dz*dz)
  if(length<1e-6)return
  const nx=dx/length,nz=dz/length
  const reach=(radius+length/count-b.radius)*.5
  return {x:px/count+reach*nx,z:pz/count+reach*nz,nx,nz}
}

// Positive spin turns +x toward +z. Velocities are measured at the shared
// contact, including the rotation left over from a previous impact.
export function carImpulse(point:Patch,x:number,z:number,vx:number,vz:number,spin:number,mass:number,inertia:number,
  b:Hull,bvx:number,bvz:number,bMass:number){
  const {nx,nz}=point
  const ax=point.x-x,az=point.z-z,bx=point.x-b.x,bz=point.z-b.z
  const an=ax*nz-az*nx,bn=bx*nz-bz*nx,at=ax*nx+az*nz,bt=bx*nx+bz*nz
  const ia=rotationGain/(mass*inertia),ib=rotationGain/(bMass*b.inertia),inv=1/mass+1/bMass
  const closing=(vx-bvx)*nx+(vz-bvz)*nz+spin*an-b.spin*bn
  const slip=(vz-bvz)*nx-(vx-bvx)*nz+spin*at-b.spin*bt
  const bounce=closing<1?0:Math.min(6,closing*Math.min(.34,.025*closing))
  const normal=Math.max(0,closing+bounce)/(inv+ia*an*an+ib*bn*bn)
  // Solve friction after the normal impulse. Clamp the drag so a door
  // scrape cannot arrest motion down the road.
  const slide=slip-normal*(ia*an*at+ib*bn*bt)
  const limit=(Math.abs(slip)>closing?.19:.09)*normal
  const drag=Math.max(-limit,Math.min(limit,slide/(inv+ia*at*at+ib*bt*bt)))
  return {ix:normal*nx-drag*nz,iz:normal*nz+drag*nx,turn:-ia*(an*normal+at*drag),closing,slip}
}

type Slide={vx:number;vz:number;spin:number}
export type VehicleHit={
  mass:number;vx?:number;vz?:number;hull?:Hull;axis?:readonly [number,number]
  push?:(ix:number,iz:number,px:number,pz:number)=>void
}

// A second impact must turn both vehicles too. The trial pose locates
// the contact, but apply torques about the two current centres of mass.
export function passShove(k:Slide,x:number,z:number,m:number,inertia:number,point:Patch,t:VehicleHit){
  if(!t.push||!t.hull)return
  const j=carImpulse(point,x,z,k.vx,k.vz,k.spin,m,inertia,t.hull,t.vx??0,t.vz??0,t.mass)
  if(j.closing<=0)return
  t.push(j.ix/t.mass,j.iz/t.mass,point.x,point.z)
  k.vx-=j.ix/m;k.vz-=j.iz/m
  k.spin=Math.max(-2.5,Math.min(2.5,k.spin+j.turn))
}
