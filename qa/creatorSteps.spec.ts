import {test} from 'node:test'
import assert from 'node:assert/strict'
import {screens,steps} from '../src/games/creator/steps.ts'
import {raceSteps,trackPanel} from '../src/games/creator/trackPanel.ts'
import {fresh} from '../src/games/creator/course.ts'

test('both game types go straight from placement to optional settings and publishing',()=>{
  assert.deepEqual(raceSteps,['new','route','review','published'])
  assert.deepEqual(screens,['new','bases','gold','review','published'])
  const race=trackPanel('review',{...fresh(),stops:[[0,0],[100,0]]},100)
  const chase=steps('review',{points:{cops:[0,0],robbers:[200,0],gold:[100,0]},speed:10,seconds:60},'gold',true,false)
  for(const panel of [race,chase]){
    assert.equal(panel.match(/<select/g)?.length,2)
    assert.match(panel,/id="publish"[^>]*>/)
    assert.doesNotMatch(panel,/disabled|id="next"/)
  }
  assert.match(race,/id="driveTrack"/)
  assert.match(chase,/data-side="robbers"/)
})
