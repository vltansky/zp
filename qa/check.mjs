// The loop while editing: types, unused code and affected specs, quiet unless
// something fails. Arguments go to qa/specs.mjs, for example --fresh or a base.
import {spawn} from 'node:child_process'

const started=Date.now(),seconds=since=>((Date.now()-since)/1000).toFixed(1)+' s'
function quiet(name,file,args=[]){
  const since=Date.now(),out=[]
  return new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,[file,...args],{stdio:['ignore','pipe','pipe']})
    child.stdout.on('data',d=>out.push(d));child.stderr.on('data',d=>out.push(d))
    child.on('error',reject)
    child.on('close',code=>{
      console.log(`${code?'FAIL':'ok  '} ${name} ${seconds(since)}`)
      if(code)console.log(Buffer.concat(out).toString().trimEnd().slice(0,8000))
      resolve(code===0)
    })
  })
}
// Both start at once. The specs wait: their timed audit needs a free processor.
const good=await Promise.all([
  quiet('typecheck','node_modules/typescript/bin/tsc',['--noEmit']),
  quiet('lint','node_modules/knip/bin/knip.js'),
])
if(good.includes(false))process.exit(1)
const code=await new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,['qa/specs.mjs','--affected',...process.argv.slice(2)],{stdio:'inherit'})
  child.on('error',reject);child.on('close',resolve)
})
console.log(`${code?'FAIL':'ok  '} check ${seconds(started)}`)
process.exit(code??1)
