import assert from 'node:assert/strict'
import {readdirSync,readFileSync} from 'node:fs'
import test from 'node:test'
import {closeMark,keyCap} from '../src/cardKeys.ts'

test('a card button names its key on a computer and stays plain on a phone',()=>{
  assert.match(keyCap('KeyB',false),/<kbd data-press="KeyB">B<\/kbd>/)
  assert.match(closeMark(false),/data-press="Backspace"/)
  assert.equal(keyCap('KeyY',true),'')
  assert.ok(!closeMark(true).includes('kbd'))
})

// The mouse turns the view, so a bare cross over the running game cannot be
// pressed. Dialogs free the pointer and close on Escape.
const dialogs=['src/kpiPage.ts','src/radioWheel.ts','src/pastimes/driveDialog.ts']
test('no cross over the game without a key',()=>{
  const files=readdirSync('src',{recursive:true,encoding:'utf8'}).filter(f=>f.endsWith('.ts')).map(f=>'src/'+f.replaceAll('\\','/'))
  const bare=files.filter(f=>f!=='src/cardKeys.ts'&&!dialogs.includes(f)&&/>×<\/button>|'×'(?!\+)/.test(readFileSync(f,'utf8')))
  assert.deepEqual(bare,[],'use closeMark from src/cardKeys.ts')
})
