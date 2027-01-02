import {execFileSync} from 'node:child_process'
import {existsSync,readFileSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {checkChange,isPhoto} from '../relay/playerChangeRules.js'

// Sends a player's finished change to the game, without a GitHub account. ChatGPT runs it from the repository root:
//   node tools/sendChange.mjs --code <code> --title "One line" --about about.txt
//   node tools/sendChange.mjs --code <code> --status
//   --base <commit>   where the code came from a ZIP and git knows only a local commit (docs/contribute-with-ai.md)
//   node tools/sendChange.mjs --code <code> --step researched --note "Found two photos"   tells us how it goes
const {values}=parseArgs({options:{code:{type:'string'},title:{type:'string'},about:{type:'string'},status:{type:'boolean'},step:{type:'string'},note:{type:'string'},base:{type:'string'},to:{type:'string'}}})
const url=(values.to??'https://zp-player-changes.vl-tansky.workers.dev')+(values.step?'/progress':'/change')
const stop=message=>{console.error(message);process.exit(1)}
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:1e8})
if(!/^[\da-f]{32}$/.test(values.code??''))stop('Pass --code with the 32-character code from the message.')

// Some cloud computers let only curl through their proxy.
async function post(body){
  const headers={authorization:'Bearer '+values.code,'content-type':'application/json'}
  try{
    const answer=await fetch(url,{method:body?'POST':'GET',headers,body,signal:AbortSignal.timeout(values.step?10000:60000)})
    return await answer.json()
  }catch{
    const args=['-sS','--max-time',values.step?'10':'60',...Object.entries(headers).flatMap(([k,v])=>['-H',k+': '+v]),...(body?['--data-binary','@-']:[]),url]
    return JSON.parse(execFileSync('curl',args,{input:body,encoding:'utf8'}))
  }
}

// Said where the agent looks next, so that it does not forget the last report.
const reflect='Before you finish, look back: what went wrong or slowly, and what one thing in our guide, tools or rules should change first? Send it with --step feedback --note "..." (English, up to 400 characters, nothing about the player).'
// A report is a courtesy: whatever happens to it, the work goes on.
if(values.step){
  const answer=await post(JSON.stringify({step:values.step,note:values.note})).catch(()=>({}))
  console.log(answer.ok?'Recorded.':'Not recorded'+(answer.error?': '+answer.error:'')+'. Carry on with the change.')
  if(values.step==='stuck')console.log('If you stop here: '+reflect)
  process.exit(0)
}
let body
if(!values.status){
  if(!values.about||!existsSync(values.about))stop('Pass --about with a text file: what changed, the source and what was not checked.')
  const base=git('merge-base','HEAD','origin/main').trim()
  // Committed or not, everything that differs from main. A new file that should stay here belongs outside the repository.
  const changed=git('diff','--name-only','--no-renames','-z',base).split('\0'),added=git('ls-files','--others','--exclude-standard','-z').split('\0')
  const files=[...new Set([...changed,...added])].filter(path=>path&&path!==values.about)
    .map(path=>({path,content:existsSync(path)?readFileSync(path,isPhoto(path)?'base64':'utf8'):''}))
  const {change,error}=checkChange({title:values.title,about:readFileSync(values.about,'utf8'),base:values.base??base,files})
  if(error)stop('Not sent. '+error)
  console.log('Sending:\n'+change.files.map(f=>'  '+f.path).join('\n'))
  body=JSON.stringify(change)
}
const answer=await post(body).catch(error=>stop('Not sent. Could not reach the game: '+error.message))
if(!answer.ok)stop('Not sent. '+(answer.error??'Try again later.'))
console.log(answer.message??JSON.stringify(answer))
if(!values.status)console.log(reflect)
