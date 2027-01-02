// Terrarium height tiles to the game's 25 m grid, and the 4 m river blend.
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import sharp from 'sharp'
import {inside} from './outline.mjs'

const zoom=13,step=25
async function tile(dir,x,y){
  const file=`${dir}/${zoom}-${x}-${y}.png`
  if(!existsSync(file)){
    mkdirSync(dir,{recursive:true})
    const r=await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${zoom}/${x}/${y}.png`)
    if(!r.ok)throw Error(`Height tile ${x}/${y}: ${r.status}`)
    writeFileSync(file,Buffer.from(await r.arrayBuffer()))
  }
  const {data,info}=await sharp(readFileSync(file)).removeAlpha().raw().toBuffer({resolveWithObject:true})
  return (i,j)=>{const n=(j*info.width+i)*3;return data[n]*256+data[n+1]+data[n+2]/256-32768}
}
function rank(h,nx,nz,pick){
  return h.map((_,n)=>{
    const i=n%nx,j=Math.floor(n/nx)
    let v=h[n]
    for(let b=Math.max(0,j-1);b<=Math.min(nz-1,j+1);b++)for(let a=Math.max(0,i-1);a<=Math.min(nx-1,i+1);a++)v=pick(v,h[b*nx+a])
    return v
  })
}
function blur(h,nx,nz){
  const k=[-3,-2,-1,0,1,2,3].map(d=>Math.exp(-d*d/(2*1.16**2))),sum=k.reduce((a,b)=>a+b)
  const pass=(src,dx,dz)=>src.map((_,n)=>{
    const i=n%nx,j=Math.floor(n/nx)
    let v=0
    k.forEach((w,q)=>{const d=q-3;v+=w*src[Math.min(nz-1,Math.max(0,j+d*dz))*nx+Math.min(nx-1,Math.max(0,i+d*dx))]})
    return v/sum
  })
  return pass(pass(h,1,0),0,1)
}

export async function terrain(dir,bounds,lonlat){
  const [l,t,r,b]=bounds
  const x=Math.floor((l-90)/step)*step,z=Math.floor((t-90)/step)*step
  const nx=Math.ceil((r+120-x)/step),nz=Math.ceil((b+120-z)/step)
  const tiles=new Map(),h=[]
  const sample=async(px,py)=>{
    const tx=Math.floor(px/256),ty=Math.floor(py/256),id=tx+','+ty
    if(!tiles.has(id))tiles.set(id,await tile(dir,tx,ty))
    return tiles.get(id)(px-tx*256,py-ty*256)
  }
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
    const [lon,lat]=lonlat(x+i*step,z+j*step),phi=lat*Math.PI/180
    const u=(lon+180)/360*2**zoom*256-.5,v=(1-Math.asinh(Math.tan(phi))/Math.PI)/2*2**zoom*256-.5
    const a=Math.floor(u),c=Math.floor(v),fu=u-a,fv=v-c
    h.push((await sample(a,c)*(1-fu)+await sample(a+1,c)*fu)*(1-fv)+(await sample(a,c+1)*(1-fu)+await sample(a+1,c+1)*fu)*fv)
  }
  // The surface model keeps roofs and treetops. Opening drops the small ones.
  const opened=rank(rank(h,nx,nz,Math.min),nx,nz,Math.max)
  return {x,z,step,nx,nz,h:blur(rank(rank(opened,nx,nz,Math.max),nx,nz,Math.min),nx,nz)}
}

// The pool level, dry land held above it, and riverGrade pages: each 128 m
// page is one code or 33x33 codes, where 127 is open water and 0 is the DEM.
const bank=14
export function pool(ground,waters,bounds,level){
  const wet=p=>waters.some(w=>inside(p,w.p)&&!w.holes?.some(h=>inside(p,h)))
  const at=n=>[ground.x+n%ground.nx*ground.step,ground.z+Math.floor(n/ground.nx)*ground.step]
  if(level===undefined){
    const under=ground.h.filter((_,n)=>wet(at(n))).sort((a,b)=>a-b)
    level=Math.round((under[Math.floor(under.length*.3)]??0)*10)/10
  }
  ground.h=ground.h.map((h,n)=>wet(at(n))?level-.6:Math.max(h,level+.9))
  const edges=waters.flatMap(w=>[w.p,...w.holes??[]]).flatMap(r=>r.map((p,i)=>[p,r[(i+1)%r.length]]))
  const pages=[]
  for(let i=Math.floor(bounds[0]/128);i<=Math.floor(bounds[2]/128);i++)for(let j=Math.floor(bounds[1]/128);j<=Math.floor(bounds[3]/128);j++){
    const x=i*128,z=j*128
    const near=edges.filter(([a,b])=>Math.max(a[0],b[0])>x-bank&&Math.min(a[0],b[0])<x+128+bank&&Math.max(a[1],b[1])>z-bank&&Math.min(a[1],b[1])<z+128+bank)
    if(!near.length){if(wet([x+64,z+64]))pages.push([i,j,127]);continue}
    const codes=new Uint8Array(33*33)
    for(let b=0;b<33;b++)for(let a=0;a<33;a++){
      const p=[x+a*4,z+b*4]
      if(wet(p)){codes[b*33+a]=127;continue}
      let d=bank
      for(const [q,r] of near){
        const dx=r[0]-q[0],dz=r[1]-q[1],t=Math.max(0,Math.min(1,((p[0]-q[0])*dx+(p[1]-q[1])*dz)/(dx*dx+dz*dz||1)))
        d=Math.min(d,Math.hypot(p[0]-q[0]-dx*t,p[1]-q[1]-dz*t))
      }
      codes[b*33+a]=Math.round(126*(1-d/bank))
    }
    if(codes.some(c=>c))pages.push([i,j,Buffer.from(codes).toString('base64')])
  }
  return {levels:[level,level],pages,stone:[]}
}
