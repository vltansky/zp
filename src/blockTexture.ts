// Software BC7 for scans that are decoded in the browser. It keeps the WebP
// download and cuts the GPU copy to a quarter. Only mode 6 is written: one
// line of 16 colours per 4x4 block, with 7-bit endpoints and a shared low bit.
// Scanned ground has few hues per block, so the other modes gain little here.

// How far each index lies between the endpoints, in 64ths, from the format.
const weights=[0,4,9,13,17,21,26,30,34,38,43,47,51,55,60,64]

// Average 2x2 sRGB pixels as light, like generateMipmap does for sRGB storage.
const linear=new Float32Array(256),encoded=new Uint8Array(4096)
for(let i=0;i<256;i++)linear[i]=i/255<=.04045?i/255/12.92:((i/255+.055)/1.055)**2.4
for(let i=0;i<4096;i++){
  const v=i/4095
  encoded[i]=Math.round(255*(v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055))
}
export function halve(pixels:Uint8Array,size:number){
  const half=size>>1,result=new Uint8Array(half*half*4)
  for(let y=0,o=0;y<half;y++)for(let x=0;x<half;x++,o+=4){
    const a=(y*2*size+x*2)*4,b=a+size*4
    for(let c=0;c<3;c++){
      const p=pixels[a+c],q=pixels[a+4+c],r=pixels[b+c],s=pixels[b+4+c]
      result[o+c]=encoded[(linear[p]+linear[q]+linear[r]+linear[s])*1023.75+.5|0]
    }
    result[o+3]=255
  }
  return result
}

// Compress a square image whose alpha is ignored and read back as one.
export function compress(pixels:Uint8Array,size:number,out:Uint8Array,offset=0){
  const block=new Float64Array(48),index=new Uint8Array(16)
  // 128 bits, filled from the least significant one.
  let at=0,bit=0
  const put=(value:number,count:number)=>{
    while(count){
      const n=Math.min(count,8-bit)
      out[at]|=(value&(1<<n)-1)<<bit
      value>>=n;count-=n;bit+=n
      if(bit===8){bit=0;at++}
    }
  }
  for(let by=0;by<size;by+=4)for(let bx=0;bx<size;bx+=4){
    let mr=0,mg=0,mb=0
    for(let i=0;i<16;i++){
      // Mip levels below 4 px repeat their edge.
      const p=(Math.min(size-1,by+(i>>2))*size+Math.min(size-1,bx+(i&3)))*4
      mr+=block[i*3]=pixels[p]
      mg+=block[i*3+1]=pixels[p+1]
      mb+=block[i*3+2]=pixels[p+2]
    }
    mr/=16;mg/=16;mb/=16
    let rr=0,rg=0,rb=0,gg=0,gb=0,bb=0
    for(let i=0;i<48;i+=3){
      const r=block[i]-mr,g=block[i+1]-mg,b=block[i+2]-mb
      rr+=r*r;rg+=r*g;rb+=r*b;gg+=g*g;gb+=g*b;bb+=b*b
    }
    // Power iteration finds the direction with the largest spread.
    let x=rr+rg+rb,y=rg+gg+gb,z=rb+gb+bb
    if(Math.abs(x)+Math.abs(y)+Math.abs(z)<1e-6){x=rr;y=gg;z=bb}
    for(let k=0;k<4;k++){
      const a=rr*x+rg*y+rb*z,b=rg*x+gg*y+gb*z,c=rb*x+gb*y+bb*z
      const m=Math.max(Math.abs(a),Math.abs(b),Math.abs(c))||1
      x=a/m;y=b/m;z=c/m
    }
    const length=Math.hypot(x,y,z)||1
    x/=length;y/=length;z/=length
    let low=0,high=0
    for(let i=0;i<48;i+=3){
      const t=(block[i]-mr)*x+(block[i+1]-mg)*y+(block[i+2]-mb)*z
      if(t<low)low=t
      if(t>high)high=t
    }
    // Endpoints hold 2v+1: the shared low bit also keeps alpha at 255.
    const end=(v:number)=>Math.max(0,Math.min(127,Math.round((v-1)/2)))
    let r0=end(mr+x*low),g0=end(mg+y*low),b0=end(mb+z*low)
    let r1=end(mr+x*high),g1=end(mg+y*high),b1=end(mb+z*high)
    const dr=(r1-r0)*2,dg=(g1-g0)*2,db=(b1-b0)*2,span=dr*dr+dg*dg+db*db
    for(let i=0;i<16;i++){
      if(!span){index[i]=0;continue}
      const t=((block[i*3]-r0*2-1)*dr+(block[i*3+1]-g0*2-1)*dg+(block[i*3+2]-b0*2-1)*db)/span
      index[i]=t<=0?0:t>=1?15:Math.round(t*15)
    }
    // The first index drops its top bit, so it must fall in the lower half.
    if(index[0]>7){
      let t=r0;r0=r1;r1=t
      t=g0;g0=g1;g1=t
      t=b0;b0=b1;b1=t
      for(let i=0;i<16;i++)index[i]=15-index[i]
    }
    at=offset;bit=0
    put(64,7)
    put(r0,7);put(r1,7);put(g0,7);put(g1,7);put(b0,7);put(b1,7);put(127,7);put(127,7)
    put(3,2)
    put(index[0],3)
    for(let i=1;i<16;i++)put(index[i],4)
    offset+=16
  }
  return offset
}

// Bytes of one level: 16 per started 4x4 block.
export const levelBytes=(size:number)=>Math.ceil(size/4)**2*16

// The inverse of compress, used to measure its error.
export function decompress(data:Uint8Array,size:number){
  const pixels=new Uint8Array(size*size*4)
  let base=0
  const read=(start:number,count:number)=>{
    let v=0
    for(let i=0;i<count;i++)v|=(data[base+(start+i>>3)]>>(start+i&7)&1)<<i
    return v
  }
  for(let by=0;by<size;by+=4)for(let bx=0;bx<size;bx+=4,base+=16){
    if(read(0,7)!==64)throw Error('Unexpected block mode')
    for(let i=0;i<16;i++){
      const w=weights[i?read(64+4*i,4):read(65,3)]
      const o=((by+(i>>2))*size+bx+(i&3))*4
      for(let c=0;c<4;c++){
        const a=read(7+14*c,7)*2+read(63,1),b=read(14+14*c,7)*2+read(64,1)
        pixels[o+c]=(64-w)*a+w*b+32>>6
      }
    }
  }
  return pixels
}
