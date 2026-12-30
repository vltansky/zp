// Colours of the photo mode. The screen shows them as a CSS filter, which costs
// the scene nothing. The saved file repeats the same arithmetic pixel by pixel:
// Safari cannot draw a canvas through a filter.
export interface Look{light:number;contrast:number;colour:number;warmth:number}
export const plain:Readonly<Look>={light:0,contrast:0,colour:0,warmth:0}
// Every slider runs from -100 to 100. The strongest setting still leaves a picture.
const light=(v:number)=>1+v*.006,contrast=(v:number)=>1+v*.006,colour=(v:number)=>1+v*.01,warmth=(v:number)=>Math.abs(v)*.005
const n=(v:number)=>String(+v.toFixed(4))
export const isPlain=(l:Look)=>!l.light&&!l.contrast&&!l.colour&&!l.warmth
export function filter(l:Look){
  if(isPlain(l))return ''
  const tone='sepia('+n(warmth(l.warmth))+')'
  return 'brightness('+n(light(l.light))+') contrast('+n(contrast(l.contrast))+') saturate('+n(colour(l.colour))+')'+
    (l.warmth>0?' '+tone:l.warmth<0?' hue-rotate(180deg) '+tone+' hue-rotate(180deg)':'')
}
// Rows of a 3×3 matrix, then an offset for all channels: Filter Effects, W3C.
type Step=readonly [readonly number[],number]
const even=(k:number,add=0):Step=>[[k,0,0,0,k,0,0,0,k],add]
const saturate=(s:number):Step=>[[.213+.787*s,.715-.715*s,.072-.072*s,.213-.213*s,.715+.285*s,.072-.072*s,.213-.213*s,.715-.715*s,.072+.928*s],0]
const sepia=(a:number):Step=>{const s=1-a;return [[.393+.607*s,.769-.769*s,.189-.189*s,.349-.349*s,.686+.314*s,.168-.168*s,.272-.272*s,.534-.534*s,.131+.869*s],0]}
// hue-rotate(180deg): cosine -1, sine 0.
const turn:Step=[[-.574,1.43,.144,.426,.43,.144,.426,1.43,-.856],0]
export function steps(l:Look):Step[]{
  const c=contrast(l.contrast),tone=sepia(warmth(l.warmth))
  return [even(light(l.light)),even(c,(.5-.5*c)*255),saturate(colour(l.colour)),...l.warmth>0?[tone]:l.warmth<0?[turn,tone,turn]:[]]
}
export function develop(data:Uint8ClampedArray,l:Look){
  if(isPlain(l))return
  const all=steps(l)
  for(let i=0;i<data.length;i+=4){
    let r=data[i],g=data[i+1],b=data[i+2]
    for(const [m,add] of all){
      const x=m[0]*r+m[1]*g+m[2]*b+add,y=m[3]*r+m[4]*g+m[5]*b+add,z=m[6]*r+m[7]*g+m[8]*b+add
      r=x<0?0:x>255?255:x;g=y<0?0:y>255?255:y;b=z<0?0:z>255?255:z
    }
    data[i]=r;data[i+1]=g;data[i+2]=b
  }
}
