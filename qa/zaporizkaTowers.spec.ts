import assert from 'node:assert/strict'
import test from 'node:test'
import {buildingStyle} from '../src/buildingStyle.ts'
import {packedWorld} from './packedWorld.ts'

test('Zaporizka 2-A and 2-B are nine storeys, 2-V across from City Mall is sixteen',()=>{
  const {world}=packedWorld
  for(const [id,number,floors] of [[164033367,'2-А',9],[164033368,'2-Б',9],[164033369,'2-В',16]] as const){
    const b=world.city.buildings.find(b=>b.id===id)!
    assert.equal(b.number,number)
    assert.equal(b.type,'apartments')
    assert.equal(b.levels,floors)
    assert.equal(buildingStyle(b).levels,floors)
  }
})
