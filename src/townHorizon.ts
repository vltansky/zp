import type {World} from './geography.ts'

const cell=40,coast=7
/** The far ground of a town, in the channels of the home raster: twice the height, water or trees, shore and granite. The town's own map is its only source. */
export function townHorizon(world:World){
  const [left,top,right,bottom]=world.city.bounds
  const width=Math.ceil((right-left)/cell),height=Math.ceil((bottom-top)/cell)
  const pixels=new Uint8Array(width*height*4),shore:number[]=[]
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    const x=left+(i+.5)*cell,z=top+(j+.5)*cell,k=(j*width+i)*4
    pixels[k]=Math.max(0,Math.min(255,Math.round(world.height(x,z)*2)))
    if(world.wet(x,z)){pixels[k+1]=255;shore.push(i,j)}
  }
  for(let n=0;n<shore.length;n+=2)for(let b=-coast;b<=coast;b++)for(let a=-coast;a<=coast;a++){
    const i=shore[n]+a,j=shore[n+1]+b
    if(i>=0&&j>=0&&i<width&&j<height)pixels[(j*width+i)*4+2]=255
  }
  return {pixels,width,height,cell}
}
