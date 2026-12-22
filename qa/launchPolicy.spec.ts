import {test} from 'node:test'
import assert from 'node:assert/strict'
import {loadsAtOnce,robot} from '../src/launchPolicy.ts'

const chrome='Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36'
const visit={search:'',hash:'',returning:false,webdriver:false,agent:chrome}

test('a first visit waits, while returning players and place links load at once',()=>{
  assert.equal(loadsAtOnce(visit),false)
  assert.equal(loadsAtOnce({...visit,hash:'#'}),false)
  assert.equal(loadsAtOnce({...visit,search:'?mobile=1'}),false)
  assert.equal(loadsAtOnce({...visit,returning:true}),true)
  assert.equal(loadsAtOnce({...visit,hash:'#damba'}),true)
  assert.equal(loadsAtOnce({...visit,search:'?graphics=low'}),true)
})

test('robots never load by themselves, but checks with qa do',()=>{
  const eager={...visit,hash:'#damba',returning:true}
  assert.equal(loadsAtOnce({...eager,webdriver:true}),false)
  assert.equal(loadsAtOnce({...eager,agent:'TelegramBot (like TwitterBot)'}),false)
  assert.equal(loadsAtOnce({...eager,search:'?qa&reference',webdriver:true}),true)
})

test('crawlers are told from browsers and in-app browsers',()=>{
  for(const agent of ['Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)','TelegramBot (like TwitterBot)',
    'facebookexternalhit/1.1','WhatsApp/2.23.20.0','Slackbot-LinkExpanding 1.0','Mozilla/5.0 (compatible; YandexBot/3.0)',
    'Mozilla/5.0 (compatible; Discordbot/2.0)','Mozilla/5.0 Chrome/143 Safari/537.36 Chrome-Lighthouse','Mozilla/5.0 HeadlessChrome/143.0.0.0'])
    assert.ok(robot(agent),agent)
  for(const agent of [chrome,'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 350.0',
    'Mozilla/5.0 (Linux; Android 11; CUBOT X50) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36'])
    assert.ok(!robot(agent),agent)
})
