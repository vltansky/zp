import {World} from '../src/geography.ts'
import {shopDoor,shopfronts,walls} from '../src/storefronts.ts'
import {cell} from '../src/chains.ts'
import {readFile} from 'node:fs/promises'
import {retailStyle} from '../src/retail.ts'

const city=new World(JSON.parse(await readFile('data/city.json','utf8'))).city
// OSM has three newer tenants on the two custom towers at Poliak Square.
// Those panels belong to the period model in april.ts, including the 2015
// green fascia at 171A. Require its ownership at both distances.
const periodTowers=new Map([[8258266417,312042971],[13472915775,92417267],[4316627791,92417267]])
// At 212 the newer tenant projects inside the eastern cinema arch.
// cinemaFront owns the glazing between the two pedestrian routes.
// Ukraina has its own continuous podium. The bakery at 186 retains only
// its lettering above the arcade. Neither should acquire a second glass pane.
const custom=new Map([[7760307619,680080215],[4921777522,60908531],[9430357523,60908531],
  [442087027,60908531],[14250024151,112577435]])
const targets=[]
for(const b of city.buildings){
  const front=shopfronts.get(b)
  if(!front)continue
  for(const {a,end,length} of walls(b)){
    const u=(end[0]-a[0])/length,v=(end[1]-a[1])/length
    for(const shop of front.get(a)??[]){
      const {center:c,source}=shop
      const {chain,index}=retailStyle(source,0)
      const owned=custom.get(source.node??source.id)===b.id
      // The building pin coincides with the middle of five podium bays (i % 4).
      const room=source.id===60908531?2:index
      targets.push({id:b.id,u,v,width:shop.width,doorOffset:shopDoor(shop)-c,name:shop.name,owned,mark:chain&&!owned?cell(chain):undefined,x:a[0]+u*c-v*.268,z:a[1]+v*c+u*.268,node:source.node,period:periodTowers.get(source.node)===b.id,cell:room})
    }
  }
}
export {targets,custom,periodTowers}
