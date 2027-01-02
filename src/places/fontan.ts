import {markDoor} from '../doorways.ts'
import {Face,type Vertex} from '../masonry.ts'
import {schedule} from '../shopHours.ts'
import {shopDoor,shopfronts} from '../storefronts.ts'
import {arcade,soffit} from './entrances/fontan.ts'
import type {Place} from './place.ts'
import {cafe,hall,name} from './scenery/fontan.ts'

const blue=0x397ca9,shade=0x2f6287,sky=0x69acda,ivory=0xeeeae1,frame=0x415763,steel=0x737e83

// The rolled edge turns around the corner with the same radius. At
// depth d the joint lies d * mitre along the face, including the recess.
function mitre(f:Face,other:Face){
  const cross=f.v*other.u-f.u*other.v
  return Math.abs(cross)<.001?0:(1-f.u*other.u-f.v*other.v)/cross
}

function eaves(f:Face,left:number,right:number,top:number,lod:number,panels:number[][]){
  const n=lod===2?3:lod?5:6,y=top-.95,run=1.02
  let start=0
  for(const [end,rise] of panels){
    const l=start===0?left:0,r=end===f.length?right:0
    const point=(x:number,k:number,t:number,offset=0):Vertex=>{
      const angle=t*Math.PI/2,d=(run+offset)*Math.sin(angle)
      return [x+k*d,y+(.95+rise+offset)*Math.cos(angle),d]
    }
    if(rise>0)f.poly([start,top,0],[start,top+rise,0],[end,top+rise,0],[end,top,0],steel)
    for(let i=0;i<n;i++){
      const a=i/n,c=(i+1)/n
      const p=point(start,l,a),q=point(start,l,c),s=point(end,r,c),t=point(end,r,a)
      f.poly(p,q,s,t,rise>0?0x579ccd:sky)
      // Close the stepped ends of the higher shells in white sheet metal.
      if(rise>0){
        const low=(v:Vertex):Vertex=>[v[0],y+(v[1]-y)*.95/(.95+rise),v[2]]
        f.poly(p,low(p),low(q),q,ivory)
        f.poly(t,s,low(s),low(t),ivory)
      }
      if(!lod&&panels.length>1)for(let x=start+.35;x<end-.15;x+=.35){
        const k=l+(r-l)*(x-start)/(end-start)
        f.poly(point(x,k,a,.008),point(x,k,c,.008),point(x+.014,k,c,.008),point(x+.014,k,a,.008),blue)
      }
    }
    const a=start+l*run,c=end+r*run
    f.poly([start,y-.06,0],[end,y-.06,0],[c,y-.06,run],[a,y-.06,run],steel)
    f.panel((a+c)/2,y-.06,c-a,.066,run,ivory)
    start=end
  }
}

function glazing(f:Face,l:number,r:number,g:number,head:number,lod:number){
  const w=r-l,x=(l+r)/2,sill=g+.86,count=Math.max(1,Math.round(w/1.27)),step=w/count
  f.panel(x,sill,w,head-sill,.032,frame)
  for(let j=0;j<count;j++){
    const centre=l+step*(j+.5)
    f.pane(centre,sill+.07,step-.065,head-sill-.13,.044,5+j%3,0x778b93)
    if(!lod)f.panel(centre,sill+.07,.032,head-sill-.13,.05,0x8a9b9d)
  }
  f.box(x,sill-.055,w,.075,.115,.125,ivory)
  f.panel(x,sill+.16,w,.049,.06,frame)
  if(!lod)for(let t=l+.095;t<r;t+=.15)f.panel(t,g,.014,.79,.019,shade)
}

function entry(f:Face,x:number,g:number,lod:number,main:boolean){
  const w=main?1.55:1.4
  f.box(x,g-.1,w+.2,2.47,.12,.13,ivory,true)
  for(const side of [-1,1]){
    f.pane(x+side*w*.25,g+.47,w/2-.08,1.72,.135,5,0x405767)
    if(!lod){
      f.panel(x+side*w*.25,g+.065,w/2-.1,.32,.136,0xd4d6cb)
      f.box(x+.09*side,g+.94,.039,.42,.206,.079,steel,true)
    }
  }
  if(!lod){
    if(main)markDoor(f,'shop',x,g,{name,row:schedule('cafe',0,false),span:[-.77,.77]})
    else markDoor(f,'door',x,g)
  }
}

function lettering(f:Face,x:number,top:number,lod:number){
  for(const u of [-1.1,1.1])f.box(x+u,top-.01,.06,.32,.33,.06,steel,true)
  f.box(x,top+.268,2.96,.71,.42,.115,ivory,true)
  f.text('ФОНТАН',x,top+.27,.702,.435,0x10749e)
  if(!lod)f.box(x,top+.965,3,.028,.44,.16,steel,true)
}

export const place:Place={name:'fontan',buildings:[[hall,{facade({building,b,ring,top,bottom,elevation,lod}){
  const p=building.p
  if(p.length!==10||building.levels!==1)return false
  const shop=shopfronts.get(building)?.get(p[2])?.find(s=>'node' in s.source&&s.source.node===cafe)
  const pass=arcade(p),y=top-soffit
  const faces=ring.map((a,i)=>new Face(a,ring[(i+1)%ring.length],b))
  for(const [i,f] of faces.entries()){
    const edge=p.indexOf(ring[i]),w=f.length,m=w/2
    const g=(x:number)=>elevation(f.x+x*f.u,f.z+x*f.v)
    const wall=(l:number,r:number)=>{
      const s=(l+r)/2
      f.panel(s,bottom,r-l,top-bottom,0,blue)
      f.panel(s,bottom,r-l,g(s)+.16-bottom,.012,steel,b.basement)
    }
    const panels=[[w,0]]
    if(edge===1||edge===9){
      const l=edge===1?pass.l:pass.back(pass.r),r=edge===1?pass.r:pass.back(pass.l)
      wall(0,l)
      wall(r,w)
      f.panel((l+r)/2,y,r-l,top-y,0,shade)
      if(edge===1){
        const [a,c,d,e]=pass.corners
        for(const jamb of [new Face(a,c,b),new Face(d,e,b)])
          jamb.panel(jamb.length/2,bottom,jamb.length,y-bottom,0,shade)
        f.poly([l,y,0],[l,y,-pass.depth(...c)],[r,y,-pass.depth(...d)],[r,y,0],steel)
        glazing(f,r+.12,w-.2,g(m),y-.24,lod)
      }
    }else wall(0,w)
    if(edge===2){
      const x=shop?shopDoor(shop):8.55
      panels.unshift([x-4.4,0],[x-2.66,.15],[x-1.53,0],[x+1.53,.22],[x+3.85,0],[x+6.9,.15])
      glazing(f,.3,x-.99,g(x/2),y-.17,lod)
      glazing(f,x+.99,w-.34,g((x+w)/2),y-.17,lod)
      entry(f,x,g(x),lod,true)
      lettering(f,x,top,lod)
    }
    if(edge===5||edge===6){
      const x=edge===5?3.8:7.62
      panels.unshift([x-1.54,0],[x+1.54,.22])
      glazing(f,.26,x-.89,g(x/2),y-.16,lod)
      glazing(f,x+.89,w-.2,g((x+w)/2),y-.16,lod)
      entry(f,x,g(x),lod,false)
      // The second roof sign is visible edge-on but not readable.
      if(edge===6){
        for(const off of [-1.1,1.1])f.box(x+off,top,.05,.35,.2,.06,frame,true)
        f.box(x,top+.28,2.6,.49,.28,.16,0x813637,true)
        if(!lod)f.box(x,top+.24,2.69,.04,.32,.2,frame,true)
      }
    }
    if(edge===3||edge===4)glazing(f,.32,w-.32,g(m),y-.16,lod)
    if(edge===7)glazing(f,w-10,w-.26,g(w-5),y-.15,lod)
    eaves(f,mitre(f,faces.at(i-1)!),mitre(f,faces[(i+1)%faces.length]),top,lod,panels)
  }
  return true
}}]]}
