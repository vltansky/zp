// Grey luminance of a polished granite face. Instance colours supply the
// red, grey or black body. Feldspar cells, glassy quartz, black mica
// flecks and soft veins are all periodic, so the tile repeats seamlessly.
export function graniteGrain(size=256,seed=7){
  const hash=(x:number,y:number,k:number)=>{
    let h=Math.imul(x*374761393+y*668265263+k*2147483647+seed*144665,1274126177)
    h=Math.imul(h^h>>>13,1103515245)
    return ((h^h>>>16)>>>0)/4294967296
  }
  // Value noise on a lattice that wraps at the tile edge.
  const smooth=(x:number,y:number,cells:number,k:number)=>{
    const s=size/cells,u=x/s,v=y/s,i=Math.floor(u),j=Math.floor(v),fx=u-i,fy=v-j
    const at=(a:number,b:number)=>hash((a%cells+cells)%cells,(b%cells+cells)%cells,k)
    const sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy)
    const top=at(i,j)+(at(i+1,j)-at(i,j))*sx,bottom=at(i,j+1)+(at(i+1,j+1)-at(i,j+1))*sx
    return top+(bottom-top)*sy
  }
  const data=new Uint8Array(size*size*4)
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const cloud=.55*smooth(x,y,4,1)+.3*smooth(x,y,16,2)+.15*smooth(x,y,64,3)
    // Crystals: one per 4 px cell, jittered by a second octave.
    const crystal=hash(x>>2,y>>2,4),fleck=hash(x>>1,y>>1,5)
    let g=.7+.22*(cloud-.5)
    if(crystal<.17)g=.34+.08*fleck
    else if(crystal>.84)g=.97
    else g+=.08*(crystal-.5)
    if(fleck>.965)g=.2
    const vein=Math.abs(Math.sin((3*x+y)*Math.PI*2/size+smooth(x,y,8,6)*5.5))
    g*=1-.16*Math.max(0,1-vein*14)
    const v=Math.round(255*Math.min(1,Math.max(0,g)))
    const i=4*(y*size+x)
    data[i]=data[i+1]=data[i+2]=v
    data[i+3]=255
  }
  return data
}
