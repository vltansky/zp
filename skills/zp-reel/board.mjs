import sharp from 'sharp'
import {join} from 'node:path'
import {frameFile,samples} from './capture.mjs'

// Low graphics reduces the drawing buffer below the viewport. Only previews
// may scale it. Video frames must match the requested dimensions exactly.
export async function board(out,{timeline,width,height},preview){
  const thumbWidth=360,thumbHeight=Math.round(thumbWidth*height/width)
  const tiles=[]
  for(const [row,shot] of timeline.entries()){
    for(const [col,i] of samples(shot).entries()){
      const image=sharp(frameFile(out,shot,i))
      const meta=await image.metadata()
      if(!preview&&(meta.width!==width||meta.height!==height))throw Error('Unexpected canvas size for '+shot.id+' '+meta.width+'x'+meta.height)
      tiles.push({input:await image.resize(thumbWidth,thumbHeight).png().toBuffer(),left:col*thumbWidth,top:row*thumbHeight})
    }
  }
  await sharp({create:{width:thumbWidth*3,height:thumbHeight*timeline.length,channels:3,background:'black'}})
    .composite(tiles).jpeg({quality:92}).toFile(join(out,'board.jpg'))
}
