import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

test('Home Screen launches the game at its own root in either orientation',()=>{
  const html=readFileSync('index.html','utf8')
  assert.match(html,/rel="apple-touch-icon"/)
  assert.match(html,/name="apple-mobile-web-app-capable" content="yes"/)
  const link=html.match(/rel="manifest" href="([^"]+)"/)?.[1]
  assert.equal(link,'%BASE_URL%manifest.webmanifest')
  const manifest=JSON.parse(readFileSync('public/manifest.webmanifest','utf8'))
  assert.equal(manifest.display,'standalone')
  assert.equal(manifest.scope,'./')
  assert.equal(manifest.start_url,'./')
  assert.equal(manifest.orientation,undefined)
})

test('the installed game owns /zp/ and ships both regular and maskable PNGs',()=>{
  const manifest=JSON.parse(readFileSync('public/manifest.webmanifest','utf8'))
  assert.equal(manifest.id,'/zp/')
  for(const [size,purpose] of [[192,'any'],[512,'any'],[512,'maskable']] as const){
    const icon=manifest.icons.find((i:{sizes:string;purpose?:string})=>i.sizes===size+'x'+size&&(i.purpose??'any')===purpose)
    assert.equal(icon.type,'image/png')
    const png=readFileSync('public/'+icon.src)
    assert.equal(png.toString('ascii',1,4),'PNG')
    assert.equal(png.readUInt32BE(16),size)
    assert.equal(png.readUInt32BE(20),size)
  }
})
