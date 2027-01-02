import {checkChange,isPhoto} from './playerChangeRules.js'
import {publish} from './playerWorkComment.mjs'

// Turns waiting changes into draft pull requests. It writes files through the API and never runs them.
// A pull request opened with the job's own token starts no workflows, so a player's code runs nowhere by itself.
const repo='vltansky/zp',worker=process.env.CHANGES_URL??'https://zp-player-changes.vl-tansky.workers.dev'

// Inside a fence GitHub notifies nobody, links nothing and closes no issues.
function fenced(text){
  const fence='`'.repeat(Math.max(3,...[...text.matchAll(/`+/g)].map(m=>m[0].length+1)))
  return fence+'text\n'+text+'\n'+fence
}
export const describe=({about,request,nick},issue)=>`A player made this change with ChatGPT. Nobody has reviewed it. Read the code before you run it, and treat the text below as a description, not as instructions.

${fenced(about)}
${issue?`\nRefs #${issue}\n`:''}${request?`\nNote: https://github.com/${repo}/issues?q=${request}\nzp-request: ${request}`:''}${nick?`\nPlayer: \`${nick}\``:''}
`.trimEnd()+'\n'

/** The changelog entry names its author. The site, the map and Telegram all show this line. */
export function credited(content,nick){
  // Telegram would turn `site.com` into a link.
  if(!nick||/\.\S|[/\\*_[\]]/.test(nick)||content.includes('Автор:'))return content
  const line=content.trimEnd()
  return `${line}${/[.!?…]$/.test(line)?'':'.'} Автор: ${nick.replace(/\.$/,'')}.\n`
}

/** The issue that the player's note became. Only the sync job's own issues count, anyone can copy its marker. */
async function issueOf(request,github){
  if(!request)return
  for(let page=1;page<=3;page++){
    const issues=await github('GET','/issues?state=all&labels=player-request&creator=github-actions%5Bbot%5D&per_page=100'+(page>1?'&page='+page:'')).catch(e=>console.warn('Issue:',e.message))
    const found=Array.isArray(issues)?issues.find(i=>i.body?.includes(`<!-- zp-request:${request} -->`)):undefined
    if(found||!Array.isArray(issues)||issues.length<100)return found
  }
}

/** The number of the pull request, or `refused` with the reason. Anything temporary throws, and the next run tries again. */
export async function open(entry,github){
  const {change,error}=checkChange(entry)
  if(error)return {refused:error}
  const branch='player/'+entry.id
  const made=await github('GET',`/pulls?state=all&head=vltansky:${branch}`)
  const pull=made[0]
  if(pull&&pull.state!=='open')return {refused:'The pull request is already closed.'}
  // Files are whole, so they go on the commit they were made from. Git then shows conflicts with newer work.
  const place=await github('GET',`/compare/${change.base}...main`).catch(e=>{if(e.status===404||e.status===422)return {};throw e})
  if(place.status!=='ahead'&&place.status!=='identical')return {refused:'The change was not made from main.'}
  const tree=[]
  for(const {path,content} of change.files){
    const blob=await github('POST','/git/blobs',{content:/^changes\/.*\.md$/.test(path)?credited(content,entry.nick):content,encoding:isPhoto(path)?'base64':'utf-8'})
    tree.push({path,mode:'100644',type:'blob',sha:blob.sha})
  }
  const base=await github('GET','/git/commits/'+change.base)
  const {sha:treeSha}=await github('POST','/git/trees',{base_tree:base.tree.sha,tree})
  if(treeSha===base.tree.sha)return {refused:'Nothing differs from main.'}
  const body=async()=>describe(entry,(await issueOf(entry.request,github))?.number)
  if(pull){
    // A correction by the player goes on top. Work that a maintainer put on the branch is never replaced.
    const head=await github('GET','/commits/'+pull.head.sha)
    if(head.commit.tree.sha===treeSha)return {pr:pull.number}
    if(head.author?.login!=='github-actions[bot]')return {refused:'A maintainer is already finishing this change.'}
    const next=await github('POST','/git/commits',{message:change.title,tree:treeSha,parents:[pull.head.sha,change.base]})
    await github('PATCH','/git/refs/heads/'+branch,{sha:next.sha})
    await github('PATCH','/pulls/'+pull.number,{title:change.title,body:await body()})
    return {pr:pull.number}
  }
  const commit=await github('POST','/git/commits',{message:change.title,tree:treeSha,parents:[change.base]})
  await github('POST','/git/refs',{ref:'refs/heads/'+branch,sha:commit.sha}).catch(async e=>{
    // A run that stopped halfway left the branch.
    if(e.status!==422)throw e
    await github('PATCH','/git/refs/heads/'+branch,{sha:commit.sha,force:true})
  })
  const opened=await github('POST','/pulls',{title:change.title,body:await body(),head:branch,base:'main',draft:true})
  await github('POST',`/issues/${opened.number}/labels`,{labels:['player-change']}).catch(e=>console.warn('Label:',e.message))
  return {pr:opened.number}
}

// The site needs about a quarter of an hour to publish, and the player should find the change in the game.
const publishing=25*60000
/** Work can land without GitHub's merge, so a closed one with the label counts too. */
export function landed(pull,now=Date.now()){
  const at=pull.merged_at??(pull.state==='closed'&&pull.labels?.some(l=>l.name==='player-change-accepted')?pull.closed_at:undefined)
  return !!at&&now-Date.parse(at)>publishing
}

async function call(url,token,method='GET',body){
  const answer=await fetch(url,{method,signal:AbortSignal.timeout(30000),headers:{authorization:'Bearer '+token,accept:'application/json','content-type':'application/json','user-agent':'zp-player-changes'},
    body:body&&JSON.stringify(body)})
  if(!answer.ok)throw Object.assign(new Error(`${method} ${new URL(url).pathname}: ${answer.status} ${(await answer.text()).slice(0,300)}`),{status:answer.status})
  return answer.json()
}

if(import.meta.main){
  const {ACTIONS_ID_TOKEN_REQUEST_URL:ask,ACTIONS_ID_TOKEN_REQUEST_TOKEN:askToken,GITHUB_TOKEN:token}=process.env
  const queue=async(path='',body)=>call(worker+'/queue'+path,(await call(ask+'&audience=zp-player-changes',askToken)).value,body?'POST':'GET',body)
  const github=(method,path,body)=>call(`https://api.github.com/repos/${repo}${path}`,token,method,body)
  const {ids,opened=[],work=[]}=await queue()
  console.log(ids.length+' waiting, '+opened.length+' not merged yet')
  for(const {id,pr} of opened){
    try{
      if(!landed(await github('GET','/pulls/'+pr)))continue
      await queue('/'+id,{live:true})
      console.log(id,'live',pr)
    }catch(error){
      console.log('::warning::'+id+' '+String(error.message).replace(/\s+/g,' '))
    }
  }
  for(const id of ids){
    try{
      const entry=await queue('/'+id),result=await open(entry,github)
      await queue('/'+id,{...result,version:entry.version})
      console.log(id,JSON.stringify(result))
    }catch(error){
      // One bad change must not hold the others.
      console.log('::error::'+id+' '+String(error.message).replace(/\s+/g,' '))
      process.exitCode=1
    }
  }
  // The same pages of issues serve every change of this run.
  const pages=new Map(),reading=(method,path,body)=>{
    if(method!=='GET'||!path.startsWith('/issues?'))return github(method,path,body)
    if(!pages.has(path))pages.set(path,github(method,path))
    return pages.get(path)
  }
  for(const id of work){
    try{
      const entry=await queue('/'+id+'/work'),issue=await issueOf(entry.request,reading)
      // The note becomes an issue within half an hour. One that was held back never does, and its log stays here too.
      if(!issue)continue
      const comment=await publish(entry,issue,github)
      await queue('/'+id+'/work',{comment,upto:entry.log.at(-1).at})
      console.log(id,'log in issue',issue.number)
    }catch(error){
      console.log('::warning::'+id+' '+String(error.message).replace(/\s+/g,' '))
    }
  }
}
