// World distances are measured from the north-west of the map. Treat the
// middle of each 10 m sample as its anchor, including at the outer border.
export function coastWeight(pixels:Uint8Array,width:number,height:number,x:number,z:number){
  if(x<0||z<0||x>=width*10||z>=height*10)return 0
  const u=Math.max(0,Math.min(width-1,x*.1-.5)),v=Math.max(0,Math.min(height-1,z*.1-.5))
  const i=Math.min(width-2,Math.floor(u)),j=Math.min(height-2,Math.floor(v))
  const a=u-i,b=v-j,k=4*(j*width+i)+2,step=width*4
  return ((1-b)*(pixels[k]*(1-a)+pixels[k+4]*a)+b*(pixels[k+step]*(1-a)+pixels[k+step+4]*a))/255
}

// Outer strips are submitted first. Interpolating a range on a logarithmic
// scale keeps the projected spacing similar at the quay and across the river.
export function reachGrid(quality:number){
  const n=[128,224,304][quality],m=[58,94,122][quality]
  const positions=new Float32Array(3*(n+1)*(m+1)),indices=new Uint16Array(6*n*m)
  let index=0
  for(let j=0;j<=m;j++){
    const r=4400*Math.pow(210/4400,j/m)
    for(let i=0;i<=n;i++){
      const k=j*(n+1)+i
      positions[3*k]=2*i/n-1
      positions[3*k+1]=r
      if(i===n||j===m)continue
      indices[index++]=k;indices[index++]=k+1;indices[index++]=k+n+1
      indices[index++]=k+1;indices[index++]=k+n+2;indices[index++]=k+n+1
    }
  }
  return {positions,indices}
}

// The RGB survey owns height, cover and coast weight. Reuse the decoded
// alpha channel for the strongest granite sample in each 10 m footprint.
export function projectGranite(pixels:Uint8Array,width:number,height:number,left:number,top:number,
  cells:Iterable<{i:number;j:number;stone?:Uint8Array}>){
  for(let k=3;k<pixels.length;k+=4)pixels[k]=0
  for(const {i,j,stone} of cells){
    if(!stone)continue
    for(let k=0;k<stone.length;k++){
      if(!stone[k])continue
      const x=Math.floor((i*128+(k%33)*4-left)/10),z=Math.floor((j*128+Math.floor(k/33)*4-top)/10)
      if(x<0||z<0||x>=width||z>=height)continue
      const a=(z*width+x)*4+3
      pixels[a]=Math.max(pixels[a],stone[k])
    }
  }
}
