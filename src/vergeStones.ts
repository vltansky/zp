import type {Point} from './types.ts'

// Clip a planted edge in 20 cm intervals, then divide each remaining
// continuous run. A crossing through the midpoint must not erase both ends.
export function vergeStones(a:Point,b:Point,blocked:(x:number,z:number)=>boolean){
  const length=Math.hypot(b[0]-a[0],b[1]-a[1])
  const n=Math.ceil(length/.2),out:[Point,Point][]=[]
  const at=(i:number):Point=>[a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n]
  let first=0
  for(let i=0;i<=n;i++){
    if(i<n&&!blocked(...at(i+.5)))continue
    const run=length*(i-first)/n
    if(run>=.31){
      const count=Math.ceil(run/1.25),step=(i-first)/count
      for(let k=0;k<count;k++)out.push([at(first+k*step),at(first+(k+1)*step)])
    }
    first=i+1
  }
  return out
}
