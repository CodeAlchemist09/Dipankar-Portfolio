/* GLSL for the site backdrop. Colours are written directly in sRGB. */

const SIMPLEX_3D = /* glsl */ `
vec4 permute(vec4 x){ return mod(((x * 34.0) + 1.0) * x, 289.0); }
vec4 taylorInvSqrt(vec4 r){ return 1.79284291400159 - 0.85373472095314 * r; }
float snoise(vec3 v){
  const vec2 C = vec2(1.0/6.0, 1.0/3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod(i, 289.0);
  vec4 p = permute(permute(permute(
      i.z + vec4(0.0, i1.z, i2.z, 1.0))
    + i.y + vec4(0.0, i1.y, i2.y, 1.0))
    + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
}
`;

/* ------------------------------------------------ full-screen silk aurora */
export const auroraVert = /* glsl */ `
void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

export const auroraFrag = /* glsl */ `
uniform float uTime;
uniform float uScroll;
uniform vec2 uRes;
uniform vec2 uPointer;

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y) * 2.0 - 1.0;
}

float ribbon(vec2 p, float offset, float width, float phase, float t){
  float wave = 0.16 * sin(p.x * 1.7 + t * 2.2 + phase)
             + 0.22 * noise(p * 1.25 + vec2(t + phase, phase - t * 0.6));
  float d = (p.y - offset - wave) / width;
  return exp(-d * d);
}

void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 p = (uv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  float t = uTime * 0.045;
  p += uPointer * 0.015;
  p.y += 0.12 * sin(uScroll * 0.55);
  p = mat2(0.955, -0.296, 0.296, 0.955) * p;

  vec3 col = vec3(0.0275, 0.0275, 0.0392);

  float a = ribbon(p, -0.16, 0.20, 0.0, t);
  float b = ribbon(p,  0.20, 0.27, 2.4, t * 0.8);
  float c = ribbon(p, -0.38, 0.13, 4.7, t * 1.2);

  /* fine strands give the ribbons a woven, silk-like texture */
  float strands = 0.72 + 0.28 * sin((p.y + 0.18 * noise(p * 1.8 + t)) * 95.0);

  col += vec3(0.91, 0.60, 0.20) * a * strands * 0.085;
  col += vec3(0.25, 0.34, 0.86) * b * 0.075;
  col += vec3(0.55, 0.30, 0.72) * c * strands * 0.05;

  col *= 1.0 - 0.45 * smoothstep(0.35, 1.15, length(uv - 0.5) * 1.5);

  /* dither so the dark gradients never band */
  float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  col += (n - 0.5) / 255.0 * 1.6;

  gl_FragColor = vec4(col, 1.0);
}
`;

/* ------------------------------------------------------ liquid-metal core */
export const liquidVert = /* glsl */ `
uniform float uTime;
varying vec3 vNormalW;
varying vec3 vPosW;
varying float vDisp;
${SIMPLEX_3D}

float disp(vec3 dir){
  float t = uTime * 0.16;
  vec3 q = dir + 0.25 * snoise(dir * 1.1 + vec3(0.0, t, 0.0));
  return 0.20 * snoise(q * 1.25 + vec3(t))
       + 0.055 * snoise(q * 2.5 - vec3(t * 0.8));
}

vec3 surface(vec3 dir, float radius){ return dir * (radius + disp(dir)); }

void main(){
  float radius = length(position);
  vec3 n = normalize(position);
  vec3 helper = abs(n.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(n, helper));
  vec3 t2 = cross(n, t1);

  float d = disp(n);
  vec3 p0 = n * (radius + d);
  vec3 p1 = surface(normalize(n + t1 * 0.012), radius);
  vec3 p2 = surface(normalize(n + t2 * 0.012), radius);
  vec3 normalObj = normalize(cross(p1 - p0, p2 - p0));

  vec4 world = modelMatrix * vec4(p0, 1.0);
  vPosW = world.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normalObj);
  vDisp = d;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const liquidFrag = /* glsl */ `
uniform float uFade;
uniform float uTime;
varying vec3 vNormalW;
varying vec3 vPosW;
varying float vDisp;

float softbox(vec3 r, vec3 dir, float inner, float outer){
  return smoothstep(outer, inner, 1.0 - dot(r, normalize(dir)));
}

void main(){
  vec3 N = normalize(vNormalW);
  vec3 V = normalize(cameraPosition - vPosW);
  vec3 R = reflect(-V, N);
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float fres = pow(1.0 - ndv, 2.4);

  /* procedural studio lighting, reflected by the surface */
  vec3 col = vec3(0.018, 0.017, 0.024);
  col += vec3(1.00, 0.72, 0.36) * softbox(R, vec3( 0.55, 0.75, 0.45), 0.02, 0.55) * 0.95;
  col += vec3(0.30, 0.42, 1.00) * softbox(R, vec3(-0.90, -0.15, 0.30), 0.05, 0.75) * 0.55;
  col += vec3(0.95, 0.55, 0.20) * softbox(R, vec3( 0.20, -0.95, 0.10), 0.05, 0.60) * 0.40;

  float strip = exp(-pow((R.y - 0.22 - 0.12 * sin(R.x * 3.0 + uTime * 0.2)) * 13.0, 2.0));
  col += vec3(1.0, 0.90, 0.74) * strip * 0.42;

  /* thin-film tint on grazing angles */
  vec3 film = mix(vec3(0.95, 0.62, 0.20), vec3(0.42, 0.40, 1.0),
                  smoothstep(-0.55, 0.75, sin(ndv * 5.0 + vDisp * 9.0 + uTime * 0.12)));
  col += film * fres * 0.95;

  vec3 H = normalize(normalize(vec3(0.55, 0.75, 0.45)) + V);
  col += vec3(1.0, 0.92, 0.78) * pow(max(dot(N, H), 0.0), 90.0) * 0.9;

  col = col / (1.0 + col * 0.28);
  gl_FragColor = vec4(col, uFade);
}
`;

/* ---------------------------------------------------------- orbiting dust */
export const dustVert = /* glsl */ `
uniform float uTime;
uniform float uPixelRatio;
attribute float aRadius;
attribute float aAngle;
attribute float aLift;
attribute float aSpeed;
attribute float aSize;
varying float vMix;
varying float vTwinkle;

void main(){
  float a = aAngle + uTime * aSpeed;
  float y = aLift + 0.07 * sin(a * 3.0 + uTime * 0.5);
  vec4 mv = modelViewMatrix * vec4(cos(a) * aRadius, y, sin(a) * aRadius, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aSize * uPixelRatio * (11.0 / -mv.z);
  vMix = smoothstep(2.2, 3.9, aRadius);
  vTwinkle = 0.65 + 0.35 * sin(uTime * 1.3 + aAngle * 37.0);
}
`;

export const dustFrag = /* glsl */ `
uniform float uFade;
varying float vMix;
varying float vTwinkle;
void main(){
  float d = length(gl_PointCoord - 0.5);
  float alpha = smoothstep(0.5, 0.05, d);
  vec3 col = mix(vec3(1.0, 0.76, 0.40), vec3(0.55, 0.65, 1.0), vMix);
  gl_FragColor = vec4(col, alpha * vTwinkle * uFade * 0.75);
}
`;

/* ------------------------------------------------------------- soft bloom */
export const glowVert = /* glsl */ `
varying vec2 vUv;
void main(){
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const glowFrag = /* glsl */ `
uniform float uFade;
varying vec2 vUv;
void main(){
  float d = length(vUv - 0.5) * 2.0;
  float g = pow(max(1.0 - d, 0.0), 2.2);
  gl_FragColor = vec4(vec3(0.93, 0.62, 0.24), g * 0.22 * uFade);
}
`;
