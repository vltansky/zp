import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {laneIntervals,paintLanes} from '../src/laneMarkings.ts'
import type {Cell,Edge} from '../src/geography.ts'
import type {Point,Road} from '../src/types.ts'

const road=(id:number,p:Point[],w=8,extra:Partial<Road>={}):Road=>({id,p,w,type:'primary',...extra})
function edges(...roads:Road[]):Edge[]{
  return roads.flatMap(r=>r.p.slice(1).map((b,i)=>{
    const a=r.p[i],len=Math.hypot(b[0]-a[0],b[1]-a[1])
    return {a,b,r,start:0,len,total:len}
  }))
}
const cell=(roads:Road[],roadEdges:Edge[])=>({
  roads,edges:roadEdges,i:0,j:0,crossings:[],casters:[],water:[],walks:[],parked:[],details:[],covers:[],solids:[],buildings:[],walls:[],areas:[],items:[]
}) as Cell
function canvas(){
  const offsets:number[]=[],paths:Point[][]=[]
  let path:Point[]=[]
  const g={
    beginPath(){path=[]},moveTo(x:number,y:number){path.push([x,y])},lineTo(x:number,y:number){path.push([x,y])},
    stroke(){paths.push(path)},setLineDash(){},lineDashOffset:0,lineCap:'butt',strokeStyle:'',lineWidth:0
  } as unknown as CanvasRenderingContext2D
  Object.defineProperty(g,'lineDashOffset',{get(){return offsets.at(-1)??0},set(value:number){offsets.push(value)}})
  return {g,offsets,paths}
}

test('lane dividers stop at transverse roads but continue across mapped through roads',()=>{
  const main=road(1,[[-50,0],[50,0]]),cross=road(2,[[0,-30],[0,30]],10)
  const intervals=laneIntervals(main,edges(main,cross))
  assert.equal(intervals.length,1)
  assert.ok(intervals[0][0]<50&&intervals[0][1]>50)
  assert.equal(laneIntervals(main,edges(main,road(3,[[0,-30],[0,30]],10,{bridge:true}))).length,0)
  assert.equal(laneIntervals(main,edges(main,road(4,[[-20,1],[20,1]],8))).length,0)
})

test('service drives and pedestrian paths do not cut a through road',()=>{
  const main=road(1,[[-30,0],[30,0]])
  assert.equal(laneIntervals(main,edges(main,road(2,[[0,-20],[0,20]],5,{type:'service'}))).length,0)
  assert.equal(laneIntervals(main,edges(main,road(3,[[0,-20],[0,20]],5,{type:'footway'}))).length,0)
})

test('dash phase follows road distance after an intersection gap and across bends',()=>{
  const main=road(1,[[-40,0],[0,0],[40,20]],8,{lanes:2})
  const cross=road(2,[[0,-20],[0,20]],8)
  const {g,offsets,paths}=canvas()
  paintLanes(g,cell([main,cross],edges(main,cross)))
  assert.ok(paths.length>=2)
  assert.ok(Math.abs(offsets[1])<1e-9)
  // Canvas advances a positive offset into the dash cycle. Use the
  // longer cut on the far side of the bend for the restart distance.
  assert.ok(Math.abs(offsets[2]-(40+6*Math.hypot(40,20)/40)%9)<1e-6)
  assert.ok(paths.every(path=>path.length>=2))
})

test('loose mapped surfaces receive no lane paint',()=>{
  const dirt=road(1,[[-20,0],[20,0]],8,{surface:'dirt'})
  const {g,paths}=canvas()
  paintLanes(g,cell([dirt],edges(dirt)))
  assert.equal(paths.length,0)
})

test('narrow residential streets omit guessed paint but retain explicit two-lane markings',()=>{
  const street=road(7,[[0,0],[80,0]],5.8,{type:'residential'})
  const {g,paths}=canvas()
  paintLanes(g,cell([street],edges(street)))
  assert.equal(paths.length,0)
  paintLanes(g,cell([{...street,lanes:2}],edges(street)))
  assert.equal(paths.length,1)
})

test('the Sobornyi climb has two bus marks on the right and rejoins the dashed divider',()=>{
  const roads:Road[]=JSON.parse(readFileSync('data/city.json','utf8')).roads
  const approach=roads.find(r=>r.id===163288101)!
  const {g,paths}=canvas()
  const patterns:number[][]=[]
  Object.assign(g,{translate(){},rotate(){},save(){},restore(){},setLineDash(d:number[]){patterns.push(d)}})
  paintLanes(g,cell([approach],edges(approach)),0)
  assert.ok(patterns.some(d=>d.join()==='1,1'))
  assert.equal(paths.filter(p=>p.length===5).length,2)
  const [a,b]=approach.p
  const len=Math.hypot(b[0]-a[0],b[1]-a[1])
  const [u,v]=paths[1].at(-1)!
  const [x,z]=paths[4][0]
  assert.ok(Math.hypot(x-a[0]-((b[0]-a[0])*u-(b[1]-a[1])*v)/len,
    z-a[1]-((b[1]-a[1])*u+(b[0]-a[0])*v)/len)<1e-6)
  assert.ok(v>0&&v<approach.w/2)
  paths.length=0
  paintLanes(g,cell([{...approach,id:1}],[]),0)
  assert.equal(paths.length,2)
})

test('outer and inner dashes resume at their own travelled distance',()=>{
  const main=road(1,[[0,0],[90,0],[90,60]],12,{lanes:3})
  const cross=road(2,[[65,30],[110,30]],8)
  const {g,offsets,paths}=canvas()
  paintLanes(g,cell([main],edges(main,cross)))
  assert.equal(paths.length,4)
  for(const [i,k] of [-2,2].entries()){
    const phase=(90+k+(60+k)*36/60)%9
    assert.ok(Math.abs(offsets[i*4+2]-phase)<1e-8)
  }
})
