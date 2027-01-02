import {deepEqual,equal,notEqual} from 'node:assert/strict'
import {test} from 'node:test'
import {createHostedAccount} from '../account/hostedAccount.mjs'
import {codeOf,play,report,leaders,spend,balance} from '../account/referrals.mjs'
import {playClock,referral,rememberReferral} from '../src/referral.ts'

const id=(letter:string)=>[8,4,4,4,12].map(n=>letter.repeat(n)).join('-')
const [inviter,friend,other]=[id('a'),id('b'),id('c')]
type Row={kind:string;memberId?:string;ready?:boolean;date?:number;profile?:{seconds?:number;at:number;nickname?:string;best?:number;bonusSeconds?:number}}

function game(owners:string[]=[],on=true){
  const data=new Map<string,Row>()
  const now={member:inviter}
  const store={
    get:async(key:string)=>data.get(key),
    insertIfAbsent:async(key:string,row:Row)=>!data.has(key)&&!!data.set(key,row),
    save:async(key:string,row:Row)=>{data.set(key,row)},
    ...(on&&{referrals:async(member?:string)=>[...data.values()].filter(r=>r.kind==='referral'&&(!member||r.memberId===member)),
      referralOpens:async()=>[...data.values()].filter(r=>r.kind==='referral-opens')}),
  }
  const handler=createHostedAccount({publicOrigin:()=>'https://example.com',currentMember:async()=>now.member,
    confirmedEmail:async(m:string)=>m[0]+'@example.com',owners,store,media:{}} as never)
  const hit=(member:string,path:string,body?:object)=>{
    now.member=member
    return handler(new Request('https://x.example/api/zp/account'+path,{method:body?'POST':'GET',body:body&&JSON.stringify(body),
      headers:{origin:'https://example.com','x-zp-member':member,'content-type':'application/json'}}))
  }
  const read=(member:string,path:string,body?:object)=>hit(member,path,body).then(r=>r.json())
  return {data,store,hit,read}
}

test('a link counts new accounts once and ten minutes of real time',async()=>{
  const {data,store,read,hit}=game(['a@example.com'])
  await read(inviter,'/initialize',{nickname:'Форріс'})
  const {code}=await read(inviter,'/referrals')
  equal(code,await codeOf(store,inviter))
  equal(inviter.includes(code),false)
  notEqual(code,await codeOf(store,friend))

  await read(friend,'/initialize',{nickname:'Друг',ref:code})
  await read(friend,'/initialize',{nickname:'Друг',ref:code})
  equal((await read(friend,'/session')).timed,true)
  deepEqual(await read(inviter,'/referrals'),{code,joined:1,played:0,opened:0,remaining:0,report:{total:{opened:0,joined:1,active:0,played:0,seconds:0},
    people:[{nickname:'Форріс',opened:0,joined:1,active:0,played:0,seconds:0}]}})
  equal('report' in await read(friend,'/referrals'),false,'only an owner sees other inviters')

  // Claimed time is capped by the clock.
  equal((await read(friend,'/play',{seconds:99999})).done,false)
  equal(data.get(friend+'-ref')!.profile!.seconds<5,true)
  let at=data.get(friend+'-ref')!.profile!.at
  for(let n=0;n<4;n++)await play(store,friend,120,at+=120000)
  equal(data.get(friend+'-ref')!.ready,false)
  for(let n=0;n<41;n++)await play(store,friend,120,at+=120000)
  equal((await read(inviter,'/referrals')).played,1)
  equal((await read(friend,'/session')).timed,true,'time keeps counting after qualification')

  // Guests open links, unknown codes are ignored, and a link without sign-ups is listed too.
  const second=await codeOf(store,other)
  for(const sent of [code,code,code,second,'0123456789'])equal((await hit('','/open',{code:sent})).status,200)
  const week=await report(store,at+86400000)
  deepEqual(week.people.map(p=>[p.nickname,p.opened,p.joined,p.active,p.played]),[['Форріс',3,1,1,1],['',1,0,0,0]])
  equal(week.total.opened,4)
  equal(Math.round(week.total.seconds/60),90)
  equal((await report(store,at+8*86400000)).total.active,0)
})

test('old accounts, own links and unknown codes do not count',async()=>{
  const {store,read,hit}=game()
  const code=await codeOf(store,inviter)
  await read(friend,'/initialize',{})
  await read(friend,'/initialize',{ref:code})
  await read(inviter,'/initialize',{ref:code})
  await read(other,'/initialize',{ref:'0123456789'})
  await read(id('d'),'/initialize',{ref:{}})
  equal((await read(inviter,'/referrals')).joined,0)
  equal((await read(friend,'/play',{seconds:60})).done,true)
  equal((await hit(friend,'/play',{seconds:-1})).status,400)
})

test('without storage support the feature is off and sign-in still works',async()=>{
  const {hit,read}=game([],false)
  equal((await hit(friend,'/initialize',{ref:'0123456789'})).status,200)
  equal((await read(friend,'/session')).member,friend)
  equal((await hit(friend,'/referrals')).status,404)
})

test('the browser keeps the first link for 30 days and counts only active time',()=>{
  const saved=new Map<string,string>()
  const page={search:'?ref=0123456789'}
  Object.assign(globalThis,{location:page,localStorage:{getItem:(k:string)=>saved.get(k)??null,setItem:(k:string,v:string)=>saved.set(k,v)}})
  rememberReferral(0)
  page.search='?ref=aaaaaaaaaa'
  rememberReferral(1000)
  equal(referral(1000),'0123456789')
  equal(referral(31*86400000),undefined)
  page.search='?ref=<script>'
  rememberReferral(31*86400000)
  equal(referral(31*86400000),undefined)

  const clock=playClock()
  clock.tick(5,0,true)
  clock.input(0)
  for(let t=5000;t<=120000;t+=5000)clock.tick(5,t,true)
  clock.input(120000)
  clock.tick(5,121000,false)
  equal(clock.due(),false)
  equal(clock.take(),55)
})

test('the first crossing counts in one UTC week, legacy seconds count only for lifetime progress',async()=>{
  const {store,data}=game()
  const monday=Date.UTC(2027,0,4)
  const row=(seconds:number)=>({kind:'referral',memberId:inviter,profile:{seconds,at:monday-5000}})
  data.set(friend+'-ref',row(599))
  data.set(other+'-ref',row(800))
  await play(store,friend,1,monday)
  await play(store,friend,60,monday+60000)
  await play(store,other,60,monday+60000)
  deepEqual(await leaders(store,inviter,monday+60000),{rank:1,score:1,top:[{nickname:'',score:1,title:undefined}]})
  deepEqual(await leaders(store,other,monday+7*86400000),{rank:0,score:0,top:[]})
  equal((await report(store)).total.played,2)
})

test('VIP milestones stack once, usage is capped, depletion and later upgrades persist',async()=>{
  const {store}=game()
  const now=100000
  const earned=(n:number)=>balance(store,inviter,n,now)
  equal((await earned(0)).remaining,0)
  equal((await earned(1)).remaining,1800)
  equal((await earned(9)).remaining,1800)
  equal((await earned(10)).remaining,4.5*3600)
  equal(await spend(store,inviter,99999,now+10000),4.5*3600-10)
  equal(await spend(store,inviter,99999,now+10000),4.5*3600-10)
  equal((await earned(10)).remaining,4.5*3600-10)
  for(let n=1;n<=54;n++)await spend(store,inviter,300,now+10000+300000*n)
  equal((await earned(10)).remaining,0)
  equal((await earned(25)).remaining,3*3600)
  equal((await earned(50)).remaining,13*3600)
  equal((await earned(100)).remaining,43*3600)
  equal((await earned(250)).title,'permanent')
  equal((await earned(249)).title,'permanent')
  equal((await earned(500)).title,'diamond')
  equal((await earned(1000)).title,'legend')
})

test('earned VIP signs a short pass for a non-referred inviter, never grants admin and survives profile saves',async t=>{
  let now=Date.now()
  t.mock.method(Date,'now',()=>now)
  const {data,read,hit}=game(['a@example.com'])
  await read(friend,'/initialize',{})
  for(let i=0;i<10;i++)data.set('ref'+i,{kind:'referral',memberId:friend,profile:{seconds:600,at:now}})
  const session=await read(friend,'/session')
  equal(session.role,'vip')
  equal(session.timed,true)
  equal(session.remaining,4.5*3600)
  equal(session.badge.split('.')[1],String(now+180000))
  equal((await hit(friend,'/roles')).status,403)
  now+=120000
  equal((await read(friend,'/play',{seconds:120})).remaining,4.5*3600-120)
  await read(friend,'/save',{profile:{remaining:9999,role:'admin'}})
  equal((await read(friend,'/referrals')).remaining,4.5*3600-120)
  for(let i=0;i<54;i++){
    now+=300000
    await read(friend,'/play',{seconds:300})
  }
  equal((await read(friend,'/session')).badge,undefined)
  await read(inviter,'/roles',{email:'b@example.com',role:'vip'})
  const manual=await read(friend,'/session')
  equal(manual.role,'vip')
  equal(manual.timed,undefined)
})

test('the server confirms credit and the first play and qualification only once',async()=>{
  const {store,read,data}=game()
  const code=await codeOf(store,inviter)
  equal((await read(friend,'/initialize',{ref:code})).referral,'credited')
  equal((await read(friend,'/initialize',{ref:code})).referral,'existing')
  equal((await read(other,'/initialize',{ref:'0123456789'})).referral,'unknown')
  equal((await read(inviter,'/initialize',{ref:code})).referral,'self')
  const profile=data.get(friend+'-ref')!.profile!
  profile.at-=10000
  equal((await read(friend,'/play',{seconds:5})).referral,'active')
  Object.assign(data.get(friend+'-ref')!.profile!,{seconds:599,at:Date.now()-5000})
  equal((await read(friend,'/play',{seconds:5})).referral,'qualified')
  equal((await read(friend,'/play',{seconds:5})).referral,undefined)
})

test('a missing tab marker never proves loss and a changed link cannot be silently counted as retained',async()=>{
  const {markLogin,loginRetention,creditResult}=await import('../src/referralFunnel.ts')
  const values=new Map<string,string>()
  Object.assign(globalThis,{sessionStorage:{setItem:(k:string,v:string)=>values.set(k,v),
    getItem:(k:string)=>values.get(k),removeItem:(k:string)=>values.delete(k)}})
  const code='0123456789'
  markLogin(code,1)
  equal(loginRetention('aaaaaaaaaa',2),'changed')
  equal(loginRetention(undefined,3),'unknown')
  equal(loginRetention(code,4),'unmatched')
  markLogin(code,5)
  equal(loginRetention(undefined,3600005),'unknown')
  equal(creditResult(code),'unconfirmed')
  equal(creditResult(undefined),'unconfirmed')
})

test('a goodwill pass spends playtime once on top of what the first friend gives',async t=>{
  let now=Date.now()
  t.mock.method(Date,'now',()=>now)
  const {data,read}=game()
  await read(inviter,'/initialize',{nickname:'Player',bonusSeconds:14400})
  equal((await read(inviter,'/referrals')).remaining,0)
  const grant={kind:'referral-vip',memberId:inviter,profile:{best:0,bonusSeconds:14400,at:now}}
  data.set(inviter+'-vip',grant)
  data.set('friend',{kind:'referral',memberId:inviter,profile:{seconds:600,at:now}})
  const session=await read(inviter,'/session')
  equal(session.role,'vip')
  equal(session.remaining,14400+1800)
  const counts=await read(inviter,'/referrals')
  deepEqual([counts.joined,counts.played,counts.remaining],[1,1,14400+1800])
  now+=3600000
  equal((await read(inviter,'/play',{seconds:120})).remaining,14400+1800-120)
  for(let i=0;i<54;i++){
    now+=300000
    await read(inviter,'/play',{seconds:300})
  }
  equal((await read(inviter,'/session')).badge,undefined)
  for(let i=1;i<10;i++)data.set('ref'+i,{kind:'referral',memberId:inviter,profile:{seconds:600,at:now}})
  equal((await read(inviter,'/session')).remaining,14400)
  equal((await read(inviter,'/referrals')).remaining,14400)
})
