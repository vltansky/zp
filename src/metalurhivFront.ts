import {kinds} from './retail.ts'
import type {Face} from './masonry.ts'
import type {Elevation} from './types.ts'
import {displayGlass} from './shopGlass.ts'
import {opening,condenser} from './fittings.ts'
import {apartmentBalcony} from './balcony.ts'

// Mylenko's 2015 view towards the Baburka boarding point, photo 190.
// The lease boundaries aren't mapped. Align the run with the platform
// opposite the tram median, keeping the OSM residential footprint.
export function metalurhivFront(f:Face,top:number,lod:number,height:Elevation){
  const grade=(x:number)=>height(f.x+f.u*x,f.z+f.v*x)
  const w=f.length,row=w-24.8,y=grade(row+12)
  const names=[
    ['ЗОЛОТЕ ЯБЛУКО',0x7d3428,0xffdeb4,3.82],
    ['САМИЙ СМАК',0xe7bd42,0x77464a,3.83],
    ['ШВИДКОГРОШІ',0x143a76,0xe3f2ed,5.46],
    ['ГОТІВОЧКА',0xddd8c9,0x25673e,4.94],
    ['АПТЕКА',0x187ca6,0x96211f,6.75]
  ] as const
  let left=row
  for(const [index,[name,color,ink,width]] of names.entries()){
    const x=left+width/2,base=grade(x)
    left+=width
    const sill=y+[3.04,3.37,3.59,3.65,3.76][index],h=[.64,1.14,1.22,1.19,1.23][index]
    f.box(x,base-.5,width-.02,sill-base+.5,.18,.2,0x37352e)
    displayGlass(f,x,base+.16,width-.18,sill-base-.16,kinds.indexOf((['general','bake','bank','bank','pharmacy'] as const)[index]))
    f.box(x,sill,width-.025,h,.62,.64,color,true)
    if(index===4){
      for(let i=0;i<name.length;i++){
        const centre=x+(i-2.5)*1.035
        f.text(name[i],centre+.041,sill+.014,1.13,.639,0x263840)
        f.text(name[i],centre,sill+.06,1.13,.672,ink)
      }
    }else if(index===3){
      f.text('ВАША',x+.05,sill+.71,.29,.657,ink)
      f.text(name,x+.42,sill+.21,.62,.656,ink)
      f.panel(x,sill,width-.02,.107,.655,0xb75b32)
      const a=x-1.85,b=sill+.62
      for(const sign of [-1,1]){
        const l=a+sign*.48
        if(sign<0)f.poly([l,b+.02,.66],[a,b-.23,.66],[a,b+.04,.66],[l,b+.17,.66],0xb34e33)
        else f.poly([a,b-.23,.66],[l,b+.02,.66],[l,b+.17,.66],[a,b+.04,.66],ink)
      }
    }else if(index===2){
      f.text('ШВИДКО',x-1.12,sill+.172,.819,.656,ink)
      f.text('ГРОШІ',x+1.38,sill+.172,.819,.656,0x74c7ea)
    }else f.text(name,x,sill+h*.135,index?.46:.49,.656,ink)
    f.box(x,sill+h,width,.075,.68,.73,0x858580)
    f.box(x,sill-.036,width,.06,.65,.66,0x615547)
    if(lod===2)continue
    for(const j of [-2,-1,0,1,2])f.box(x+j*(width-.1)/4,base+.07,.079,sill-base-.07,.331,.15,0xb3ae9e)
    f.box(x,y+2.24,width,.065,.326,.12,0xb1a998)
    f.box(x,base+.98,.03,.48,.39,.08,0xd2c6ae)
    f.box(x,base-.04,width,.17,.42,.44,0x756c64)
    f.lightStrip(x,sill-.021,width-.14,.027,.663,0xe4dbb2)
  }
  const step=(top-y-5.28)/4,n=16
  for(let i=0;i<n;i++){
    const x=(i+.5)*w/n,seed=51678+i*48
    if(x<row-1)opening(f,x,grade(x)+1.05,1.74,1.75,seed,!lod)
    for(let floor=0;floor<4;floor++){
      const base=y+4.98+step*floor
      if(floor===1&&(i===13||i===14))openBalcony(f,x,base,i===13,lod)
      else if(i===9&&floor<2)loggia(f,x,base,step,floor)
      else if(i%4===1&&(i!==13||floor>1))apartmentBalcony(f,x,base,2.7,step,seed+floor,!lod,false)
      else opening(f,x,base+.46,1.52,step*.61,seed+floor,!lod)
      if(lod<2&&floor<2&&(i===13||i===14&&!floor||i===15&&floor)){
        condenser(f,x-1.43,base+(floor?.84:i===13?1.28:1.69),!lod)
      }
      else if(lod<2&&i<9&&i%6===2&&floor%2===0)condenser(f,x-1.28,base+.94,!lod)
    }
  }
  f.box(w/2,y+4.9,w,.075,.19,.22,0xc3baa6)
}

// The blue awning hangs over open ironwork one storey above the first
// residential windows. Keep the silhouette when the fine bars drop out.
function openBalcony(f:Face,x:number,y:number,shade:boolean,lod:number){
  const rail=0x343c3c,w=3.21
  f.box(x,y-.167,w,.17,1.03,1.06,0xb3aba0)
  f.pane(x-.48,y+.02,.83,2.13,.07,5)
  f.roomWindow(x+.54,y+.68,1.09,1.48,.06,8)
  for(const z of [.16,.87])f.box(x,y+z,w,.048,1.025,.053,rail)
  for(const dir of [-1,1])f.box(x+dir*w/2,y+.87,.05,.047,1.025,1.04,rail)
  if(lod<2)for(let j=0;j<=22;j++)f.box(x+w*(j/22-.5),y,.023,.89,1,.023,rail)
  if(!shade)return
  for(let j=0;j<22;j++){
    const l=x+w*(j/22-.5),r=l+w/22,b=y+1.18,t=y+2.78
    const col=j%2?0x315277:0xaabbc4
    f.poly([l,b,1.21],[r,b,1.21],[r,t,.095],[l,t,.095],col)
    f.panel((l+r)/2,b-.13,w/22,.134,1.21,col)
  }
}

function loggia(f:Face,x:number,y:number,step:number,floor:number){
  f.panel(x,y,3.32,step,.03,0x665e50)
  f.pane(x,y+.13,2.46,step-.23,.045,6,0x999996)
  f.box(x,y-.08,3.49,.16,1.08,1.1,0x9e9585)
  for(const sign of [-1,1]){
    const u=x+sign*1.45
    f.box(u,y,.38,step,1.035,1.05,0xd7ccaf)
    if(!floor)continue
    for(let j=0;j<4;j++)f.box(u,y+1.15+j*.084,.45+j*.091,.085,1.082+j*.044,.77,0xe4dcc9)
  }
  if(floor){
    f.box(x,y+.01,2.5,.82,1.01,.056,0x777e81)
    f.box(x,y+.83,2.5,.057,1.04,.089,0x38393a)
  }else f.pane(x,y+.05,2.56,step-.16,.95,9)
}
