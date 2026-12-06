/** One triangle that covers the whole target. */
export const VERTEX = `#version 300 es
void main() {
  vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

/** One direction of a Gaussian blur. */
export const BLUR = `#version 300 es
precision highp float;
uniform sampler2D source;
uniform sampler2D other; // blended in before blurring, for the morph
uniform float blend;
uniform vec2 size;      // of the target, in texels
uniform vec2 direction; // (1,0) or (0,1)
uniform float sigma;    // in target texels
out vec4 colour;

float shape(vec2 at) {
  return mix(texture(source, at).r, texture(other, at).r, blend);
}

void main() {
  vec2 uv = gl_FragCoord.xy / size;
  vec2 texel = direction / size;
  float total = shape(uv);
  float weights = 1.0;
  float reach = 3.0 * sigma;
  for (int i = 1; i <= 40; i++) {
    float x = float(i) * 1.35;
    if (x > reach) break;
    float w = exp(-0.5 * x * x / (sigma * sigma));
    total += w * (shape(uv + texel * x) + shape(uv - texel * x));
    weights += 2.0 * w;
  }
  colour = vec4(vec3(total / weights), 1.0);
}`;

/** Paper lit from behind by the candle, with the shadow and the frame. */
export const SCREEN = `#version 300 es
precision highp float;
uniform sampler2D paper;
uniform sampler2D frame;
uniform sampler2D shadow;
uniform vec2 resolution;
uniform vec4 sheet;      // paper rectangle: x, y, width, height in pixels
uniform vec2 flame;      // flame offset, in paper heights
uniform float intensity;
uniform float presence;  // 0 = no shadow, 1 = fully there
uniform float firm;      // 0 = soft as blurred, 1 = outline pulled together (mid-morph)
out vec4 colour;

float dither(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, resolution.y - gl_FragCoord.y); // from the top left
  vec2 uv = (p - sheet.xy) / sheet.zw;
  float albedo = texture(paper, uv).r;

  // Candlelight: hot near the flame, deep orange toward the edges.
  vec2 light = vec2(0.5, 0.6) + flame * vec2(sheet.w / sheet.z, 1.0);
  vec2 from = (uv - light) * vec2(sheet.z / sheet.w, 1.0);
  float d2 = dot(from * vec2(0.75, 1.0), from * vec2(0.75, 1.0));
  float glow = exp(-d2 * 3.2);
  vec3 lit = mix(vec3(0.58, 0.29, 0.09), vec3(1.0, 0.72, 0.36), exp(-d2 * 2.0));
  lit += vec3(0.07, 0.09, 0.07) * exp(-d2 * 11.0);
  lit *= intensity * (0.52 + 0.55 * glow);
  vec2 edge = smoothstep(vec2(0.0), vec2(0.22), uv) * smoothstep(vec2(0.0), vec2(0.22), 1.0 - uv);
  lit *= mix(0.55, 1.0, sqrt(edge.x * edge.y));
  lit *= albedo * 1.08;

  // A moving flame shifts and rescales the shadow it throws.
  vec2 cast_ = light + (uv - light) / (1.0 + flame.y * 0.8) + flame * 0.55;
  vec2 tall = vec2(0.0, 0.0035); // the flame is taller than it is wide
  float cover = 0.5 * (texture(shadow, cast_ - tall).r + texture(shadow, cast_ + tall).r);
  cover = smoothstep(0.04 + 0.28 * firm, 0.96 - 0.28 * firm, cover) * presence;

  vec3 dark = vec3(0.14, 0.075, 0.04) * (0.55 + 0.55 * albedo) * (0.85 + 0.3 * glow);
  vec3 result = mix(lit, dark, cover * 0.95);
  result += vec3(0.11, 0.035, 0.0) * cover * (1.0 - cover) * (0.4 + glow); // amber bleeding in at the edge

  // The frame sits in front of the paper and catches a little of the light.
  vec2 screen = p / resolution;
  vec4 wood = texture(frame, screen);
  vec2 near = (screen - 0.5) * vec2(resolution.x / resolution.y, 1.0);
  vec3 woodLit = wood.rgb * intensity * (0.75 + 0.45 * exp(-dot(near, near) * 1.5));
  float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
  result = mix(woodLit, result, inside * (1.0 - wood.a));

  colour = vec4(result + dither(p) / 255.0, 1.0);
}`;
