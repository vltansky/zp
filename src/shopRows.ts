// Shop rows off Sobornyi. On the August 2016 street panoramas these ground
// floors are shops from end to end of the given spans, in metres from the
// first corner. The error is one to three metres. Blocks that were looked at
// and have separate shops or flats instead are listed in docs/shop-rows.md,
// so do not add a row from a map tag alone.
export interface ShopRow {building:number;from:number;to:number;spans:[number,number][]}
export const shopRows:ShopRow[]=[
  {building:163553705,from:3,to:2,spans:[[36,86]]},
  {building:163553678,from:7,to:6,spans:[[14,56]]},
  {building:163559951,from:1,to:0,spans:[[9,32]]},
  {building:138219143,from:3,to:2,spans:[[18,66]]},
  {building:143977979,from:5,to:4,spans:[[33,49]]},
  {building:47497964,from:3,to:2,spans:[[14,51]]},
  {building:47497964,from:4,to:3,spans:[[33,52]]},
  {building:163553717,from:2,to:1,spans:[[14,51]]},
  {building:60908587,from:0,to:7,spans:[[27,60]]},
  {building:112577456,from:3,to:2,spans:[[10,32]]},
  {building:1354006762,from:3,to:2,spans:[[35,73]]},
  {building:60908576,from:5,to:4,spans:[[45,68],[74.8,83.2]]},
  {building:47497174,from:0,to:3,spans:[[20,58]]},
  {building:1343513105,from:3,to:2,spans:[[36,54]]},
  {building:164033423,from:3,to:2,spans:[[10,50]]},
  {building:164372298,from:1,to:0,spans:[[15,37]]},
  {building:-154151739,from:3,to:2,spans:[[6,87.6]]}
]
