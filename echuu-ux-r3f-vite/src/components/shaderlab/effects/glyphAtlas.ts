import * as THREE from 'three';

/** Density ramp (sparse -> solid) followed by 4 directional glyphs for edges. */
const DENSITY_GLYPHS = [' ', '.', ':', '-', '=', '+', '*', '#', '%', '@'];
const DIRECTION_GLYPHS = ['|', '-', '/', '\\'];

export interface GlyphAtlas {
  texture: THREE.Texture;
  glyphCount: number;
  densityCount: number;
  dirBase: number;
}

/**
 * Render a mono-spaced glyph atlas (single row) to a canvas texture at runtime,
 * so the ASCII effect ships no binary asset. White glyph on black; sampled via `.r`.
 */
export function createGlyphAtlas(cell = 64): GlyphAtlas {
  const glyphs = [...DENSITY_GLYPHS, ...DIRECTION_GLYPHS];
  const canvas = document.createElement('canvas');
  canvas.width = cell * glyphs.length;
  canvas.height = cell;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#fff';
  ctx.font = `${Math.round(cell * 0.82)}px "Courier New", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  glyphs.forEach((glyph, index) => {
    ctx.fillText(glyph, index * cell + cell / 2, cell / 2 + cell * 0.04);
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;

  return {
    texture,
    glyphCount: glyphs.length,
    densityCount: DENSITY_GLYPHS.length,
    dirBase: DENSITY_GLYPHS.length,
  };
}
