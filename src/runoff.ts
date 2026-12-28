type Ledge=readonly [center:number,y:number,width:number,height:number,depth:number]

function noise(n:number){
  n=Math.imul(n^(n>>>16),0x7feb352d)
  n=Math.imul(n^(n>>>15),0x846ca68b)
  return ((n^(n>>>16))>>>0)/4294967296
}

// Sample paths in wall metres, not atlas pixels. Baking a denser page or
// coarser LOD should soften the same stains, never reseed their positions.
export function runoff(data:Uint8Array,stride:number,x0:number,y0:number,scale:number,bottom:number,length:number,top:number,ledges:readonly Ledge[]){
  const last=Math.ceil((top-bottom)*scale),endX=Math.ceil(length*scale)
  const seed=Math.round(top*97+length*53)
  for(let i=0;i<=endX;i++){
    const along=i/scale
    const streak=noise(seed+Math.floor(along*4))
    const reach=1.16+.49*noise(seed+Math.floor(along*.83)*311)+.35*streak
    for(let j=last;j>=0;j--){
      const d=Math.max(0,top-bottom-j/scale)/reach
      if(d>=1)break
      data[(y0+j)*stride+x0+i]=Math.round(255-(177+streak*65)*(1-d)**1.34)
    }
  }
  for(const [cx,base,width,height,depth] of ledges){
    if(width>=length*.92||height>1.3)continue
    for(const [a,offset] of [-.46,-.16,.14,.46].entries()){
      const salt=Math.floor(cx*53+base*79+a*131)
      const primary=Math.abs(offset)>.3
      const start=base+height*.12,anchor=cx+width*offset
      const reach=(.79+depth*1.54+noise(salt)*1.25)*(primary?1:.83)
      const radius=.11+noise(salt+2)*.27
      const left=Math.max(0,Math.floor((anchor-radius-.08)*scale))
      const right=Math.min(endX,Math.ceil((anchor+radius+.08)*scale))
      // Trim both axes to the chart. Projecting cornices can sit above
      // the nominal roof and would otherwise stain the next atlas row.
      const lo=Math.max(0,Math.floor((start-bottom-reach)*scale))
      const hi=Math.min(last,Math.floor((start-bottom)*scale))
      const phase=noise(salt+1)*6
      const top=primary?172:79
      for(let j=lo;j<=hi;j++){
        const down=Math.min(1,(start-bottom-j/scale)/reach)
        const w=radius*(1-down*.55)+.2/scale
        const center=anchor+Math.sin(down*5+phase)*.044,strength=(1-down)**1.2
        for(let i=left,k=(y0+j)*stride+x0+left;i<=right;i++,k++){
          const side=Math.abs(i/scale-center)/w
          if(side>=1)continue
          const value=Math.round(255-top*(strength*(1-side*side)))
          if(value<data[k])data[k]=value
        }
      }
    }
  }
}
