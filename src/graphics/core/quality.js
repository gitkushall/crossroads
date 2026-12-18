// Match the touch team's phone detection without importing any gameplay code.
// Hybrids with a fine pointer retain desktop quality.
export const mobile = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
export const maxRatio = Math.min(devicePixelRatio, mobile ? 1.25 : 2);
export const minRatio = Math.min(maxRatio, mobile ? .8 : 1);

// A tablet or unfolded display may have far more pixels than a phone.
// Apply the budget only to the WebGL buffer, never the DOM, controls or map.
export function pixelRatio(ratio) {
  return mobile ? Math.min(ratio,Math.sqrt(850000/Math.max(1,innerWidth*innerHeight))) : ratio;
}
