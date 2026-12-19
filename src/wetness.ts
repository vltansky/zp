// Rain wetness shared by ground and facade shaders. Kept apart from
// surface.ts, which loads textures at import and must stay out of the
// geometry worker that imports the masonry materials.
export const damp={value:0}
