import type {Point} from './types.ts'

export const postInset=1.035
export const postDepth=1.12
export const railDepth=.29
export const vaultBlock=60908502

export function postFeet([x,z]:Point,u:number,v:number,depth=postDepth):[Point,Point]{
  // The same local coordinates feed mesh and physics, including when
  // the entrance and its feet lie in different streaming cells.
  const foot=(s:number):Point=>[x+u*s-v*depth,z+v*s+u*depth]
  return [foot(-postInset),foot(postInset)]
}

export type PorchForm='slab'|'posts'|'panel'|'folded'|'vault'|'recess'
export function porchForm(id:number,levels:number,posts:boolean):PorchForm{
  // The reference for Sobornyi 170-B shows a curved sheet on steel
  // brackets. Keep that more recent, distinctive shape local to its block.
  if(id===vaultBlock)return 'vault'
  if(posts)return levels>=8?'panel':'posts'
  if(levels>=8)return 'recess'
  if(levels<=2)return 'folded'
  return 'slab'
}

// Photographed brick overrides for untagged walls only. Tone and mortar
// contrast depend on the lighting in the reference and remain estimates.
export const brickFronts=new Map<number,[wall:number,base:number]>([
  [118587614,[0xdecfb6,0xb9b9b2]],
  [114432041,[0xe3d7c5,0xac7a88]],
  [117092395,[0xd5cbb6,0x938977]],
  [117092414,[0xb8836c,0xa36958]],
  [164033357,[0xd4b896,0x744e3c]],
  [164356378,[0xcbbfa9,0x955950]],
  [60908502,[0xc6ab7e,0x89745e]],
  [163552846,[0xc1b5a0,0x514e4a]]
])
