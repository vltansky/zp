import assert from 'node:assert/strict'

// Upper additions keep the original collision footprint and ground floor.
// A balcony layout owns all upper columns on its edge so stock bays cannot
// intersect the measured rhythm. All edges follow the clockwise facade.
export function geometry({b,model,levels,name,keys,span}){
  const {sections,balconies}=model
  assert(Number.isInteger(levels)&&levels>=1&&levels<40,'provide the base storey count')
  if(sections.length){
    assert(b.p.length===4,'sections require a four-corner flat roof')
    const turns=b.p.map(([x,z],i)=>{
      const [u,v]=b.p[(i+1)%4],[a,c]=b.p[(i+2)%4]
      return Math.sign((u-x)*(c-z)-(v-z)*(a-x))
    })
    assert(turns[0]&&turns.every(t=>t===turns[0])&&b.roof==='flat','sections require a four-corner flat roof')
    let last=0
    for(const s of sections){
      keys(s,'start end extra rise')
      assert(Number.isFinite(s.start)&&s.start>=last&&Number.isFinite(s.end)&&s.end>s.start&&s.end<=1,'order the non-overlapping sections along ring[0] to ring[1]')
      assert(Number.isInteger(s.extra)&&s.extra>=1&&levels+s.extra<40&&Number.isFinite(s.rise)&&s.rise>=2.6&&s.rise<=5,'invalid raised storeys')
      last=s.end
    }
  }
  const edges=new Set()
  for(const layout of balconies){
    keys(layout,'edge columns stacks')
    const {edge,columns,stacks}=layout
    const {length}=span(b.p,edge,1,1)
    assert(levels>1&&Number.isInteger(columns)&&columns>0&&length/columns>=2.8&&length/columns<=6,'invalid balcony pitch')
    assert(!edges.has(edge)&&Array.isArray(stacks)&&stacks.length&&stacks.every(c=>Number.isInteger(c)&&c>=0&&c<columns)&&new Set(stacks).size===stacks.length,'invalid balcony layout')
    edges.add(edge)
  }
  const raised=sections.length?`
    const mix=(a:Point,c:Point,t:number):Point=>[a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t]
    for(const {start,end,extra,rise} of ${JSON.stringify(sections)}){
      const band=[mix(ring[0],ring[1],start),mix(ring[0],ring[1],end),mix(ring[3],ring[2],end),mix(ring[3],ring[2],start)]
      cap(b,band,top+extra*rise,roof)
      for(const [i,a] of band.entries()){
        const f=new Face(a,band[(i+1)%4],b),w=f.length
        f.panel(w/2,top,w,extra*rise,0,tint,b.stucco)
        const n=Math.floor(w/3)
        for(let j=0;j<extra;j++)for(let col=0;col<n;col++)
          f.pane((col+.5)*w/n,top+j*rise+.75,1.55,1.5,.04,(j+col)%6,0x7b878d)
      }
    }`:''
  const stacks=balconies.length?`
    const rise=(top-y-.66)/${levels}
    for(const {edge,columns,stacks} of layouts){
      const p=building.p,i=(edge+1)%p.length
      const f=ring===p?new Face(p[edge],p[i],b):new Face(p[i],p[edge],b)
      const pitch=f.length/columns
      for(let col=0;col<columns;col++)for(let j=1;j<${levels};j++){
        const x=(col+.5)*pitch,base=y+j*rise,seed=Math.abs(building.id)+col+j
        if(stacks.includes(col)&&lod<2)apartmentBalcony(f,x,base+.24,Math.min(3.04,pitch-.27),rise,seed,!lod,${levels<=3})
        else f.pane(x,base+.77,1.55,1.5,.04,(col+j)%6,0x7b878d)
      }
    }`:''
  const args=['b','building','ring','top',...sections.length?['cap','roof','tint']:[],...balconies.length?['lod','y']:[]]
  return `import {Face} from '../masonry.ts'
import type {Place} from './place.ts'
${sections.length?"import type {Point} from '../types.ts'\n":''}${balconies.length?"import {apartmentBalcony} from '../balcony.ts'\n\nconst layouts="+JSON.stringify(balconies)+"\n":''}
// docs/places/${name}.md
export const place:Place={name:'${name}',buildings:[[${b.id},{
${balconies.length?'  upperBay:edge=>layouts.some(layout=>layout.edge===edge),\n':''}  facade({${args.join(',')}}){
    if(building.p.length!==${b.p.length})return false${raised}${stacks}
    return false
  }
}]]}
`
}

export function geometryTest(way,{sections,balconies}){
  return `
test('surveyed wings and upper bays retain the shared ground floor at every LOD',async()=>{
  const {sample}=await importSource(\`
    import {buildingHooks} from './src/places/registry.ts'
    import {clockwise} from './src/storefronts.ts'
    import {batches} from './src/masonry.ts'
    import {buildingStyle} from './src/buildingStyle.ts'
    export function sample(building,lod){
      const hooks=buildingHooks.get(building.id),roofs=[]
      const s=buildingStyle(building),top=s.levels*s.rise+.66
      const replaced=hooks.facade({building,b:batches(),ring:clockwise(building.p),top,y:0,lod,
        tint:s.tint,roof:0x888888,cap:(_b,_p,h)=>roofs.push(h-top)})
      return {replaced,roofs,edges:building.p.map((_,i)=>!!hooks.upperBay?.(i,0))}
    }\`)
  const b=packedWorld.world.city.buildings.find(b=>b.id===${way})!
  for(const lod of [0,1,2]){
    const {replaced,roofs,edges}=sample(b,lod)
    assert.equal(replaced,false)
    assert.deepEqual(roofs.map((n:number)=>Math.round(n*100)),${JSON.stringify(sections.map(s=>Math.round(s.rise*s.extra*100)))})
    assert.deepEqual(edges,b.p.map((_,i)=>(${JSON.stringify(balconies.map(b=>b.edge))} as number[]).includes(i)))
  }
})
`
}
