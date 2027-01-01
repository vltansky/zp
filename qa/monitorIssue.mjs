// Turns the results of .github/workflows/monitor-production.yml into one
// GitHub issue: opened on the first failure, updated by the next ones and
// closed by the first good run. Runs only in that workflow.
import {execFileSync} from 'node:child_process'

export const label='live-monitor'
// Cloudflare sometimes challenges the GitHub runner, and players never see
// that. One blocked run says nothing about the game, but this many in a row
// mean that nobody is watching it.
export const blindAfter=3
const again=24*3600_000,marker='<!-- runs -->'

// `blocked` lists recent photo checks, newest first: true when Cloudflare stopped one.
export function outcome({login,photo},blocked){
  const broken=[login!=='success'&&'вхід через Wix',photo!=='success'&&'гра гостем і знімок'].filter(Boolean)
  if(broken.length)return {state:'broken',broken}
  if(!blocked[0])return {state:'ok'}
  const streak=blocked.findIndex(b=>!b)
  return (streak<0?blocked.length:streak)>=blindAfter?{state:'broken',broken:[`перевірка не бачить гру: Cloudflare зупинив її ${blindAfter} рази поспіль`]}:{state:'blocked'}
}

// Repeats edit the body. A comment every hour would mail everyone each time.
export function body(previous,{broken,at,url}){
  const runs=(previous?.split(marker)[1]??'').split('\n').filter(line=>line.startsWith('- '))
  return `Щогодинна перевірка сайту не пройшла. Номер оновлює й закриває сам \`monitor-production.yml\`, це не запит гравця.

У прогоні відкрийте журнал кроку, а в Artifacts — \`live-evidence\` зі знімком екрана і trace: \`pnpm exec playwright show-trace trace.zip\`. Опис: [docs/deploy.md](https://github.com/vltansky/zp/blob/main/docs/deploy.md#моніторинг-входу-та-фото).

${marker}
${[`- ${at} — ${broken.join(', ')}: ${url}`,...runs].slice(0,20).join('\n')}
`
}

// A check that fails every other hour stays one issue, not twelve a day.
export const reusable=(issues,now)=>issues.find(i=>i.state==='OPEN')??issues.find(i=>now-Date.parse(i.closedAt)<again)

function main(){
  const {GITHUB_REPOSITORY:repo,GITHUB_RUN_ID:run,GITHUB_SERVER_URL:server,LOGIN:login,PHOTO:photo,BLOCKED}=process.env
  const gh=(args,input)=>execFileSync('gh',args,{encoding:'utf8',input,stdio:['pipe','pipe','inherit']}).trim()
  const blocked=[BLOCKED==='true']
  if(blocked[0]){
    const runs=JSON.parse(gh(['api',`repos/${repo}/actions/workflows/monitor-production.yml/runs?status=completed&per_page=${blindAfter-1}`])).workflow_runs
    for(const {id} of runs)blocked.push(JSON.parse(gh(['api',`repos/${repo}/actions/runs/${id}/artifacts`])).artifacts.some(a=>a.name==='live-blocked'))
  }
  const result=outcome({login,photo},blocked),url=`${server}/${repo}/actions/runs/${run}`,now=Date.now()
  console.log('Outcome:',JSON.stringify({...result,blocked}))
  const issues=JSON.parse(gh(['issue','list','-R',repo,'-l',label,'--author','app/github-actions','--state','all','-L','10','--json','number,state,closedAt,body']))
  if(result.state==='broken'){
    const issue=reusable(issues,now)
    const text=body(issue?.body,{broken:result.broken,at:new Date(now).toISOString().slice(0,16).replace('T',' ')+' UTC',url})
    if(issue){
      gh(['issue','edit',String(issue.number),'-R',repo,'--body-file','-'],text)
      if(issue.state!=='OPEN')gh(['issue','reopen',String(issue.number),'-R',repo])
      console.log('Updated issue #'+issue.number)
    }else{
      gh(['label','create',label,'-R',repo,'--force','--color','B60205','--description','Opened and closed by the hourly check of the live site'])
      console.log('Opened '+gh(['issue','create','-R',repo,'-t','Моніторинг: жива гра не проходить перевірку','-l',label,'-l','bug','--body-file','-'],text))
    }
  }else if(result.state==='ok')for(const issue of issues.filter(i=>i.state==='OPEN')){
    gh(['issue','close',String(issue.number),'-R',repo,'-c',`Перевірка знову пройшла: ${url}`])
    console.log('Closed issue #'+issue.number)
  }
}
if(import.meta.main)main()
