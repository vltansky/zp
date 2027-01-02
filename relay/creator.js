import {badgeCheck} from './badge.js'
import {readBadge} from '../src/roleBadge.ts'
import {Gold,complete,valid} from '../src/games/creator/gold.ts'
import {validTrack} from '../src/games/creator/course.ts'
import {distance} from '../src/planar.ts'

const reply=(body,status=200,headers={})=>Response.json(body,{status,headers:{'Cache-Control':'no-store',...headers}})
const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(s)
let verify
export default {
  async fetch(req,env){
    const origin=req.headers.get('origin')
    if(new URL(req.url).pathname!=='/games'||!env.ORIGINS.split(',').includes(origin))return reply({},403)
    const headers={'Access-Control-Allow-Origin':origin,Vary:'Origin'}
    if(req.method==='OPTIONS')return new Response(null,{status:204,headers:{...headers,'Access-Control-Allow-Methods':'POST','Access-Control-Allow-Headers':'Content-Type'}})
    if(req.method!=='POST'||req.headers.get('Content-Type')!=='application/json')return reply({},405,headers)
    if(!Number(req.headers.get('content-length'))||Number(req.headers.get('content-length'))>65536)return reply({},413,headers)
    if(!(await env.LIMIT.limit({key:req.headers.get('cf-connecting-ip')||'local'})).success)return reply({},429,headers)
    const body=await req.json().catch(()=>null)
    if(!uuid(body?.player))return reply({},400,headers)
    const badge=readBadge(body.badge)
    verify??=badgeCheck(env.BADGE_KEY)
    const admin=badge&&await verify(badge).catch(()=>null)==='admin'
    const player=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(body.player))),n=>n.toString(16).padStart(2,'0')).join('')
    delete body.badge
    const res=await env.GAMES.get(env.GAMES.idFromName('gold-v1')).fetch('https://internal/',{method:'POST',body:JSON.stringify({...body,player,admin:!!admin})})
    return reply(await res.json(),res.status,headers)
  }
}
function check(ok,error='invalid'){
  if(!ok)throw Object.assign(Error(error),{reason:error})
}
// No player-written labels or scripts leave a browser. Always rebuild the stored layout.
function layout(d){
  if(d?.kind==='race'){
    check(validTrack(d,[-30000,-30000,30000,30000]))
    return {kind:'race',stops:d.stops,pace:d.pace,rain:d.rain}
  }
  check(valid(d,[-30000,-30000,30000,30000])&&complete(d))
  const {cops,robbers,gold}=d.points
  return {points:{cops,robbers,gold},seconds:d.seconds,speed:d.speed}
}
function replay(d,trace,elapsed){
  check(Array.isArray(trace)&&trace.length>=5&&trace.length<=(d.kind==='race'?1800:1000))
  if(d.kind==='race'){
    // Only author-selected checkpoints travel over the wire. Street geometry stays in the city.
    let at=d.stops[0],next=1,total=0
    for(const row of trace){
      check(Array.isArray(row)&&row.length===3&&row.every(Number.isFinite))
      const [ms,...p]=row
      check(ms>=1&&ms<=500&&distance(at,p)<=ms*.095+2)
      total+=ms
      if(next<d.stops.length&&distance(p,d.stops[next])<=10)next++
      at=p
    }
    check(next===d.stops.length&&total<=elapsed+1000)
    return 'race'
  }
  const r=new Gold(d)
  let a=d.points.cops,b=d.points.robbers
  for(const row of trace){
    check(!r.winner&&Array.isArray(row)&&row.length===5&&row.every(Number.isFinite))
    const [ms,x,z,u,v]=row,p=[x,z],q=[u,v]
    check(ms>=1&&ms<=500&&distance(a,p)<=ms*.095+2&&distance(b,q)<=ms*.095+2)
    r.step(ms/1000,p,q);a=p;b=q
  }
  check(r.winner&&r.elapsed<=elapsed/1000+1)
  return r.winner
}
const eligible=g=>g.players>=3&&g.likes*3>=g.players*2
export class GoldGames{
  constructor(state){
    const sql=state.storage.sql
    this.query=(s,...args)=>sql.exec(s,...args).toArray()
    this.query(`CREATE TABLE IF NOT EXISTS games(id TEXT PRIMARY KEY,author TEXT,design TEXT UNIQUE,created INTEGER,official INTEGER DEFAULT 0,hidden INTEGER DEFAULT 0);
      CREATE TABLE IF NOT EXISTS plays(game TEXT,player TEXT,finished INTEGER,vote INTEGER DEFAULT 0,PRIMARY KEY(game,player));
      CREATE TABLE IF NOT EXISTS runs(player TEXT PRIMARY KEY,key TEXT,started INTEGER,game TEXT,side TEXT,design TEXT);
      CREATE TABLE IF NOT EXISTS tests(player TEXT,design TEXT,side TEXT,created INTEGER,PRIMARY KEY(player,design,side));
      CREATE INDEX IF NOT EXISTS runs_time ON runs(started);
      CREATE INDEX IF NOT EXISTS tests_time ON tests(created);`)
    this.transaction=fn=>state.storage.transactionSync(fn)
  }
  async fetch(req){
    const data=await req.json()
    try{return reply(this.transaction(()=>this.handle(data)))}
    catch(e){if(e.reason)return reply({error:e.reason},400);throw e}
  }
  handle({op,id,player,admin,side,design,key,trace,vote,on,races}){
    const q=this.query,now=Date.now()
    const read=id=>q(`SELECT g.id,g.author,g.design,g.official,g.created,count(p.player) players,
      coalesce(sum(p.finished),0) runs,count(CASE WHEN p.vote=1 THEN 1 END) likes,
      max(CASE WHEN p.player=? THEN p.vote END) vote FROM games g LEFT JOIN plays p ON g.id=p.game
      WHERE g.hidden=0 AND g.id=? GROUP BY g.id`,player,id)[0]
    function card(g){
      return {id:g.id,design:JSON.parse(g.design),official:!!g.official,eligible:eligible(g),mine:g.author===player,
        author:g.author.slice(0,6),players:g.players,runs:g.runs,likes:g.likes,vote:g.vote}
    }
    if(op==='list'){
      // Cached older clients only understand the original police game schema.
      const ids=q("SELECT id FROM games WHERE hidden=0 AND (? OR json_extract(design,'$.kind') IS NULL) ORDER BY official DESC,created DESC LIMIT 60",races===true?1:0)
      return {admin,games:ids.map(r=>card(read(r.id)))}
    }
    if(op==='finish'){
      const r=q('SELECT * FROM runs WHERE player=? AND key=?',player,uuid(key)?key:'')[0]
      check(r&&now-r.started<900000,'expired')
      const winner=replay(JSON.parse(r.design),trace,now-r.started)
      q('DELETE FROM runs WHERE player=?',player)
      if(!r.game){
        if(r.side===winner)q('INSERT OR REPLACE INTO tests VALUES(?,?,?,?)',player,r.design,r.side,now)
        return {winner}
      }
      const g=read(r.game);check(g,'missing')
      if(g.author!==player)q('INSERT INTO plays(game,player,finished) VALUES(?,?,1) ON CONFLICT(game,player) DO UPDATE SET finished=finished+1',g.id,player)
      return {winner,game:card(read(g.id)),admin}
    }
    check(!id||uuid(id))
    const g=id&&read(id)
    if(id)check(g,'missing')
    if(op==='start'){
      const data=g?.design??JSON.stringify(layout(design))
      check(JSON.parse(data).kind==='race'?g&&side==='race':side==='cops'||side==='robbers')
      const token=crypto.randomUUID()
      q('DELETE FROM runs WHERE started<?',now-900000)
      q('DELETE FROM tests WHERE created<?',now-7*86400000)
      q('INSERT OR REPLACE INTO runs VALUES(?,?,?,?,?,?)',player,token,now,g?.id??null,side,data)
      return {key:token}
    }
    if(op==='publish'||op==='tests'){
      const data=JSON.stringify(layout(design))
      // Older clients still display their completed practice runs. Publishing is independent.
      if(op==='tests')return {tested:q('SELECT side FROM tests WHERE player=? AND design=? AND created>?',player,data,now-7*86400000).map(r=>r.side)}
      const existing=q('SELECT id,hidden FROM games WHERE design=?',data)[0]
      if(existing){check(!existing.hidden,'hidden');return {game:card(read(existing.id)),admin,existing:true}}
      check(q('SELECT count(*) n FROM games WHERE author=? AND created>?',player,now-86400000)[0].n<5,'limit')
      const game=crypto.randomUUID()
      q('INSERT INTO games(id,author,design,created) VALUES(?,?,?,?)',game,player,data,now)
      return {game:card(read(game)),admin}
    }
    check(g,'missing')
    if(op==='vote'){
      check((vote===1||vote===-1)&&g.author!==player&&g.vote!==null,'play')
      q('UPDATE plays SET vote=? WHERE game=? AND player=?',vote,id,player)
    }else if(op==='official'){
      check(admin&&typeof on==='boolean'&&(!on||eligible(g)),'admin')
      q('UPDATE games SET official=? WHERE id=?',+on,id)
    }else if(op==='hide'){
      check(admin||g.author===player&&!g.official,'admin')
      q('UPDATE games SET hidden=1 WHERE id=?',id);return {ok:true}
    }else check(op==='detail')
    return {game:card(read(id)),admin}
  }
}
