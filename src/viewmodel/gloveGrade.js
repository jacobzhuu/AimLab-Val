// Captured clips only. Both inputs are straight sRGB. If a soft sample is
// available, use it for material selection while retaining full-res detail.
export const gloveGrade = /* glsl */ `
vec3 gradeGloves(vec3 srgb, vec3 maskColor) {
  // Thresholds are in the reference clip's 8-bit color space.
  vec3 c = maskColor * 255.0;
  float red = c.r - c.g;
  float yellow = c.g - c.b;

  // The olive fabric is slightly greener than the warm metal reflections.
  float fabric = smoothstep(-1.0, 8.5, yellow - 0.85 * red)
               * smoothstep(-1.0, 5.0, yellow)
               * (1.0 - smoothstep(17.0, 30.0, yellow))
               * (1.0 - smoothstep(114.0, 176.0, c.g));
  vec3 teal = max(srgb.g * vec3(0.54, 0.69, 0.80) - vec3(14.0, 14.0, 13.0) / 255.0, 0.0);

  // Lift warm midtones, excluding saturated gold and specular highlights.
  float skin = smoothstep(24.0, 54.0, red)
             * (1.0 - smoothstep(-2.0, 16.0, yellow - 0.5 * red))
             * smoothstep(31.0, 95.0, c.r)
             * (1.0 - smoothstep(206.0, 255.0, c.r));
  return min(mix(srgb, teal, fabric) + skin * vec3(15.0, 21.0, 20.0) / 255.0, 1.0);
}

vec3 gradeGloves(vec3 srgb) {
  return gradeGloves(srgb, srgb);
}
`;
