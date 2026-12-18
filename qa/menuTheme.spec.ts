import {test} from 'node:test'
import assert from 'node:assert/strict'
import {menuThemeCue} from '../src/menuTheme.ts'

test('the title menu starts the theme on first entry and closing it does not stop the pass',()=>{
  const cue=menuThemeCue()
  assert.equal(cue(true),true)
  // Mutation observers can report the same open state more than once.
  assert.equal(cue(true),true)
  assert.equal(cue(false),false)
})

test('reopening the menu during play does not start the theme',()=>{
  const cue=menuThemeCue()
  cue(true)
  cue(false)
  assert.equal(cue(true),false)
})

test('repeated pause menu cycles stay silent',()=>{
  const cue=menuThemeCue()
  cue(true)
  cue(false)
  for(let i=0;i<5;i++){
    assert.equal(cue(true),false)
    assert.equal(cue(false),false)
  }
})

test('a deep link that skips the title menu never starts the theme from the pause menu',()=>{
  const cue=menuThemeCue()
  assert.equal(cue(false),false)
  assert.equal(cue(true),false)
})
