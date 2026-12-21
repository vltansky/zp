import {test} from 'node:test'
import assert from 'node:assert/strict'
import {MENU_THEME_FADE_IN,MENU_THEME_FADE_OUT,MENU_THEME_VOLUME,fadeLevel,menuThemeCue} from '../src/menuTheme.ts'

test('the title menu starts the theme on first entry and closing it releases the theme',()=>{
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

test('the normalised theme plays at least 6 dB quieter than the old loud master at 0.2',()=>{
  // Old file measured -7.7 LUFS, the new master -20.4 LUFS (ffmpeg ebur128).
  const before=-7.7+20*Math.log10(.2),after=-20.4+20*Math.log10(MENU_THEME_VOLUME)
  assert.ok(before-after>=6,`${(before-after).toFixed(1)} dB`)
  assert.ok(MENU_THEME_VOLUME>0&&MENU_THEME_VOLUME<=1)
})

test('the theme fades in gently and out quickly',()=>{
  assert.ok(MENU_THEME_FADE_IN>=2&&MENU_THEME_FADE_OUT<=1)
  assert.equal(fadeLevel(0,.4,3,0),0)
  assert.equal(fadeLevel(0,.4,3,1.5),.2)
  assert.equal(fadeLevel(0,.4,3,9),.4)
  assert.equal(fadeLevel(.4,0,.6,-1),.4)
  assert.equal(fadeLevel(.3,0,0,0),0)
})
