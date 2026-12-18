// Original survey edges, before clockwise normalization. Storeys are read
// from photos where the map is silent or contradicts the street view. Rise and finish are estimates.
type Elevation = readonly [edge:number,rows:number,rise:number,colour:number,form:'brick'|'civic'|'stone'|'block']
export const avenueHeritage=new Map<number,Elevation>([
  [198796571,[3,2,4.64,0xece9e0,'stone']],
  [476045791,[3,1,4.8,0xe3dfd2,'stone']],
  [379448288,[3,1,5.08,0xb58762,'brick']],
  [430220907,[1,5,3.5,0xe2d4b9,'block']],
  [162775557,[5,5,3.54,0xb79372,'block']],
  [3999289,[4,2,5.42,0xeee9db,'civic']],
  [214177914,[3,3,3.48,0xe0ca9f,'block']],
  [206312513,[2,2,4.32,0xab9476,'brick']],
  [206312495,[1,2,4.46,0xe5d8b9,'stone']],
  [127596133,[3,5,3.36,0xd9cdbb,'block']],
  [127596107,[3,4,3.61,0xb8a68a,'block']],
  [279454652,[7,5,3.27,0xe1d7c7,'block']],
  [353746778,[3,4,3.9,0xd8c7a8,'civic']],
  [353746780,[5,4,3.9,0xbda989,'block']],
  [163935769,[7,3,4.15,0xdab485,'stone']],
  [1317965994,[13,5,3.54,0xd0b99d,'block']],
  [354667583,[1,2,4.82,0xf0dfca,'stone']],
  [335366836,[5,5,3.51,0xd8c19d,'block']],
  [353774250,[3,2,4.12,0xae785d,'brick']],
  [353774256,[3,1,4.5,0xa8806c,'brick']],
  [353774274,[3,2,4.55,0xa26449,'brick']],
  [353766693,[7,4,3.89,0xe9e7db,'civic']],
  [353766682,[3,1,5.1,0xe2cca3,'stone']],
  [164425765,[9,3,3.74,0xd1bd9d,'block']],
  [164041840,[3,3,3.51,0xc6ab88,'block']],
  [164362728,[1,5,3.66,0xeadbcc,'block']],
  [114432057,[1,5,3.75,0xe0c399,'block']],
  [176074424,[1,5,3.75,0xd7bc93,'block']],
  [47497952,[5,5,3.65,0xbb9273,'block']],
  [47497954,[5,5,3.65,0xc69e7c,'block']],
  [47497960,[5,5,3.65,0xc39f7d,'block']],
  [49046997,[7,5,3.67,0xdbc29b,'block']],
  [430218954,[1,4,3.5,0xe2d4b9,'block']],
  [163557387,[1,4,3.5,0xe9dfcb,'block']],
  [163553744,[1,5,3.48,0xb5a28a,'block']],
  [163553755,[3,5,3.48,0xb19a84,'block']],
  [163552835,[3,5,3.48,0xab9077,'block']],
  [163552853,[5,3,4.56,0xe9daba,'civic']],
  [163552843,[7,5,3.54,0xb38a70,'block']],
  [163553688,[18,5,3.51,0xc4ac8d,'block']],
  [162775560,[5,5,3.51,0xb6997e,'block']],
  [163552839,[11,5,3.51,0xb39378,'block']]
])

// Unclassified works on industrial plots 198778343 and 198778521.
// The two overlapping register pins on No. 8 do not identify separate wings.
export const factoryWings=new Set([354831757,379448271,379448272])
