// Roads, sand and rock sample only the two slope components. Pack them
// before transfer so both decoders upload identical RG8 layers and mipmaps.
export function writeScan(target:Uint8Array,layer:number,rgba:Uint8Array|Uint8ClampedArray,channels:2|4){
  if(channels===4){
    target.set(rgba,layer*rgba.length)
    return
  }
  let offset=layer*rgba.length/2
  for(let i=0;i<rgba.length;i+=4){
    target[offset++]=rgba[i]
    target[offset++]=rgba[i+1]
  }
}
