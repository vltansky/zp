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
const rawArgs=process.argv.slice(2)
const withBuild=rawArgs.includes('--build')
const specArgs=rawArgs.filter(a=>a!=='--build')
// Run static checks (and optional Vite+standalone build) concurrently before affected specs.
const tasks=[
  quiet('typecheck','node_modules/typescript/bin/tsc',['--noEmit']),
  quiet('lint','node_modules/knip/bin/knip.js'),
]
if(withBuild)tasks.push(quiet('vite','node_modules/vite/bin/vite.js',['build']).then(ok=>ok?quiet('standalone','build.mjs'):false))
const good=await Promise.all(tasks)
if(good.includes(false))process.exit(1)
const code=await new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,['qa/specs.mjs','--affected',...specArgs],{stdio:'inherit'})
  child.on('error',reject);child.on('close',resolve)
})
console.log(`${code?'FAIL':'ok  '} check ${seconds(started)}`)
process.exit(code??1)
