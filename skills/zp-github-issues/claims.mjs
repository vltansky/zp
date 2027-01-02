#!/usr/bin/env node
// Claims on issues. People without write access cannot assign themselves, so .github/workflows/issue-claims.yml
// does it for them, and frees an issue when no pull request follows.
//
//   a comment "/claim"      assigns the writer, again: starts the time anew
//   a comment "/unclaim"    releases the writer
//   claims.mjs sweep [--dry-run]   releases every claim past `hold` without an open pull request
//
// Comments are data: only an exact first line counts, and nothing from them is repeated or run.
import {readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'

export const hours=4,most=3
const hold=hours*3600_000,repo='vltansky/zp'
const trusted=new Set(['OWNER','MEMBER','COLLABORATOR'])
const same=(a,b)=>a.toLowerCase()===b.toLowerCase()
const holds=(issue,login)=>issue.assignees.some(a=>same(a.login,login))

export const command=body=>/^\/(claim|unclaim)[ \t]*(?:\r?\n|$)/.exec(body??'')?.[1]

/** Whether the pull request names the issue: `#12` or the full address. */
export const mentions=(pull,number)=>new RegExp(`(?:(?<![\\w/&#])#|github\\.com/${repo}/issues/)${number}(?!\\d)`,'i').test(pull.title+'\n'+(pull.body??''))

const until=at=>new Date(at+hold).toISOString().slice(0,16).replace('T',' ')+' UTC'

export async function pages(github,path){
  const all=[]
  for(let page=1;;page++){
    const list=await github('GET',`${path}${path.includes('?')?'&':'?'}per_page=100&page=${page}`)
    all.push(...list)
    if(list.length<100)return all
  }
}

/** Answers one comment. Returns the text of the reply. */
export async function answer({issue:{number},comment},github,now=Date.now()){
  const what=command(comment.body),login=comment.user.login
  if(!what)return
  // The event holds the issue as it was when the comment was written. Another claim may have come first.
  const issue=await github('GET','/issues/'+number),mine=holds(issue,login),assign=method=>github(method,`/issues/${number}/assignees`,{assignees:[login]})
  const reply=async text=>{await github('POST',`/issues/${number}/comments`,{body:text});return text}
  if(issue.pull_request)return
  if(what==='unclaim'){
    if(!mine)return reply(`\`${login}\` does not hold this issue.`)
    await assign('DELETE')
    return reply(`Released by \`${login}\`. The issue is free: comment \`/claim\` to take it.`)
  }
  if(issue.state!=='open')return reply('Not claimed: this issue is closed.')
  if(issue.labels.some(l=>l.name==='needs-decision'))return reply('Not claimed: this issue waits for a decision by the maintainer. Please pick another one.')
  if(issue.assignees.length&&!mine)return reply(`Not claimed: \`${issue.assignees[0].login}\` already holds this issue. Please pick another one.`)
  if(!mine&&!trusted.has(comment.author_association)){
    const held=(await pages(github,`/issues?state=open&assignee=${encodeURIComponent(login)}`)).filter(i=>!i.pull_request)
    if(held.length>=most)return reply(`Not claimed: \`${login}\` already holds ${held.map(i=>'#'+i.number).join(', ')}. Finish one or comment \`/unclaim\` there first.`)
  }
  // The time runs from the last assignment, so a renewal assigns again.
  if(mine)await assign('DELETE')
  if(!holds(await assign('POST'),login))throw new Error(`GitHub did not assign ${login} to #${number}`)
  return reply(`${mine?'Renewed':'Claimed'} by \`${login}\` until ${until(now)}. Open a pull request with \`Fixes #${number}\` in its description before then, a draft is enough. Otherwise the issue becomes free again.`)
}

/** Releases old claims. An open pull request by the same person that names the issue keeps the claim. */
export async function sweep(github,{now=Date.now(),dry=false,log=console.log}={}){
  const issues=(await pages(github,'/issues?state=open&assignee=*')).filter(i=>!i.pull_request)
  if(!issues.length)return []
  const pulls=await pages(github,'/pulls?state=open'),released=[]
  for(const {number,assignees} of issues){
    const events=await pages(github,`/issues/${number}/events`)
    for(const {login} of assignees){
      const at=Math.max(...events.filter(e=>e.event==='assigned'&&e.assignee&&same(e.assignee.login,login)).map(e=>Date.parse(e.created_at)))
      // No event means the claim cannot be dated, so a person decides.
      if(!Number.isFinite(at)||now-at<hold)continue
      const pull=pulls.find(p=>p.user&&same(p.user.login,login)&&mentions(p,number))
      if(pull){log(`#${number} kept for ${login}: #${pull.number} is open`);continue}
      log(`#${number} ${dry?'would be released':'released'}: ${login} since ${new Date(at).toISOString()}`)
      released.push({number,login})
      if(dry)continue
      await github('DELETE',`/issues/${number}/assignees`,{assignees:[login]})
      await github('POST',`/issues/${number}/comments`,{body:`Released: \`${login}\` has held this issue for over ${hours} hours and no open pull request by them names it. Anyone can take it with \`/claim\`, \`${login}\` too.`})
    }
  }
  return released
}

async function main([mode,flag]){
  const github=async(method,path,body)=>{
    const response=await fetch(`https://api.github.com/repos/${repo}${path}`,{method,signal:AbortSignal.timeout(30000),body:body&&JSON.stringify(body),
      headers:{authorization:'Bearer '+process.env.GITHUB_TOKEN,accept:'application/vnd.github+json','content-type':'application/json','user-agent':'zp-issue-claims'}})
    if(!response.ok)throw new Error(`${method} ${path}: ${response.status} ${(await response.text()).slice(0,300)}`)
    return response.json()
  }
  if(mode==='sweep')console.log((await sweep(github,{dry:flag==='--dry-run'})).length+' claims past their time')
  else if(mode==='comment')console.log(await answer(JSON.parse(await readFile(process.env.GITHUB_EVENT_PATH,'utf8')),github)??'Nothing to do')
  else throw new Error('Usage: claims.mjs comment | sweep [--dry-run]')
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exit(1)})
