import type {Building} from './types.ts'

// Art direction boundaries, not administrative districts. Use a footprint
// centre rather than the current page so material selection survives LOD swaps.
export function districtOf(x:number,z:number){
  if(x>=-160&&x<300&&z>=-600&&z< -45)return z< -340?'poliak':'pravdy'
  return 'sector-'+Math.floor(x/512)+'_'+Math.floor(z/512)
}

export function renderZone(b:Building){
  if(b.type!=='apartments'&&b.type!=='residential')return
  let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity
  for(const [x,z] of b.p){
    left=Math.min(left,x);right=Math.max(right,x)
    top=Math.min(top,z);bottom=Math.max(bottom,z)
  }
  const id=districtOf((left+right)/2,(top+bottom)/2)
  if(id==='poliak'||id==='pravdy')return id
}

// Inferred finishes for untagged apartment walls only. The courtyard
// palette picks up the muted ochres and pinks of the school block.
export const districtPaint={
  pravdy:[0xd2baa0,0xc3b6a4,0xd7bbab,0xc7ac94,0xdac6af,0xc7b4a0],
  poliak:[0xe2d4bc,0xd7cab3,0xe1c7a5,0xd3c5b4,0xe5d4b8]
}
