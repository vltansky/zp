import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import {FloatType} from 'three'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'

import {createHash} from 'node:crypto'

// Each horizontal panorama occupies exactly one quarter of the texture.
// The room shader uses this order for both orientation and mip guards.
const sources=new Map([
  ['kiara_interior','a69194688252075bbbb346036c2c67b0251bedfddddf4df0541efe1d70417023'],
  ['hotel_room','a9cbe87f526df3a70041edcdbef86c95dda1cde961c5c69b1c84633d2f703fa7'],
  ['lythwood_room','c21b044a04e93a1828abcf3a8f03ad849cc5f15abfd8540d17f2a262578c5936'],
  ['lythwood_lounge','7de73ed75fbd52179152230198b3fb18bf8c36993b5608b724e899c426e53f78']
])
const dir=process.argv[2]
if(!dir)throw Error('Pass the directory with 1k HDR sources, see docs/rooms.md')
function face(name){
  const source=readFileSync(join(dir,name+'.hdr'))
  if(createHash('sha256').update(source).digest('hex')!==sources.get(name))throw Error('Unexpected HDR content for '+name)
  const {data,width,height}=new HDRLoader().setDataType(FloatType).parse(Uint8Array.from(source).buffer)
  if(width!==1024||height!==512)throw Error(name+' needs the 1k HDR')
  const rgb=Buffer.alloc(512*256*3)
  let sum=0
  for(let i=0;i<data.length;i+=4)sum+=Math.log(.0001+data[i]*.2126+data[i+1]*.7152+data[i+2]*.0722)
  const gain=.19/Math.exp(sum/(width*height))
  for(let j=0;j<256;j++)for(let i=0;i<512;i++){
    const k=(j*2*width+2*i)*4
    const sample=c=>(data[k+c]+data[k+c+4]+data[k+c+width*4]+data[k+c+width*4+4])*.25*gain
    const l=sample(0)*.2126+sample(1)*.7152+sample(2)*.0722
    for(let c=0;c<3;c++){
      const v=.48*l+.52*sample(c)
      rgb[(j*512+i)*3+c]=Math.round(255*Math.pow(v/(1+v),1/2.2))
    }
  }
  return rgb
}

const pixels=Buffer.concat([...sources.keys()].map(face))
const result=spawnSync('magick',['-size','512x1024','-depth','8','rgb:-','-quality','91','assets/window_rooms.webp'],{input:pixels})
if(result.status!==0)throw result.error??Error(result.stderr.toString())
