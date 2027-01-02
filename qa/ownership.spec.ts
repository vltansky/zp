import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {ownership} from '../ownership.mjs'
import config from '../vite.config.mjs'

const read=(path:string)=>readFileSync(new URL('../'+path,import.meta.url),'utf8')

test('the page, every built script and the menu name the owner, the license and the source',()=>{
  const holder=/^Copyright \(c\) \d{4} (.+)$/m.exec(read('NOTICE'))![1]
  for(const part of [holder,JSON.parse(read('package.json')).license,'https://github.com/vltansky/zp'])assert.ok(ownership.includes(part),part)
  assert.ok(read('index.html').startsWith('<!doctype html><!-- '+ownership+' -->'))
  for(const {output} of [config.build.rolldownOptions,config.worker.rolldownOptions])assert.ok(output.postBanner.includes(ownership))
  const line=read('src/pauseMenu.ts').split('\n').find(l=>l.includes('id="ownership"'))!
  for(const part of ['Vlad Tansky','/zp/blob/main/LICENSE','href="https://github.com/vltansky/zp"'])assert.ok(line.includes(part),part)
})

// A page on another site must not use the city, its chat, notes or statistics. A fork runs its own servers.
test('no published server lists a foreign or wildcard origin',()=>{
  for(const name of ['public','notes','changes','creator','history','kpi','security']){
    const origins=/^ORIGINS = "(.+)"$/m.exec(read(`relay/wrangler.${name}.toml`))![1].split(',')
    assert.equal(origins.includes('https://mistoua.com'),['public','notes','changes','creator'].includes(name),name)
    for(const origin of origins)assert.match(origin,/^(https:\/\/(www\.)?vltansky\.com|https:\/\/mistoua\.com|http:\/\/(localhost|127\.0\.0\.1):\d+)$/,name)
  }
})
