import type {BeachSite} from './quayPlan.ts'

export function sandPaths(g:CanvasRenderingContext2D,sites:BeachSite[]){
  g.save()
  for(const {tiles} of sites){
    if(!tiles)continue
    const [[x,z],[a,b]]=tiles,dx=a-x,dz=b-z
    const length=Math.hypot(dx,dz)
    if(length<2)continue
    g.save()
    g.translate(x,z)
    g.rotate(Math.atan2(dz,dx))
    // Two rows of concrete pavers like the 2018 water access photo.
    // Start at the screened changing area and stop short of the water.
    g.fillStyle='#430221'
    g.fillRect(-.25,-.70,length-.1,1.4)
    for(let i=0;i<length-.93;i+=.68)for(const side of [-1,1]){
      g.fillStyle=i%2<1?'#0000cb':'#0000df'
      g.fillRect(i,side*.34-.315,.63,.63)
    }
    g.restore()
  }
  g.restore()
}
