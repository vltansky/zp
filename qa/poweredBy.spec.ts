import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {poweredBy} from '../src/poweredBy.ts'

test('the Gameix credit is a safe outside link, on the loading screen and in the menu',async()=>{
  assert.match(poweredBy,/href="https:\/\/gameix\.ai\/\?utm_source=zp" target="_blank" rel="noopener"/)
  assert.match(poweredBy,/aria-label="Powered by Gameix"/)
  for(const file of ['launch','control','lobby'])assert.match(await readFile(new URL('../src/'+file+'.ts',import.meta.url),'utf8'),/import \{poweredBy\}/)
})
