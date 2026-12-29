import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {coveStones} from '../src/khortytsia/sovutynaShallows.ts'
import {Player} from '../src/motion.ts'
import {World} from '../src/geography.ts'
import type {City,Point} from '../src/types.ts'
import {packedWorld} from './packedWorld.ts'

const city:City=packedWorld.city
const w=packedWorld.world

test('the river stays level at both banks, including under the floating arm',()=>{
  for(const [x,z,y] of [[-3400,-1284,14.5],[-3412,-1284,14.5],[-2256,544,14.5],
    [-2024,-3248,48.5],[-2016,-3224,48.5]]){
    assert.ok(w.wet(x,z))
    assert.equal(w.height(x,z),y,`river at ${x},${z}`)
  }
  assert.ok(Math.abs(w.ground(-2024,-3248)-48.81)<.001)
})

test('the deck entrance, bridge anchors, courtyard and high ground survive shoreline grading',()=>{
  assert.ok(Math.abs(w.ground(-822.54,1386.37)-16.72)<.2)
  const original=new World({...structuredClone(city),river:undefined} as City)
  const dry:Point[]=[[2.95,-149.88],[-2621,-815.65],[3227,2024],[1204,416],[0,0]]
  for(const p of dry)assert.equal(w.height(...p),original.height(...p))
  // Each World spreads tram ways into its own road objects, so match by id.
  const ends=(world:World)=>[...world.bridges].map(([r,e])=>[r.id,r.name,e])
  assert.deepEqual(ends(w),ends(original))
})

test('players and trees see the rendered terrain triangle on either side of a streaming seam',()=>{
  for(const x of [-3391.97,-3392,-3392.03]){
    const z=-1262.45,u=Math.floor(x/4)*4,v=Math.floor(z/4)*4
    const a=(x-u)/4,b=(z-v)/4
    const l=w.height(u+4,v),r=w.height(u,v+4)
    const expected=a+b<=1?w.height(u,v)*(1-a-b)+a*l+b*r:w.height(u+4,v+4)*(a+b-1)+(1-b)*l+(1-a)*r
    assert.ok(Math.abs(w.height(x,z)-expected)<.001)
  }
})

test('the Lazni wall rises behind a walkable beach and preserves the waterline',()=>{
  const face=w.height(-3392,-1264)-w.height(-3396,-1276)
  assert.ok(face>7,`only ${face} m of relief at Lazni`)
  assert.ok(w.height(-3373,-1280)<15.35)
  assert.equal(w.height(-3400,-1284),14.5)
})

test('flat water reaches the abutments without a step at the Central Beach entrance',()=>{
  for(const [x,z,level] of [[-832,1384,14.5],[-296,6256,14.5],[-2100,-2436,48.5]]){
    assert.equal(w.height(x,z),level)
  }
  let previous=w.ground(-817.26,1381.87)
  for(let i=1;i<=90;i++){
    const h=w.ground(-817.26-5.75*i/90,1381.87+5.13*i/90)
    assert.ok(Math.abs(previous-h)<.19)
    previous=h
  }
})

test('rocks keep their own collision footprint across the tile boundary',()=>{
  let cross=0
  for(const c of w.cells.values())for(const stone of c.rocks??[]){
    const {x,z,r,height}=stone
    if(height<=.44)continue
    assert.ok(w.wall(x,z,.32))
    assert.ok(!w.wet(x,z))
    const other=w.near(x+r*.7,z)
    if(c!==other){
      assert.ok(other.boulders?.includes(stone))
      cross++
    }
  }
  assert.ok(cross>0)
})

test('foot and track bridges carry the walker above water on the rendered deck',()=>{
  for(const [x,z,min] of [[-286.4,6267,23],[-3568.54,-1392.08,39]]){
    assert.ok(!w.wet(x,z))
    assert.ok(w.ground(x,z)>=min,`walkway missing at ${x},${z}`)
  }
})

test('forebay water only clears the supported sidewalks',()=>{
  const span=w.damCrossings.get(368431594)!
  for(const side of [-1,1]){
    const [x,y,z]=span.walk(145,side)
    assert.ok(!w.wet(x,z))
    assert.ok(Math.abs(w.ground(x,z)-y)<.01)
  }
  assert.ok(w.wet(-2050,-2300),'the old detached footway is open water')
})

test('the full approach stays above the terrain across its width',()=>{
  for(let row=1;row<20;row++)for(let col=1;col<20;col++){
    const x=-824.19+3.39*col/20+3.88*row/20,z=1384.6+3.79*col/20-3.46*row/20
    assert.ok(w.ground(x,z)>w.height(x,z)+.003,`exposed terrain at ${x},${z}`)
  }
})

test('a person can step across a shore survey gap but cannot walk along the open edge',()=>{
  const player=new Player(w)
  for(const [x,z] of [[-501.45,-2420],[849.5,2245.81],[4342.567,6629.433],[4310.5,5222.07]]){
    assert.ok(w.wet(x,z)&&!w.pierAt(x,z))
    assert.ok(player.free(x,z,false),`gap at ${x}, ${z}`)
    assert.ok(!player.free(x,z,true))
  }
  assert.ok(!player.free(-864,1439,false))
})

test('the stone figure above the cave blocks its base but leaves the approach open',()=>{
  assert.ok(w.wall(-2984,-1414,.32))
  assert.ok(!w.wall(-2983.3,-1410.4,.32))
})

test('every surveyed cliff still reaches the rendered mineral mask',()=>{
  const survey=JSON.parse(readFileSync(new URL('../data/outcrops.json',import.meta.url),'utf8')) as {id:number;type:string;p:Point[]}[]
  for(const cliff of survey.filter(a=>a.type==='cliff')){
    assert.ok(cliff.p.some(([x,z])=>{
      const u=Math.round(x/4)*4,v=Math.round(z/4)*4
      const cell=w.near(u,v)
      return cell.stone?.[((v-cell.j*128)*33+u-cell.i*128)/4]
    }),String(cliff.id))
  }
})

test('mapped steep granite has projecting faces with persistent collision',()=>{
  const faces=Array.from(w.cells.values()).flatMap(c=>c.rocks??[]).filter(s=>s.height>2)
  assert.ok(faces.some(s=>Math.hypot(s.x+2934,s.z+1426)<13))
  for(const {x,z,r} of faces){
    assert.ok(w.wall(x,z,.32))
    const {edge,d}=w.street(x,z)
    assert.ok(!edge||d>edge.r.w/2+r)
  }
})

test('the three mapped stacks stand above the tailwater beyond the streamed tiles',()=>{
  for(const [x,z] of [[-2306,-1813],[-2315,-1764],[-2250,-1742]]){
    assert.ok(w.near(x,z).boulders?.some(s=>Math.hypot(s.x-x,s.z-z)<18&&s.height>4))
  }
})

test('all surveyed rock islands retain a dry solid silhouette outside the streaming radius',()=>{
  const survey=JSON.parse(readFileSync(new URL('../data/outcrops.json',import.meta.url),'utf8')) as {id:number;type:string}[]
  // Dumna and Durna are part of the mainland. The bare-rock face is outside the island survey.
  const raised=new Set([554575737,554575740])
  const expected=survey.filter(s=>s.type==='rock'&&!raised.has(s.id)).map(s=>s.id)
  const ids=new Set<number>()
  for(const rock of w.formations){
    if(!rock.formation)continue
    ids.add(rock.formation)
    assert.ok(!w.wet(rock.x,rock.z)&&w.wall(rock.x,rock.z,.32))
  }
  assert.deepEqual(ids,new Set(expected))
})

test('the carved stone has finite vertices at both poles for frustum culling',async()=>{
  const {carvedStone}=await import('../src/stoneFigure.ts')
  const g=carvedStone()
  assert.ok(g.getAttribute('position').array.every(Number.isFinite))
  g.computeBoundingSphere()
  assert.ok(Number.isFinite(g.boundingSphere?.radius))
})

test('Sich Gates forms a dry cleft between the two cliff shoulders facing the dam',()=>{
  const water=city.river!.levels[0]
  for(const [x,z] of [[-2924,-1388],[-2932,-1384],[-2940,-1380]]){
    const floor=w.height(x,z)
    assert.ok(!w.wet(x,z)&&floor>water)
    for(const side of [-1,1]){
      const rim=w.height(x,z+side*8)
      assert.ok(rim-floor>6,`missing wall at ${x},${z} on side ${side}`)
      // Interior of the terrain triangle, including the unweighted DEM.
      const a=w.height(x,z+4*side),b=w.height(x+4*side,z)
      assert.ok(Math.abs(w.height(x+side,z+side)-(.5*floor+.25*a+.25*b))<1e-6)
    }
  }
  assert.equal(w.height(-2912,-1392),water)
  assert.ok(new Player(w).free(-2975,-1412,false))
})

test('Old Dnipro reaches the western coves beyond the former survey boundary',()=>{
  for(const [x,z] of [[-4392,332],[-4248,-448],[-4280,1232]]){
    assert.ok(w.wet(x,z))
    assert.equal(w.height(x,z),14.5,`exposed river bed at ${x},${z}`)
  }
})

test('Sovutyna descends through a wooded hollow between the Sich and the mast ridge',()=>{
  for(const [x,z] of [[-2500,-480],[-2440,-504],[-2400,-516]]){
    const y=w.height(x,z)
    assert.ok(y>14.5&&y<30)
    for(const side of [-1,1])assert.ok(w.height(x,z+side*44)>y+(x===-2400&&side<0?1:3))
  }
  assert.ok(w.height(-2356,-380)-w.height(-2340,-380)>7)
})

test('island sand and wooded approaches retain crown evidence without planting open city beaches',async()=>{
  const {islandTrail}=await import('../src/khortytsia/trails.ts')
  const {decodeCrowns}=await import('../src/treeSurvey.ts')
  const beaches=w.city.areas.filter(a=>a.type==='sand'&&a.woodedShore)
  assert.equal(beaches.length,24)
  assert.ok(!beaches.some(a=>a.p[0][0]===-1255.49))
  const trails=new Set(city.roads.filter(islandTrail).map(r=>r.id))
  assert.equal(trails.size,339)
  for(const id of [110382865,277893767,154917772])assert.ok(trails.has(id))
  const extra=JSON.parse(readFileSync('data/islandTrees.json','utf8')) as number[][]
  const packed=new Set<string>()
  for(const [i,j,page] of city.trees!.pages)for(const [x,z] of decodeCrowns(i,j,page))packed.add(x+','+z)
  for(const [x,z,h,d] of extra){
    assert.ok(packed.has((x+.25)+','+(z+.25))&&h>=6&&h<=31&&d>=3&&d<=10)
    assert.ok(!w.wet(x,z))
  }
  for(const [u,v] of [[-2440,-504],[-3800,2160],[-4200,-430],[-2580,-600]]){
    assert.ok(extra.some(([x,z])=>Math.hypot(x-u,z-v)<80),`no canopy at ${u},${v}`)
  }
})

test('sand gives way to a wooded terrace below the Turplyazh cliff',async()=>{
  const {inArea}=await import('../src/geography.ts')
  const sand=w.city.areas.filter(a=>a.woodedShore)
  const sandy=(x:number,z:number)=>sand.some(a=>inArea(x,z,a))
  assert.ok(sandy(-3815,2153))
  assert.ok(!sandy(-3804,2142),'grass and shade behind the strand')
  assert.ok(w.height(-3804,2142)<17)
  assert.ok(w.height(-3784,2122)>w.height(-3804,2142)+6)
})

test('the eastern ledges leave the existing drilled stone isolated',async()=>{
  const {lighthouse}=await import('../src/khortytsia/plans/belvederes.ts')
  const [a,b]=lighthouse.p
  assert.ok(!w.formations.some(s=>Math.hypot(s.x-a,s.z-b)<15))
  const shelves=[...w.cells.values()].flatMap(c=>c.rocks??[]).filter(s=>w.wet(s.x,s.z))
  assert.ok(shelves.some(s=>s.r>1&&Math.hypot(s.x+2380,s.z+523)<50))
  assert.ok(shelves.every(s=>Math.hypot(s.x-a,s.z-b)>7))
  assert.ok(shelves.every(s=>s.height<=.44&&!w.pierAt(s.x,s.z)))
})

test('long beach chords have one irregular edge shared by water and sand',()=>{
  const onRim=([x,z]:Point)=>x> -3859&&x< -3810&&Math.abs(z-2118.84-(x+3859.25)*43.03/49.55)<2.2
  const water=w.city.areas.filter(a=>a.type==='water').flatMap(a=>[a.p,...a.holes??[]]).flat().filter(onRim)
  const sand=w.city.areas.filter(a=>a.woodedShore).flatMap(a=>a.p).filter(onRim)
  assert.ok(water.length>=10)
  for(const [x,z] of water){
    assert.ok(sand.some(([u,v])=>Math.hypot(x-u,z-v)<.18))
    assert.equal(w.height(x,z),14.5)
  }
})

test('Sovutyna has a steep southern shoulder below the masts and an open north slope',()=>{
  for(const [x,z] of [[-2500,-480],[-2476,-490],[-2440,-504]]){
    const floor=w.height(x,z)
    const north=w.height(x,z-24)-floor,south=w.height(x,z+24)-floor
    assert.ok(north>1&&south>north*1.6,`at ${x}: north ${north}, south ${south}`)
    assert.ok(Math.abs(w.height(x,z+4)-floor)<.3)
  }
})

test('the terrain along every unpaved island path stays within walking slope',async()=>{
  const {islandTrail}=await import('../src/khortytsia/trails.ts')
  const steep=new Set<number>()
  for(const road of city.roads.filter(islandTrail)){
    for(let i=1;i<road.p.length;i++){
      const [x,z]=road.p[i-1],[u,v]=road.p[i]
      const d=Math.hypot(u-x,v-z),n=Math.ceil(d/.6)
      let y=w.height(x,z)
      for(let j=1;j<=n;j++){
        const h=w.height(x+(u-x)*j/n,z+(v-z)*j/n)
        if(Math.abs(h-y)>1.69*d/n)steep.add(road.id)
        y=h
      }
    }
  }
  assert.deepEqual([...steep],[])
})

test('mapped traverses at Naumova and the campsite sit on a continuous low bench',()=>{
  for(const [x,z,limit] of [[-4284,312,32],[-4304,317,26],[-4330,332,19],
    [-3792,2140,17],[-3796,2136,17],[-3572,2380,17]]){
    const y=w.height(x,z)
    assert.ok(y>=14.5&&y<limit,`ground at ${x},${z} is ${y}`)
  }
})

test('stone follows the Sovutyna wall, leaving the grassy ridge and sandy Turplyazh open',()=>{
  const stone=(x:number,z:number)=>{
    const c=w.near(x,z)
    return c.stone?.[(z-128*c.j)/4*33+(x-128*c.i)/4]??0
  }
  for(const [x,z] of [[-2476,-424],[-2384,-412],[-3576,2384],[-3800,2140]]){
    assert.ok(stone(x,z)<90,`too much stone at ${x},${z}`)
  }
  assert.ok(stone(-2352,-376)>150)
  assert.ok(stone(-2328,-400)>150)
})

test('broken reef below the Sich has gaps and a range of joint directions',()=>{
  const rocks=[...w.cells.values()].flatMap(c=>c.rocks??[])
    .filter(s=>w.wet(s.x,s.z)&&s.z> -660&&s.z< -475&&s.x> -2420&&s.x< -2300)
  assert.ok(rocks.length>5)
  assert.ok(new Set(rocks.map(r=>Math.floor(r.angle*3))).size>=5)
  assert.ok(rocks.every(r=>r.r<1.45&&r.height<=.44))
})

test('granite at the mouth of Sovutyna includes both submerged ledges and upright broken pieces',()=>{
  const rocks=[...w.cells.values()].flatMap(c=>c.rocks??[])
    .filter(s=>w.wet(s.x,s.z)&&s.z> -660&&s.z< -475&&s.x> -2420&&s.x< -2300)
  assert.ok(rocks.some(s=>s.height/s.r>.64),'missing steep fragments')
  assert.ok(rocks.some(s=>s.height/s.r<.24),'missing low shelves')
  assert.ok(rocks.every(s=>s.height<=.44&&s.height>0))
})

test('offshore granite has low shelves and opposing joint faces within the same outcrop',()=>{
  const groups=new Map<number,typeof w.formations>()
  for(const rock of w.formations){
    if(!rock.formation)continue
    assert.ok(rock.height>.44&&rock.height<=rock.r*1.95,'avoid submerged blockers and narrow spires')
    if(!groups.has(rock.formation))groups.set(rock.formation,[])
    groups.get(rock.formation)!.push(rock)
  }
  for(const [id,rocks] of groups){
    if(rocks.length<15)continue
    assert.ok(rocks.some(a=>rocks.some(b=>Math.cos(a.angle-b.angle)<-.6)),String(id))
  }
})

test('granite facets stay above the horizon skirt within the former 80 triangles per rock',async()=>{
  const {graniteRidge}=await import('../src/graniteRidge.ts')
  const rocks=w.formations.filter(a=>a.formation)
  const g=graniteRidge(rocks)
  const p=g.getAttribute('position')
  assert.ok(p.count>0&&p.count<=rocks.length*80*3)
  assert.equal(g.getAttribute('color').count,p.count)
  assert.ok(p.array.every(Number.isFinite))
  for(let i=0;i<p.count;i++)assert.ok(p.getY(i)>=14.47)
  g.computeBoundingSphere()
  assert.ok(Number.isFinite(g.boundingSphere?.radius))
  g.dispose()
})

test('the Lazni shelf breaks the long straight water chord without moving its endpoints',()=>{
  const a:Point=[-3407.33,-1272.74],b:Point=[-3457.39,-1242.23]
  const ring=w.city.areas.filter(s=>s.type==='water').flatMap(s=>[s.p,...s.holes??[]])
    .find(p=>p.some(([x,z])=>x===a[0]&&z===a[1]))!
  const index=([u,v]:Point)=>ring.findIndex(([x,z])=>x===u&&z===v)
  const shelf=ring.slice(index(a)+1,index(b))
  assert.ok(shelf.length>=30)
  const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz)
  const offsets=shelf.map(([x,z])=>((z-a[1])*dx-(x-a[0])*dz)/length)
  assert.ok(Math.max(...offsets)-Math.min(...offsets)>.7)
  for(const [x,z] of shelf){
    assert.ok(w.wet(x-.18,z-.30))
    assert.ok(!w.wet(x+.18,z+.30))
    assert.equal(w.height(x,z),14.5)
  }
})

test('every new rock shelf is on the flat pool and dry on exactly one side',()=>{
  const shelves=w.city.rockShelves!
  assert.ok(shelves.length>0)
  for(const p of shelves){
    const [x,z]=p[0],[u,v]=p.at(-1)!
    const d=Math.hypot(x-u,z-v),nx=(z-v)/d,nz=(u-x)/d
    for(const [a,b] of p.slice(1,-1)){
      assert.ok(w.near(a,b).rockShelves?.includes(p))
      assert.ok(Math.abs((a-x)*nx+(b-z)*nz)<1.6)
      assert.ok(Math.abs(w.height(a,b)-14.5)<.01&&!w.pierAt(a,b))
      assert.notEqual(w.wet(a+.12*nx,b+.12*nz),w.wet(a-.12*nx,b-.12*nz))
    }
  }
})

test('the compressed river survey carries all and only rock outlines in source order',()=>{
  const survey=JSON.parse(readFileSync(new URL('../data/outcrops.json',import.meta.url),'utf8')) as {id:number;type:string;p:Point[]}[]
  assert.deepEqual(city.river?.rocks,survey.filter(r=>r.type==='rock').map(({id,p})=>({id,p})))
})

test('Dubovyi rises toward its north end, with dry breaks in the low southern shelves',()=>{
  const slabs=w.formations.filter(a=>a.formation===154912347)
  const north=slabs.filter(a=>a.z< -1400)
  const south=slabs.filter(a=>a.z> -1340)
  assert.ok(north.filter(a=>a.y+a.height>21).length>=8)
  assert.ok(south.length>=5&&south.every(a=>a.y+a.height<17.5))
  for(const a of slabs){
    assert.ok(a.y<=14.51&&a.y+a.height>w.height(a.x,a.z)+.44)
    assert.ok(!w.pierAt(a.x,a.z))
  }
  for(let d=0;d<=60;d+=.125){
    const x=-2230+d,z=-1320-d
    assert.ok(!w.wet(x,z)&&!w.wall(x,z,.32),'open southern incline at '+[x,z])
  }
})

function lazniShelves(){
  return w.city.rockShelves!.filter(([[x,z]])=>x>=-3484&&x<=-3400&&z< -1200)
}

test('Lazni has solid broken steps between the high face and the low water lip',()=>{
  const reach=lazniShelves()
  assert.equal(reach.length,3)
  for(const arc of reach){
    const stones=new Set(arc.flatMap(([x,z])=>w.near(x,z).rocks??[]))
    const steps=[...stones].filter(s=>s.toe&&arc.some(([x,z])=>Math.hypot(x-s.x,z-s.z)<5))
    assert.ok(steps.some(s=>s.height>1.6),'missing upper blocks at '+arc[0])
    assert.ok(steps.some(s=>s.height<1.2),'missing treads at '+arc[0])
    for(const s of steps){
      assert.ok(!w.wet(s.x,s.z)&&!w.pierAt(s.x,s.z))
      assert.ok(w.near(s.x,s.z).boulders?.includes(s))
      assert.ok(w.wall(s.x,s.z,.25))
      assert.ok(s.y<=w.height(s.x,s.z)&&s.y+s.height>w.height(s.x,s.z)+.4)
      assert.ok(arc.every(([x,z])=>Math.hypot(s.x-x,s.z-z)>.76*s.r+.55))
    }
  }
})

test('a walker can round the loose boulder and stay on dry granite at Lazni',()=>{
  const walker=new Player(w)
  walker.y=14.5
  const arcs=lazniShelves()
  for(const p of arcs){
    const [x,z]=p[0],[u,v]=p.at(-1)!
    const yaw=Math.atan2(v-z,x-u)
    for(let i=1;i<p.length;i++){
      const [a,b]=p[i-1],[c,d]=p[i]
      for(let k=0;k<12;k++){
        const east=a+(c-a)*k/12,north=b+(d-b)*k/12
        // Step inland around the existing loose stone at the bend.
        const offset=.28+Math.max(0,2.6-.65*Math.abs(east+3450.18))
        const px=east+offset*Math.sin(yaw),pz=north+offset*Math.cos(yaw)
        assert.ok(walker.free(px,pz,false),`dry route blocked at ${px}, ${pz}`)
      }
    }
  }
})

test('Sovutyna short ridges straddle the water and retain gaps at both detail levels',()=>{
  const cells=[...w.cells.values()].filter(c=>c.rocks&&c.stone)
  const collect=(lod:number)=>cells.flatMap(c=>{
    const stones=coveStones(w,c,lod)
    for(const s of stones)assert.ok(w.near(s.x,s.z)===c)
    return stones
  })
  const near=collect(0),far=collect(1)
  assert.deepEqual(far,near.filter(s=>s.major))
  assert.ok(far.length>50&&near.length<440)
  assert.equal(new Set(near.map(s=>s.x+','+s.z)).size,near.length)
  for(const s of near){
    assert.ok(s.height<=.44&&w.height(s.x,s.z)<14.88)
    assert.ok(!w.pierAt(s.x,s.z))
    assert.ok(s.z> -655&&s.z< -512&&s.x> -2400&&s.x< -2360)
  }
  const rows=new Set(far.map(s=>s.row))
  assert.equal(rows.size,22)
  for(const row of rows){
    const fan=far.filter(s=>s.row===row)
    assert.ok(fan.some(s=>w.wet(s.x,s.z))&&fan.some(s=>!w.wet(s.x,s.z)),String(row))
  }
  const along=far.map(s=>s.z).sort((a,b)=>a-b)
  assert.ok(along.filter((z,i)=>z-along[i-1]>3).length>=3)
  assert.equal(collect(2).length,0)
})

test('the floor of Sich Gates can be walked from the rim to the pool and back',()=>{
  for(const direction of [1,-1]){
    const walker=new Player(w)
    walker.x=direction>0?-2945:-2918
    walker.z=-1392+(-2916-walker.x)*.5
    walker.y=w.ground(walker.x,walker.z)
    walker.yaw=Math.atan2(direction,.5*direction)
    const end=direction>0?-2918:-2945
    for(let i=0;i<1250&&(end-walker.x)*direction>0;i++){
      walker.tick(.02,1,0,false,false,false)
      assert.ok(!w.wet(walker.x,walker.z))
      assert.ok(Math.abs(walker.z+1392+(2916+walker.x)*.5)<.5,'forced onto a flank')
    }
    assert.ok(Math.abs(walker.x-end)<.08,`stuck at ${walker.x}, ${walker.z}`)
  }
})

test('opposing granite ribs rise from the sides of the cleft, not its bed',()=>{
  const walls=[...w.cells.values()].flatMap(c=>c.rocks??[]).filter(s=>s.gateBase!==undefined)
  for(const side of [-1,1]){
    const flank=walls.filter(s=>side*(s.z+1392+.5*(s.x+2916))>0)
    assert.ok(flank.length>=5)
    for(const s of flank){
      assert.ok(Math.cos(s.angle)*side>.7)
      assert.ok(s.gateBase!<s.y&&s.y+s.height-s.gateBase!>4)
      assert.ok(w.near(s.x,s.z).boulders?.includes(s))
    }
  }
})

test('Sovutyna quarry ribs connect the steep bank to the rim without blocking the two descents',()=>{
  const ribs=[...w.cells.values()].flatMap(c=>c.rocks??[]).filter(s=>s.quarryBase!==undefined)
  assert.ok(ribs.length>=14)
  for(const s of ribs){
    const {x,z,r,y,height}=s
    const {edge,d}=w.street(x,z)
    assert.ok(!w.wet(x,z)&&(!edge||d>edge.r.w/2+r+1))
    assert.ok(s.quarryBase!<w.height(x+1.6,z)&&y+height>w.height(x-1,z))
    assert.ok(y+height<w.height(x-7,z)+1)
    assert.ok(w.near(x,z).boulders?.includes(s))
  }
  for(const z of [-455,-451,-446,-441,-436,-431,-427,-423,-418,-413,-409,-404,-399,-394,-390,-368,-361,-355]){
    assert.ok(ribs.some(s=>Math.abs(s.z-z)<s.r+1),'gap at '+z)
  }
})

test('a walker can follow the dry shelf below the quarry across the tile seam both ways',()=>{
  for(const dir of [1,-1]){
    const walker=new Player(w)
    walker.x=-2338
    walker.z=dir>0?-404:-375
    walker.y=w.ground(walker.x,walker.z)
    walker.yaw=dir>0?Math.PI:0
    const end=dir>0?-375:-404
    for(let i=0;i<960&&(end-walker.z)*dir>0;i++){
      walker.tick(.02,1,0,false,false,false)
      assert.ok(!w.wet(walker.x,walker.z)&&walker.free(walker.x,walker.z,false))
    }
    assert.ok(Math.abs(walker.z-end)<.09)
  }
})

test('paths cross the former north edge of the river tiles without a step',()=>{
  for(const [x,id] of [[-976.26,227956287],[1442.44,961659214]]){
    assert.ok(city.roads.some(r=>r.id===id))
    for(let i=-40;i<40;i++){
      const z=-5632+i*.1
      assert.ok(Math.abs(w.height(x,z)-w.height(x,z+.1))<.3,String(id))
    }
  }
})

test('raised granite stays off the carriageway at the bend on Sadovodiv-Khortytsia',()=>{
  const road=city.roads.find(r=>r.id===940077679)!
  // Both spans beside the outcrop, including the seam at z=1920.
  // Three lane samples alone missed the pointed lip at the uphill kerb.
  for(const i of [1,2]){
    const [x,z]=road.p[i],[a,b]=road.p[i+1]
    const length=Math.hypot(a-x,b-z),u=(a-x)/length,v=(b-z)/length
    const height=(s:number,t:number)=>w.height(x+s*u-t*v,z+s*v+t*u)
    for(let s=0;s<length;s+=.1){
      for(const t of [-.48,-.25,0,.25,.48].map(k=>k*road.w)){
        const grade=Math.abs(height(s+.2,t)-height(s,t))/.2
        const camber=Math.abs(height(s,t+.6)-height(s,t-.6))/1.2
        assert.ok(grade<.3&&camber<.3,`span ${i} at ${s},${t}: ${grade}, ${camber}`)
      }
    }
  }
})
