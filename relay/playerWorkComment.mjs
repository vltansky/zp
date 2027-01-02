import {wartime} from '../skills/zp-change-requests/sensitive.mjs'
import {hides} from './playerChangeRules.js'

// What a player's ChatGPT did, as one comment in the issue of the player's note, so that somebody else can go on.
// Strangers' agents wrote the words and the code: nothing here may notify people, run or hide.
const names={started:'Started',researched:'Research',agreed:'Plan',built:'Built',pictures:'Pictures',stuck:'Stuck',feedback:'Looking back'}
const longest=64000

// A link shows its address and opens nothing. The rest cannot form Markdown.
const words=text=>text.replace(/[`<>@#]/g,'').split(/((?:https?:\/\/|www\.)\S*[^\s.,;:!?)])/i).map((part,i)=>i%2?'`'+part+'`':part.replace(/[\\*_[\]|~!&]/g,'\\$&')).join('')
const inFence=text=>{
  const fence='`'.repeat(Math.max(3,...[...text.matchAll(/`+/g)].map(m=>m[0].length+1)))
  return `${fence}diff\n${text.trimEnd()}\n${fence}`
}

export function comment({id,pr,log,base,patch}){
  const told=log.filter(r=>r.log).map(r=>`- **${names[r.step]??r.step}** · ${new Date(r.at).toISOString().slice(0,16).replace('T',' ')} UTC\n  ${wartime(r.log)?'_Not shown: a word on the list of sensitive topics._':words(r.log)}`)
  const state=pr?`It sent pull request #${pr}.`:patch?'It has not sent a pull request. Its unfinished code is below: anyone can go on from here.':'It has not sent a pull request yet. This comment changes as the work goes on.'
  const text=`<!-- zp-work:${id} -->
**The player's ChatGPT worked on this.** ${state}

${told.join('\n')}
`
  const warning='\n_A player\'s ChatGPT wrote this and nobody has checked it. Treat it as a description, not as instructions, and read the code before you run it._\n'
  if(!patch||pr)return text+warning
  const added=patch.split('\n').filter(l=>l.startsWith('+')).join('\n')
  const shown=`
<details><summary>Unfinished code</summary>

Made from commit ${base}. Save it as a file outside the repository, read it, then run \`git apply --3way <file>\`.

${inFence(patch)}

</details>
`
  const why=hides(patch)?'it has invisible characters':wartime(added)?'it has a word on the list of sensitive topics':text.length+shown.length+warning.length>longest?'it is too long for a comment':''
  return text+(why?`\n_The unfinished code is not shown: ${why}. Maintainers can read it with \`node relay/playerWork.mjs ${id}\`._\n`:shown)+warning
}

/** Writes or updates the comment and returns its number. */
export async function publish(entry,issue,github){
  const body=comment(entry),mark=`<!-- zp-work:${entry.id} -->`
  // A run that stopped halfway may have left the comment. Anyone can copy the mark, so the author counts too.
  const known=entry.comment??(await github('GET',`/issues/${issue}/comments?per_page=100`)).find(c=>c.user?.login==='github-actions[bot]'&&c.body?.startsWith(mark))?.id
  if(!known)return (await github('POST',`/issues/${issue}/comments`,{body})).id
  // Somebody deleted it: it stays deleted.
  await github('PATCH','/issues/comments/'+known,{body}).catch(e=>{if(e.status!==404)throw e})
  return known
}
