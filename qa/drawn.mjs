// Says in seconds, without a picture, what the game puts round a point and what it leaves out.
//   node qa/drawn.mjs 3.24,-155.14 [--r 15] [--save before.json]
//   node qa/drawn.mjs 3.24,-155.14 --against before.json     what appeared and what disappeared since
// Covers street things (benches, lamps, trees, signs, stalls, fences) and the floors of houses. Facades need a picture.
import {readFileSync,writeFileSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {loadHeadless} from './headlessDom.mjs'

const {positionals:[at],values}=parseArgs({allowPositionals:true,args:process.argv.slice(2).map(a=>/^-\d/.test(a)?' '+a:a),
  options:{r:{type:'string',default:'15'},save:{type:'string'},against:{type:'string'}}})
const point=(at??'').split(',').map(Number),r=Number(values.r)
if(point.length!==2||!point.every(Number.isFinite)||!(r>0&&r<=60)){console.error('Use: node qa/drawn.mjs x,z [--r metres, at most 60] [--save file | --against file]');process.exit(2)}
const {drawnNear,changes}=await loadHeadless(()=>import('./drawnNear.ts'))
const found=drawnNear(JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8')),point,r)
const show=p=>`  ${p.kind} at ${p.x.toFixed(2)},${p.z.toFixed(2)}${p.why?': '+p.why:''}`
const list=(title,rows)=>console.log(title+(rows.length?'\n'+rows.map(show).join('\n'):' nothing'))
if(values.against){
  const {added,gone}=changes(JSON.parse(readFileSync(values.against,'utf8')).props,found.props)
  list('Appeared:',added);list('Disappeared:',gone)
}else list('The game draws:',found.props)
if(found.missing.length)list('In the data, but NOT drawn:',found.missing)
for(const b of found.buildings)console.log(`Building ${b.id}${b.number?' No. '+b.number:''}${b.name?' '+b.name:''}: ${b.levels} floors`)
if(values.save)writeFileSync(values.save,JSON.stringify(found))
