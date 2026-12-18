export type Stem=[x:number,z:number,height:number,width:number]

// A broad crown may register multiple peaks. Bind side branches to a
// retained stem in this page so they disappear together when it streams out.
export function branchSite(x:number,z:number,h:number,stems:Stem[],avenue?:Stem[]):[number,number]|null{
  if(h<=5)return [x,z]
  let nearest:Stem|undefined,best=169
  for(const stem of stems){
    if(stem[2]<h*.67)continue
    const d=(x-stem[0])**2+(z-stem[1])**2
    if(d<best&&d<=(stem[3]*.62+5)**2){nearest=stem;best=d}
  }
  // Preserve existing branch attachments. Only use avenue trees for
  // otherwise unsupported garden peaks, never for the riparian survey.
  if(!nearest)return avenue?.length?branchSite(x,z,h,avenue):null
  const [a,b,,diameter]=nearest
  const t=Math.min(.81,diameter*.23/Math.sqrt(Math.max(best,.01)))
  return [a+(x-a)*t,b+(z-b)*t]
}

export function* patches(i:number,j:number,encoded:string):Generator<[number,number,number,boolean]>{
  const bytes=atob(encoded)
  if(bytes.length%2)throw Error('Incomplete woodland page')
  for(let k=0;k<bytes.length;k+=2){
    const n=bytes.charCodeAt(k)+256*bytes.charCodeAt(k+1)
    yield [128*i+4*(n&31)+2,128*j+4*((n>>>5)&31)+2,(n>>>10)&31,n>=32768]
  }
}

// GPU records preserve the actual summit position, including at negative
// tile boundaries. Equal heights retain the first north-west sample.
export function summits(i:number,j:number,encoded:string,step:16|32=16){
  const bins=128/step
  const peaks=new Float32Array(bins*bins*4)
  for(const [x,z,h,natural] of patches(i,j,encoded)){
    const k=4*(Math.floor((x-i*128)/step)+bins*Math.floor((z-j*128)/step))
    if(h<=peaks[k+2])continue
    peaks[k]=x
    peaks[k+1]=z
    peaks[k+2]=h
    peaks[k+3]=Number(natural)
  }
  let length=0
  for(let k=0;k<peaks.length;k+=4){
    if(!peaks[k+2])continue
    peaks.copyWithin(length,k,k+4)
    length+=4
  }
  return peaks.slice(0,length)
}
