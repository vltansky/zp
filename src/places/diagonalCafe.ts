import {Face,type Vertex} from '../masonry.ts'
import {cafe,columns,depth,pier,step,width} from './scenery/diagonalPlan.ts'
import type {Place} from './place.ts'

const lemon=0xe3d681,cream=0xeadca6,base=0x82322e,metal=0x853830,trim=0xe6e4d8,dark=0x3e4349

function arcade(f:Face,y:number,bottom:number,lod:number){
  const spring=y+2.08,top=y+3.43,r=(step-pier)/2
  for(const x of columns){
    f.box(x,spring,pier,top-spring,depth,pier,lemon,true)
    f.box(x,bottom,pier,y+.93-bottom,depth,pier,base,true)
    f.box(x,y+.93,pier,spring-y-.93,depth,pier,lemon,true)
  }
  for(let i=0;i<5;i++){
    const x=columns[i]+step/2,door=i===1,n=lod?6:12
    for(let j=0;j<n;j++){
      const at=(k:number,d:number):Vertex=>[x-r*Math.cos(k*Math.PI/n),spring+r*Math.sin(k*Math.PI/n),d]
      const a=at(j,depth),c=at(j+1,depth),b=at(j,depth-pier),d=at(j+1,depth-pier)
      f.poly(a,c,[c[0],top,depth],[a[0],top,depth],lemon)
      f.poly(d,b,[b[0],top,b[2]],[d[0],top,d[2]],lemon)
      f.poly(b,d,c,a,lemon,.72)
    }
    const sill=door?y:y+.93
    f.panel(x,sill,door?1.14:1.67,2.44+y-sill,.04,door?trim:dark)
    f.pane(x,sill+.09,door?.99:1.52,2.2+y-sill,.065,i,0x787977)
    if(door)f.panel(x,y,.99,.77,.09,trim)
    else if(!lod)for(let k=-4;k<=4;k++)f.panel(x+k*.16,sill,.032,1.52,.09,dark)
  }
  f.box(width/2,y+3.39,width+.14,.14,depth+.08,depth+.15,trim,true)
}

function cafeFront(f:Face,y:number,lod:number){
  const pitch=f.length/4.57,r=.84
  for(let i=0;i<4;i++){
    const x=(i+.56)*pitch,sill=i===2?y:y+.89
    f.box(x,sill,2*r,2.14+y-sill,.13,.16,trim)
    f.pane(x,sill+.08,2*r-.19,1.99+y-sill,.16,i+4,0x9198a4)
    f.panel(x,sill+.07,.076,2+y-sill,.18,trim)
    f.panel(x,y+1.53,2*r-.14,.072,.18,trim)
    if(i===2)f.panel(x,y,2*r,.51,.19,trim)
    const at=(a:number,radius:number):Vertex=>[x+Math.cos(a)*radius,y+2.14+Math.sin(a)*radius,.14]
    const n=lod?6:12
    for(let j=0;j<n;j++){
      const a=j*Math.PI/n,b=(j+1)*Math.PI/n
      f.poly(at(a,r),at(b,r),at(b,r-.11),at(a,r-.11),trim)
      f.poly(at(a,r-.11),at(b,r-.11),at(a,0),at(a,0),0x686e77)
    }
  }
  // Curved awning on the café. Leave off the lettering in the later photo.
  const door=2.56*pitch
  for(let i=0;i<12;i++){
    const at=(j:number,d:number):Vertex=>[door-1.42*Math.cos(j*Math.PI/12),y+2.75+.52*Math.sin(j*Math.PI/12),d]
    const a=at(i,.72),c=at(i+1,.72),b=at(i,.06),d=at(i+1,.06)
    f.poly(a,c,d,b,0x4a5b73)
    f.poly(c,a,b,d,0x343f52)
    f.poly([a[0],y+2.75,.72],[c[0],y+2.75,.72],c,a,0x2f4264)
  }
  if(!lod)for(let x=.24;x<f.length-3.17;x+=.19){
    f.poly([x,y+3.02,.66],[x+.039,y+3.02,.66],[x+.039,y+4.28,-3.8],[x,y+4.28,-3.8],0xa25448)
  }
}

export const place:Place={name:'diagonal-cafe',buildings:[[cafe,{shell({building,b,bottom,y,lod,ring,cap}){
  const p=building.p
  if(p.length!==8)return false
  cap(b,ring,y+3.16,metal)
  for(const [i,a] of p.entries()){
    const f=new Face(p[(i+1)%p.length],a,b),m=f.length/2,h=i===2||i===3?3.45:3.17
    f.panel(m,bottom,2*m,y+.92-bottom,0,base,b.basement)
    f.panel(m,y+.92,2*m,h-.92,0,i===2?lemon:cream,b.paint)
    if(i===2)arcade(f,y,bottom,lod)
    if(i===0)cafeFront(f,y,lod)
  }
  // The stop has a taller parapet. The café roof turns back along the
  // right-hand return of the L-shaped footprint.
  const f=new Face(p[1],p[0],b),w=f.length
  f.box(-width/2,y+3.36,width+.16,.18,.12,8.12,trim,true)
  f.poly([0,y+3.06,.12],[0,y+3.06,-8],[0,y+4.58,-3.9],[0,y+4.58,-3.9],lemon)
  f.poly([-width-.08,y+3.54,.12],[0,y+3.54,.12],[0,y+4.58,-3.9],[-width+2,y+4.58,-3.9],metal)
  f.poly([-width-.08,y+3.54,-8],[-width+2,y+4.58,-3.9],[0,y+4.58,-3.9],[0,y+3.2,-8],metal)
  f.poly([-width-.08,y+3.54,-8],[-width-.08,y+3.54,.12],[-width+2,y+4.58,-3.9],[-width+2,y+4.58,-3.9],metal)
  f.poly([-.12,y+3,.64],[w+.35,y+3,.64],[w-2.7,y+4.26,-3.8],[-.12,y+4.26,-3.8],metal)
  const corner=w-2.7
  f.poly([-.12,y+4.26,-3.8],[corner,y+4.26,-3.8],[w-7.5,y+3.17,-7.95],[-.12,y+3.17,-7.95],metal)
  f.poly([w-7.5,y+3.17,-7.95],[corner,y+4.26,-3.8],[corner,y+4.26,-11.1],[w-7.5,y+3.17,-13.86],metal)
  f.poly([w+.35,y+3,.64],[w-.16,y+3.17,-13.86],[corner,y+4.26,-11.1],[corner,y+4.26,-3.8],metal)
  f.poly([w-.16,y+3.17,-13.86],[w-7.5,y+3.17,-13.86],[corner,y+4.26,-11.1],[corner,y+4.26,-11.1],metal)
  return true
}}]]}
