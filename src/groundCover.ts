// The survey is north-first with the western value in the high nibble.
// DataTexture uses the opposite row order. Alpha is linear even on an sRGB
// texture, so RGB keeps its original color and zero coverage stays readable.
export function applyCover(pixels:Uint8ClampedArray,width:number,height:number,packed:string|Uint8Array){
  if(width%2||packed.length*2!==width*height||pixels.length!==4*width*height)
    throw Error('Vegetation grid does not match the aerial extent')
  const levels=Array.from({length:16},(_,i)=>i===0?128:Math.round((i-1)*255/14))
  for(let row=0;row<height;row++){
    let dest=4*(height-1-row)*width+3
    for(let i=0;i<width;i+=2){
      const index=(row*width+i)/2
      const pair=typeof packed==='string'?packed.charCodeAt(index):packed[index]
      pixels[dest]=levels[pair>>4]
      pixels[dest+4]=levels[pair&15]
      dest+=8
    }
  }
}
