// Species and stem clearance (in half metres) of a crown of shoots, kept in the
// unused difference between the two widths of its instance, so that batches and
// the detailed crowns carry it along. readCrown() in foliage.ts decodes it.
export const encodeShoots=(species:number,clearance:number)=>1+(species+1+16*Math.min(6,Math.floor(clearance*2+1e-6)))*.0005
