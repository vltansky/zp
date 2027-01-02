// Runs SQL against the game statistics in Cloudflare Workers Analytics Engine.
//   node qa/telemetrySql.mjs                      list ready queries
//   node qa/telemetrySql.mjs opens --hours 48     run one
//   node qa/telemetrySql.mjs slots zp_play        which column holds which field
//   node qa/telemetrySql.mjs sql "SELECT ..."     run your own
// Add --json for raw rows, --print to see the SQL without running it.
import {pathToFileURL} from 'node:url'
import {dataset,districtCodes,events,slot,slots} from '../src/telemetryWire.ts'

// A busy dataset keeps one row out of several and says how many it stands for.
const rows='_sample_interval'
const count=where=>`sumIf(${rows},${where})`
const is=event=>`index1='${event}'`
const from=(hours,names)=>`FROM ${dataset}
WHERE timestamp > NOW() - INTERVAL '${hours}' HOUR AND ${slot('zp_open','traffic')}='player'
  AND index1 IN (${names.map(name=>`'${name}'`).join(',')})`
const open=field=>slot('zp_open',field),play=field=>slot('zp_play',field),perf=field=>slot('zp_perf',field),fault=field=>slot('zp_fault',field),rally=field=>slot('zp_rally',field),ball=field=>slot('zp_football',field),party=field=>slot('zp_mode',field)
// Loads held back in a reload loop arrive as a number on the next open.
const opens=`sumIf(${rows}*(1+${open('repeats')}),${is('zp_open')})`
const city=count(is('zp_ready'))
const played=`sumIf(${rows}*${play('seconds')},${is('zp_play')})`
const lost=count(`${is('zp_fault')} AND ${fault('issue')}='webgl'`)
const step=name=>`(${is('zp_stage')} AND ${slot('zp_stage','stage')}='lobby-${name}')`
// A new room id means the relay itself restarted, not one player's network. Other
// reconnects get weight 0 below so they cannot skew the recovery time.
const back=field=>slot('zp_reconnect',field)
const restarted=`${is('zp_reconnect')} AND ${back('room_changed')}=1`
const weighed=field=>`quantileExactWeighted(0.5)(${field},${rows})`

// Checkpoints are cumulative. Group by run without selecting its identifier,
// then count observed runs locally. Sample weights can't reconstruct unique runs.
const voice=field=>slot('zp_voice',field)
const stages=['shown','hint','listening','attempt','granted','ready','sent','forwarded','received','played','exchange','mutes','reports','off']
export function voiceSummary(rows){
  if(rows.length>=10000)throw Error('Voice query reached 10,000 runs. Choose a shorter --hours interval.')
  const groups=new Map()
  for(const row of rows){
    const key=row.device+' '+row.build
    if(!groups.has(key))groups.set(key,{device:row.device,build:row.build,runs:0,nearby:0,two_way:0,sampled:0,
      ...Object.fromEntries(stages.map(field=>[field,0]))})
    const summary=groups.get(key)
    summary.runs++
    if(Number(row.sampling)>1)summary.sampled++
    for(const field of stages)if(Number(row['v_'+field])>0)summary[field]++
    if(Number(row.near_s)>=10){
      summary.nearby++
      if(Number(row.v_exchange)>0)summary.two_way++
    }
  }
  return [...groups.values()].map(g=>({...g,two_way_pct:g.nearby?+(100*g.two_way/g.nearby).toFixed(1):null}))
}

// Days are counted in Israel time (UTC+2 in winter), as day numbers since 1970-01-01.
const israel=7200
const dayNumber=t=>Math.floor((t+israel*1000)/86400000)
const dayName=d=>new Date(d*86400000).toISOString().slice(0,10)
const pct=(a,b)=>b?+(100*a/b).toFixed(1):null

// One row per visitor (or account) and Israel day on which it reached the city. A cohort is
// keyed by the first day it was seen in the period, so ask for a period that starts at the data start.
export function retentionSummary(rows,today=dayNumber(Date.now())){
  const seen=new Map()
  for(const row of rows){
    const id=row.who
    if(!id)continue
    if(!seen.has(id))seen.set(id,{days:new Set(),device:row.device})
    seen.get(id).days.add(Number(row.day))
  }
  const cohorts=new Map()
  for(const {days,device} of seen.values()){
    const first=Math.min(...days)
    for(const key of [device,'all']){
      const k=first+' '+key
      if(!cohorts.has(k))cohorts.set(k,{first,day:dayName(first),device:key,visitors:0,back_d1:0,back_d7:0})
      const c=cohorts.get(k)
      c.visitors++
      if(days.has(first+1))c.back_d1++
      if(days.has(first+7))c.back_d7++
    }
  }
  return [...cohorts.values()].sort((a,b)=>a.day.localeCompare(b.day)||a.device.localeCompare(b.device)).map(c=>{
    // A return is only known once the whole later day is over.
    const d1=today>c.first+1,d7=today>c.first+7
    return {cohort:c.day,device:c.device,visitors:c.visitors,
      back_d1:d1?c.back_d1:null,d1_pct:d1?pct(c.back_d1,c.visitors):null,
      back_d7:d7?c.back_d7:null,d7_pct:d7?pct(c.back_d7,c.visitors):null}
  })
}

// Who came back on the next Israel day: those who did the task of the day against
// everybody else who reached the city on the same day, guests and accounts apart.
export function dailySummary(rows,today=dayNumber(Date.now())){
  const seen=new Map()
  for(const row of rows){
    if(!row.who)continue
    if(!seen.has(row.who))seen.set(row.who,new Map())
    const days=seen.get(row.who),day=Number(row.day),d=days.get(day)??{}
    days.set(day,{member:d.member||!!Number(row.member),done:d.done||!!Number(row.done),match:d.match||!!Number(row.evening)})
  }
  const groups=new Map()
  for(const days of seen.values())for(const [day,{member,done,match}] of days)
    for(const did of [...done?['task']:[],...match?['evening match']:[],...!done&&!match?['neither']:[],'all']){
      const who=member?'account':'guest',k=[day,who,did].join()
      if(!groups.has(k))groups.set(k,{day,who,did,visitors:0,back:0})
      const g=groups.get(k)
      g.visitors++
      if(days.has(day+1))g.back++
    }
  return [...groups.values()].sort((a,b)=>a.day-b.day||a.who.localeCompare(b.who)||a.did.localeCompare(b.did)).map(({day,back,...g})=>{
    const known=today>day+1
    return {cohort:dayName(day),...g,back_d1:known?back:null,d1_pct:known?pct(back,g.visitors):null}
  })
}

// One wide row per device comes back; people read one row per district instead.
// A visitor counts once in every district they spent time in, so visitors do not add up.
const districtNames={voz:'Voznesenivskyi',ole:'Oleksandrivskyi',zav:'Zavodskyi',kom:'Komunarskyi',dni:'Dniprovskyi',kho:'Khortytskyi',she:'Shevchenkivskyi',out:'outside the districts'}
export function districtsSummary(rows){
  const found=[]
  for(const device of ['all',...rows.map(row=>row.device)]){
    const own=rows.filter(row=>device==='all'||row.device===device),sum=field=>own.reduce((n,row)=>n+Number(row[field]),0)
    const time=districtCodes.map(code=>({code,visitors:sum(code+'_visitors'),walk:sum(code+'_walk'),drive:sum(code+'_drive'),ride:sum(code+'_ride')}))
    const total=time.reduce((n,t)=>n+t.walk+t.drive+t.ride,0)
    for(const t of time.sort((a,b)=>b.walk+b.drive+b.ride-a.walk-a.drive-a.ride)){
      const seconds=t.walk+t.drive+t.ride
      if(seconds)found.push({device,district:districtNames[t.code],minutes:+(seconds/60).toFixed(1),time_pct:pct(seconds,total),visitors:t.visitors,
        minutes_each:+(seconds/60/t.visitors).toFixed(1),walk_pct:pct(t.walk,seconds),drive_pct:pct(t.drive,seconds),ride_pct:pct(t.ride,seconds)})
    }
  }
  return found
}
const use=field=>slot('zp_use',field)
const inDistrict=code=>`position(' ${code}:' IN ${use('districts')})`
const districtSeconds=(code,skip)=>`SUM(${rows}*if(${inDistrict(code)}>0,toUInt32(substring(${use('districts')},${inDistrict(code)}+${5+skip},4)),0))`

export function playersSummary(rows){
  if(rows.length>=10000)throw Error('Players query reached 10,000 rows. Choose a shorter --hours interval.')
  const accounts=new Map()
  for(const row of rows){
    if(!row.account)continue
    const a=accounts.get(row.account)??{account:row.account,seconds:0,days:new Set(),devices:new Set(),browsers:0,last:''}
    a.seconds+=Number(row.seconds)
    a.days.add(Number(row.day))
    a.devices.add(row.device+'/'+row.os)
    a.browsers=Math.max(a.browsers,Number(row.browsers))
    if(String(row.last)>a.last)a.last=String(row.last)
    accounts.set(row.account,a)
  }
  return [...accounts.values()].sort((a,b)=>b.seconds-a.seconds).slice(0,50).map(a=>({
    account:a.account,minutes:+(a.seconds/60).toFixed(1),days_active:a.days.size,
    first_day:dayName(Math.min(...a.days)),last_seen:a.last,devices:[...a.devices].join(' '),browsers:a.browsers}))
}

export function matchSummary(rows){
  const matches=new Map()
  for(const row of rows){
    const m=matches.get(row.kickoff)??{kickoff:Number(row.kickoff),rows:0,seconds:0,notice:0,marker:0,stand:0,flag:0,whistle:0,goals:0}
    const n=Number(row.summaries)
    m.rows+=n
    m.seconds+=Number(row.seconds)
    if(row.came==='notice')m.notice+=n
    if(row.came==='marker')m.marker+=n
    if(row.stand==='yes')m.stand+=n
    if(row.flag==='yes')m.flag+=n
    if(row.whistle==='yes')m.whistle+=n
    m.goals+=Number(row.goals)
    matches.set(row.kickoff,m)
  }
  return [...matches.values()].sort((a,b)=>b.kickoff-a.kickoff).map(m=>({
    match:new Date(m.kickoff*1000+israel*1000).toISOString().slice(0,16).replace('T',' ')+' IL',
    summaries:m.rows,minutes_avg:+(m.seconds/m.rows/60).toFixed(1),
    notice_pct:pct(m.notice,m.rows),marker_pct:pct(m.marker,m.rows),stand_pct:pct(m.stand,m.rows),
    flag_pct:pct(m.flag,m.rows),whistle_pct:pct(m.whistle,m.rows),goals_avg:+(m.goals/m.rows).toFixed(1)}))
}

// From a sent note to the game. A player counts once per step, on the device of the latest visit.
// `offer` is absent in builds before 1 January 2027, 23:00 in Israel, and for voice notes, which get no offer.
export function aiSummary(rows,pulls=[]){
  if(rows.length>=10000)throw Error('The AI query reached 10,000 rows. Choose a shorter --hours interval.')
  const players=new Map()
  for(const row of rows){
    const p=players.get(row.who)??{device:'',used:new Set()}
    p.device=row.device
    for(const word of String(row.used).split(' '))if(word)p.used.add(word)
    players.set(row.who,p)
  }
  const went=u=>u.has('ai:chatgpt')||u.has('ai:copy')
  const line=(device,group)=>{
    const noted=group.filter(u=>u.has('request:sent')||u.has('request:queued')),opened=noted.filter(u=>u.has('ai:note'))
    // Shares stand on players who saw the offer: older builds and voice notes do not lower them.
    const offered=noted.filter(u=>u.has('ai:offer'))
    return {device,sent_note:noted.length,offered:offered.length,opened:opened.length,opened_pct:pct(offered.filter(u=>u.has('ai:note')).length,offered.length),
      to_chatgpt:opened.filter(went).length,chatgpt_pct:pct(offered.filter(u=>u.has('ai:note')&&went(u)).length,offered.length),
      from_menu:group.filter(u=>u.has('ai:menu')).length,no_code:group.filter(u=>u.has('ai:nocode')).length}
  }
  const all=[...players.values()],devices=[...new Set(all.map(p=>p.device))].sort()
  return [...devices.map(d=>line(d,all.filter(p=>p.device===d).map(p=>p.used))),
    {...line('all',all.map(p=>p.used)),sampling:Math.max(1,...rows.map(r=>Number(r.sampling)||1)),pull_requests:pulls.length,landed:pulls.filter(p=>p.merged).length}]
}

// The steps after the game, from the Worker that takes the changes. Each change counts once per step.
const wayToGame=['code','started','researched','agreed','built','pictures','sent','opened','refused','live','stuck','unfinished','feedback']
export const stepsSummary=rows=>wayToGame.map(step=>{
  const row=rows.find(r=>r.step===step)
  return {step,changes:Number(row?.changes??0),last:row?.last??''}
})

/** Pull requests that players' ChatGPT made, without our own trial. They are public, so no key is needed. */
export async function playerPulls(hours,request=fetch){
  const since=new Date(Date.now()-hours*3600000).toISOString(),found=[]
  for(let page=1;;page++){
    const response=await request(`https://api.github.com/repos/vltansky/zp/issues?labels=player-change&state=all&since=${since}&per_page=100&page=${page}`,{headers:{accept:'application/vnd.github+json'}})
    if(!response.ok)throw Error(`GitHub answered ${response.status} about players' pull requests.`)
    const list=await response.json()
    found.push(...list)
    if(list.length<100)break
  }
  return found.filter(p=>p.pull_request&&![935,1062,1148].includes(p.number)&&p.created_at>=since).map(p=>({number:p.number,merged:!!p.pull_request.merged_at}))
}

// Compare the newest production build against prior builds per (os, gpu) cohort
// across zp_play, zp_perf and WebGL context losses to flag regressions automatically.
export function perfCheckSummary(rows){
  const byBuild=new Map()
  for(const row of rows){
    const b=String(row.build||'')
    if(!b||b==='unknown')continue
    const first=String(row.first_seen||row.last_seen||'')
    const playS=Number(row.play_s||0)
    const cur=byBuild.get(b)??{build:b,first:'9999',playS:0}
    if(first&&first<cur.first)cur.first=first
    cur.playS+=playS
    byBuild.set(b,cur)
  }
  const latest=[...byBuild.values()].filter(b=>b.playS>=60).sort((a,b)=>b.first.localeCompare(a.first))[0]?.build
  if(!latest)return []
  const fresh=()=>({playS:0,fpsW:0,slowS:0,scriptW:0,renderW:0,drawsS:0,drawsW:0,trisW:0,stutter:0,
    perfS:0,p95W:0,p10W:0,gpuS:0,gpuW:0,shadowW:0,probeW:0,progW:0,heapS:0,heapW:0,webgl:0})
  const merge=(acc,r)=>{
    acc.playS+=Number(r.play_s||0);acc.fpsW+=Number(r.fps_w||0);acc.slowS+=Number(r.slow_s||0)
    acc.scriptW+=Number(r.script_w||0);acc.renderW+=Number(r.render_w||0)
    acc.drawsS+=Number(r.draws_s||0);acc.drawsW+=Number(r.draws_w||0);acc.trisW+=Number(r.tris_w||0);acc.stutter+=Number(r.stutter||0)
    acc.perfS+=Number(r.perf_s||0);acc.p95W+=Number(r.p95_w||0);acc.p10W+=Number(r.p10_w||0)
    acc.gpuS+=Number(r.gpu_s||0);acc.gpuW+=Number(r.gpu_w||0);acc.shadowW+=Number(r.shadow_w||0)
    acc.probeW+=Number(r.probe_w||0);acc.progW+=Number(r.prog_w||0)
    acc.heapS+=Number(r.heap_s||0);acc.heapW+=Number(r.heap_w||0);acc.webgl+=Number(r.webgl||0)
  }
  const cohorts=new Map()
  for(const row of rows){
    const b=String(row.build||'')
    if(!b||b==='unknown')continue
    const key=row.os+'/'+row.gpu
    if(!cohorts.has(key))cohorts.set(key,{os:row.os,gpu:row.gpu,cur:fresh(),base:fresh()})
    merge(b===latest?cohorts.get(key).cur:cohorts.get(key).base,row)
  }
  const r1=(n)=>Number.isFinite(n)?+n.toFixed(1):null
  const delta=(a,b)=>a!==null&&b!==null?+(a-b).toFixed(1):null
  const out=[]
  for(const {os,gpu,cur,base} of cohorts.values()){
    if(cur.playS<60&&base.playS<300)continue
    const fps=cur.playS>0?r1(cur.fpsW/cur.playS):null,baseFps=base.playS>0?r1(base.fpsW/base.playS):null
    const slow=cur.playS>0?r1(100*cur.slowS/cur.playS):null,baseSlow=base.playS>0?r1(100*base.slowS/base.playS):null
    const p95=cur.perfS>0?r1(cur.p95W/cur.perfS):null,baseP95=base.perfS>0?r1(base.p95W/base.perfS):null
    const gpuMs=cur.gpuS>0?r1(cur.gpuW/cur.gpuS):null
    const shadowMs=cur.perfS>0?r1(cur.shadowW/cur.perfS):null
    const draws=cur.drawsS>0?Math.round(cur.drawsW/cur.drawsS):null
    const baseDraws=base.drawsS>0?Math.round(base.drawsW/base.drawsS):null
    const trisK=cur.drawsS>0?Math.round(cur.trisW/cur.drawsS):null
    const hitches=cur.playS>0?+(60*cur.stutter/cur.playS).toFixed(2):null
    const webgl100=cur.playS>0?+(6000*cur.webgl/cur.playS).toFixed(2):null
    const baseWebgl100=base.playS>0?+(6000*base.webgl/base.playS).toFixed(2):null
    const reasons=[]
    const lowSample=cur.playS<300||base.playS<300
    if(!lowSample){
      if(fps!==null&&baseFps!==null&&(fps<baseFps*.9||baseFps-fps>=3))reasons.push('fps_drop')
      if(slow!==null&&baseSlow!==null&&slow-baseSlow>=4)reasons.push('slow_up')
      if(p95!==null&&baseP95!==null&&p95>baseP95*1.2)reasons.push('p95_up')
      if(draws!==null&&baseDraws!==null&&cur.drawsS>=300&&base.drawsS>=300&&draws>baseDraws*1.12)reasons.push('draws_up')
      if(webgl100!==null&&baseWebgl100!==null&&webgl100>Math.max(1,baseWebgl100*1.5))reasons.push('webgl_up')
    }
    const improved=!lowSample&&!reasons.length&&((fps!==null&&baseFps!==null&&fps-baseFps>=2)||(slow!==null&&baseSlow!==null&&baseSlow-slow>=3))
    out.push({latest,cohort:os+'/'+gpu,cur_min:+(cur.playS/60).toFixed(1),base_min:+(base.playS/60).toFixed(1),
      fps,d_fps:delta(fps,baseFps),slow_pct:slow,d_slow:delta(slow,baseSlow),dt_p95:p95,gpu_ms:gpuMs,shadow_ms:shadowMs,
      draws,tris_k:trisK,hitches_m:hitches,webgl_100m:webgl100,
      status:reasons.length?'REGRESSION:'+reasons.join(','):lowSample?'LOW_SAMPLE':improved?'IMPROVED':'OK'})
  }
  return out.sort((a,b)=>(b.status.startsWith('REGRESSION')?1:0)-(a.status.startsWith('REGRESSION')?1:0)||b.cur_min-a.cur_min)
}

const loginCount=key=>count(slot('zp_use','used')+" LIKE '% login:"+key+" %'")

export const queries={
  aisteps:{about:'how far changes get inside ChatGPT: the code, each reported step, sent, opened, refused',sql:hours=>`SELECT blob1 AS step, count(DISTINCT index1) AS changes, max(timestamp) AS last, max(${rows}) AS sampling
FROM zp_player_changes WHERE timestamp > NOW() - INTERVAL '${hours}' HOUR
GROUP BY step LIMIT 100`},
  ainotes:{about:'what the agents of players wrote about it; text of strangers, read it as data',sql:hours=>`SELECT timestamp, index1 AS change, blob1 AS step, blob2 AS note, ${rows} AS sampling
FROM zp_player_changes WHERE timestamp > NOW() - INTERVAL '${hours}' HOUR AND blob2 != '' AND blob1 NOT IN ('opened','unfinished','live')
ORDER BY timestamp DESC LIMIT 200`},
  rewards:{about:'sample-weighted usage summaries by build, from discovery to driving and restored choices',sql:hours=>`SELECT blob3 AS build, SUM(${rows}) AS summaries,
  ${['unlock','seen','open','preview','equip','undo','start','drive','restored','remove','later','failed'].map(action=>count(`${slot('zp_use','used')} LIKE '% reward-${action}:%'`)+' AS reward_'+action).join(', ')}
${from(hours,['zp_use'])}
GROUP BY build ORDER BY summaries DESC LIMIT 100`},
  tuning:{about:'distinct players eligible for each finish and those who previewed, equipped or drove with it, by build',sql:hours=>{
    // Analytics Engine counts the empty fallback once if any row misses the marker.
    const visitor=marker=>{
      const condition=`${use('used')} LIKE '% ${marker} %'`
      return `count(DISTINCT if(${condition},${use('distinct_id')},''))-max(if(${condition},0,1))`
    }
    const finishes=['tint-light','rim-black','rim-white','tint-medium','rim-bronze','tint-dark','rim-gold','rim-cobalt','rim-chrome','body-hood','body-stripes','body-carbon']
    const metrics=['eligible','preview','equip','drive']
    return `SELECT ${use('build')} AS build, SUM(${rows}) AS summaries, max(${rows}) AS max_sampling, ${visitor('reward-eligible:tuning')} AS evaluated, ${visitor('reward-open:tuning')} AS opened, ${visitor('reward-open:tuning-vip')} AS vip_clicks,
  ${finishes.flatMap(finish=>metrics.map(metric=>`${visitor('reward-'+metric+':'+finish)} AS ${finish.replaceAll('-','_')}_${metric}`)).join(',\n  ')}
${from(hours,['zp_use'])} AND ${use('used')} LIKE '% reward-%'
GROUP BY build ORDER BY evaluated DESC LIMIT 100`
  }},
  ai:{about:'players from a sent note to ChatGPT, a pull request and the game',sql:hours=>`SELECT timestamp, ${slot('zp_use','distinct_id')} AS who, ${slot('zp_use','device')} AS device, ${slot('zp_use','used')} AS used, ${rows} AS sampling
${from(hours,['zp_use'])} AND (${slot('zp_use','used')} LIKE '% request:%' OR ${slot('zp_use','used')} LIKE '% ai:%')
ORDER BY timestamp LIMIT 10000`},
  login:{about:'Wix callback, profile, account panel and automatic recovery per visit',sql:hours=>`SELECT blob3 AS build, blob4 AS device,
  ${loginCount('authenticated')} AS authenticated, ${loginCount('ready')} AS profile_ready,
  ${loginCount('panel')} AS panel_opened, ${loginCount('recovered')} AS recovered, ${loginCount('ended')} AS login_ended,
  ${count("blob8 IN ('wix_sign_in_return','wix_sign_in_start','wix_session')")} AS login_errors,
  ${count("blob8='wix_profile'")} AS profile_errors
${from(hours,['zp_use','zp_fault'])}
GROUP BY build, device ORDER BY authenticated DESC LIMIT 100`},
  voice:{about:'observed runs at each voice stage, by build and device',sql:hours=>`SELECT ${voice('build')} AS build, ${voice('device')} AS device,
  max(${rows}) AS sampling, max(${voice('near_s')}) AS near_s,
  ${stages.map(key=>'max('+voice(key)+') AS v_'+key).join(', ')}
${from(hours,['zp_voice'])}
GROUP BY ${voice('run')}, ${voice('build')}, ${voice('device')}
LIMIT 10000`},
  voicequality:{about:'how nearby voices sounded and whether microphones worked, by build and device',sql:hours=>{
    const q=field=>slot('zp_voice_quality',field),top=field=>`max(${q(field)}) AS ${field}`
    return `SELECT build, device, count() AS runs, round(avg(gaps),1) AS gaps, round(avg(gap_ms)) AS gap_ms, round(avg(dropped),1) AS dropped,
  round(avg(unsent),1) AS unsent, sum(silent) AS silent_mics, sum(losses) AS mic_losses, sum(if(heard_max>0,1,0)) AS heard_runs,
  round(avg(cushion_ms)) AS cushion_ms, max(sampling) AS sampling
FROM (SELECT max(${rows}) AS sampling, ${q('run')} AS run, ${q('build')} AS build, ${q('device')} AS device,
  ${['gaps','gap_ms','dropped','unsent','silent','losses','heard_max','cushion_ms'].map(top).join(', ')}
${from(hours,['zp_voice_quality'])}
GROUP BY run, build, device)
GROUP BY build, device ORDER BY runs DESC LIMIT 100`}},
  opens:{about:'page loads and the share that reached the city, by hour, device and build',sql:hours=>`SELECT intDiv(toUInt32(timestamp),3600)*3600 AS hour, ${open('device')} AS device, ${open('build')} AS build,
  ${opens} AS opens, ${city} AS reached_city, round(100*${city}/${opens},1) AS reached_pct
${from(hours,['zp_open','zp_ready'])}
GROUP BY hour, device, build
HAVING opens > 0
ORDER BY hour DESC, opens DESC
LIMIT 500`},
  faults:{about:'faults by issue, detail and failed file',sql:hours=>`SELECT ${fault('issue')} AS issue, ${fault('detail')} AS detail, ${fault('resource')} AS resource,
  SUM(${rows}) AS faults, count(DISTINCT ${fault('distinct_id')}) AS visitors, max(timestamp) AS last_seen
${from(hours,['zp_fault'])}
GROUP BY issue, detail, resource
ORDER BY faults DESC
LIMIT 100`},
  webgl:{about:'pictures taken away by the browser per 100 minutes of play, by device and system',sql:hours=>`SELECT ${play('device')} AS device, ${play('os')} AS os,
  ${lost} AS losses, round(${played}/60) AS minutes, round(6000*${lost}/${played},2) AS losses_per_100_min
${from(hours,['zp_play','zp_fault'])}
GROUP BY device, os
HAVING minutes > 0
ORDER BY minutes DESC
LIMIT 100`},
  fps:{about:'frame rate while playing, by device and system; the average is weighed by time',sql:hours=>`SELECT ${play('device')} AS device, ${play('os')} AS os,
  round(SUM(${rows}*${play('seconds')})/3600,1) AS hours_played,
  round(SUM(${rows}*${play('seconds')}*${play('fps')})/SUM(${rows}*${play('seconds')}),1) AS fps_avg,
  ${weighed(play('fps'))} AS fps_median, ${weighed(play('script_ms'))} AS script_ms_median,
  round(100*SUM(${rows}*${play('slow_s')})/SUM(${rows}*${play('seconds')}),1) AS slow_pct
${from(hours,['zp_play'])} AND ${play('fps')} > 0 AND ${play('seconds')} > 0
GROUP BY device, os
ORDER BY hours_played DESC
LIMIT 100`},
  perfdiag:{about:'CPU vs WebGL render split, draw calls, triangles and 250 ms+ hitches by build, OS, GPU and preset',sql:hours=>`SELECT ${play('build')} AS build, ${play('os')} AS os, ${play('gpu')} AS gpu,
  ${play('preset')} AS preset, ${play('view')} AS view, count(DISTINCT ${play('distinct_id')}) AS players,
  round(SUM(${rows}*${play('seconds')})/3600,2) AS hours_played,
  round(SUM(${rows}*${play('seconds')}*${play('fps')})/SUM(${rows}*${play('seconds')}),1) AS fps_avg,
  ${weighed(play('fps'))} AS fps_median,
  round(100*SUM(${rows}*${play('slow_s')})/SUM(${rows}*${play('seconds')}),1) AS slow_pct,
  round(SUM(${rows}*${play('seconds')}*${play('script_ms')})/SUM(${rows}*${play('seconds')}),1) AS script_ms,
  round(SUM(${rows}*${play('seconds')}*${play('render_ms')})/SUM(${rows}*${play('seconds')}),1) AS render_ms,
  round(SUM(${rows}*${play('seconds')}*(${play('script_ms')}-${play('render_ms')}))/SUM(${rows}*${play('seconds')}),1) AS update_ms,
  round(SUM(${rows}*${play('seconds')}*${play('draws')})/SUM(${rows}*${play('seconds')})) AS draws,
  round(SUM(${rows}*${play('seconds')}*${play('tris_k')})/SUM(${rows}*${play('seconds')})) AS tris_k,
  round(60*SUM(${rows}*${play('stutter_n')})/SUM(${rows}*${play('seconds')}),2) AS hitches_per_min,
  round(SUM(${rows}*${play('seconds')}*${play('pixel_step')})/SUM(${rows}*${play('seconds')}),2) AS px_step,
  round(SUM(${rows}*${play('seconds')}*${play('relief')})/SUM(${rows}*${play('seconds')}),2) AS relief
${from(hours,['zp_play'])} AND ${play('fps')} > 0 AND ${play('seconds')} > 0
GROUP BY build, os, gpu, preset, view
ORDER BY hours_played DESC
LIMIT 120`},
  perfwatch:{about:'sampled zp_perf frame-pacing (dt_p95, fps_p10), GPU/shadow/probe timing and memory by build, OS, GPU, tier and preset',sql:hours=>`SELECT ${perf('build')} AS build, ${perf('os')} AS os, ${perf('gpu')} AS gpu,
  ${perf('tier')} AS tier, ${perf('preset')} AS preset, count(DISTINCT ${perf('distinct_id')}) AS players,
  round(SUM(${rows}*${perf('weight')}*${perf('seconds')})/3600,2) AS hours_est,
  round(SUM(${rows}*${perf('weight')}*${perf('seconds')}*${perf('fps')})/SUM(${rows}*${perf('weight')}*${perf('seconds')}),1) AS fps_avg,
  round(SUM(${rows}*${perf('weight')}*${perf('seconds')}*${perf('fps_p10')})/SUM(${rows}*${perf('weight')}*${perf('seconds')}),1) AS fps_p10,
  round(SUM(${rows}*${perf('weight')}*${perf('seconds')}*${perf('dt_p95_ms')})/SUM(${rows}*${perf('weight')}*${perf('seconds')}),1) AS dt_p95_ms,
  round(sumIf(${rows}*${perf('weight')}*${perf('seconds')}*${perf('gpu_ms')},${perf('gpu_ms')} > 0)/if(sumIf(${rows}*${perf('weight')}*${perf('seconds')},${perf('gpu_ms')} > 0)>0,sumIf(${rows}*${perf('weight')}*${perf('seconds')},${perf('gpu_ms')} > 0),1.0),1) AS gpu_ms,
  round(SUM(${rows}*${perf('weight')}*${perf('seconds')}*${perf('shadow_ms')})/SUM(${rows}*${perf('weight')}*${perf('seconds')}),2) AS shadow_ms,
  round(SUM(${rows}*${perf('weight')}*${perf('seconds')}*${perf('probe_ms')})/SUM(${rows}*${perf('weight')}*${perf('seconds')}),2) AS probe_ms,
  round(SUM(${rows}*${perf('weight')}*${perf('seconds')}*${perf('draws')})/SUM(${rows}*${perf('weight')}*${perf('seconds')})) AS draws,
  round(SUM(${rows}*${perf('weight')}*${perf('seconds')}*${perf('tris_k')})/SUM(${rows}*${perf('weight')}*${perf('seconds')})) AS tris_k,
  round(SUM(${rows}*${perf('weight')}*${perf('seconds')}*${perf('programs')})/SUM(${rows}*${perf('weight')}*${perf('seconds')})) AS programs,
  round(SUM(${rows}*${perf('weight')}*${perf('seconds')}*${perf('geoms')})/SUM(${rows}*${perf('weight')}*${perf('seconds')})) AS geoms,
  round(SUM(${rows}*${perf('weight')}*${perf('seconds')}*${perf('textures')})/SUM(${rows}*${perf('weight')}*${perf('seconds')})) AS textures,
  round(sumIf(${rows}*${perf('weight')}*${perf('seconds')}*${perf('heap_mb')},${perf('heap_mb')} > 0)/if(sumIf(${rows}*${perf('weight')}*${perf('seconds')},${perf('heap_mb')} > 0)>0,sumIf(${rows}*${perf('weight')}*${perf('seconds')},${perf('heap_mb')} > 0),1.0)) AS heap_mb,
  round(60*SUM(${rows}*${perf('weight')}*${perf('stutter_250')})/SUM(${rows}*${perf('weight')}*${perf('seconds')}),2) AS hitches_250_m,
  round(60*SUM(${rows}*${perf('weight')}*${perf('stutter_500')})/SUM(${rows}*${perf('weight')}*${perf('seconds')}),2) AS hitches_500_m
${from(hours,['zp_perf'])} AND ${perf('seconds')} > 0
GROUP BY build, os, gpu, tier, preset
ORDER BY hours_est DESC
LIMIT 120`},
  perfcheck:{about:'automatic regression diff comparing the newest build against prior builds per (os, gpu) across FPS, p95, GPU/shadow ms, draws and WebGL losses',sql:hours=>`SELECT ${play('build')} AS build, ${play('os')} AS os,
  if(${is('zp_play')},${play('gpu')},if(${is('zp_perf')},${perf('gpu')},${fault('gpu')})) AS gpu,
  min(timestamp) AS first_seen, max(timestamp) AS last_seen,
  sumIf(${rows}*${play('seconds')},${is('zp_play')} AND ${play('fps')} > 0) AS play_s,
  sumIf(${rows}*${play('seconds')}*${play('fps')},${is('zp_play')} AND ${play('fps')} > 0) AS fps_w,
  sumIf(${rows}*${play('slow_s')},${is('zp_play')} AND ${play('fps')} > 0) AS slow_s,
  sumIf(${rows}*${play('seconds')}*${play('script_ms')},${is('zp_play')} AND ${play('fps')} > 0) AS script_w,
  sumIf(${rows}*${play('seconds')}*${play('render_ms')},${is('zp_play')} AND ${play('fps')} > 0) AS render_w,
  sumIf(${rows}*${play('seconds')},${is('zp_play')} AND ${play('draws')} > 0) AS draws_s,
  sumIf(${rows}*${play('seconds')}*${play('draws')},${is('zp_play')} AND ${play('draws')} > 0) AS draws_w,
  sumIf(${rows}*${play('seconds')}*${play('tris_k')},${is('zp_play')} AND ${play('tris_k')} > 0) AS tris_w,
  sumIf(${rows}*${play('stutter_n')},${is('zp_play')} AND ${play('fps')} > 0) AS stutter,
  sumIf(${rows}*${perf('weight')}*${perf('seconds')},${is('zp_perf')} AND ${perf('seconds')} > 0) AS perf_s,
  sumIf(${rows}*${perf('weight')}*${perf('seconds')}*${perf('dt_p95_ms')},${is('zp_perf')} AND ${perf('seconds')} > 0) AS p95_w,
  sumIf(${rows}*${perf('weight')}*${perf('seconds')}*${perf('fps_p10')},${is('zp_perf')} AND ${perf('seconds')} > 0) AS p10_w,
  sumIf(${rows}*${perf('weight')}*${perf('seconds')},${is('zp_perf')} AND ${perf('gpu_ms')} > 0) AS gpu_s,
  sumIf(${rows}*${perf('weight')}*${perf('seconds')}*${perf('gpu_ms')},${is('zp_perf')} AND ${perf('gpu_ms')} > 0) AS gpu_w,
  sumIf(${rows}*${perf('weight')}*${perf('seconds')}*${perf('shadow_ms')},${is('zp_perf')} AND ${perf('seconds')} > 0) AS shadow_w,
  sumIf(${rows}*${perf('weight')}*${perf('seconds')}*${perf('probe_ms')},${is('zp_perf')} AND ${perf('seconds')} > 0) AS probe_w,
  sumIf(${rows}*${perf('weight')}*${perf('seconds')}*${perf('programs')},${is('zp_perf')} AND ${perf('seconds')} > 0) AS prog_w,
  sumIf(${rows}*${perf('weight')}*${perf('seconds')},${is('zp_perf')} AND ${perf('heap_mb')} > 0) AS heap_s,
  sumIf(${rows}*${perf('weight')}*${perf('seconds')}*${perf('heap_mb')},${is('zp_perf')} AND ${perf('heap_mb')} > 0) AS heap_w,
  ${lost} AS webgl
${from(hours,['zp_play','zp_perf','zp_fault'])}
GROUP BY build, os, gpu
HAVING play_s >= 30 OR perf_s >= 30 OR webgl > 0
ORDER BY last_seen DESC
LIMIT 500`},
  lobby:{about:'how far people get in the start lobby, and how long they wait for the city after the last button',sql:hours=>`SELECT device, build, sum(w) AS lobbies,
  sum(w*place) AS picked_place, sum(w*weather) AS picked_weather, sum(if(go_ms>0,w,0)) AS pressed_go, sum(if(go_ms>0 AND ready_ms>0,w,0)) AS reached_city,
  round(sum(if(go_ms>0 AND ready_ms>go_ms,w*(ready_ms-go_ms),0.0))/sum(if(go_ms>0 AND ready_ms>0,w,0))/1000,1) AS wait_avg_s,
  sum(if(go_ms>0 AND ready_ms>go_ms+5000,w,0)) AS waited_over_5s, sum(w*slow) AS press_over_1s
FROM (SELECT ${open('run')} AS run, ${open('device')} AS device, ${open('build')} AS build, max(${rows}) AS w,
  max(if(${step('place')},1,0)) AS place, max(if(${step('weather')},1,0)) AS weather,
  max(if(${step('go')},${open('run_ms')},0.0)) AS go_ms, max(if(${is('zp_ready')},${open('run_ms')},0.0)) AS ready_ms,
  max(if(${step('press-1000')} OR ${step('press-3000')},1,0)) AS slow, max(if(${step('open')},1,0)) AS seen
${from(hours,['zp_stage','zp_ready'])}
GROUP BY run, device, build)
WHERE seen = 1
GROUP BY device, build
ORDER BY lobbies DESC
LIMIT 100`},
  hidden:{about:'computers and phones that hid or closed the tab while the city loaded: how many cities finished out of sight, and how many players came in after all',sql:hours=>`SELECT device, build, sum(w) AS runs, sum(w*away) AS hid_or_closed,
  sum(w*built) AS built_hidden, sum(w*away*ready) AS hid_then_ready, sum(w*built*ready) AS built_hidden_then_ready
FROM (SELECT ${open('run')} AS run, ${open('device')} AS device, ${open('build')} AS build, max(${rows}) AS w,
  max(if(${is('zp_leave')} AND ${slot('zp_leave','stage')}='city',1,0)) AS away,
  max(if(${step('hidden')},1,0)) AS built, max(if(${is('zp_ready')},1,0)) AS ready
${from(hours,['zp_stage','zp_leave','zp_ready'])}
GROUP BY run, device, build)
GROUP BY device, build
ORDER BY runs DESC
LIMIT 100`},
  loops:{about:'visitors whose page keeps reloading without reaching the city',sql:hours=>`SELECT ${open('distinct_id')} AS visitor, ${open('device')} AS device, ${open('os')} AS os, ${open('build')} AS build,
  ${opens} AS opens, ${city} AS reached_city, ${count(is('zp_fault'))} AS faults
${from(hours,['zp_open','zp_ready','zp_fault'])}
GROUP BY visitor, device, os, build
HAVING opens >= 10
ORDER BY opens DESC
LIMIT 50`},
  android:{about:'Android app by day: APK taps, first starts (the closest thing to installs) and visits that played in it',sql:hours=>`SELECT intDiv(toUInt32(timestamp),86400)*86400 AS day, index1 AS event,
  SUM(${rows}) AS events, count(DISTINCT ${open('distinct_id')}) AS visitors
${from(hours,['zp_app_download','zp_app_first_start','zp_started'])} AND (index1 != 'zp_started' OR ${slot('zp_started','app')}='android')
GROUP BY day, event
ORDER BY day DESC, event
LIMIT 300`},
  idle:{about:'players who stopped touching the game: still-N and ride-N count minutes online, then leave and return',sql:hours=>`SELECT ${slot('zp_idle','action')} AS action,
  SUM(${rows}) AS times, count(DISTINCT ${slot('zp_idle','distinct_id')}) AS players
${from(hours,['zp_idle'])}
GROUP BY action
ORDER BY times DESC
LIMIT 100`},
  restarts:{about:'minutes when 10 or more players lost the city together, and how fast they came back',sql:hours=>`SELECT formatDateTime(timestamp,'%Y-%m-%d %H:%i') AS minute,
  ${count(is('zp_disconnect'))} AS disconnects, ${count(is('zp_reconnect'))} AS reconnects, ${count(restarted)} AS restarts,
  quantileExactWeighted(0.5)(${back('duration_ms')},if(${restarted},${rows},0)) AS p50_ms,
  quantileExactWeighted(0.95)(${back('duration_ms')},if(${restarted},${rows},0)) AS p95_ms
${from(hours,['zp_disconnect','zp_reconnect'])}
GROUP BY minute
HAVING disconnects >= 10
ORDER BY minute DESC
LIMIT 100`},
  // Written by the relay itself (relay/hostStats.js), so there is no player traffic column.
  hosts:{about:'how often the player who leads the street changes, per hour of leading, and how long followers waited',sql:hours=>`SELECT intDiv(toUInt32(timestamp),3600)*3600 AS hour,
  round(SUM(${rows}*double6)/3600,1) AS hosted_h, round(SUM(${rows}*double7)/3600,1) AS followed_h,
  SUM(${rows}*double1) AS gone, SUM(${rows}*double2) AS unable, SUM(${rows}*double3) AS silent, SUM(${rows}*double4) AS met,
  SUM(${rows}*double5) AS spared,
  round(60*SUM(${rows}*(double1+double2+double3+double4))/SUM(${rows}*double6),3) AS changes_min,
  round(60*SUM(${rows}*double5)/SUM(${rows}*double6),3) AS spared_min,
  round(SUM(${rows}*double9)/if(SUM(${rows}*double8)>0,SUM(${rows}*double8),1.0)) AS gap_avg_ms, MAX(double10) AS gap_max_ms
FROM ${dataset}
WHERE timestamp > NOW() - INTERVAL '${hours}' HOUR AND index1='zp_hosts' AND double6>0
GROUP BY hour
ORDER BY hour DESC
LIMIT 100`},
  // Hidden and prerendered pages open without anyone looking, so visible_opens counts shown='visible' only.
  funnel:{about:'load funnel by build and device: all and visible opens, reached the city, first move, active minute',sql:hours=>`SELECT ${open('build')} AS build, ${open('device')} AS device, ${open('os')} AS os,
  ${opens} AS opens, sumIf(${rows}*(1+${open('repeats')}),${is('zp_open')} AND ${open('shown')}='visible') AS visible_opens,
  ${city} AS reached_city, ${count(is('zp_first_move'))} AS first_move, ${count(is('zp_active60'))} AS active60,
  round(100*${city}/${opens},1) AS reached_pct,
  round(100*${city}/if(sumIf(${rows}*(1+${open('repeats')}),${is('zp_open')} AND ${open('shown')}='visible')>0,sumIf(${rows}*(1+${open('repeats')}),${is('zp_open')} AND ${open('shown')}='visible'),1.0),1) AS visible_pct,
  round(100*${count(is('zp_first_move'))}/if(${city}>0,${city},1),1) AS moved_pct
${from(hours,['zp_open','zp_ready','zp_first_move','zp_active60'])}
GROUP BY build, device, os
HAVING opens > 0
ORDER BY opens DESC
LIMIT 200`},
  builds:{about:'faults per build and issue, latest fault first; compare builds with funnel for their opens',sql:hours=>`SELECT ${open('build')} AS build, ${fault('issue')} AS issue,
  SUM(${rows}) AS faults, count(DISTINCT ${fault('distinct_id')}) AS visitors, min(timestamp) AS first_seen, max(timestamp) AS last_seen
${from(hours,['zp_fault'])}
GROUP BY build, issue
ORDER BY last_seen DESC, faults DESC
LIMIT 300`},
  details:{about:'faults by issue, detail, failed file, stage, system and graphics chip',sql:hours=>`SELECT ${fault('issue')} AS issue, ${fault('detail')} AS detail, ${fault('resource')} AS resource,
  ${fault('stage')} AS stage, ${fault('os')} AS os, ${fault('graphics')} AS graphics, ${fault('gpu')} AS gpu, ${fault('shown')} AS shown,
  SUM(${rows}) AS faults, count(DISTINCT ${fault('distinct_id')}) AS visitors,
  round(quantileExactWeighted(0.5)(${fault('run_ms')},${rows})/1000) AS since_open_s, max(timestamp) AS last_seen
${from(hours,['zp_fault'])}
GROUP BY issue, detail, resource, stage, os, graphics, gpu, shown
ORDER BY issue, faults DESC
LIMIT 300`},
  ioswebgl:{about:'pictures lost on iOS and iPadOS, by device, graphics chip, stage and whether the page was hidden',sql:hours=>`SELECT ${fault('device')} AS device, ${fault('gpu')} AS gpu, ${fault('stage')} AS stage, ${fault('graphics')} AS graphics,
  ${fault('shown')} AS shown, ${fault('place')} AS place, SUM(${rows}) AS losses, count(DISTINCT ${fault('distinct_id')}) AS visitors,
  round(quantileExactWeighted(0.5)(${fault('run_ms')},${rows})/1000) AS since_open_s
${from(hours,['zp_fault'])} AND ${fault('issue')}='webgl' AND ${fault('os')}='ios'
GROUP BY device, gpu, stage, graphics, shown, place
ORDER BY losses DESC
LIMIT 100`},
  androidfps:{about:'Android frame rate while playing, by graphics chip and picture quality',sql:hours=>`SELECT ${play('gpu')} AS gpu, ${play('device')} AS device, ${play('view')} AS view,
  round(SUM(${rows}*${play('seconds')})/3600,1) AS hours_played,
  ${weighed(play('fps'))} AS fps_median,
  round(100*SUM(${rows}*${play('slow_s')})/SUM(${rows}*${play('seconds')}),1) AS slow_pct,
  count(DISTINCT ${play('distinct_id')}) AS visitors
${from(hours,['zp_play'])} AND ${play('os')}='android' AND ${play('fps')} > 0 AND ${play('seconds')} > 0
GROUP BY gpu, device, view
ORDER BY hours_played DESC
LIMIT 100`},
  referrals:{about:'Referral steps, login retention and server credit by provider and webview',sql:hours=>`SELECT blob8 AS step, blob9 AS way, blob10 AS reason, blob6 AS webview,
  SUM(${rows}) AS events, count(DISTINCT blob2) AS visitors
${from(hours,['zp_account'])} AND blob8 LIKE 'ref%'
GROUP BY step, way, reason, webview
ORDER BY step, events DESC`},
  accounts:{about:'sign-in and sign-up steps by hour, step, way, reason, build and device (needs the relay update)',sql:hours=>`SELECT intDiv(toUInt32(timestamp),3600)*3600 AS hour,
  blob8 AS step, blob9 AS way, blob10 AS reason, blob3 AS build, blob4 AS device, blob5 AS os,
  SUM(${rows}) AS events, count(DISTINCT blob2) AS visitors
${from(hours,['zp_account'])} AND blob8 IN ('start','ok','fail')
GROUP BY hour, step, way, reason, build, device, os
ORDER BY hour DESC, events DESC
LIMIT 500`},
  accountfaults:{about:'account and sign-in faults the relay already stores, by hour, issue, detail, build and device',sql:hours=>`SELECT intDiv(toUInt32(timestamp),3600)*3600 AS hour, ${fault('issue')} AS issue, ${fault('detail')} AS detail,
  ${fault('build')} AS build, ${fault('device')} AS device, ${fault('os')} AS os, SUM(${rows}) AS faults, count(DISTINCT ${fault('distinct_id')}) AS visitors
${from(hours,['zp_fault'])} AND (${fault('issue')} LIKE 'wix%' OR ${fault('issue')}='account')
GROUP BY hour, issue, detail, build, device, os
ORDER BY hour DESC, faults DESC
LIMIT 500`},
  players:{about:'signed-in accounts by play time, with days active; the account key is a hash, see docs/play-metrics.md',sql:hours=>`SELECT ${play('account')} AS account, intDiv(toUInt32(timestamp)+${israel},86400) AS day,
  ${play('device')} AS device, ${play('os')} AS os, sum(${rows}*${play('seconds')}) AS seconds,
  count(DISTINCT ${play('distinct_id')}) AS browsers, max(timestamp) AS last
${from(hours,['zp_play'])} AND ${play('account')} != ''
GROUP BY account, day, device, os
ORDER BY seconds DESC
LIMIT 10000`},
  retention:{about:'visitors who reached the city on each Israel day and came back the next day or seven days later, by device',sql:hours=>`SELECT SUM(${rows}) AS samples, ${slot('zp_ready','distinct_id')} AS who, intDiv(toUInt32(timestamp)+${israel},86400) AS day,
  ${slot('zp_ready','device')} AS device
${from(hours,['zp_ready'])}
GROUP BY who, day, device
LIMIT 100000`},
  retentionaccounts:{about:'signed-in accounts that reached the city on each Israel day and came back on D+1 or D+7, by device',sql:hours=>`SELECT SUM(${rows}) AS samples, ${slot('zp_ready','account')} AS who, intDiv(toUInt32(timestamp)+${israel},86400) AS day,
  ${slot('zp_ready','device')} AS device
${from(hours,['zp_ready'])} AND ${slot('zp_ready','account')} != ''
GROUP BY who, day, device
LIMIT 100000`},
  daily:{about:'next-day return of those who did the task of the day or the evening match, against the others, guests and accounts apart',sql:hours=>`SELECT SUM(${rows}) AS samples, ${slot('zp_ready','distinct_id')} AS who, intDiv(toUInt32(timestamp)+${israel},86400) AS day,
  max(if(${is('zp_ready')} AND ${slot('zp_ready','account')}!='',1,0)) AS member,
  max(if(${is('zp_use')} AND ${use('used')} LIKE '% daily:done-%',1,0)) AS done,
  max(if(${is('zp_use')} AND ${use('used')} LIKE '% evening:paid-%',1,0)) AS evening
${from(hours,['zp_ready','zp_use'])}
GROUP BY who, day
LIMIT 100000`},
  districts:{about:'active minutes and visitors by city district and device, on foot, driving and riding',sql:hours=>`SELECT ${use('device')} AS device,
${districtCodes.map(code=>`  count(DISTINCT if(${inDistrict(code)}>0,${use('distinct_id')},''))-max(if(${inDistrict(code)}>0,0,1)) AS ${code}_visitors,
  ${districtSeconds(code,0)} AS ${code}_walk, ${districtSeconds(code,5)} AS ${code}_drive, ${districtSeconds(code,10)} AS ${code}_ride`).join(',\n')}
${from(hours,['zp_use'])} AND ${use('districts')} != ''
GROUP BY device
LIMIT 10`},
  match:{about:'hourly match at Slavutych: attendance summaries per match, minutes watched, share led by the notice or the map',sql:hours=>`SELECT ${slot('zp_match','kickoff')} AS kickoff, ${slot('zp_match','came')} AS came, ${slot('zp_match','stand')} AS stand,
  ${slot('zp_match','flag')} AS flag, ${slot('zp_match','whistle')} AS whistle, ${slot('zp_match','device')} AS device,
  SUM(${rows}) AS summaries, sum(${rows}*${slot('zp_match','seconds')}) AS seconds, sum(${rows}*${slot('zp_match','goals')}) AS goals
${from(hours,['zp_match'])} AND ${slot('zp_match','forced')} != 'yes'
GROUP BY kickoff, came, stand, flag, whistle, device
ORDER BY kickoff DESC
LIMIT 5000`},
  raceCreator:{about:'Community race visitors by action. Each column counts distinct players in the selected window.',sql:hours=>`SELECT
${['link','blank','remix','place','rules','settings','review','test','publish-tap','publish','duplicate','detail','play','finish','rate'].map(k=>{
    const seen=`position(' race-maker:${k} ' IN ${use('used')})>0`
    return `  count(DISTINCT if(${seen},${use('distinct_id')},''))-max(if(${seen},0,1)) AS ${k.replace('-','_')}_visitors`
  }).join(',\n')},
  SUM(if(position(' gold-error:' IN ${use('used')})>0,${rows},0)) AS shared_catalog_errors
${from(hours,['zp_use'])}`},
  creator:{about:'Cops vs Robbers visitors by action. Each column counts distinct players in the selected window.',sql:hours=>`SELECT
${['shown','map','map-play','post','post-create','street','street-play','street-games','menu','menu-create','map-create','open','demo','browse','edit','blank','bases','place','gold','rules','settings','review','publish-tap','duplicate','remix','test','won-cops','won-robbers','publish','share','link','detail','community','played','like','dislike','official','blocked'].map(k=>{
    const seen=`position(' gold:${k} ' IN ${use('used')})>0`
    return `  count(DISTINCT if(${seen},${use('distinct_id')},''))-max(if(${seen},0,1)) AS ${k.replace('-','_')}_visitors`
  }).join(',\n')},
  SUM(if(position(' gold-error:' IN ${use('used')})>0,${rows},0)) AS error_reports
${from(hours,['zp_use'])}`},
  goldruns:{about:'Cops vs Robbers outcomes, duration and repeat play by mode and side',sql:hours=>`SELECT blob8 AS mode_side,blob9 AS outcome,SUM(${rows}) AS events,count(DISTINCT blob2) AS visitors,avg(double5) AS seconds
${from(hours,['zp_mission'])} AND position('gold-' IN blob8)=1
GROUP BY mode_side,outcome ORDER BY events DESC`},
  rallies:{about:'events of the whole city: invitations seen, answers and results, by kind and step',sql:hours=>`SELECT ${rally('kind')} AS kind, ${rally('step')} AS step, ${rally('detail')} AS detail,
  SUM(${rows}) AS events, count(DISTINCT ${rally('distinct_id')}) AS visitors,
  ${weighed(rally('people'))} AS people_median, ${weighed(rally('mine'))} AS mine_median, ${weighed(rally('rank'))} AS rank_median, ${weighed(rally('lead'))} AS lead_median
${from(hours,['zp_rally'])}
GROUP BY kind, step, detail
ORDER BY kind, events DESC
LIMIT 100`},
  football:{about:'five-a-side with other people: is it good. Offer, sign-up, start, finish, replay and votes, with the quality of the connection',sql:hours=>{
    const step=(name,detail)=>`${ball('step')}='${name}'`+(detail?` AND ${ball('detail')}='${detail}'`:''),who=test=>`count(DISTINCT if(${test},${ball('distinct_id')},''))-max(if(${test},0,1))`
    const mean=(field,test=step('finish'))=>`sumIf(${rows}*${ball(field)},${test})/sumIf(${rows},${test})`
    return `SELECT ${ball('device')} AS device,
  ${who(step('shown'))} AS saw_offer, ${who(step('join'))} AS signed_up, ${who(step('start'))} AS started, ${who(step('finish'))} AS finished,
  ${who(step('finish')+` AND ${ball('matches')}>=2`)} AS played_again, ${who(step('watch'))} AS watched,
  sumIf(${rows},${step('start')}) AS starts, sumIf(${rows},${step('finish')}) AS finishes, sumIf(${rows},${step('quit','left')}) AS quits, sumIf(${rows},${step('lost')}) AS lost_places,
  sumIf(${rows},${step('vote','good')}) AS votes_good, sumIf(${rows},${step('vote','bad')}) AS votes_bad,
  ${mean('people')} AS people_per_match, ${mean('goals')} AS own_goals_each, ${mean('ours')}+${mean('theirs')} AS goals_per_match, ${mean('idle_s')} AS idle_s,
  ${mean('seconds',step('quit','left'))} AS quit_after_s, ${mean('rtt_ms')} AS rtt_ms, ${mean('gap_ms')} AS longest_gap_ms, ${mean('fix_cm')} AS correction_cm
${from(hours,['zp_football'])}
GROUP BY device
LIMIT 10`}},
  modes:{about:'every mode with other people but five-a-side (see football), step by step: offer, sign-up, start, finish, votes and the quality of the connection',sql:hours=>`SELECT ${party('mode')} AS mode, ${party('step')} AS step, ${party('detail')} AS detail,
  SUM(${rows}) AS events, count(DISTINCT ${party('distinct_id')}) AS visitors,
  ${weighed(party('people'))} AS people_median, ${weighed(party('seconds'))} AS seconds_median, ${weighed(party('hits'))} AS hits_median,
  ${weighed(party('rtt_ms'))} AS rtt_ms_median, ${weighed(party('fix_cm'))} AS correction_cm_median
${from(hours,['zp_mode'])}
GROUP BY mode, step, detail
ORDER BY mode, events DESC
LIMIT 100`},
  lobbyexit:{about:'pages hidden or closed before the city was ready, by the lobby step they were on: whether Start was pressed, whether the city was ready, and whether the lobby went in by itself',
  sql:hours=>`SELECT device, build, if(who='', '-', who) AS lobby_who, if(step_at_exit='', '-', step_at_exit) AS lobby_step,
  sum(w) AS left_loading, sum(if(step_at_exit!='',w,0)) AS left_in_lobby,
  sum(if(went_go='1',w,0)) AS pressed_go, sum(if(went_auto='1',w,0)) AS auto_entered,
  sum(if(was_ready='1',w,0)) AS city_ready, sum(if(step_at_exit NOT IN ('','wait') AND was_ready='1',w,0)) AS ready_but_still_choosing
FROM (SELECT ${open('run')} AS run, ${open('device')} AS device, ${open('build')} AS build, max(${rows}) AS w,
  argMax(${slot('zp_leave','lobby_step')}, timestamp) AS step_at_exit,
  argMax(${slot('zp_leave','lobby_go')}, timestamp) AS went_go, argMax(${slot('zp_leave','lobby_ready')}, timestamp) AS was_ready, argMax(${slot('zp_leave','lobby_auto')}, timestamp) AS went_auto, argMax(${slot('zp_leave','lobby_who')}, timestamp) AS who
${from(hours,['zp_leave'])}
GROUP BY run, device, build)
GROUP BY device, build, lobby_who, lobby_step
ORDER BY left_loading DESC
LIMIT 100`},
  volume:{about:'points written per event, to compare with the plan limits',sql:hours=>`SELECT index1 AS event, SUM(${rows}) AS points
FROM ${dataset}
WHERE timestamp > NOW() - INTERVAL '${hours}' HOUR
GROUP BY event
ORDER BY points DESC
LIMIT 100`}
}

export async function query(sql,{account=process.env.CLOUDFLARE_ACCOUNT_ID,token=process.env.CLOUDFLARE_API_TOKEN,request=fetch}={}){
  if(!account||!token)throw Error('Set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN (permission: Account > Account Analytics > Read).')
  const response=await request(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(account)}/analytics_engine/sql`,
    {method:'POST',headers:{Authorization:`Bearer ${token}`},body:sql+'\nFORMAT JSON'})
  const text=await response.text()
  if(!response.ok)throw Error(`Analytics Engine answered ${response.status}: ${text.slice(0,500)}`)
  return JSON.parse(text).data
}

async function main(args){
  const flag=name=>{const at=args.indexOf(name);return at>=0&&args.splice(at,1).length>0}
  const json=flag('--json'),print=flag('--print'),at=args.indexOf('--hours')
  const days=args.indexOf('--days')
  if(days>=0&&at>=0)throw Error('Use either --hours or --days')
  // Retention starts with the data, on 1 January 2027, unless a period is given.
  const wanted=args.find(a=>a==='retention'||a==='retentionaccounts'||a==='daily')
  const since=Math.max(24,Math.ceil((Date.now()-Date.UTC(2026,11,31,22))/3600000))
  const hours=at>=0?Number(args.splice(at,2)[1]):days>=0?24*Number(args.splice(days,2)[1]):wanted?since:24
  if(!Number.isInteger(hours)||hours<1)throw Error('--hours takes a whole number, for example --hours 48')
  const [name,rest]=args
  if(!name){for(const [key,{about}] of Object.entries(queries))console.log(key.padEnd(8),about);return}
  if(name==='slots'){
    const chosen=rest?[rest]:Object.keys(events)
    if(rest&&!Object.hasOwn(events,rest))throw Error(`No event ${rest}. Events: ${Object.keys(events).join(', ')}`)
    for(const event of chosen)console.log(event+'\n  '+slots(event).map(s=>s.column+' '+s.field).join('\n  '))
    return
  }
  if(name==='sql'&&!rest)throw Error('Pass the SQL text after sql.')
  if(name!=='sql'&&!Object.hasOwn(queries,name))throw Error(`No query ${name}. Ready ones: ${Object.keys(queries).join(', ')}, or use sql "SELECT ..."`)
  const sql=name==='sql'?rest:queries[name].sql(hours)
  if(print)return console.log(sql)
  const records=await query(sql)
  const found=name==='voice'?voiceSummary(records):name==='players'?playersSummary(records):name==='match'?matchSummary(records):name==='districts'?districtsSummary(records):name==='aisteps'?stepsSummary(records):name==='ai'?aiSummary(records,await playerPulls(hours)):
    name==='perfcheck'?perfCheckSummary(records):
    name==='retention'||name==='retentionaccounts'?retentionSummary(records):name==='daily'?dailySummary(records):records
  if(json)return console.log(JSON.stringify(found,null,1))
  if(!found.length)return console.log('No rows.')
  console.table(found.map(row=>'hour' in row?{...row,hour:new Date(row.hour*1000).toISOString().slice(0,13)+'h'}:
    'day' in row?{...row,day:new Date(row.day*1000).toISOString().slice(0,10)}:row))
}
if(import.meta.url===pathToFileURL(process.argv[1]??'').href)main(process.argv.slice(2)).catch(error=>{console.error(error.message);process.exitCode=1})
