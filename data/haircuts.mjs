// Offline only. Run from apps/zp with the original CC0 system pack and hm08
// base.obj. Keep the game independent of the upstream mirrors and tools.
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {MeshoptSimplifier} from 'three/addons/libs/meshopt_simplifier.module.js'

const [archive,base]=process.argv.slice(2)
function verify(file,sha){
  const data=readFileSync(file)
  if(createHash('sha256').update(data).digest('hex')!==sha)throw Error('Unexpected source '+file)
  return data
}
verify(archive,'b542127a8e25547c7c29c19f2d1d2adb9a664c80396ecd694095dbc8028a0107')
const source=verify(base,'8e761e6624b8f54536409135d1636da63b32486a90d4897f84e121d144f6fb4c')
const rows=text=>text.toString().split(/\r?\n/).map(line=>line.trim().split(/\s+/))
const vertices=rows(source).filter(r=>r[0]==='v').map(r=>r.slice(1).map(Number))
await MeshoptSimplifier.ready
function cut(name){
  const file=ext=>execFileSync('unzip',['-p',archive,'hair/'+name+'/'+name+ext],{maxBuffer:16<<20})
  const proxy=rows(file('.mhclo'))
  const obj=rows(file('.obj'))
  // The files have different rest poses. Evaluate each anchor triplet
  // against hm08, then use the head fit measured at Sam's matching UVs.
  const scale=['x','y','z'].map((axis,i)=>{
    const [,a,b,d]=proxy.find(r=>r[0]===axis+'_scale')
    return Math.abs(vertices[a][i]-vertices[b][i])/Number(d)
  })
  const anchors=proxy.filter(r=>r.length===9&&/^\d+$/.test(r[0])).map(r=>{
    const [a,b,c,u,v,w,...delta]=r.map(Number)
    const [x,y,z]=scale.map((k,i)=>vertices[a][i]*u+vertices[b][i]*v+vertices[c][i]*w+delta[i]*k)
    return [x*.1037,y*.1131+z*.0001+.8319,z*.1092+y*.0027-.0276]
  })
  if(anchors.length!==obj.filter(r=>r[0]==='v').length)throw Error('Incomplete bindings '+name)
  const uv=obj.filter(r=>r[0]==='vt').map(r=>r.slice(1,3).map(Number))
  const keys=new Map(),xyz=[],coords=[],tri=[]
  function weld(key){
    if(!keys.has(key)){
      const [vi,ti]=key.split('/').map(Number)
      const [x,y,z]=anchors[vi-1]
      // Keep the tail clear of the shoulder and pack on a head turn.
      const tail=name==='ponytail01'?Math.max(0,1.556-y):0
      // Sam's occiput protrudes through the hm08 hairline by up to 6 mm.
      // Keep the fringe clear of the eyes without lifting the entire crown.
      const ramp=(v,a,b)=>Math.min(1,Math.max(0,(v-a)/(b-a)))
      const back=ramp(z,.005,-.042)*ramp(y,1.56,1.633)*ramp(y,1.774,1.716)
      const clearance=name==='short04'?.011:name==='ponytail01'?.009:name==='short03'?.006:0
      const fringe=ramp(z,.096,.135)*ramp(y,1.761,1.673)
      const lift=name==='short03'?.038:name==='bob02'?.061:0
      xyz.push(x,y+tail*.56+lift*fringe,z-tail*.085-back*clearance)
      coords.push(...uv[ti-1])
      keys.set(key,keys.size)
    }
    return keys.get(key)
  }
  for(const [op,...args] of obj){
    if(op!=='f')continue
    const face=args.map(weld)
    for(let k=2;k<face.length;k++)tri.push(face[0],face[k-1],face[k])
  }
  const [far]=MeshoptSimplifier.simplify(new Uint32Array(tri),new Float32Array(xyz),3,360*3,.075,['Permissive'])
  const tex=execFileSync('cwebp',['-quiet','-q','85','-resize','512','512','-o','-','--','-'],{input:file('_diffuse.png')})
  writeFileSync('assets/'+name+'.webp',tex)
  console.log(name,keys.size,tri.length/3,far.length/3,tex.length)
  return {name,position:xyz.map(v=>Math.round(v*10000)),uv:coords.map(v=>Math.round(v*10000)),tri,far:Array.from(far)}
}
writeFileSync('data/haircuts.json',JSON.stringify(['short04','short03','bob02','ponytail01'].map(cut))+'\n')
