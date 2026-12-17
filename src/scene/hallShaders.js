// Sala: pereți, podea, scaune, ceață și picături. Singura sursă mare de lumină este ecranul,
// iar fiecare material îi citește culoarea direct din imaginea care rulează.

/** Materialele din MESH_FRAGMENT. */
export const LEATHER = 0, GLOSS = 1, LED = 2, METAL = 3, CARPET = 4;

const light = (defines = "") => `#version 300 es
${defines}
precision highp float;
precision highp sampler3D;
uniform sampler2D uScreen;
uniform sampler3D uNoise;
uniform vec3 uEye;
uniform float uTime, uLight; // uLight = cât de tare luminează ecranul sala
uniform vec4 uRect; // centrul ecranului (y, z) și jumătățile lui

vec3 screenAt(vec2 uv, float lod) {
  vec3 c = textureLod(uScreen, clamp(uv, 0.01, 0.99), lod).rgb;
  c *= c;
  return c * (1.0 + 1.8 * dot(c, vec3(0.3, 0.55, 0.15))) * uLight;
}
vec2 screenUv(vec2 p) { return vec2(p.x, p.y - uRect.x) / (2.0 * uRect.zw) + 0.5; }

// Lumina difuză primită de la ecran, văzut ca un dreptunghi luminos.
vec3 wash(vec3 p, vec3 n) {
  vec2 q = vec2(clamp(p.x, -uRect.z, uRect.z), clamp(p.y, uRect.x - uRect.w, uRect.x + uRect.w));
  vec3 to = vec3(mix(q, vec2(0.0, uRect.x), 0.45), uRect.y) - p;
  float d2 = dot(to, to);
  vec3 l = to / sqrt(d2);
  float face = max(dot(n, l) * 0.8 + 0.2, 0.0) * max(-l.z, 0.0);
  float area = 4.0 * uRect.z * uRect.w;
  return screenAt(mix(screenUv(q), vec2(0.5), 0.3), 7.0) * face * area / (3.14 * d2 + area) * 1.5;
}
// Reflexia ecranului într-o suprafață, cu atât mai difuză cu cât e mai aspră.
vec3 mirror(vec3 p, vec3 r, float rough) {
  if (r.z > -0.02) return vec3(0.0);
  float t = (uRect.y - p.z) / r.z;
  vec2 h = p.xy + r.xy * t;
  float soft = 0.05 + rough * t * 0.5;
  vec2 gap = abs(vec2(h.x, h.y - uRect.x)) - uRect.zw;
  vec2 m = 1.0 - smoothstep(-soft, soft, gap);
  return screenAt(screenUv(h), clamp(log2(1.0 + rough * t * 22.0), 0.0, 7.0)) * m.x * m.y;
}
float noise(vec3 p) {
  vec3 i = floor(p), f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  return texture(uNoise, (i + f + 0.5) / 32.0).r;
}
#ifdef SOUND
uniform vec4 uSounds[4]; // de unde vine sunetul și cât de tare se aude
const vec3 AMBER = vec3(1.0, 0.34, 0.07);
// Lumina pe care liniile din pereți o aruncă în sală.
vec3 glow(vec3 p, vec3 n) {
  float sum = 0.0;
  for (int i = 0; i < 4; i++) {
    vec3 to = uSounds[i].xyz - p;
    float d2 = dot(to, to) + 0.5;
    sum += uSounds[i].w * max(dot(n, to / sqrt(d2)) * 0.85 + 0.15, 0.0) * 40.0 / (40.0 + 3.14 * d2);
  }
  return AMBER * sum;
}
#else
vec3 glow(vec3 p, vec3 n) { return vec3(0.0); }
#endif
vec3 finish(vec3 c, vec2 at) {
  c = clamp((c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14), 0.0, 1.0);
  c = pow(c, vec3(1.0 / 2.2));
  return c + (fract(sin(dot(at, vec2(12.99, 78.23)) + fract(uTime) * 9.0) * 43758.5) - 0.5) * 0.012;
}
`;

export const QUAD_VERTEX = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

export const roomFragment = (defines) => `${light(defines)}
const float PANEL = 1.45;
uniform vec2 uSize, uTan;
uniform mat4 uCamera;
uniform vec4 uRoom; // jumătate din lățime, tavan, podea, cât de ud e pe jos
out vec4 outColor;

#ifdef SOUND
const float GAP = 0.62;
// Cât de tare se aude lângă linia din dreptul lui z, pe peretele din partea side sau în tavan (0).
float loudness(float z, float side) {
  float sum = 0.0;
  for (int i = 0; i < 4; i++) {
    vec4 s = uSounds[i];
    bool here = side == 0.0 ? s.y > uRoom.y - 0.5 : s.x * side > uRoom.x - 0.5;
    if (here) sum += s.w * exp(-pow((z - s.z) / 6.5, 2.0));
  }
  return min(sum, 1.0);
}
// Linii subțiri de lumină, ca o undă sonoră: scurte în liniște, înalte unde se aude tare.
// z = locul pe perete, h = distanța de la axa undei, px = cât acoperă un pixel.
vec3 wave(float z, float h, float side, float reach, float px) {
  float k = floor(z / GAP), at = (k + 0.5) * GAP, d = abs(z - at);
  float loud = loudness(at, side);
  float beat = noise(vec3(k * 0.83, uTime * 1.5, side * 5.0 + 11.0)) * 0.65 + noise(vec3(k * 0.31, uTime * 0.7, side * 5.0 + 3.0)) * 0.35;
  float len = 0.16 + reach * loud * (0.1 + 0.9 * smoothstep(0.15, 0.85, beat));
  float body = smoothstep(len, len * 0.3, abs(h));
  float w = 0.035, line = clamp((w - d) / px + 0.5, 0.0, 1.0) * min(1.0, 2.0 * w / px);
  float spill = exp(-d * 7.0) * 0.09;
  return AMBER * (line * 2.6 + spill) * body * (0.16 + 0.84 * loud);
}
#endif

void main() {
  vec2 ndc = gl_FragCoord.xy / uSize * 2.0 - 1.0;
  vec3 rd = normalize(mat3(uCamera) * vec3(ndc * uTan, -1.0));
  float ts = (uRect.y - uEye.z) / rd.z;
  float tx = (sign(rd.x) * uRoom.x - uEye.x) / rd.x;
  float ty = ((rd.y > 0.0 ? uRoom.y : uRoom.z) - uEye.y) / rd.y;
  float t = min(ts, min(tx, ty));
  vec3 p = uEye + rd * t, c;
  float pixel = 2.0 * uTan.y / uSize.y;

  if (t == ts) {
    vec2 gap = abs(vec2(p.x, p.y - uRect.x)) - uRect.zw;
    float edge = max(gap.x, gap.y), px = 1.2 * ts * uTan.y * 2.0 / uSize.y;
    vec3 image = textureLod(uScreen, screenUv(p.xy), 0.0).rgb;
    image *= image;
    // Rama absoarbe lumina; în jur rămâne doar un halou slab pe perete.
    float out2 = length(max(gap, 0.0));
    vec3 wall = screenAt(screenUv(p.xy), 6.0) * (0.09 * exp(-out2 * 1.4) + 0.012) * smoothstep(0.1, 0.16, edge);
#ifdef SOUND
    float side = sign(p.x), x = abs(p.x);
    float beside = smoothstep(uRect.z + 0.3, uRect.z + 0.5, x);
    wall += glow(p, vec3(0.0, 0.0, 1.0)) * 0.02 + beside * wave(uRect.y - (uRoom.x - x), p.y - uRect.x, side, 7.0, pixel * t);
#endif
    c = mix(image * 1.25, wall, smoothstep(-px, px, edge));
  } else if (t == tx) {
    vec3 n = vec3(-sign(rd.x), 0.0, 0.0);
    // Panouri acustice: caneluri verticale rare, care prind lumina pe muchie.
    float z = p.z / PANEL, f = fract(z) - 0.5;
    float seam = smoothstep(0.47, 0.5, abs(f));
    float fine = 0.5 + 0.5 * cos(p.z * 62.0);
    n = normalize(n + vec3(0.0, 0.0, -0.5 * smoothstep(0.42, 0.47, f) * (1.0 - seam)));
    c = wash(p, n) * vec3(0.16) * (1.0 - 0.85 * seam) * mix(0.75, 1.0, fine * exp(-t * 0.03));
    c += mirror(p, reflect(rd, n), 0.5) * 0.02;
    // Lumini de veghe, jos pe perete.
    float lamp = exp(-length(vec2(f * PANEL, (p.y - uRoom.z - 1.1) * 0.55)) * 3.2);
    c += vec3(1.0, 0.4, 0.12) * 0.012 * lamp;
#ifdef SOUND
    c += glow(p, n) * 0.03 + wave(p.z, p.y - uRect.x, -n.x > 0.0 ? 1.0 : -1.0, 7.0, pixel * t / max(abs(rd.x), 0.05));
#endif
  } else if (rd.y > 0.0) {
    c = wash(p, vec3(0.0, -1.0, 0.0)) * 0.05;
#ifdef SOUND
    c += glow(p, vec3(0.0, -1.0, 0.0)) * 0.03 + wave(p.z, p.x, 0.0, 13.0, pixel * t / max(abs(rd.y), 0.05));
#endif
  } else {
    float wet = uRoom.w;
    vec3 n = normalize(vec3((noise(p * vec3(3.0, 1.0, 1.6)) - 0.5) * 0.05, 1.0, (noise(p * vec3(2.4, 1.0, 1.2) + 9.0) - 0.5) * 0.05));
    float fres = 0.05 + 0.95 * pow(1.0 - max(dot(n, -rd), 0.0), 5.0);
    c = wash(p, n) * 0.03 + mirror(p, reflect(rd, n), mix(0.2, 0.07, wet)) * fres * mix(0.55, 1.0, wet) + glow(p, n) * 0.03;
  }
  // Aerul din sală prinde puțin din lumina ecranului.
  vec2 near = screenUv(vec2(clamp(p.x, -uRect.z, uRect.z), p.y));
  c += screenAt(near, 7.0) * 0.008;
  outColor = vec4(finish(c, gl_FragCoord.xy), 1.0);
}`;

export const MESH_VERTEX = `#version 300 es
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aLocal;
layout(location = 3) in float aMaterial;
layout(location = 4) in vec3 aInstance;
uniform mat4 uView, uModel;
out vec3 vWorld, vNormal, vLocal, vModel;
flat out int vMaterial;
void main() {
  vec4 p = uModel * vec4(aPosition, 1.0) + vec4(aInstance, 0.0);
  vWorld = p.xyz;
  vNormal = mat3(uModel) * aNormal;
  vLocal = aLocal;
  vModel = aPosition;
  vMaterial = int(aMaterial + 0.5);
  gl_Position = uView * p;
}`;

export const meshFragment = (defines) => `${light(defines)}
in vec3 vWorld, vNormal, vLocal, vModel;
flat in int vMaterial;
uniform vec3 uLeather, uFill;
uniform float uGlow;
out vec4 outColor;

void main() {
  vec3 n = normalize(vNormal), v = normalize(uEye - vWorld), c;
  if (vMaterial == 2) {
    c = vec3(1.0, 0.2, 0.02) * uGlow;
    outColor = vec4(finish(c, gl_FragCoord.xy), 1.0);
    return;
  }
  vec3 base = vec3(0.02);
  float rough = 0.6, f0 = 0.035, spec = 1.0;
  if (vMaterial == 0) {
    base = uLeather * (0.85 + 0.3 * noise(vModel * 5.0));
    rough = 0.28;
    f0 = 0.05;
  } else if (vMaterial == 1) {
    base = vec3(0.012);
    rough = 0.12;
    f0 = 0.05;
  } else if (vMaterial == 3) {
    base = vec3(0.022);
    rough = 0.3;
    f0 = 0.16;
    spec = 0.7;
  } else if (vMaterial == 4) {
    base = vec3(0.016) * (0.7 + 0.6 * noise(vWorld * 40.0));
    spec = 0.12;
  }
  float fres = f0 + (1.0 - f0) * pow(1.0 - max(dot(n, v), 0.0), 5.0);
  // Partea dinspre noi primește doar lumina întoarsă de pereți, plus o lumină caldă, slabă, de sus.
  vec3 bounce = screenAt(vec2(0.5), 8.0);
  vec3 c0 = wash(vWorld, n) + bounce * (0.05 + 0.05 * n.y) + uFill * (0.35 + 0.65 * max(dot(n, normalize(vec3(0.25, 0.8, 0.55))), 0.0));
  float low = vMaterial == 4 ? 1.0 : smoothstep(-0.1, 0.75, vModel.y);
  c = base * c0 * mix(0.35, 1.0, low) * 7.0;
  vec3 r = reflect(-v, n);
  c += (mirror(vWorld, r, rough) * 2.2 + bounce * 0.02 + uFill * 0.35 * pow(max(dot(r, normalize(vec3(0.25, 0.8, 0.55))), 0.0), 12.0 / rough * 0.4)) * fres * spec * mix(0.4, 1.0, low);
  c += glow(vWorld, n) * (base * 13.0 + fres * spec * 1.8);
  outColor = vec4(finish(c, gl_FragCoord.xy), 1.0);
}`;

export const FOG_VERTEX = `#version 300 es
uniform mat4 uView;
uniform vec4 uRoom;
uniform float uLayers;
out vec3 vWorld;
void main() {
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  float z = mix(-9.4, 2.2, (float(gl_InstanceID) + 0.5) / uLayers);
  vWorld = vec3((q.x * 2.0 - 1.0) * uRoom.x, uRoom.z + q.y * 4.6, z);
  gl_Position = uView * vec4(vWorld, 1.0);
}`;

export const FOG_FRAGMENT = `${light()}
in vec3 vWorld;
uniform vec4 uRoom;
uniform float uFog;
out vec4 outColor;
void main() {
  vec3 q = vWorld * vec3(0.42, 0.75, 0.42) + vec3(uTime * 0.07, -uTime * 0.02, uTime * 0.16);
  float n = 0.55 * noise(q) + 0.28 * noise(q * 2.1 + 4.0) + 0.17 * noise(q * 4.3 + 8.0);
  // Podeaua urcă în trepte spre noi, iar ceața o urmează.
  float ground = uRoom.z + clamp((vWorld.z + 6.2) * 0.2, 0.0, -uRoom.z);
  float h = vWorld.y - ground;
  float a = smoothstep(0.3, 0.72, n) * exp(-max(h, 0.0) * 1.25) * smoothstep(0.0, 0.25, vWorld.y - uRoom.z) * uFog;
  a *= smoothstep(4.6, 2.0, vWorld.y - uRoom.z);
  vec3 c = wash(vWorld, vec3(0.0, 0.3, -0.95)) * 0.5 + screenAt(vec2(0.5), 8.0) * 0.1;
  outColor = vec4(finish(c, gl_FragCoord.xy) * a, a);
}`;

export const SPARK_VERTEX = `#version 300 es
precision highp float;
uniform mat4 uView;
uniform vec3 uEye, uVelocity;
uniform vec4 uSpark; // grosime, cât se alungește, focalizare, opacitate
uniform float uTime, uAspect;
out vec2 vQuad;
out float vAlpha;
out vec3 vWorld;
float hash(float n) { return fract(sin(n * 127.1 + 3.7) * 43758.5453); }
void main() {
  float id = float(gl_InstanceID);
  vec3 size = vec3(10.0, 4.6, 12.0), low = vec3(-5.0, -0.9, -8.6);
  vec3 seed = vec3(hash(id), hash(id + 71.0), hash(id + 163.0));
  vec3 speed = uVelocity * (0.7 + 0.6 * hash(id + 311.0));
  vec3 f = fract(seed + speed * uTime / size);
  vec3 p = low + f * size;
  p.xy += 0.12 * vec2(sin(uTime * 0.9 + id), cos(uTime * 0.7 + id * 1.7));
  vWorld = p;
  vec3 e = smoothstep(vec3(0.0), vec3(0.12), f) * smoothstep(vec3(1.0), vec3(0.85), f);
  vec4 a = uView * vec4(p, 1.0), b = uView * vec4(p + speed * uSpark.y, 1.0);
  vec2 along = b.xy / b.w - a.xy / a.w;
  along.x *= uAspect;
  float len = length(along);
  along = len > 1e-5 ? along / len : vec2(0.0, 1.0);
  float blur = abs(a.w - uSpark.z) / a.w;
  float wide = uSpark.x * (0.5 + hash(id + 9.0)) * (1.0 + 5.0 * blur) / a.w;
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  vQuad = q;
  vAlpha = uSpark.w * e.x * e.y * e.z / (1.0 + 7.0 * blur) * (0.35 + 0.65 * hash(id + 5.0));
  vec2 offset = along * q.y * (len * 0.5 + wide) + vec2(-along.y, along.x) * q.x * wide;
  offset.x /= uAspect;
  gl_Position = vec4((a.xy / a.w + offset) * a.w, a.zw);
}`;

export const SPARK_FRAGMENT = `${light()}
in vec2 vQuad;
in float vAlpha;
in vec3 vWorld;
out vec4 outColor;
void main() {
  float a = smoothstep(1.0, 0.1, abs(vQuad.x)) * smoothstep(1.0, 0.2, abs(vQuad.y)) * vAlpha;
  vec3 dir = normalize(vWorld - uEye);
  vec3 c = mirror(uEye, dir, 0.12) * 1.3 + wash(vWorld, vec3(0.0, 0.0, -1.0)) * 0.6;
  outColor = vec4(pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)) * a, 0.0);
}`;
