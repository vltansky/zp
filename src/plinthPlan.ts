// Two projections into the same inside corner leave almost no room
// between their shoes. Keep the leading end in clockwise wall order.
export function leaders(width:number,returnsInward:boolean){
  if(width<1.1)return []
  return returnsInward?[.38]:[.38,width-.38]
}

export function outlet(wall:number,lip:number,top:number){
  const y=Math.max(wall,lip)+.216
  if(top-y>1.4)return y
}

export function cellarLight(a:number,b:number,belt:number,span:number,wide:boolean,center=Math.max(a,b)){
  // A long slab may span several storeys of relief. Above a single
  // basement height the mean block datum is no evidence for a window.
  const grade=Math.max(a,b,center)
  if(belt-grade>2.85||grade-Math.min(a,b,center)>.46)return
  const sill=grade+.19,head=Math.min(belt-.194,grade+1.5)
  if(span<2.45||head-sill<.49)return
  const height=Math.min(wide?1.16:.63,head-sill)
  return {width:Math.min(span-.89,wide?1.86:1.13),bottom:head-height,height}
}
