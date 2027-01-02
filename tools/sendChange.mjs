import {execFileSync} from 'node:child_process'
import {copyFileSync,existsSync,mkdtempSync,readdirSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {checkChange,checkUnfinished,isPhoto} from '../relay/playerChangeRules.js'

// Sends a player's finished change to the game, without a GitHub account. ChatGPT runs it from the repository root:
//   node tools/sendChange.mjs --code <code> --title "One line" --about about.txt
//   node tools/sendChange.mjs --code <code> --status
// Code from GitHub's ZIP has no git history: the archive itself then shows what changed. It is found beside the folder, or:
//   --zip <path>      where the archive is
//   --base <commit>   the archive is gone, and git has a local commit of the untouched code
//   node tools/sendChange.mjs --code <code> --step researched --note "Found two photos"   tells us how it goes
// The same command with the same code sends a correction. It replaces the change until it is in the game.
// With "stuck" and "feedback" the unfinished code goes too, unless the change was sent. It appears in the public issue of the player's note.
const {values}=parseArgs({options:{code:{type:'string'},title:{type:'string'},about:{type:'string'},status:{type:'boolean'},step:{type:'string'},note:{type:'string'},base:{type:'string'},zip:{type:'string'},to:{type:'string'}}})
const inbox=values.to??'https://zp-player-changes.vl-tansky.workers.dev',url=inbox+(values.step?'/progress':'/change')
const stop=message=>{console.error(message);process.exit(1)}
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:1e8})
// The commit in the code's own folder that the change started from, unless a player's agent made it (docs/contribute-with-ai.md).
function known(){
  try{
    const quiet=(...args)=>execFileSync('git',args,{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim(),base=quiet('merge-base','HEAD','origin/main')
    return values.base||quiet('show','-s','--format=%ae',base)!=='zp@localhost'?base:undefined
  }catch{/* No git here, or no history. */}
}
let first
function start(){
  if(first)return first
  first=values.zip?undefined:known()
  if(first)return first
  const zip=values.zip??['..','../..'].flatMap(dir=>readdirSync(dir).filter(f=>f.endsWith('.zip')).map(f=>join(dir,f))).find(commitOf)
  if(!zip)throw Error('Git does not know which code you started from. Pass the archive you unpacked with --zip <path>: the same unchanged ZIP from GitHub.')
  fromZip(zip)
  return first=git('rev-parse','HEAD').trim()
}
const commitOf=path=>/[\da-f]{40}$/.exec(readFileSync(path).subarray(-40).toString('latin1'))?.[0]
// GitHub's archive has no history, but it ends with the id of its commit. The untouched files become a git
// repository outside this folder, so the rest of the script compares with them as usual.
function fromZip(path){
  const commit=existsSync(path)&&commitOf(path)
  if(!commit)throw Error(path+' is not an unchanged ZIP from GitHub: it does not name its commit.')
  const folder=mkdtempSync(join(tmpdir(),'zp-zip-')),files=join(folder,'files'),repository=join(folder,'git')
  process.on('exit',()=>rmSync(folder,{recursive:true,force:true}))
  try{execFileSync('unzip',['-q',path,'-d',files])}
  catch{execFileSync('python3',['-m','zipfile','-e',path,files])}
  const clean={...process.env,GIT_DIR:repository,GIT_WORK_TREE:join(files,readdirSync(files)[0])}
  for(const args of [['init','-q'],['add','-A','-f'],['-c','user.name=zp','-c','user.email=zp@localhost','-c','commit.gpgsign=false','commit','-q','--no-verify','-m','base'],['read-tree','--empty'],['read-tree','HEAD']])execFileSync('git',args,{env:clean,stdio:['ignore','ignore','pipe']})
  Object.assign(process.env,{GIT_DIR:repository,GIT_WORK_TREE:process.cwd()})
  values.base=commit
}
if(!/^[\da-f]{32}$/.test(values.code??''))stop('Pass --code with the 32-character code from the message.')

// Some cloud computers let only curl through their proxy.
async function post(body,to=url){
  const headers={authorization:'Bearer '+values.code,'content-type':'application/json'}
  try{
    const answer=await fetch(to,{method:body?'POST':'GET',headers,body,signal:AbortSignal.timeout(values.step?10000:60000)})
    return await answer.json()
  }catch{
    const args=['-sS','--max-time',values.step?'10':'60',...Object.entries(headers).flatMap(([k,v])=>['-H',k+': '+v]),...(body?['--data-binary','@-']:[]),to]
    return JSON.parse(execFileSync('curl',args,{input:body,encoding:'utf8'}))
  }
}

// Everything that differs from main as one patch. A second index leaves the player's own git state alone.
function unfinished(){
  const base=start(),index=join(mkdtempSync(join(tmpdir(),'zp-')),'index'),own=git('rev-parse','--git-path','index').trim()
  if(existsSync(own))copyFileSync(own,index)
  const run=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:1e8,stdio:['ignore','pipe','ignore'],env:{...process.env,GIT_INDEX_FILE:index}})
  run('add','-A')
  const patch=run('diff','--cached','--no-color','--no-ext-diff','--no-renames',base)
  return patch&&{base:values.base??base,patch}
}
// Said where the agent looks next, so that it does not forget the last report.
const reflect='Before you finish, look back: what went wrong or slowly, why (if so) the change was not sent, and what one thing in the first message, our guide, tools or rules should change first? Send it with --step feedback --note "..." (English, up to 1500 characters, nothing about the player or their home).'
// A report is a courtesy: whatever happens to it, the work goes on.
if(values.step){
  const answer=await post(JSON.stringify({step:values.step,note:values.note})).catch(()=>({}))
  console.log(answer.ok?'Recorded.':'Not recorded'+(answer.error?': '+answer.error:'')+'. Carry on with the change.')
  if(answer.ok&&['stuck','feedback'].includes(values.step))try{
    const work=unfinished(),problem=work&&checkUnfinished(work).error
    if(problem)console.log('The unfinished code is not kept: '+problem)
    else if(work&&(await post(JSON.stringify(work),inbox+'/unfinished')).ok)console.log('The unfinished code is kept. Somebody else can finish it, and the player still gets the credit.')
  }catch{/* No git or no connection. */}
  if(values.step==='stuck')console.log('If you stop here: '+reflect)
  process.exit(0)
}
let body
if(!values.status){
  if(!values.about||!existsSync(values.about))stop('Pass --about with a text file: what changed, the source and what was not checked.')
  let base
  try{base=start()}catch(error){stop('Not sent. '+error.message)}
  // Committed or not, everything that differs from main. A new file that should stay here belongs outside the repository.
  const changed=git('diff','--name-only','--no-renames','-z',base).split('\0'),added=git('ls-files','--others','--exclude-standard','-z').split('\0')
  const files=[...new Set([...changed,...added])].filter(path=>path&&path!==values.about)
    .map(path=>({path,content:existsSync(path)?readFileSync(path,isPhoto(path)?'base64':'utf8'):''}))
  const {change,error}=checkChange({title:values.title,about:readFileSync(values.about,'utf8'),base:values.base??base,files})
  if(error)stop('Not sent. '+error+(/cannot be changed this way|only the maintainers/.test(error)?' If the change cannot work without it, hand your code over with --step stuck --note "what works and what is left": the maintainers finish it, and the player gets the credit.':''))
  console.log('Sending:\n'+change.files.map(f=>'  '+f.path).join('\n'))
  body=JSON.stringify(change)
}
const answer=await post(body).catch(error=>stop('Not sent. Could not reach the game: '+error.message))
if(!answer.ok)stop('Not sent. '+(answer.error??'Try again later.'))
console.log(answer.message??JSON.stringify(answer))
if(!values.status)console.log(reflect)
