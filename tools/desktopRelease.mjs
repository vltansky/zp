import {createHash} from 'node:crypto'
import {closeSync,createReadStream,existsSync,mkdirSync,mkdtempSync,openSync,readFileSync,renameSync,rmSync,statSync,writeFileSync} from 'node:fs'
import {homedir,tmpdir} from 'node:os'
import {join} from 'node:path'
import {createInterface} from 'node:readline/promises'
import {switchGame} from './desktopFeed.mjs'
import {run,signingIdentity,signMac,verifyMac} from './desktopMac.mjs'

const repo='vltansky/zp'
const workflow='.github/workflows/desktop.yml'
const api=path=>JSON.parse(run('gh',['api','repos/'+repo+'/'+path]))
const git=(...args)=>run('git',args)
const usage='pnpm desktop:release <X.Y.Z> [--check | --publish]'
export function parseArgs([version,mode,...extra]){
  if(!/^\d+\.\d+\.\d+$/.test(version)||extra.length||![undefined,'--check','--publish'].includes(mode))throw Error(usage)
  return {version,mode,tag:'apps-'+version,files:['MistoUA-'+version+'-mac.dmg','MistoUA-'+version+'-win.exe','MistoUA-'+version+'-mac.zip']}
}

export function trustedRun(runInfo){
  return runInfo?.head_repository?.full_name===repo&&runInfo.head_branch==='main'&&runInfo.path===workflow&&
    runInfo.event==='workflow_dispatch'&&runInfo.conclusion==='success'&&/^[a-f0-9]{40}$/.test(runInfo.head_sha)
}

export function artifactPair(artifacts){
  return ['mac','windows'].map(name=>{
    const matches=artifacts.filter(a=>a.name===name)
    const a=matches[0]
    if(matches.length!==1||a.expired||!Number.isSafeInteger(a.id)||!/^sha256:[a-f0-9]{64}$/.test(a.digest)){
      throw Error('Missing, ambiguous, expired or unverifiable artifact: '+name+'. Retry the release command.')
    }
    return a
  })
}

function existing(tag){
  // Include drafts. A network or authentication error must never mean "available".
  const releases=JSON.parse(run('gh',['api','--paginate','--slurp','repos/'+repo+'/releases?per_page=100']))
  return releases.flat().find(r=>r.tag_name===tag)?.html_url||
    api('git/matching-refs/tags/'+tag).find(r=>r.ref==='refs/tags/'+tag)?.ref
}

function available(tag){
  const found=existing(tag)
  if(found)throw Error('Already exists: '+found+'. Nothing replaced.')
}

function releaseTarget(version){
  git('fetch','--quiet','--no-tags','https://github.com/'+repo+'.git','main')
  const target=git('rev-parse','FETCH_HEAD')
  const pkg=JSON.parse(git('show',target+':desktop/package.json'))
  if(pkg.version!==version)throw Error('desktop/package.json on main is '+pkg.version)
  return target
}

function verifyBuild(runId,target,invoke){
  if(!Number.isSafeInteger(runId)||runId<1)throw Error('Missing workflow run ID')
  const build=JSON.parse(invoke('gh',['api','repos/'+repo+'/actions/runs/'+runId]))
  if(!trustedRun(build)||build.id!==runId||build.head_sha!==target){
    throw Error('Expected a successful Desktop app dispatch at '+target+'. Check run '+runId+' and retry.')
  }
}

export function buildDesktop(target,invoke=run){
  // The dispatch response identifies our build even when another branch or tag builds concurrently.
  const response=invoke('gh',['api','-X','POST','-H','X-GitHub-Api-Version: 2026-03-10',
    'repos/'+repo+'/actions/workflows/desktop.yml/dispatches','-f','ref=main'])
  const runId=JSON.parse(response).workflow_run_id
  if(!Number.isSafeInteger(runId)||runId<1)throw Error('GitHub did not return a workflow run ID.')
  console.log('Building macOS and Windows: https://github.com/'+repo+'/actions/runs/'+runId)
  invoke('gh',['run','watch',String(runId),'-R',repo,'--exit-status','--interval','10'],'inherit')
  verifyBuild(runId,target,invoke)
  return runId
}

async function digest(file){
  const hash=createHash('sha256')
  for await(const data of createReadStream(file))hash.update(data)
  return 'sha256:'+hash.digest('hex')
}

function into(file,command,args){
  const fd=openSync(file,'wx',0o600)
  try{run(command,args,fd)}finally{closeSync(fd)}
}

async function download(dir,artifact,name){
  const zip=join(dir,artifact.name+'.zip'),dest=join(dir,name)
  console.log('Downloading',name)
  into(zip,'gh',['api','repos/'+repo+'/actions/artifacts/'+artifact.id+'/zip'])
  if(await digest(zip)!==artifact.digest)throw Error('GitHub artifact digest mismatch: '+name)
  // Stream only the expected member to a fixed path. Never unpack archive paths or links.
  if(run('unzip',['-Z1',zip])!==name)throw Error('Unexpected archive contents: '+name)
  into(dest,'unzip',['-p',zip,name])
  return dest
}

export async function approved(tag,interactive,ask){
  return Boolean(interactive)&&await ask('Publish the installers as a public pre-release? Type '+tag+' to confirm: ')===tag
}

async function confirm(tag){
  if(!process.stdin.isTTY||!process.stdout.isTTY)return false
  const prompt=createInterface({input:process.stdin,output:process.stdout})
  try{return await approved(tag,true,q=>prompt.question(q))}finally{prompt.close()}
}

async function verifyDownloads(tag,files,hashes){
  const dir=mkdtempSync(join(tmpdir(),'zp-public-'))
  try{
    for(const [i,name] of files.entries()){
      const url='https://github.com/'+repo+'/releases/download/'+tag+'/'+name
      const file=join(dir,name)
      into(file,'curl',['-q','--proto','=https','-fsSL','--retry','3','-H','Authorization:','-H','Cookie:',url])
      if(await digest(file)!==hashes[i])throw Error('Public download differs: '+url)
      console.log('Verified signed out:',url)
    }
  }finally{rmSync(dir,{recursive:true})}
}

async function main(args){
  if(args.length===1&&args[0]==='--help')return console.log(usage)
  const {version,mode,tag,files}=parseArgs(args)
  if(mode!=='--check')available(tag)
  const head=releaseTarget(version)
  console.log('main',head)
  const identity=signingIdentity()
  if(mode==='--check')return console.log(existing(tag)||'Tag available. No changes made.')
  const root=join(homedir(),'Downloads')
  const dir=join(root,tag),receipt=join(dir,'release.json')
  const paths=files.map(name=>join(dir,name))
  if(mode!=='--publish'){
    if(existsSync(dir))throw Error('Already prepared: '+dir+'. Use --publish to review and confirm, or move the folder first.')
    const runId=buildDesktop(head)
    const artifacts=artifactPair(api('actions/runs/'+runId+'/artifacts').artifacts)
    const staging=mkdtempSync(join(root,'.zp-release-'))
    try{
      const input=await download(staging,artifacts[0],files[0])
      await download(staging,artifacts[1],files[1])
      const signed=join(staging,'signed.dmg'),update=join(staging,files[2])
      signMac(input,signed,update,version,identity,git('show',head+':desktop/build/entitlements.mac.plist'))
      const hashes=await Promise.all([signed,join(staging,files[1]),update].map(digest))
      mkdirSync(dir,{mode:0o700})
      renameSync(signed,paths[0])
      renameSync(join(staging,files[1]),paths[1])
      renameSync(update,paths[2])
      writeFileSync(receipt,JSON.stringify({target:head,runId,hashes},null,2))
    }finally{rmSync(staging,{recursive:true})}
  }

  const saved=JSON.parse(readFileSync(receipt,'utf8'))
  const {target,runId}=saved
  // A resumed publication must tag the exact built commit, even after unrelated city updates.
  if(mode==='--publish'){
    if(!/^[a-f0-9]{40}$/.test(target))throw Error('Invalid prepared commit')
    verifyBuild(runId,target,run)
    git('merge-base','--is-ancestor',target,head)
    if(git('diff','--name-only',target,head,'--','desktop',workflow))throw Error('Prepared build changed. Prepare again.')
  }
  console.log('Release commit',target,'Desktop app run',runId)
  async function checkFiles(){
    for(const [i,file] of paths.entries())if(await digest(file)!==saved.hashes[i])throw Error('Changed installer: '+file)
  }
  await checkFiles()
  if(mode==='--publish')verifyMac(paths[0],paths[2],version,identity.team)
  for(const [i,file] of paths.entries())console.log(file,statSync(file).size,'bytes',saved.hashes[i])
  console.log('Windows is unsigned. Test fullscreen, city, browser login, microphone and exit before publishing.')
  if(!await confirm(tag))return console.log('Not published. Resume with pnpm desktop:release '+version+' --publish')
  // Bind approval to the displayed files and commit even if the prompt stayed open for hours.
  available(tag)
  await checkFiles()
  const notes='macOS (Apple silicon та Intel) — застосунок і DMG підписані Developer ID, нотаризацію Apple пройдено.\n\nWindows (x64) — інсталятор без цифрового підпису. Microsoft SmartScreen може показати попередження.'
  console.log(run('gh',['release','create',tag,'-R',repo,'--target',target,'--prerelease','--title','Misto UA '+version,'--notes',notes,...paths]))
  await verifyDownloads(tag,files,saved.hashes)
  await switchGame(version,{mac:paths[0],windows:paths[1],update:paths[2]})
  console.log('Changed public/app and src/desktopDownload.ts here. Commit and push them to main: the button and the installed apps then get '+version+'.')
}

if(import.meta.main)main(process.argv.slice(2)).catch(error=>{console.error(error.message);process.exitCode=1})
