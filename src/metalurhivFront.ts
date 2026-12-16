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
    ['ЗОЛОТЕ ЯБЛУКО',0x7d3428,0xffdeb4,4.25],
    ['САМИЙ СМАК',0xe7bd42,0x77464a,4.16],
    ['ШВИДКОГРОШІ',0x143a76,0xe3f2ed,5.2],
    ['ГОТІВОЧКА',0xddd8c9,0x25673e,4.92],
    ['А П Т Е К А',0x3a839f,0xa02321,6.27]
  ] as const
  let left=row
  for(const [index,[name,color,ink,width]] of names.entries()){
    const x=left+width/2,base=grade(x)
    left+=width
    f.box(x,base-.5,width-.02,y+3.87-base,.18,.2,0x37352e)
    displayGlass(f,x,base+.16,width-.18,y+2.57-base,kinds.indexOf((['general','bake','bank','bank','pharmacy'] as const)[index]))
    f.box(x,y+2.74,width-.025,.93,.62,.64,color,true)
    f.text(name,x,y+2.837,Math.min(.77,(width-.22)/(.56*name.length)),.656,ink)
    f.box(x,y+3.67,width,.075,.68,.73,0x858580)
    f.box(x,y+2.704,width,.06,.65,.66,0x615547)
    if(lod===2)continue
    for(const j of [-2,-1,0,1,2])f.box(x+j*(width-.1)/4,base+.07,.079,y+2.65-base,.331,.15,0xb3ae9e)
    f.box(x,y+2.24,width,.065,.326,.12,0xb1a998)
    f.box(x,base+.98,.03,.48,.39,.08,0xd2c6ae)
    f.box(x,base-.04,width,.17,.42,.44,0x756c64)
    f.lightStrip(x,y+2.719,width-.14,.027,.663,0xe4dbb2)
  }
  const step=(top-y-4.1)/4,n=16
  for(let i=0;i<n;i++){
    const x=(i+.5)*w/n,seed=51678+i*48
    if(x<row-1)opening(f,x,grade(x)+1.05,1.74,1.75,seed,!lod)
    for(let floor=0;floor<4;floor++){
      const base=y+3.8+step*floor
      if(i%4===1){
        apartmentBalcony(f,x,base,2.7,step,i===13&&floor===0?1:seed+floor,!lod,false)
        if(i===13&&floor===0){
          const stripe=2.72/16
          for(let j=0;j<16;j++){
            const l=x-1.36+j*stripe,r=l+stripe,b=base+1.83
            f.poly([l,b,1.11],[r,b,1.11],[r,b+.58,.035],[l,b+.58,.035],j%2?0x445976:0xeee2cc)
          }
        }
      }else opening(f,x,base+.54,1.59,step*.59,seed+floor,!lod)
      if(lod<2&&i%6===2&&floor%2===0)condenser(f,x-1.28,base+.94,!lod)
    }
  }
  f.box(w/2,y+3.73,w,.11,.19,.22,0xc3baa6)
}
