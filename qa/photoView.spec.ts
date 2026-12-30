import {deepEqual,equal} from 'node:assert/strict'
import {test} from 'node:test'
import {parseView,viewPath} from '../src/photoView.ts'

test('photo links retain the lens and lighting and only accept bounded camera values',()=>{
  const view={x:-3.45,y:10,z:2,yaw:1.1,pitch:-.1,roll:.2,fov:45,hour:18.25,weather:'Rain',
    look:{light:15,contrast:-5,colour:25,warmth:0}}
  const [season,hash]=viewPath(view,true).split('#')
  equal(season,'?season=winter')
  const bounds=[-10,-10,10,10]
  deepEqual(parseView(hash,bounds),view)
  for(const invalid of ['photo',hash+'/',hash.replace('Rain','Foo'),hash.replace('45/18','200/18'),
    hash.replace('-3.45','-20'),hash.replace('1.1','NaN'),hash.replace('18.25','25')]){
    equal(parseView(invalid,bounds),undefined)
  }
})
