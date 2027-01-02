import {fromJob} from './githubJob.js'
import {checkChange,checkReport,checkUnfinished,plainLine} from './playerChangeRules.js'
import {sourceOf} from './rules.js'

// Takes changes that players made with ChatGPT, so they need no GitHub account. A Worker of its own: updating it
// disconnects nobody, and it holds no key to GitHub. A job in the repository collects the changes and opens draft
// pull requests (.github/workflows/player-changes.yml); it proves itself with GitHub's signed token.
const day=86400000
export const quota={codesPerPlayer:10,sentPerPlayer:3,sentPerDay:40,waiting:60,codeLife:14*day,reportsPerCode:30,versionsPerCode:10,unfinishedPerCode:6,unfinishedPerDay:60}
const maxBody=3200000
// A pull request nobody merged for two months is no longer asked about.
const watchFor=60*day
const uuid=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i
const random=n=>[...crypto.getRandomValues(new Uint8Array(n))].map(b=>b.toString(16).padStart(2,'0')).join('')
const digest=async text=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))].map(b=>b.toString(16).padStart(2,'0')).join('')
const reply=(body,status=200,headers={})=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store',...headers}})

/** Parts of at most `max` bytes, without cutting a letter. */
export function split(text,max=15000){
  const parts=[],bytes=new TextEncoder().encode(text),decoder=new TextDecoder('utf-8',{ignoreBOM:true})
  for(let from=0;from<bytes.length;){
    let to=Math.min(from+max,bytes.length)
    while(to<bytes.length&&(bytes[to]&0xc0)===0x80)to--
    parts.push(decoder.decode(bytes.subarray(from,to)))
    from=to
  }
  return parts
}

/** The JSON body, or undefined when it is too large or broken. Counts bytes as they come: the length header can lie. */
async function read(request,max){
  const reader=request.body?.getReader(),parts=[]
  let size=0
  while(reader){
    const {done,value}=await reader.read()
    if(done)break
    if((size+=value.length)>max){await reader.cancel();return}
    parts.push(value)
  }
  try{return JSON.parse(await new Blob(parts).text())}catch{return}
}

export default {
  async fetch(request,env){
    const url=new URL(request.url),{method}=request
    const store=env.CHANGES.get(env.CHANGES.idFromName('changes'))
    const ask=(action,data={})=>store.fetch('https://changes/'+action,{method:'POST',body:JSON.stringify(data)})
    const bearer=/^Bearer ([\da-f]{32})$/.exec(request.headers.get('Authorization')??'')?.[1]
    if(url.pathname==='/code'||url.pathname==='/mine'){
      const origin=request.headers.get('Origin')
      if(!env.ORIGINS.split(',').includes(origin))return new Response(null,{status:403})
      const cors={'access-control-allow-origin':origin,vary:'Origin'}
      if(method==='OPTIONS')return new Response(null,{status:204,headers:{...cors,'access-control-allow-methods':'POST','access-control-allow-headers':'content-type','access-control-max-age':'86400'}})
      if(method!=='POST')return reply({ok:false},405,cors)
      if(url.pathname==='/mine'){
        const {receipts}=await read(request,4000)??{}
        if(!Array.isArray(receipts)||receipts.length>20||!receipts.every(r=>/^[\da-f]{64}$/.test(r)))return reply({ok:false},400,cors)
        const answer=await ask('mine',{receipts})
        return reply(await answer.json(),answer.status,cors)
      }
      if(env.OPEN!=='on')return reply({ok:false,error:'closed'},503,cors)
      const body=await read(request,2000)
      if(!body||typeof body!=='object')return reply({ok:false},400,cors)
      const answer=await ask('code',{who:sourceOf(request.headers.get('CF-Connecting-IP')),share:body.share===true,request:uuid.test(body.request)?body.request.toLowerCase():'',nick:plainLine(body.nick,40)})
      return reply(await answer.json(),answer.status,cors)
    }
    if(url.pathname==='/change'){
      if(!bearer)return reply({ok:false,error:'The code is missing or mistyped. Copy it from the message again.'},401)
      const code=await digest(bearer)
      if(method==='GET')return ask('status',{code})
      if(method!=='POST')return reply({ok:false,error:'Use POST.'},405)
      if(env.OPEN!=='on')return reply({ok:false,error:'Changes are not accepted right now. Try again later with the same code.'},503)
      // Without a good code the large body is not read at all.
      const known=await ask('usable',{code})
      if(!known.ok)return known
      const body=await read(request,maxBody)
      if(!body)return reply({ok:false,error:'The change is too large or is not JSON.'},413)
      const {change,error}=checkChange(body)
      if(error)return reply({ok:false,error},422)
      return ask('send',{code,change})
    }
    if(url.pathname==='/progress'){
      if(!bearer)return reply({ok:false},401)
      if(method!=='POST')return reply({ok:false},405)
      const {report,error}=checkReport(await read(request,12000))
      return error?reply({ok:false,error},422):ask('report',{code:await digest(bearer),...report})
    }
    if(url.pathname==='/unfinished'){
      if(!bearer)return reply({ok:false},401)
      if(method!=='POST')return reply({ok:false},405)
      if(env.OPEN!=='on')return reply({ok:false,error:'closed'},503)
      const code=await digest(bearer),known=await ask('roomy',{code})
      if(!known.ok)return known
      const {work,error}=checkUnfinished(await read(request,maxBody))
      if(error)return reply({ok:false,error},422)
      return ask('keep',{code,...work})
    }
    // ChatGPT asks here first: an ordinary chat has no internet and learns it before the work.
    if(url.pathname==='/'&&(method==='GET'||method==='HEAD'))return reply({ok:true,message:'This computer can send a change to the game.'})
    const entry=/^\/queue(?:\/([\da-f]{12})(\/work)?)?$/.exec(url.pathname)
    if(entry){
      if(!await fromJob(request.headers.get('Authorization'),env))return reply({ok:false},401)
      if(entry[2]){
        if(method==='GET')return ask('work',{id:entry[1]})
        const {comment,upto}=await read(request,2000)??{}
        return Number.isInteger(comment)&&Number.isInteger(upto)?ask('posted',{id:entry[1],comment,upto}):reply({ok:false},400)
      }
      if(method==='GET')return entry[1]?ask('take',{id:entry[1]}):ask('queue')
      if(method==='POST'&&entry[1]){
        const body=await read(request,2000)
        if(body?.live===true)return ask('live',{id:entry[1]})
        const pr=Number.isInteger(body?.pr)&&body.pr>0?body.pr:0,refused=plainLine(body?.refused,300)
        return pr||refused?ask('settle',{id:entry[1],pr,refused,version:Number.isInteger(body?.version)?body.version:0}):reply({ok:false},400)
      }
    }
    return reply({ok:false},404)
  }
}

// `codes` outlives the change, so the player's ChatGPT can ask what became of it. Files go once the pull request is open.
export class Changes{
  constructor(ctx,env){
    this.events=env?.EVENTS
    this.unfinished=env?.UNFINISHED
    this.sql=ctx.storage.sql
    this.sql.exec('CREATE TABLE IF NOT EXISTS codes(code TEXT PRIMARY KEY,id TEXT UNIQUE,who TEXT,request TEXT,nick TEXT,created INTEGER,sent INTEGER,title TEXT,about TEXT,base TEXT,pr INTEGER,refused TEXT)')
    // When the merged change had reached the site. The code's hash is the player's receipt: the game keeps it and asks with it.
    this.sql.exec('CREATE TABLE IF NOT EXISTS live(id TEXT PRIMARY KEY,at INTEGER)')
    this.sql.exec('CREATE TABLE IF NOT EXISTS files(id TEXT,path TEXT,content TEXT,PRIMARY KEY(id,path))')
    this.sql.exec('CREATE TABLE IF NOT EXISTS reports(id TEXT PRIMARY KEY,n INTEGER)')
    this.sql.exec('CREATE TABLE IF NOT EXISTS unfinished(id TEXT,at INTEGER)')
    // What ChatGPT did, for the player's public issue. Only for codes whose player was told that it is public (`share`).
    if(!this.rows('PRAGMA table_info(codes)').some(c=>c.name==='share'))this.sql.exec('ALTER TABLE codes ADD COLUMN share INTEGER')
    // How often the player sent the change. A correction replaces it until it is in the game.
    if(!this.rows('PRAGMA table_info(codes)').some(c=>c.name==='version'))this.sql.exec('ALTER TABLE codes ADD COLUMN version INTEGER')
    this.sql.exec('CREATE TABLE IF NOT EXISTS work(id TEXT,at INTEGER,step TEXT,log TEXT)')
    this.sql.exec('CREATE TABLE IF NOT EXISTS patches(id TEXT PRIMARY KEY,at INTEGER,base TEXT,patch TEXT)')
    this.sql.exec('CREATE TABLE IF NOT EXISTS posted(id TEXT PRIMARY KEY,comment INTEGER,upto INTEGER)')
    this.sql.exec('CREATE TABLE IF NOT EXISTS salt(one INTEGER PRIMARY KEY,day INTEGER,value TEXT)')
  }
  rows(query,...args){return this.sql.exec(query,...args).toArray()}
  // One row per step in the statistics (dataset zp_player_changes): the change, the step, the note of the agent, the request, its full log.
  // A failure here must not cost the player the change.
  event(id,step,note='',request='',log=''){
    try{this.events?.writeDataPoint({indexes:[id],blobs:[step,note,request??'',...(log?[log]:[])]})}catch{/* Statistics only. */}
  }
  // Addresses are kept only as hashes with a salt that changes every day, so yesterday's cannot be matched.
  salt(now){
    const today=Math.floor(now/day)
    let row=this.rows('SELECT day,value FROM salt')[0]
    if(row?.day!==today){
      row={value:random(16)}
      this.sql.exec('INSERT OR REPLACE INTO salt VALUES(1,?,?)',today,row.value)
    }
    return row.value
  }
  code(code,now){
    const row=this.rows('SELECT * FROM codes WHERE code=?',code)[0]
    if(!row||now-row.created>quota.codeLife&&!row.sent)return {error:reply({ok:false,error:'This code is unknown or has expired. Open the game, send a request with the I key and choose ChatGPT to get a new one.'},401)}
    return {row}
  }
  usable(code,now){
    const {row,error}=this.code(code,now)
    if(error)return {error}
    if(row.sent){
      if(this.rows('SELECT id FROM live WHERE id=?',row.id).length)return {error:reply({ok:false,error:'This change is already in the game. For another one, the player sends a new request in the game and gets a new code.'},409)}
      if((row.version??1)>=quota.versionsPerCode)return {error:reply({ok:false,error:`At most ${quota.versionsPerCode} versions of one change. The maintainers have the last one.`},409)}
      return {row}
    }
    if(this.rows('SELECT count(*) n FROM codes WHERE sent>?',now-day)[0].n>=quota.sentPerDay||
      this.rows('SELECT count(*) n FROM codes WHERE sent IS NOT NULL AND pr IS NULL AND refused IS NULL')[0].n>=quota.waiting)
      return {error:reply({ok:false,error:'Too many changes came in today. Nothing is lost: send it again tomorrow with the same code.'},429)}
    if(row.who&&this.rows('SELECT count(*) n FROM codes WHERE who=? AND sent>?',row.who,now-day)[0].n>=quota.sentPerPlayer)
      return {error:reply({ok:false,error:`At most ${quota.sentPerPlayer} changes a day from one player. Send it tomorrow with the same code.`},429)}
    return {row}
  }
  // Whether this code may leave one more copy of unfinished code.
  roomy(code,now){
    const {row,error}=this.code(code,now)
    if(error)return {error}
    if(row.sent)return {error:reply({ok:false,error:'The change is already sent.'},409)}
    this.sql.exec('DELETE FROM unfinished WHERE at<?',now-quota.codeLife)
    if(this.rows('SELECT count(*) n FROM unfinished WHERE id=?',row.id)[0].n>=quota.unfinishedPerCode||
      this.rows('SELECT count(*) n FROM unfinished WHERE at>?',now-day)[0].n>=quota.unfinishedPerDay)return {error:reply({ok:false,error:'limit'},429)}
    return {row}
  }
  async fetch(request,now=Date.now()){
    const action=new URL(request.url).pathname.slice(1),data=await request.json()
    if(action==='code'){
      const code=random(16),hash=await digest(code),who=data.who?await digest(this.salt(now)+data.who):''
      this.sql.exec('DELETE FROM codes WHERE sent IS NULL AND created<?',now-quota.codeLife)
      for(const table of ['work','patches'])this.sql.exec(`DELETE FROM ${table} WHERE at<?`,now-watchFor)
      if(this.rows('SELECT count(*) n FROM codes WHERE who=? AND created>?',who,now-day)[0].n>=quota.codesPerPlayer)return reply({ok:false,error:'limit'},429)
      const id=random(6)
      this.sql.exec('INSERT INTO codes(code,id,who,request,nick,created,share) VALUES(?,?,?,?,?,?,?)',hash,id,who,data.request,data.nick,now,data.share?1:0)
      this.event(id,'code','',data.request)
      return reply({ok:true,code},201)
    }
    if(action==='usable')return this.usable(data.code,now).error??reply({ok:true})
    if(action==='send'){
      const {row,error}=this.usable(data.code,now)
      if(error)return error
      const {title,about,base,files}=data.change
      this.sql.exec('DELETE FROM files WHERE id=?',row.id)
      for(const f of files)this.sql.exec('INSERT OR REPLACE INTO files VALUES(?,?,?)',row.id,f.path,f.content)
      this.sql.exec('UPDATE codes SET sent=coalesce(sent,?),version=?,title=?,about=?,base=?,refused=NULL WHERE code=?',now,row.sent?(row.version??1)+1:1,title,about,base,data.code)
      this.event(row.id,row.sent?'resent':'sent','',row.request)
      console.log(JSON.stringify({change:'sent',id:row.id,files:files.length}))
      return reply({ok:true,state:'waiting',message:(row.sent?'Received. It replaces what was sent before.':'Received. A draft pull request appears within about an hour. A person checks it before anything reaches the game.')+' To correct the change, run the same command again with the same code.'},202)
    }
    if(action==='report'){
      const {row,error}=this.code(data.code,now)
      if(error)return error
      const n=this.rows('SELECT n FROM reports WHERE id=?',row.id)[0]?.n??0
      if(n>=quota.reportsPerCode)return reply({ok:false,error:'limit'},429)
      this.sql.exec('INSERT OR REPLACE INTO reports VALUES(?,?)',row.id,n+1)
      this.event(row.id,data.step,data.note,row.request,data.log)
      if(row.share&&row.request&&data.log)this.sql.exec('INSERT INTO work VALUES(?,?,?,?)',row.id,now,data.step,data.log)
      return reply({ok:true})
    }
    if(action==='roomy')return this.roomy(data.code,now).error??reply({ok:true})
    if(action==='keep'){
      const {row,error}=this.roomy(data.code,now)
      if(error)return error
      this.sql.exec('INSERT INTO unfinished VALUES(?,?)',row.id,now)
      // Analytics Engine keeps it private for three months, and the key that reads the statistics reads it too.
      // One point holds 16 KB, so the code goes in parts; relay/playerWork.mjs puts them together and checks the sum.
      const parts=split(data.patch),sum=await digest(data.patch)
      try{parts.forEach((part,i)=>this.unfinished.writeDataPoint({indexes:[row.id],blobs:[sum,data.base,row.nick??'',row.request??'',part],doubles:[i,parts.length]}))}
      catch{return reply({ok:false,error:'Could not keep it.'},503)}
      this.event(row.id,'unfinished',String(data.patch.length),row.request)
      if(row.share&&row.request){
        this.sql.exec('INSERT OR REPLACE INTO patches VALUES(?,?,?,?)',row.id,now,data.base,data.patch)
        this.sql.exec('INSERT INTO work VALUES(?,?,?,?)',row.id,now,'unfinished','')
      }
      return reply({ok:true})
    }
    if(action==='status'){
      const {row,error}=this.code(data.code,now)
      if(error)return error
      return reply({ok:true,...(this.rows('SELECT id FROM files WHERE id=? LIMIT 1',row.id).length?{waiting:true}:{}),state:row.pr?'opened':row.refused?'refused':row.sent?'waiting':'unused',...(row.pr?{url:'https://github.com/vltansky/zp/pull/'+row.pr}:{}),...(row.refused?{reason:row.refused}:{})})
    }
    if(action==='mine')return reply({ok:true,live:data.receipts.flatMap(r=>this.rows('SELECT code r,at FROM codes JOIN live USING(id) WHERE code=?',r))})
    if(action==='work'){
      const row=this.rows('SELECT id,request,pr FROM codes WHERE id=?',data.id)[0],log=this.rows('SELECT at,step,log FROM work WHERE id=? ORDER BY at,rowid',data.id)
      if(!row||!log.length)return reply({ok:false},404)
      return reply({ok:true,...row,log,...this.rows('SELECT base,patch FROM patches WHERE id=?',data.id)[0],comment:this.rows('SELECT comment FROM posted WHERE id=?',data.id)[0]?.comment})
    }
    if(action==='posted'){
      this.sql.exec('INSERT OR REPLACE INTO posted VALUES(?,?,?)',data.id,data.comment,data.upto)
      return reply({ok:true})
    }
    if(action==='queue')return reply({ok:true,work:this.rows('SELECT id FROM work LEFT JOIN posted USING(id) GROUP BY id HAVING max(at)>coalesce(max(upto),0) ORDER BY max(at) DESC LIMIT 40').map(r=>r.id),opened:this.rows('SELECT id,pr FROM codes WHERE pr IS NOT NULL AND sent>? AND id NOT IN (SELECT id FROM live) ORDER BY sent DESC LIMIT 100',now-watchFor),ids:this.rows('SELECT id FROM codes WHERE sent IS NOT NULL AND id IN (SELECT id FROM files) ORDER BY sent LIMIT 20').map(r=>r.id)})
    const row=this.rows('SELECT * FROM codes WHERE id=? AND sent IS NOT NULL',data.id)[0]
    if(!row)return reply({ok:false},404)
    if(action==='take'){
      const {id,title,about,base,request:note,nick,version}=row
      return reply({ok:true,id,title,about,base,request:note,nick,version:version??1,files:this.rows('SELECT path,content FROM files WHERE id=? ORDER BY path',id)})
    }
    if(action==='live'){
      if(!row.pr)return reply({ok:false},409)
      if(!this.rows('SELECT id FROM live WHERE id=?',row.id).length){
        this.sql.exec('INSERT INTO live VALUES(?,?)',row.id,now)
        this.event(row.id,'live',String(row.pr),row.request)
      }
      return reply({ok:true})
    }
    if(action==='settle'){
      // A correction that came while the job was working stays for the next run.
      const late=data.version&&data.version!==(row.version??1)
      this.sql.exec('UPDATE codes SET pr=coalesce(?,pr),refused=? WHERE id=?',data.pr||null,late?null:data.refused||null,row.id)
      if(!late)this.sql.exec('DELETE FROM files WHERE id=?',row.id)
      // The comment in the issue then names the pull request.
      if(data.pr&&this.rows('SELECT id FROM work WHERE id=? LIMIT 1',row.id).length)this.sql.exec('INSERT INTO work VALUES(?,?,?,?)',row.id,now,'opened','')
      this.event(row.id,data.pr?row.pr?'updated':'opened':'refused',data.pr?String(data.pr):data.refused,row.request)
      console.log(JSON.stringify({change:data.pr?'opened':'refused',id:row.id,pr:data.pr}))
      return reply({ok:true})
    }
    return reply({ok:false},404)
  }
}
