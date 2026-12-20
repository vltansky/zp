// Street and yard trees of Zaporizhzhia baked into crown cards. The branch
// habit of each species is an artistic estimate from its usual city form,
// not a measurement of particular trees. Sources and the mix by setting are
// in docs/crown-rendering.md. Leaf: a name drawn in page.mjs, or an EZ-Tree
// photo sprig ('ash' for the pinnate Robinia leaf). luma: mean leaf
// luminance (0–255) after the bake; the Streets GL lindens average 89.
const branch=(levels,angle,children,length,radius,start,taper,gnarliness,force)=>({
  levels,angle,children,length,radius,start,taper,gnarliness,
  force:{direction:{x:0,y:1,z:0},strength:force},
  sections:{0:12,1:10,2:8,3:6},segments:{0:8,1:6,2:4,3:3},twist:{0:0,1:0,2:0,3:0}
})
export const species=[
  // Aesculus hippocastanum. Short trunk, ascending limbs that arch out
  // into a dense, broad dome of large palmate leaves.
  {id:'chestnut',luma:84,seed:4117,bark:'oak',barkTint:0x9c8f80,leaf:'chestnut',leafTint:0xd8e3c8,
    branch:branch(3,{1:38,2:40,3:38},{0:9,1:5,2:4},{0:44,1:24,2:13,3:5},{0:2.6,1:.62,2:.7,3:.9},
      {1:.34,2:.15,3:0},{0:.78,1:.5,2:.62,3:.7},{0:-.03,1:.12,2:.08,3:.06},-.012),
    leaves:{count:11,start:.05,size:6.2,sizeVariance:.45,angle:42}},
  // Robinia pseudoacacia, the white acacia. Leaning, forked, twisted limbs;
  // a thin, irregular crown of small pinnate leaves with sky through it.
  {id:'acacia',luma:96,seed:9071,bark:'oak',barkTint:0x8a7d6c,leaf:'ash',leafTint:0xe8f0b0,
    branch:branch(3,{1:42,2:48,3:55},{0:6,1:4,2:4},{0:40,1:26,2:14,3:5},{0:2.4,1:.6,2:.66,3:.9},
      {1:.42,2:.2,3:0},{0:.72,1:.55,2:.7,3:.7},{0:.12,1:.34,2:.3,3:.12},.004),
    leaves:{count:7,start:.1,size:4.4,sizeVariance:.6,angle:34}},
  // Acer platanoides and A. negundo in yards: a round, dense crown on a
  // short trunk, five-lobed leaves.
  {id:'maple',luma:90,seed:2203,bark:'willow',barkTint:0xa59a8c,leaf:'maple',leafTint:0xdfe8c6,
    branch:branch(3,{1:52,2:44,3:40},{0:10,1:5,2:3},{0:28,1:22,2:12,3:5},{0:2.3,1:.6,2:.7,3:.9},
      {1:.26,2:.12,3:0},{0:.76,1:.5,2:.66,3:.7},{0:-.02,1:.16,2:.1,3:.06},-.006),
    leaves:{count:12,start:.05,size:5,sizeVariance:.5,angle:38}},
  // Ulmus pumila. Spreading, twiggy, irregular crown of many small leaves.
  {id:'elm',luma:88,seed:6301,bark:'oak',barkTint:0x948778,leaf:'elm',leafTint:0xd4e0b8,
    branch:branch(3,{1:50,2:50,3:46},{0:10,1:6,2:5},{0:30,1:22,2:12,3:5},{0:2.4,1:.55,2:.62,3:.9},
      {1:.36,2:.08,3:0},{0:.74,1:.5,2:.7,3:.7},{0:.04,1:.2,2:.18,3:.1},-.012),
    leaves:{count:16,start:0,size:5.6,sizeVariance:.45,angle:40}},
  // Populus nigra 'Italica', the pyramidal poplar of Soviet streets:
  // a tall narrow column, limbs pressed to the trunk.
  {id:'poplar',luma:86,seed:1531,bark:'willow',barkTint:0x9fa093,leaf:'poplar',leafTint:0xe2ead0,
    branch:branch(2,{1:14,2:22,3:10},{0:26,1:7,2:0},{0:70,1:20,2:8,3:1},{0:1.6,1:.5,2:.6,3:.7},
      {1:.12,2:.1,3:0},{0:.8,1:.5,2:.7,3:.7},{0:.02,1:.04,2:.06,3:.02},.03),
    leaves:{count:22,start:.05,size:3.3,sizeVariance:.5,angle:22}},
  // Betula pendula. White trunk, ascending limbs, fine twigs that hang;
  // a light oval crown of small toothed leaves.
  {id:'birch',luma:94,seed:7717,bark:'birch',barkTint:0xf2f0ea,leaf:'birch',leafTint:0xe4edc8,
    branch:branch(3,{1:36,2:46,3:58},{0:14,1:6,2:4},{0:52,1:17,2:11,3:6},{0:1.8,1:.5,2:.6,3:.9},
      {1:.3,2:.06,3:0},{0:.8,1:.55,2:.7,3:.7},{0:.03,1:.1,2:.1,3:.08},-.022),
    leaves:{count:16,start:0,size:3.8,sizeVariance:.45,angle:34}},
  // Morus alba in yards and shelterbelts. Short forked trunk, broad, dense,
  // low dome of glossy heart-shaped leaves, some lobed.
  {id:'mulberry',luma:86,seed:5821,bark:'oak',barkTint:0x9a8a74,leaf:'mulberry',leafTint:0xd6e2bc,
    branch:branch(3,{1:48,2:42,3:40},{0:9,1:5,2:3},{0:30,1:19,2:11,3:5},{0:2.4,1:.62,2:.7,3:.9},
      {1:.36,2:.14,3:0},{0:.76,1:.5,2:.66,3:.7},{0:.04,1:.14,2:.12,3:.08},.004),
    leaves:{count:12,start:.04,size:5.4,sizeVariance:.45,angle:40}}
]
