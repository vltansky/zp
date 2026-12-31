import {deepEqual,equal,notEqual} from 'node:assert/strict'
import {test} from 'node:test'
import {createHostedAccount} from '../account/hostedAccount.mjs'
import {codeOf,play,report} from '../account/referrals.mjs'
import {playClock,referral,rememberReferral} from '../src/referral.ts'

const id=(letter:string)=>[8,4,4,4,12].map(n=>letter.repeat(n)).join('-')
const [inviter,friend,other]=[id('a'),id('b'),id('c')]
type Row={kind:string;memberId?:string;ready?:boolean;date?:number;profile?:{seconds:number;at:number;nickname?:string}}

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

test('a link counts new accounts once and an hour of real time',async()=>{
  const {data,store,read,hit}=game(['a@example.com'])
  await read(inviter,'/initialize',{nickname:'Форріс'})
  const {code}=await read(inviter,'/referrals')
  equal(code,await codeOf(store,inviter))
  equal(inviter.includes(code),false)
  notEqual(code,await codeOf(store,friend))

  await read(friend,'/initialize',{nickname:'Друг',ref:code})
  await read(friend,'/initialize',{nickname:'Друг',ref:code})
  equal((await read(friend,'/session')).timed,true)
  deepEqual(await read(inviter,'/referrals'),{code,joined:1,played:0,report:{total:{opened:0,joined:1,active:0,played:0,seconds:0},
    people:[{nickname:'Форріс',opened:0,joined:1,active:0,played:0,seconds:0}]}})
  equal('report' in await read(friend,'/referrals'),false,'only an owner sees other inviters')

  // Claimed time is capped by the clock.
  equal((await read(friend,'/play',{seconds:99999})).done,false)
  equal(data.get(friend+'-ref')!.profile!.seconds<5,true)
  let at=data.get(friend+'-ref')!.profile!.at
  for(let n=0;n<29;n++)await play(store,friend,120,at+=120000)
  equal(data.get(friend+'-ref')!.ready,false)
  for(let n=0;n<16;n++)await play(store,friend,120,at+=120000)
  equal((await read(inviter,'/referrals')).played,1)
  equal((await read(friend,'/session')).timed,true,'time keeps counting after the hour')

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
