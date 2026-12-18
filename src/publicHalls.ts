import type {Face,Vertex} from './masonry.ts'
import {arch,curve} from './april.ts'
import {pediment,steps} from './facades.ts'
import {condenser,strip} from './fittings.ts'
import {stairs,maharColumns} from './entrances.ts'

type Lod=0|1|2
const cream=0xeee6d2,stone=0xd3c8b0,bronze=0x463126,gold=0xe2ad43

// A constant number of ribs preserves the window rhythm across detail levels.
function library(f:Face,y:number,top:number,lod:Lod){
  const w=f.length,c=w/2,floor=y+stairs.get(60905925)!.rise
  const pitch=(w-4)/21,dy=(top-floor-1.65)/6
  f.box(c,floor-3,w,top-floor+3,.028,.06,0xb9ab96)
  steps(f,60905925,y,0xa69b8d)
  for(let i=0;i<21;i++){
    const x=2+(i+.5)*pitch
    for(let j=0;j<6;j++){
      const door=j===0&&Math.abs(i-10)<=2
      const sill=floor+dy*j+(door?.06:.87)
      f.pane(x,sill,pitch-.66,door?3.05:2.14,.083,(i+j*3)%6,door?0x91a7b7:0xe3e5e6)
      if(lod===0){
        f.box(x,sill-.08,pitch-.54,.09,.23,.24,0xdfdacd)
        if(j>1&&(i*13+j*7)%9===1)condenser(f,x-.43,sill-.74)
      }
    }
  }
  for(let i=0;i<=21;i++)f.box(2+i*pitch,floor-.58,.43,top-floor-.8,.82,.86,cream)
  for(const side of [-1,1])f.box(c+side*(c-1),floor-2,2,top-floor+2,.85,.89,stone)
  f.box(c,top-1.48,w,1.53,.96,1,0xe4d9c6)
  f.box(c,top-1.55,w,.09,1.09,1.2,0x675e55)
  f.box(c,floor+3.23,pitch*7,.54,2.66,2.74,0x494640,true)
  f.panel(c,floor+3.34,pitch*7,.37,2.68,0xc8c1ac)
  if(lod!==2)f.text('ОБЛАСНА УНІВЕРСАЛЬНА НАУКОВА БІБЛІОТЕКА',c,floor+3.35,.34,2.7,0x282f38)
}

// Lathe profiles use the same local wall coordinates as boxes and arches.
// Increasing angle traverses a horizontal ring from the right toward the viewer.
function lathe(f:Face,x:number,d:number,profile:[number,number][],n:number,color:number){
  const point=(i:number,j:number):Vertex=>{
    const [h,r]=profile[j],a=2*Math.PI*i/n
    return [x+r*Math.cos(a),h,d+r*Math.sin(a)]
  }
  for(let j=1;j<profile.length;j++)for(let i=0;i<n;i++){
    f.poly(point(i+1,j-1),point(i,j-1),point(i,j),point(i+1,j),color)
  }
}

function mahar(f:Face,y:number,top:number,lod:Lod){
  const w=f.length,c=w/2,h=y+stairs.get(127596501)!.rise
  const cols=maharColumns(w)
  steps(f,127596501,y,0xb5a994)
  for(const [i,u] of cols.entries()){
    const x=c+u
    lathe(f,x,1.42,[[h,.93],[h+.38,.93],[h+.57,.76],[top-2.36,.59],[top-1.81,.94]],lod===0?16:10,cream)
    f.box(x,top-1.82,1.97,.37,2.4,1.98,cream,true)
    if(lod===0)for(let k=-3;k<=3;k++)f.box(x+.23*k,top-2.08,.11,.34,2.31,.33,stone)
    if(!i)continue
    const m=c+(u+cols[i-1])/2
    arch(f,m,h+.03,2.04,2.76,i,lod)
    if(i>=3&&i<=5){
      f.panel(m,h+.02,2.02,2.74,.13,bronze)
      for(const s of [-1,1])f.box(m+s*.48,h+.18,.86,2.47,.17,.06,0x614332)
    }
    f.pane(m,h+5.11,1.97,3.06,.08,i,0xb1b7b5)
    f.pane(m,h+9.38,1.56,1.49,.08,i+1)
    if(lod<2)f.box(m,h+5,2.21,.13,.25,.27,cream)
  }
  f.box(c,top-1.48,w+.65,1.59,2.74,2.86,cream,true)
  f.box(c,top-.14,w+1,.27,2.94,3.1,stone)
  pediment(f,c,top+.14,w+.92,6.05,2.74,0xd3c9b7)
  // Suggest the stepped group on the tympanum with low-relief drapery.
  // Individual faces, poses and the group above the roof are unresolved.
  for(let i=-5;i<=5;i++){
    const k=Math.abs(i),x=c+1.32*i,base=top+.48
    const h=(4.01-.43*k)*(1-.1*(k%2)),dir=i<0?-1:1
    const shoulder=x+.19*dir,depth=3.12-.04*k
    lathe(f,shoulder,depth,[[base+h*.82,.11],[base+h*.9,h*.096],[base+h*.99,h*.056],[base+h,0]],8,cream)
    lathe(f,x,depth,[[base,.64],[base+h*.49,.34],[base+h*.76,.55],[base+h*.84,.26]],9,cream)
    strip(f,x,base+h*.73,x+dir*.92,base+h*(k%2?.51:.96),depth+.15,.27,cream)
    for(const s of [-1,1])strip(f,x+s*.48,base+.04,x+s*.13,base+h*.61,depth+.45,.112,0xfff5df)
  }
  for(const side of [-1,1])for(let j=0;j<9;j++){
    const x=c+side*(7.38+j*.94),z=top+.64+.006*(9-j)**2
    strip(f,x,z,x+side*1.12,z-.12,2.82,.17,cream)
    strip(f,x,z,x+side*.81,z+.19+.054*(9-j),2.87,.28,cream)
  }
  f.box(c,top+.21,w-.27,.19,2.92,.22,cream)
  f.box(c,top,13.1,4.8,-11,16,stone,true)
  f.box(c,top+4.77,13.54,.29,-10.8,16.5,cream,true)
}

function turret(f:Face,x:number,z:number,h:number,r:number,lod:Lod){
  const n=lod===0?16:8
  lathe(f,x,z,[[h,r*1.11],[h+r*.25,r],[h+1.68*r,r],[h+1.75*r,1.09*r]],n,cream)
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,dx=Math.cos(a),dz=Math.sin(a)
    const l:Vertex=[x+dx*r-dz*r*.2,h+r*.33,z+dz*r+dx*r*.2]
    const b:Vertex=[x+dx*r+dz*r*.2,h+r*.33,z+dz*r-dx*r*.2]
    for(const sign of [-1,1]){
      const u=x+dx*r-dz*sign*r*.221,v=z+dz*r+dx*sign*r*.221
      lathe(f,u,v,[[h+r*.23,r*.046],[h+1.59*r,r*.046]],5,stone)
    }
    f.poly(l,b,[b[0],h+1.45*r,b[2]],[l[0],h+1.45*r,l[2]],0x42484c)
  }
  lathe(f,x,z,[[h+1.74*r,1.14*r],[h+1.87*r,r],[h+2.86*r,.29*r],[h+3.15*r,.19*r]],8,0x393938)
  const y=h+3.15*r
  lathe(f,x,z,[[y-.07,.2*r],[y+.15*r,.24*r],[y+.34*r,0]],n,gold)
  f.box(x,y,.13,1.66+r*.23,z+.06,.12,gold,true)
  f.box(x,y+1.14+r*.2,.94,.12,z+.07,.14,gold,true)
}

function cathedral(f:Face,y:number,top:number,lod:Lod,front:boolean){
  const c=f.length/2
  if(front){
    turret(f,c,-16,top-.12,6.27,lod)
    for(const side of [-1,1])for(const d of [-7,-24])turret(f,c+side*9,d,top-.3,3.1,lod)
  }
  for(const side of [-1,1]){
    const m=c+side*c*.69
    arch(f,m,y+.91,2.72,7.26,4,lod)
    f.box(m,top-1.4,5.91,1.43,.31,.36,0x42785c)
    for(const s of [-1,1])f.box(m+s*2.21,y-.8,.5,top-y,.29,.33,cream)
  }
  arch(f,c,y+4.33,3.24,3.39,3,lod)
  const base=top-2.17
  for(let i=0;i<20;i++){
    const a=i*Math.PI/20,b=(i+1)*Math.PI/20
    const point=(angle:number,d:number):Vertex=>[c+5.21*Math.cos(angle),base+5.21*Math.sin(angle),d]
    f.poly([c,base,.31],point(a,.31),point(b,.31),[c,base,.31],stone)
    f.poly(point(b,.31),point(a,.31),point(a,-3.9),point(b,-3.9),0x41684e)
  }
  for(const r of [4.37,4.73,5.16])curve(f,c,base,r,.42,.34,cream)
  for(const side of [-1,1]){
    const x=c+side*3.68
    f.box(x,y-.82,.56,base-y+1.11,.38,.43,cream)
    for(let j=0;j<4;j++)f.box(x,y+8.73+j*.41,.91,.16,.57,.61,stone)
  }
  curve(f,c,y+7.72,3.66,.46,.48,cream)
  f.box(c,base+.31,.21,2.64,.48,.19,gold)
  f.box(c,base+1.95,1.66,.2,.48,.17,gold)
  for(const s of [-1,1])f.box(c+s*4.6,y-1,1,top-y-.98,.49,.54,cream)
  f.box(c,y-.52,3.69,4.32,.18,.24,bronze)
  f.box(c,y+3.74,4.54,.24,.57,.63,stone)
  f.box(c,y-.5,.09,4.21,.23,.06,gold)
}

export function hallFront(id:number,edge:number,f:Face,y:number,top:number,lod:Lod){
  if(id===60905925&&edge===7)library(f,y,top,lod)
  else if(id===127596501&&edge===5)mahar(f,y,top,lod)
  else if(id===127570682){
    if(edge===5||edge===11)cathedral(f,y,top,lod,edge===11)
    else{
      const c=f.length/2
      if(f.length>5)arch(f,c,y+1.4,2.65,7.44,2,lod)
      f.box(c,top-1.4,f.length+.08,1.4,.33,.42,0x42785c)
      for(const s of [-1,1])f.box(c+s*(c-.46),y-.35,.62,top-y-.82,.22,.26,cream)
    }
  }
  else return false
  return true
}
