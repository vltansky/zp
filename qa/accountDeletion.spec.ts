import {doesNotMatch,deepEqual,equal,match} from 'node:assert/strict'
import {test} from 'node:test'
import {accountPage,policy,render,terms} from '../accountPage.mjs'
import {createHostedAccount} from '../account/hostedAccount.mjs'
import {codeOf,open} from '../account/referrals.mjs'

const id=(letter:string)=>[8,4,4,4,12].map(n=>letter.repeat(n)).join('-')
const [alice,bob,cara,boss]=[id('a'),id('b'),id('c'),id('d')]
const png=new Uint8Array([137,80,78,71,13,10,26,10,1])
type Row=Record<string,unknown>&{_id:string;kind?:string;memberId?:string}

// `narrow`: the newer store lists only photos and invitations by member, as the site's D1 worker does.
function site(supported=true,narrow=false){
  const data=new Map<string,Row>(),files=new Set<string>(),members=new Set([alice,bob,cara,boss])
  const now={member:alice,fail:'',refuse:false,during:async(_step:string)=>{}}
  let uploads=0
  const step=async(name:string)=>{
    await now.during(name)
    if(now.fail===name){now.fail='';throw new Error(name)}
  }
  const store={
    get:async(key:string)=>data.get(key),
    insertIfAbsent:async(key:string,row:object)=>!data.has(key)&&!!data.set(key,{...row,_id:key}),
    save:async(key:string,row:object)=>{await step('save');data.set(key,{...row,_id:key})},
    // Wix may refuse to remove what is not there.
    remove:async(key:string)=>{await step('remove');if(!data.delete(key))throw new Error('No such row '+key)},
    photos:async(m:string)=>[...data.values()].filter(r=>r.kind==='photo'&&r.memberId===m),
    referrals:async(m?:string)=>[...data.values()].filter(r=>r.kind==='referral'&&(!m||r.memberId===m)),
    ...(supported&&{owned:async(m:string)=>{await step('owned');return [...data.values()].filter(r=>r.memberId===m&&(!narrow||['photo','referral','referral-opens'].includes(r.kind!)))}}),
  }
  const media={
    descriptor:async()=>undefined,
    uploadPrivate:async()=>{const file='file-'+ ++uploads;files.add(file);await step('upload');return {id:file,private:true,operationStatus:'READY'}},
    downloadPrivate:async()=>'',
    ...(supported&&{remove:async(ids:string[])=>{await step('media');for(const file of ids)files.delete(file)}}),
  }
  const handler=createHostedAccount({publicOrigin:()=>'https://example.com',currentMember:async()=>members.has(now.member)?now.member:null,
    confirmedEmail:async(m:string)=>m[0]+'@example.com',owners:['d@example.com'],roles:[],store,media,
    ...(supported&&{canRemove:async()=>{if(now.refuse)throw new Error('Wix refuses')},removeMember:async(m:string)=>{await step('member');members.delete(m)}})} as never)
  const hit=(member:string,path:string,method='GET',body?:object|Uint8Array)=>{
    now.member=member
    const raw=body instanceof Uint8Array
    return handler(new Request('https://x.example/api/zp/account'+path,{method,body:raw?body as BodyInit:body&&JSON.stringify(body),
      headers:{origin:'https://example.com','x-zp-member':member,'content-type':raw?'image/png':'application/json'}}))
  }
  const remove=(member=alice)=>hit(member,'/delete','POST',{confirm:true})
  return {data,files,members,now,store,hit,remove}
}

async function filled(narrow=false){
  const game=site(true,narrow),{hit,store,data}=game
  await hit(alice,'/initialize','POST',{nickname:'Козачка'})
  await hit(bob,'/initialize','POST',{nickname:'Січ',ref:await codeOf(store,alice)})
  await hit(cara,'/initialize','POST',{nickname:'Дніпро',ref:await codeOf(store,bob)})
  await open(store,await codeOf(store,alice))
  // Alice was invited too, so a row under her ID belongs to Bob.
  await store.insertIfAbsent(alice+'-ref',{kind:'referral',memberId:bob,date:1,ready:false,profile:{seconds:0,at:1}})
  for(const member of [alice,bob])for(const shot of ['one','two']){
    equal((await hit(member,'/photos/'+shot+'?date=1000','PUT',png)).status,200)
    equal((await hit(member,'/publish/'+shot,'POST',{view:''})).status,200)
  }
  for(const member of [alice,bob]){
    await store.insertIfAbsent(member+'-vip',{kind:'referral-vip',memberId:member,profile:{best:10,at:1}})
    await store.insertIfAbsent(member+'-vip-usage',{kind:'referral-usage',memberId:member,profile:{spent:5,at:1}})
  }
  for(const email of ['a@example.com','b@example.com'])equal((await hit(boss,'/roles','POST',{email,role:'vip'})).status,200)
  const others=()=>JSON.stringify([...data.values()].filter(r=>!['roles','badge-key'].includes(r.kind!)&&!JSON.stringify(r).includes(alice)))
  return {...game,others,before:others()}
}

function gone({data,files,members}:ReturnType<typeof site>){
  const left=JSON.stringify([...data.entries()])
  equal(left.includes(alice),false,'no row names the member')
  equal(left.includes('a@example.com'),false,'no address is left')
  equal(left.includes('b@example.com'),true)
  equal(files.size,2,'only the other member keeps files')
  equal(members.has(alice),false)
}

for(const narrow of [false,true])test('deleting an account leaves nothing of it and nothing of others changes'+(narrow?', also in the newer store':''),async()=>{
  const game=await filled(narrow),{hit,remove,others,before,data}=game
  const link=((await (await hit(alice,'/publish/one')).json()) as {path:string}).path.slice('/api/zp/account'.length)
  equal((await hit(bob,link)).status,200)
  equal((await (await hit(alice,'/session')).json()).deletable,true)
  equal((await hit(alice,'/delete','POST',{})).status,400)
  equal(data.get(alice)!.kind,'profile','nothing starts without the confirmation')
  deepEqual(await (await remove()).json(),{deleted:true})
  gone(game)
  equal(others(),before)
  equal((await hit(bob,link)).status,404)
  deepEqual(await (await hit(alice,'/session')).json(),{member:null})
  equal((await hit(alice,'/save','POST',{profile:{nickname:'Знову'}})).status,401)
})

test('a deletion that stops at any step can be asked for again',async()=>{
  for(const narrow of [false,true])for(const step of ['save','owned','remove','media','member']){
    const game=await filled(narrow),{hit,remove,now,data}=game
    now.fail=step
    equal((await remove()).status,502,step)
    if(step!=='save'){
      deepEqual(await (await hit(alice,'/session')).json(),{member:alice,deleting:true},step)
      for(const [path,body] of [['/save',{profile:{nickname:'Знову'}}],['/initialize',{nickname:'Знову'}]] as const)
        equal((await hit(alice,path,'POST',body)).status,410,step+path)
      equal((await hit(alice,'/photos/late?date=1000','PUT',png)).status,410)
      equal((await hit(alice,'/referrals')).status,410)
      equal(JSON.stringify([...data.values()]).includes('Знову'),false)
    }
    equal((await remove()).status,200,step)
    gone(game)
  }
})

test('a deletion that fails on any single row still finds the rest on the next try',async()=>{
  // Count the removals once, then break each of them in turn.
  let total=0
  const count=await filled(true)
  count.now.during=async step=>{if(step==='remove')total++}
  await count.remove()
  equal(total>8,true)
  for(let broken=1;broken<=total;broken++){
    const game=await filled(true)
    let seen=0
    game.now.during=async step=>{if(step==='remove'&&++seen===broken)game.now.fail='remove'}
    if((await game.remove()).status!==200)equal((await game.remove()).status,200,'removal '+broken)
    else if(game.data.size!==count.data.size)continue // The final sweep only logs its failures.
    gone(game)
  }
})

test('nothing is touched when Wix would refuse to delete the sign-in',async()=>{
  const game=await filled(),{hit,remove,now,data,files}=game
  const before=JSON.stringify([...data.entries()])
  now.refuse=true
  equal((await remove()).status,502)
  equal(JSON.stringify([...data.entries()]),before)
  equal(files.size,4)
  equal((await (await hit(alice,'/session')).json()).profile.nickname,'Козачка')
  now.refuse=false
  equal((await remove()).status,200)
  gone(game)
})

test('a save and an upload that were already running leave nothing behind',async()=>{
  const game=await filled(),{hit,remove,now,store}=game
  now.during=async step=>{
    if(step!=='member')return
    now.during=async()=>{}
    await store.save(alice,{kind:'profile',memberId:alice,profile:{nickname:'Пізно'}})
  }
  equal((await remove()).status,200)
  gone(game)

  const late=await filled()
  late.now.during=async step=>{
    if(step!=='upload')return
    late.now.during=async()=>{}
    await late.remove()
  }
  equal((await late.hit(alice,'/photos/late?date=1000','PUT',png)).status,410)
  gone(late)
})

test('one cloud photo goes with its link and only its owner can remove it',async()=>{
  const {hit,data,files}=await filled()
  equal((await (await hit(alice,'/photos')).json()).deletable,true)
  equal((await hit(cara,'/photos/one','DELETE')).status,200)
  equal(files.size,4)
  const token=(data.get(alice+'-share-one')!.profile as {token:string}).token
  equal((await hit(alice,'/photos/one','DELETE')).status,200)
  equal((await hit(alice,'/photos/one','DELETE')).status,200,'a repeat is harmless')
  deepEqual([alice+'-photo-one',alice+'-share-one','shared-'+token].filter(key=>data.has(key)),[])
  equal(files.size,3)
  deepEqual((await (await hit(alice,'/photos')).json()).photos.map((p:{id:string})=>p.id),['two'])
})

test('the owner keeps the account, and a site without support offers nothing',async()=>{
  const {hit,remove,data}=site()
  await hit(boss,'/initialize','POST',{})
  equal((await (await hit(boss,'/session')).json()).deletable,undefined)
  equal((await remove(boss)).status,403)
  equal(data.get(boss)!.kind,'profile')
  const old=site(false)
  await old.hit(alice,'/initialize','POST',{})
  equal((await (await old.hit(alice,'/session')).json()).deletable,undefined)
  equal((await old.remove()).status,404)
  equal((await old.hit(alice,'/photos/one','DELETE')).status,405)
  equal(old.data.get(alice)!.kind,'profile')
})

test('the public page is always there and names the developer once it is known',()=>{
  const built=(who?:object)=>{
    const files:{fileName:string;source:string}[]=[]
    accountPage(who as never).generateBundle.call({emitFile:(f:never)=>files.push(f)} as never)
    return files
  }
  const pages=built({developer:'',email:''})
  deepEqual(pages.map(f=>f.fileName),['terms/index.html','account-deletion/index.html'])
  const bare=pages[1].source
  equal(bare.match(/href="\/zp\/security\/"/g)!.length,2)
  doesNotMatch(bare,/mailto|Розробник|Developer/)
  const full=render({developer:'A <b>',email:'a@example.com'})
  match(full,/Розробник: A &lt;b&gt;\./)
  match(full,/mailto:a@example\.com/)
  for(const page of [bare,full]){
    match(page,/href="\/zp\/\?account=delete"/)
    const [uk,en]=page.split('id="en"').map(part=>part.match(/<li>/g)!.length)
    equal(uk,en)
  }
})

test('the privacy page shows both languages without notes, and waits for open choices',()=>{
  const who={developer:'A <b>',email:'a@example.com'}
  const text='Draft `[…]`\n\n---\n\n# Політика\n\n**Ні** `[електронна пошта]` https://example.com/x.\n\n- раз\n- два\n\n---\n\n# Policy\n\n`[developer name as shown]`\n\n| A | B |\n| --- | --- |\n| 1 | 2 |\n\n---\n\n# Open points\n\nsecret'
  const {open,page}=policy(who,text)
  deepEqual(open,[])
  for(const part of ['<h1>Політика</h1>','<strong>Ні</strong> a@example.com <a href="https://example.com/x">https://example.com/x</a>.','<li>два</li>','A &lt;b&gt;','<td>2</td>'])match(page,new RegExp(part.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')))
  doesNotMatch(page,/secret|Draft/)
  deepEqual(policy(who,text.replace('раз','`[30 днів]`')).open,['`[30 днів]`'])
  equal(accountPage({developer:'',email:''}).config().define.__ZP_POLICY__,'false','no link to a page that is not there')
  // The real text has the same shape: two languages and no leftover markup.
  deepEqual(policy(who).open,[])
  const real=policy(who).page
  match(real,/2 січня 2027 року[\s\S]*2 January 2027/)
  match(real,/Share game statistics from next launch/)
  match(real,/Політика конфіденційності гри[\s\S]*id="en"[\s\S]*Privacy policy for the game/)
  doesNotMatch(real,/\*\*|<p>\||Open points/)
})

test('the terms page is complete before the contact is known, and names it afterwards',()=>{
  const bare=terms({developer:'',email:''}),full=terms({developer:'A <b>',email:'a@example.com'})
  for(const page of [bare,full]){
    match(page,/Умови користування грою[\s\S]*id="en"[\s\S]*Terms of use for the game/)
    match(page,/https:\/\/t\.me\/mistoua_play/)
    doesNotMatch(page,/`|\*\*|Where it is asked|Not legal advice/)
  }
  doesNotMatch(bare,/Пошта|Email/)
  for(const text of ['Гру робить A &lt;b&gt;.','Email: a@example.com.'])match(full,new RegExp(text))
  // Both languages forbid and promise the same number of things.
  const [uk,en]=full.split('id="en"').map(part=>[part.match(/<li>/g)!.length,part.match(/<h2>/g)!.length])
  deepEqual(uk[1],en[1])
})

test('the release pages use a real public support address in both languages',()=>{
  const files=new Map<string,string>()
  accountPage().generateBundle.call({emitFile:({fileName,source}:{fileName:string,source:string})=>files.set(fileName,source)})
  match(files.get('privacy/index.html')!,/Optional game statistics are off by default/)
  const deletion=files.get('account-deletion/index.html')!
  for(const part of deletion.split('id="en"')){
    match(part,/Vlad Tansky/)
    match(part,/mailto:[^"]+@[^"]+/)
  }
})
