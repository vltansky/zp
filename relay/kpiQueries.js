// The numbers of the admin page /zp-kpi, as SQL for Workers Analytics Engine.
// People are counted by browser (distinct_id), not by page load: a page that
// reloads itself every second would otherwise drown everybody else.
import {dataset,slot} from '../src/telemetryWire.ts'

const rows='_sample_interval'
const who=slot('zp_open','distinct_id'),device=slot('zp_open','device')
const play=field=>slot('zp_play',field)
// Days are counted in Israel winter time, as in qa/telemetrySql.mjs.
export const dayShift=7200
const day=`intDiv(toUInt32(timestamp)+${dayShift},86400)`
const from=hours=>`FROM ${dataset} WHERE timestamp > NOW() - INTERVAL '${hours}' HOUR AND ${slot('zp_open','traffic')}='player'`
const only=(...names)=>`index1 IN (${names.map(n=>`'${n}'`).join(',')})`
const frames=`sum(${rows}*${play('seconds')}*${play('fps')}) AS frames, sum(${rows}*${play('seconds')}) AS seconds, count(DISTINCT ${who}) AS visitors`
const measured=`${only('zp_play')} AND ${play('fps')} > 0 AND ${play('seconds')} > 0`
// A hidden or prerendered page opened without anyone looking at it.
const looked=`(index1!='zp_open' OR ${slot('zp_open','shown')}='visible')`

export const periods=[24,168,720]
// A day is known to have "come back" only when the later day is over.
const cohortDays=14

export const kpiQueries=(hours,today)=>{
  const days=Array.from({length:cohortDays},(_,i)=>today-i)
  const bucket=hours===24?'intDiv(toUInt32(timestamp),3600)':day
  return {
    start:`SELECT min(toUInt32(timestamp)) AS at FROM ${dataset}`,
    steps:`SELECT if(timestamp > NOW() - INTERVAL '${hours}' HOUR,1,0) AS current, index1 AS event, ${device} AS device,
  count(DISTINCT ${who}) AS visitors, SUM(${rows}) AS events, sumIf(${rows}*${play('seconds')},index1='zp_play') AS seconds
${from(hours*2)} AND ${only('zp_open','zp_ready','zp_first_move','zp_active60','zp_play')} AND ${looked}
GROUP BY current, event, device LIMIT 200`,
    series:`SELECT ${bucket} AS bucket, index1 AS event,
  count(DISTINCT ${who}) AS visitors, sumIf(${rows}*${play('seconds')},index1='zp_play') AS seconds
${from(hours)} AND ${only('zp_ready','zp_play')}
GROUP BY bucket, event LIMIT 1000`,
    sources:`SELECT ${slot('zp_started','referring_domain')} AS domain, ${slot('zp_started','utm_source')} AS utm, count(DISTINCT ${who}) AS visitors
${from(hours)} AND ${only('zp_started')}
GROUP BY domain, utm ORDER BY visitors DESC LIMIT 300`,
    // An average over playing time: a long visit weighs more than a short one.
    fps:`SELECT if(timestamp > NOW() - INTERVAL '${hours}' HOUR,1,0) AS current, ${device} AS device, ${slot('zp_play','os')} AS os,
  ${frames}, sum(${rows}*${play('slow_s')}) AS slow
${from(hours*2)} AND ${measured}
GROUP BY current, device, os LIMIT 50`,
    fpsSeries:`SELECT ${bucket} AS bucket, ${slot('zp_play','os')} AS os, ${frames}
${from(hours)} AND ${measured}
GROUP BY bucket, os LIMIT 1000`,
    signups:`SELECT if(timestamp > NOW() - INTERVAL '${hours}' HOUR,1,0) AS current, count(DISTINCT ${who}) AS visitors
${from(hours*2)} AND ${only('zp_account')} AND ${slot('zp_account','step')}='ok' AND ${slot('zp_account','reason')}='new'
GROUP BY current LIMIT 2`,
    faults:`SELECT ${slot('zp_fault','issue')} AS issue, count(DISTINCT ${who}) AS visitors
${from(hours)} AND ${only('zp_fault')}
GROUP BY issue ORDER BY visitors DESC LIMIT 6`,
    // One row per first day, with how many of its players were seen on each later day.
    // The browser ID lives 30 days, so a longer look back would add nothing.
    cohorts:`SELECT first, count() AS players, ${days.map(d=>`sum(d${d}) AS d${d}`).join(', ')}
FROM (SELECT ${who} AS who, min(${day}) AS first, ${days.map(d=>`max(if(${day}=${d},1,0)) AS d${d}`).join(', ')}
${from(35*24)} AND ${only('zp_ready')} GROUP BY who)
GROUP BY first ORDER BY first LIMIT 50`
  }
}

// l.threads.com and www.threads.com are one place, and so is the label Threads adds itself.
const names={ig_text_post_permalink:'threads.com','threads.net':'threads.com',ig:'instagram.com',fb:'facebook.com','com.google.android.gm':'gmail.com'}
function sourceName(domain,utm){
  const raw=(utm||domain||'direct').toLowerCase().replace(/^(?:www|l|lm|m|out)\./,'')
  return names[raw]??raw
}

const share=(a,b)=>b?a/b:null
// Systems with a line of their own on the graph. Fewer players than this in one
// hour or day say more about who came than about the game.
const systems=['ios','android','win','mac'],enough=10
const groups=[['phone'],['phone','ios'],['phone','android'],['desktop'],['desktop','win'],['desktop','mac'],['desktop','linux']]
function frameRate(data,ats,comparable){
  const mean=(current,[device,os])=>{
    const of=data.fps.filter(r=>Number(r.current)===current&&r.device===device&&(!os||r.os===os)),sum=field=>of.reduce((n,r)=>n+Number(r[field]),0)
    return {fps:share(sum('frames'),sum('seconds')),slow:share(sum('slow'),sum('seconds')),players:sum('visitors')}
  }
  return {groups:groups.map(g=>({device:g[0],os:g[1]??'',...mean(1,g),before:comparable?mean(0,g).fps:null})).filter(g=>g.players),
    series:ats.map(at=>({at,...Object.fromEntries(systems.map(os=>{
      const r=data.fpsSeries.find(r=>Number(r.bucket)===at&&r.os===os)
      return [os,r&&Number(r.visitors)>=enough?share(Number(r.frames),Number(r.seconds)):null]
    }))}))}
}
export function kpiSummary(hours,now,data){
  const today=Math.floor((now/1000+dayShift)/86400),start=Number(data.start[0]?.at)||0
  const add=(list,test,field='visitors')=>list.filter(test).reduce((sum,r)=>sum+Number(r[field]),0)
  const period=(current,device)=>{
    const of=(event,field)=>add(data.steps,r=>Number(r.current)===current&&r.event===event&&(!device||r.device===device),field)
    const opened=of('zp_open'),reached=of('zp_ready'),seconds=of('zp_play','seconds')
    return {opened,reached,moved:of('zp_first_move'),minute:of('zp_active60'),hours:seconds/3600,
      reachedShare:share(reached,opened),minutesEach:share(seconds/60,reached)}
  }
  const signups=current=>add(data.signups,r=>Number(r.current)===current)
  // Half-recorded earlier periods would make every number look like growth.
  const comparable=start>0&&start<=now/1000-2*hours*3600
  const buckets=new Map()
  for(const r of data.series){
    const key=Number(r.bucket),b=buckets.get(key)??{at:key,players:0,hours:0}
    if(r.event==='zp_ready')b.players=Number(r.visitors)
    else b.hours=Number(r.seconds)/3600
    buckets.set(key,b)
  }
  const last=hours===24?Math.floor(now/3600000):today,size=hours/(hours===24?1:24)
  const firstBucket=hours===24?Math.floor(start/3600):Math.floor((start+dayShift)/86400)
  const series=Array.from({length:size},(_,i)=>last-size+1+i).filter(at=>at>=firstBucket).map(at=>buckets.get(at)??{at,players:0,hours:0})
  const sources=new Map()
  for(const r of data.sources){
    const name=sourceName(r.domain,r.utm)
    sources.set(name,(sources.get(name)??0)+Number(r.visitors))
  }
  const ranked=[...sources].map(([name,players])=>({name,players})).sort((a,b)=>b.players-a.players)
  const other=ranked.slice(8).reduce((sum,s)=>sum+s.players,0)
  const seen=(cohort,d)=>Number(cohort['d'+d])||0
  const cohorts=data.cohorts.map(c=>({...c,first:Number(c.first),players:Number(c.players)}))
  const days=Array.from({length:cohortDays},(_,i)=>today-i).filter(d=>d>=Math.floor((start+dayShift)/86400)).map(d=>{
    const own=cohorts.find(c=>c.first===d),fresh=own?.players??0
    const back=n=>own&&today>d+n?share(seen(own,d+n),fresh):null
    return {day:d,players:cohorts.reduce((sum,c)=>sum+seen(c,d),0),fresh,nextDay:back(1),week:back(7)}
  })
  // The whole shown history in one number, weighed by how many people each day brought.
  const known=days.filter(d=>d.nextDay!==null),cameBack=known.reduce((s,d)=>s+d.nextDay*d.fresh,0),could=known.reduce((s,d)=>s+d.fresh,0)
  return {hours,at:now,start,now:{...period(1),signups:signups(1)},before:comparable?{...period(0),signups:signups(0)}:null,
    nextDay:share(cameBack,could),series,frameRate:frameRate(data,series.map(b=>b.at),comparable),
    devices:['phone','desktop'].map(device=>({device,...period(1,device)})),
    sources:other?[...ranked.slice(0,8),{name:'other',players:other}]:ranked,days,
    faults:data.faults.map(r=>({issue:r.issue,players:Number(r.visitors)}))}
}
