// „Filmele” de pe ecranele sălilor 4DX și IMAX, calculate direct pe placa video.

import { JET_IN, JET_PERIOD } from "./sound";

const COMMON = `#version 300 es
precision highp float;
precision highp sampler3D;
uniform vec2 uSize;
uniform float uTime, uFlash, uFade;
uniform vec4 uMotion; // roll (radiani), pitch, heave, sway
uniform sampler3D uNoise;
out vec4 outColor;

float noise(vec3 p) {
  vec3 i = floor(p), f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  return texture(uNoise, (i + f + 0.5) / 32.0).r;
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }

vec3 film(vec3 c) {
  c = clamp((c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14), 0.0, 1.0);
  return sqrt(c);
}
void show(vec3 c, vec2 p) {
  c *= 1.0 - 0.28 * dot(p, p);
  float grain = hash(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5;
  outColor = vec4(film(max(c, 0.0)) * uFade + grain * 0.014, 1.0);
}
`;

export const CHASE = `${COMMON}
const float W = 4.9, H = 3.6, EYE = 1.2, SPEED = 21.0, GAP = 11.0;
const vec3 LAMP = vec3(1.0, 0.5, 0.2);
float bend, travel;

// Dungi repetate, mediate pe lungimea "blur": dau și motion blur, și margini curate în depărtare.
float covered(float x, float w) { return floor(x) * w + min(fract(x), w); }
float bars(float x, float period, float w, float blur) {
  x /= period; w /= period; blur /= period;
  return (covered(x + blur * 0.5, w) - covered(x - blur * 0.5, w)) / blur;
}
float wallAt(float dx, float side) {
  float d = dx * side, disc = d * d - 4.0 * bend * side * W;
  if (disc < 0.0) return 1e4;
  float den = d + sqrt(disc);
  return den > 1e-4 ? 2.0 * W / den : 1e4;
}
float pool(float z, float blur) {
  float soft = exp(-blur * 0.12);
  return 0.55 + 0.45 * soft * cos(6.2832 * (z + travel - 2.2) / GAP);
}
vec3 lamps(float x, float z, float rough) {
  float edge = 0.03 + rough * 0.35 + z * 0.003;
  float row = 1.0 - smoothstep(0.2 - edge * 0.4, 0.2 + edge, abs(abs(x) - 2.1));
  return mix(LAMP, vec3(1.0, 0.8, 0.58), 0.55) * 9.0 * row * bars(z + travel, GAP, 4.4, 0.9 + rough * 5.0 + z * z * 0.0022);
}
vec3 haze(vec3 c, float z) {
  return mix(c, LAMP * 0.5, 1.0 - exp(-z * 0.006));
}
// Pereții și tavanul, văzute direct (down = 0) sau reflectate în asfaltul ud (down = 2 * EYE).
vec3 tunnel(vec2 d, float down, float rough) {
  float zc = d.y > 1e-4 ? (H + down) / d.y : 1e4;
  float right = wallAt(d.x, 1.0), left = wallAt(d.x, -1.0);
  float zw = min(right, left), z = min(min(zc, zw), 900.0);
  float blur = 0.9 + rough * 4.0 + z * z * 0.0022;
  vec3 c;
  if (zc < zw) {
    float x = d.x * z - bend * z * z;
    c = LAMP * 0.05 * pool(z, blur) + lamps(x, z, rough);
    c *= 1.0 - 0.5 * bars(z + travel, GAP * 0.5, 0.18, blur);
    c += vec3(0.01) * smoothstep(3.0, 3.4, abs(x));
  } else {
    float side = right < left ? 1.0 : -1.0;
    float y = (d.y * z - down + EYE) / (H + EYE);
    float lit = pool(z, blur);
    vec3 tile = mix(vec3(0.5, 0.52, 0.56), vec3(1.0), smoothstep(0.26, 0.28, y));
    c = LAMP * tile * (0.012 + 0.24 * pow(clamp(y, 0.0, 1.0), 2.4)) * lit;
    c *= 1.0 - 0.45 * bars(z + travel, GAP * 0.25, 0.07, blur) - 0.35 * (1.0 - smoothstep(0.0, 0.012, abs(y - 0.27)));
    c += vec3(0.9, 0.92, 1.0) * 0.16 * (1.0 - smoothstep(0.006, 0.012, abs(y - 0.2))) * bars(z + travel, 3.0, 1.2, blur);
    if (d.y > 0.0 && zc < 900.0) {
      float graze = pow(1.0 - abs(d.x) / length(vec3(d, 1.0)), 4.0);
      c += lamps(2.0 * W * side - (d.x * zc - bend * zc * zc), zc, 0.5 + rough) * (0.02 + 0.3 * graze);
    }
  }
  return haze(c, z);
}

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * uSize) / uSize.y;
  travel = mod(uTime * SPEED, GAP * 12.0);
  bend = 0.0042 * uMotion.w;
  vec2 d = rot(-uMotion.x * 0.9) * p / 0.82;
  d.x += bend * 46.0;
  d.y += 0.035 + 0.03 * uMotion.y + 0.0015 * sin(uTime * 23.0);

  float zr = d.y < 0.0 ? EYE / -d.y : 1e4;
  float zw = min(wallAt(d.x, 1.0), wallAt(d.x, -1.0));
  vec3 c;

  // Mașina din față
  float carZ = 8.6 + 0.9 * sin(uTime * 0.4), carX = 1.1 * sin(uTime * 0.47);
  vec2 q = (d - vec2((carX + bend * carZ * carZ) / carZ, -EYE / carZ)) * carZ;
  float aa = 1.6 * carZ / (0.82 * uSize.y);

  if (zr < zw) {
    float z = min(zr, 900.0), x = d.x * z - bend * z * z, w = z + travel;
    float blur = 0.9 + z * z * 0.01;
    float far = exp(-z * 0.03);
    float grain = mix(0.5, noise(vec3(x * 9.0, w * 1.1, 2.0)), far);
    float wet = mix(0.6, smoothstep(0.3, 0.62, noise(vec3(x * 0.55, mod(w, GAP * 12.0) * 0.11, 5.0))), far);
    c = LAMP * (0.01 + 0.03 * grain) * pool(z, blur) + vec3(0.004, 0.005, 0.007);
    float edge = 0.015 + z * 0.0022;
    float dash = (1.0 - smoothstep(0.07, 0.07 + edge, abs(abs(x) - 1.65))) * bars(w, GAP, 4.0, blur);
    dash += 1.0 - smoothstep(0.07, 0.07 + edge, abs(abs(x) - 4.2));
    c += vec3(1.0, 0.74, 0.5) * 0.2 * dash * (0.6 + 0.6 * grain) * pool(z, blur);
    float ripple = (noise(vec3(x * 2.2, w * 0.5, 8.0)) - 0.5) * 0.035 * far;
    float facing = -d.y / length(vec3(d, 1.0));
    float shine = 0.05 + 0.95 * pow(1.0 - facing, 6.0);
    c += tunnel(vec2(d.x + ripple, -d.y + ripple * 0.4), 2.0 * EYE, 0.28 + 0.5 * (1.0 - wet)) * shine * (0.25 + 0.75 * wet);
    c = haze(c, z);
    float under = (1.0 - smoothstep(0.75, 1.15, abs(q.x))) * smoothstep(-0.42, -0.02, q.y);
    c *= 1.0 - 0.9 * under;
    float streak = exp(-max(abs(q.x) - 0.72, 0.0) * 5.0) * exp(q.y * 1.5) * step(q.y, 0.0);
    c += vec3(1.0, 0.07, 0.02) * 0.5 * streak * (0.3 + 0.9 * wet);
  } else {
    c = tunnel(d, 0.0, 0.0);
  }

  // Caroseria: umăr lat, cabină joasă, o bară de lumină pe toată lățimea.
  vec2 a = vec2(abs(q.x), q.y);
  vec2 b = abs(a - vec2(0.0, 0.55)) - vec2(0.8, 0.13);
  float body = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - 0.17;
  float roof = max(a.x - mix(0.84, 0.5, smoothstep(0.75, 1.22, a.y)), max(a.y - 1.2 + 0.1 * a.x * a.x, 0.7 - a.y));
  vec2 wh = abs(a - vec2(0.76, 0.2)) - vec2(0.13, 0.2);
  float wheel = max(wh.x, wh.y);
  float shape = min(min(body, roof), wheel);
  float inside = 1.0 - smoothstep(-aa, aa, shape);
  float pass = pool(carZ - 1.0, 1.0);
  vec3 paint = vec3(0.006, 0.006, 0.008);
  paint += LAMP * 0.32 * pass * smoothstep(0.12, 0.0, abs(body + 0.03)) * smoothstep(0.55, 0.8, a.y);
  float glass = (1.0 - smoothstep(-0.07, -0.05, roof)) * smoothstep(0.78, 0.82, a.y);
  float slide = fract((carZ + travel) / GAP);
  paint += glass * (vec3(0.012) + LAMP * 0.55 * smoothstep(0.07, 0.0, abs(a.y - mix(0.78, 1.24, slide))) * (1.0 - smoothstep(0.2, 0.55, a.x)));
  paint += LAMP * 0.5 * pass * smoothstep(0.035, 0.0, abs(roof + 0.015)) * smoothstep(0.95, 1.18, a.y);
  c = mix(c, paint, inside);
  float bar = length(vec2(max(a.x - 0.78, 0.0), a.y - 0.63 - 0.02 * a.x));
  c += vec3(1.0, 0.16, 0.05) * 7.0 * (1.0 - smoothstep(0.012, 0.012 + aa * 1.4, bar));
  c += vec3(1.0, 0.06, 0.015) * (0.5 * exp(-bar * 9.0) + 0.09 * exp(-bar * 2.2));
  show(c * 1.15, p);
}`;

export const STORM = `${COMMON}
const float TOP = 5.2;
vec3 strike;

float fbm(vec3 p) {
  float f = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { f += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; }
  return f;
}
// Valuri ascuțite în vârf, însumate pe direcții diferite; fiecare val îl trage puțin pe următorul.
float sea(vec2 p, int steps) {
  float h = 0.0, total = 0.0, a = 1.0, f = 0.17, s = 1.1, angle = 0.35;
  for (int i = 0; i < steps; i++) {
    vec2 dir = vec2(sin(angle), cos(angle));
    float x = dot(p, dir) * f + uTime * s;
    float w = exp(sin(x) - 1.0);
    p -= dir * w * cos(x) * a * 2.2;
    h += w * a;
    total += a;
    a *= 0.79; f *= 1.21; s *= 1.065; angle += 2.4;
  }
  return h / total * TOP;
}
vec3 sky(vec3 rd, bool full) {
  float y = max(rd.y, 0.0);
  vec2 uv = rd.xz / (y + 0.16);
  float n = fbm(vec3(uv * 0.75 + vec2(uTime * 0.05, uTime * 0.09), uTime * 0.03));
  float m = full ? fbm(vec3(uv * 2.2 - vec2(uTime * 0.07, 0.0), 4.0 + uTime * 0.05)) : 0.47;
  float lump = smoothstep(0.3, 0.68, n * 0.75 + m * 0.3);
  vec3 c = mix(vec3(0.2, 0.22, 0.25), vec3(0.01, 0.012, 0.016), lump);
  c = mix(vec3(0.2, 0.21, 0.22), c, smoothstep(-0.05, 0.16, y));
  float near = max(dot(rd, normalize(strike)), 0.0);
  c += vec3(0.78, 0.84, 1.0) * uFlash * (1.1 * pow(near, 26.0) + 0.16 * pow(near, 3.0)) * (0.25 + 1.3 * (1.0 - lump));
  return c;
}

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * uSize) / uSize.y;
  strike = vec3(0.42, 0.3, 1.0);
  vec2 v = rot(-uMotion.x * 0.9) * p;
  vec3 rd = normalize(vec3(v.x, v.y + 0.02 + 0.07 * uMotion.y, 0.95));
  vec3 ro = vec3(0.0, 4.5 + 1.0 * uMotion.z, uTime * 2.2);

  vec3 c = sky(rd, true);

  // Fulgerul: un fir subțire, cu ramuri abia vizibile.
  if (uFlash > 0.0 && rd.y > 0.0) {
    vec2 s = rd.xy / rd.z;
    float y = s.y * 26.0;
    float path = 0.42 + 0.085 * (noise(vec3(y * 0.22, 1.0, 1.0)) - 0.5) + 0.04 * (noise(vec3(y, 2.0, 3.0)) - 0.5) + 0.014 * (noise(vec3(y * 4.0, 5.0, 1.0)) - 0.5);
    float gone = smoothstep(0.36, 0.26, s.y);
    float d = abs(s.x - path);
    c += vec3(0.85, 0.9, 1.0) * uFlash * gone * (5.0 * smoothstep(0.0022, 0.0004, d) + 0.5 * exp(-d * 60.0));
    float fork = path + (0.2 - s.y) * 0.5 + 0.03 * (noise(vec3(y * 1.4, 9.0, 3.0)) - 0.5);
    float f = abs(s.x - fork);
    c += vec3(0.85, 0.9, 1.0) * uFlash * smoothstep(0.2, 0.19, s.y) * smoothstep(0.07, 0.16, s.y) * (1.6 * smoothstep(0.0016, 0.0003, f) + 0.14 * exp(-f * 70.0));
  }

  // Farul, departe pe linia orizontului.
  vec2 l = rd.xy / rd.z - vec2(-0.4, 0.052);
  float turn = uTime * 0.75;
  float reach = abs(cos(turn)), dirX = l.x * sign(cos(turn));
  float facing = pow(max(sin(turn), 0.0), 10.0);
  if (l.y < 0.0) {
    float tower = smoothstep(0.0012, 0.0, abs(l.x) - 0.0035 + l.y * 0.05);
    float rock = smoothstep(0.002, 0.0, l.y + 0.042 - 0.02 * noise(vec3(l.x * 60.0, 3.0, 3.0)) + abs(l.x) * 0.45);
    c = mix(c, vec3(0.008, 0.009, 0.011), max(tower, rock));
  }
  float beam = exp(-abs(l.y) / (0.0025 + 0.07 * max(dirX, 0.0))) * exp(-max(dirX, 0.0) / (0.05 + 0.3 * reach)) * smoothstep(-0.002, 0.004, dirX);
  c += vec3(1.0, 0.55, 0.2) * (0.4 * beam * reach + (0.00009 + 0.0006 * facing) / (dot(l, l) + 0.00004));

  // Marea
  float t = rd.y < 0.0 ? max((TOP * 0.82 - ro.y) / rd.y, 0.0) : 0.0;
  bool hit = false;
  if (rd.y < 0.06) {
    for (int i = 0; i < 70; i++) {
      vec3 s = ro + rd * t;
      float d = s.y - sea(s.xz, 11);
      if (d < 0.0015 * t) { hit = true; break; }
      t += d * 0.62 + 0.002 * t;
      if (t > 420.0) break;
    }
  }
  if (hit || rd.y < -0.002) {
    vec2 s = (ro + rd * t).xz;
    float e = 0.02 + 0.0022 * t;
    int detail = t < 60.0 ? 24 : 15;
    float h = sea(s, detail);
    vec3 n = normalize(vec3(h - sea(s + vec2(e, 0.0), detail), e, h - sea(s + vec2(0.0, e), detail)));
    n = normalize(mix(n, vec3(0.0, 1.0, 0.0), min(0.75, 0.05 * sqrt(t))));
    float fres = 0.025 + 0.975 * pow(1.0 - max(dot(n, -rd), 0.0), 5.0);
    vec3 r = reflect(rd, n);
    r.y = abs(r.y) + 0.02;
    float high = clamp(h / TOP, 0.0, 1.0);
    vec3 water = vec3(0.008, 0.016, 0.02) + vec3(0.03, 0.075, 0.08) * pow(high, 2.2) * (1.0 + 2.5 * uFlash);
    vec3 w = water + sky(normalize(r), false) * fres * 1.15;
    float froth = noise(vec3(s * 1.6, uTime * 0.4)) * 0.55 + noise(vec3(s * 5.1, uTime * 0.7)) * 0.45;
    float foam = smoothstep(0.56, 0.86, high + (froth - 0.5) * 0.75) * smoothstep(0.42, 0.66, froth);
    w += vec3(0.5, 0.53, 0.56) * foam * (0.28 + 1.2 * uFlash) * exp(-t * 0.008);
    c = mix(vec3(0.16, 0.17, 0.18) * (1.0 + 1.2 * uFlash), w, exp(-t * 0.0052));
  }

  // Ploaie fină, pe trei adâncimi.
  for (int i = 0; i < 3; i++) {
    float k = float(i), size = 34.0 + 26.0 * k;
    vec2 r = rot(0.13) * p * vec2(size, size * 0.09);
    r.y += uTime * (1.9 + 0.5 * k);
    r.y += hash(vec2(floor(r.x), k)) * 9.0;
    vec2 id = floor(r), f = fract(r);
    float on = step(0.72, hash(id + k * 17.0));
    c += vec3(0.6, 0.65, 0.7) * on * smoothstep(0.06, 0.0, abs(f.x - 0.5)) * smoothstep(0.0, 0.5, f.y) * smoothstep(1.0, 0.8, f.y) * (0.07 - 0.015 * k) * (1.0 + 3.0 * uFlash);
  }
  show(c * 0.7, p);
}`;

const flight = (jet) => `${COMMON}
const vec3 SUN = normalize(vec3(0.2, 0.085, 1.0));

float density(vec3 p, int detail) {
  float tower = noise(vec3(p.xz * 0.085, 1.5));
  vec3 q = p * 0.62 + vec3(0.0, uTime * 0.03, 0.0);
  float f = 0.44 * noise(q) + 0.26 * noise(q * 2.03 + 3.0);
  f += 0.16 * noise(q * 4.1 + 5.0);
  f += detail > 3 ? 0.09 * noise(q * 8.3 + 9.0) + 0.05 * noise(q * 16.7 + 2.0) : 0.07;
  return clamp((-1.42 - p.y * 0.6 + 2.1 * f + 1.9 * tower) * 2.4, 0.0, 1.0);
}
vec3 sky(vec3 rd) {
  float s = max(dot(rd, SUN), 0.0);
  vec3 c = mix(vec3(0.95, 0.4, 0.16), vec3(0.17, 0.15, 0.25), smoothstep(-0.06, 0.28, rd.y));
  c = mix(c, vec3(0.045, 0.055, 0.1), smoothstep(0.15, 0.6, rd.y));
  float veil = noise(vec3(rd.xz / (max(rd.y, 0.0) + 0.1) * vec2(0.5, 1.6), 2.0)) * noise(vec3(rd.xz / (max(rd.y, 0.0) + 0.1) * vec2(1.7, 5.0), 6.0));
  c += vec3(0.6, 0.26, 0.14) * smoothstep(0.2, 0.6, veil) * smoothstep(0.02, 0.14, rd.y) * smoothstep(0.5, 0.15, rd.y) * 0.6;
  c += vec3(1.0, 0.5, 0.2) * (0.35 * pow(s, 7.0) + 1.1 * pow(s, 120.0));
  return c + vec3(1.0, 0.82, 0.6) * 14.0 * smoothstep(0.99935, 0.9996, s);
}

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * uSize) / uSize.y;
  vec2 v = rot(-uMotion.x * 2.4) * p;
  vec3 rd = normalize(vec3(v.x, v.y - 0.07 + 0.06 * uMotion.y, 0.9));
  rd.xz = rot(-0.12 * uMotion.w) * rd.xz;
  vec3 ro = vec3(2.0 * uMotion.w, 2.15 + 0.22 * uMotion.z, mod(uTime * 3.4, 376.0));

  vec3 back = sky(rd);
  float s = max(dot(rd, SUN), 0.0);
  vec4 sum = vec4(0.0);
  float t = 0.35 + 0.3 * hash(gl_FragCoord.xy + fract(uTime) * 17.0);
  for (int i = 0; i < 88; i++) {
    vec3 q = ro + rd * t;
    if (sum.a > 0.985 || t > 70.0 || (q.y > 3.4 && rd.y > 0.0)) break;
    float d = density(q, t < 24.0 ? 4 : 3) * smoothstep(0.3, 2.4, t);
    if (d > 0.005) {
      float lit = clamp((d - density(q + SUN * 0.45, 3)) / 0.8 + 0.1, 0.0, 1.0);
      float up = clamp(0.45 + q.y * 0.28, 0.0, 1.0);
      vec3 c = mix(vec3(0.07, 0.06, 0.12), vec3(0.3, 0.22, 0.3), up);
      c += vec3(1.0, 0.45, 0.17) * lit * (0.95 + 1.6 * pow(s, 6.0));
      c += vec3(1.0, 0.52, 0.24) * pow(s, 14.0) * 1.3 * (1.0 - d);
      c = mix(c, back, 1.0 - exp(-0.0007 * t * t));
      float a = min(d * (0.3 + 0.1 * t) * 1.1, 1.0);
      sum += vec4(c * a, a) * (1.0 - sum.a);
    }
    t += max(0.09, 0.036 * t);
  }
  vec3 c = back * (1.0 - sum.a) + sum.rgb;
  c += vec3(1.0, 0.42, 0.15) * 0.14 * pow(s, 5.0);
  ${jet}
  show(c * 0.4, p);
}`;

export const FLIGHT = flight("");

// Un avion care vine din spatele spectatorilor și intră în cadru pe sus.
export const FLYBY = flight(`
  float u = mod(uTime, ${JET_PERIOD.toFixed(1)}) - ${JET_IN.toFixed(1)};
  if (u > 0.0) {
    float z = 2.0 * exp(u * 0.72);
    vec2 at = vec2(0.42 + 0.05 * z, 1.12 + 0.012 * z), look = rd.xy / rd.z;
    vec2 q = (look - at / z) * z;
    vec2 a = vec2(abs(q.x), q.y);
    float px = 1.4 * z / (0.9 * uSize.y), dim = exp(-z * 0.012);
    vec2 dir = normalize(at);
    float back = dot(look, dir), tz = length(at) / max(back, 0.01);
    float off = abs(abs(look.x * dir.y - look.y * dir.x) * tz - 0.075);
    float trail = smoothstep(0.03 + 0.006 * (z - tz), 0.0, off) * step(tz, z) * exp(-(z - tz) * 0.12) * smoothstep(1.0, 3.0, z - tz);
    c = mix(c, vec3(1.0, 0.8, 0.66), 0.32 * trail * dim);
    float hull = length(q * vec2(1.0, 1.15)) - 0.1;
    float wing = max(a.x - 0.7, abs(a.y - 0.07 * a.x + 0.01) - mix(0.026, 0.006, a.x / 0.7));
    vec2 f = a - vec2(0.15, 0.06);
    float fin = max(abs(f.x - 0.32 * f.y) - 0.011, abs(f.y - 0.09) - 0.1);
    float plate = max(a.x - 0.34, abs(a.y + 0.005) - 0.01);
    float shape = min(min(hull, wing), min(fin, plate));
    c = mix(c, mix(back > 0.0 ? vec3(0.03, 0.028, 0.045) : vec3(0.0), vec3(0.75, 0.45, 0.32), 1.0 - dim), 1.0 - smoothstep(-px, px, shape));
    float burn = length(a - vec2(0.05, 0.0));
    c += vec3(1.0, 0.62, 0.3) * 6.0 * (1.0 - smoothstep(0.018, 0.034 + px, burn)) + vec3(1.0, 0.42, 0.14) * (0.6 * exp(-burn * 16.0) + 0.12 * exp(-burn * 4.0));
  }`);

export const DUNES = `${COMMON}
const vec3 SUN = normalize(vec3(-0.8, 0.27, 0.62));

// Zgomot citit exact din textură: interpolarea plăcii video ar lăsa trepte pe nisip.
float grid(vec2 p) {
  vec2 i = floor(p), f = p - i;
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  ivec2 a = ivec2(i);
  #define AT(x, y) texelFetch(uNoise, ivec3((a + ivec2(x, y)) & 31, 7), 0).r
  return mix(mix(AT(0, 0), AT(1, 0), f.x), mix(AT(0, 1), AT(1, 1), f.x), f.y);
}
// O dună urcă lin din vânt și cade abrupt pe partea cealaltă, cu o creastă ascuțită.
float crest(float x) {
  float f = fract(x);
  return f < 0.68 ? pow(f / 0.68, 1.7) : pow(1.0 - (f - 0.68) / 0.32, 1.25);
}
float dunes(vec2 p) {
  vec2 w = p + 26.0 * vec2(grid(p * 0.013), grid(p * 0.011 + 9.0));
  float h = 15.0 * crest(w.x * 0.011 + w.y * 0.0045) * (0.35 + 0.9 * grid(p * 0.008 + 4.0));
  h += 3.4 * crest(w.x * 0.026 - w.y * 0.017 + 0.3) * grid(p * 0.02 + 2.0);
  return h + 1.1 * grid(p * 0.07);
}
vec3 sky(vec3 rd) {
  float s = max(dot(rd, SUN), 0.0), y = max(rd.y, 0.0);
  vec3 c = mix(vec3(0.86, 0.5, 0.27), vec3(0.3, 0.3, 0.34), smoothstep(0.0, 0.32, y));
  c = mix(c, vec3(0.08, 0.1, 0.15), smoothstep(0.2, 0.75, y));
  float veil = noise(vec3(rd.xz / (y + 0.14) * vec2(0.7, 2.4) + uTime * 0.01, 3.0)) * noise(vec3(rd.xz / (y + 0.14) * vec2(2.2, 6.0), 8.0));
  c += vec3(0.42, 0.22, 0.12) * smoothstep(0.22, 0.62, veil) * smoothstep(0.03, 0.2, y) * smoothstep(0.7, 0.25, y);
  return c + vec3(1.0, 0.55, 0.25) * (0.5 * pow(s, 8.0) + 1.2 * pow(s, 200.0));
}

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * uSize) / uSize.y;
  vec3 ro = vec3(uTime * 0.5, 0.0, uTime * 0.25);
  ro.y = 17.5;
  vec3 rd = normalize(vec3(p.x, p.y - 0.05, 1.05));
  vec3 back = sky(rd), c = back;

  float t = 2.0;
  bool hit = false;
  for (int i = 0; i < 110; i++) {
    vec3 q = ro + rd * t;
    float d = q.y - dunes(q.xz);
    if (d < 0.0012 * t) { hit = true; break; }
    t += max(d * 0.55, 0.02);
    if (t > 520.0 || (rd.y > 0.0 && q.y > 24.0)) break;
  }
  // Razele care ating razant o creastă îndepărtată tot nisip văd, nu cer.
  hit = hit || rd.y < -0.01;
  if (hit) {
    vec3 q = ro + rd * t;
    float e = 0.05 + 0.003 * t;
    vec3 n = normalize(vec3(dunes(q.xz - vec2(e, 0.0)) - dunes(q.xz + vec2(e, 0.0)), 2.0 * e, dunes(q.xz - vec2(0.0, e)) - dunes(q.xz + vec2(0.0, e))));
    float lee = smoothstep(0.93, 0.8, n.y);
    float ripple = sin(q.x * 5.5 + q.z * 2.4 + 5.0 * grid(q.xz * 0.35)) * exp(-t * 0.022) * (1.0 - lee);
    n = normalize(n + vec3(0.11, 0.0, 0.05) * ripple);
    float sun = max(dot(n, SUN), 0.0);
    float shade = 1.0, k = 0.6;
    for (int i = 0; i < 26; i++) {
      vec3 s = q + SUN * k + vec3(0.0, 0.05, 0.0);
      float d = s.y - dunes(s.xz);
      shade = min(shade, clamp(0.5 + 9.0 * d / k, 0.0, 1.0));
      k += clamp(d * 0.8, 0.5, 9.0);
      if (shade < 0.01 || k > 130.0) break;
    }
    vec3 sand = mix(vec3(0.5, 0.22, 0.09), vec3(0.62, 0.3, 0.14), grid(q.xz * 0.5));
    vec3 w = sand * (vec3(1.0, 0.62, 0.34) * 2.5 * sun * shade + vec3(0.16, 0.18, 0.25) * (0.5 + 0.5 * n.y) + vec3(0.2, 0.1, 0.05) * max(-n.x, 0.0));
    // Nisip spulberat peste creste.
    float drift = noise(vec3(q.x * 0.12 - uTime * 0.9, q.z * 0.05, uTime * 0.15)) * noise(vec3(q.x * 0.5 - uTime * 2.2, q.z * 0.2, 4.0));
    w += vec3(0.8, 0.46, 0.24) * smoothstep(0.28, 0.6, drift) * 0.16 * shade;
    c = mix(sky(normalize(vec3(rd.x, 0.015, rd.z))), w, exp(-pow(t * 0.0052, 1.4)));
  }

  // Cineva merge pe creastă; vocea lui vine exact din locul acesta al ecranului.
  vec3 man = vec3(ro.x + 4.0 + 0.3 * sin(uTime * 0.1), 0.0, ro.z + 33.0);
  man.y = dunes(man.xz) - 0.05;
  vec3 to = man - ro;
  if (!hit || t > to.z * 0.97) {
    vec2 q = (rd.xy / rd.z - to.xy / to.z) * to.z;
    float step1 = sin(uTime * 3.4), px = 1.3 * to.z / uSize.y;
    q.y -= 0.03 * abs(step1);
    float cloak = max(abs(q.x + 0.05 * (1.2 - q.y)) - mix(0.36, 0.17, smoothstep(0.25, 1.45, q.y)), abs(q.y - 0.86) - 0.62);
    float head = length((q - vec2(0.02, 1.62)) * vec2(1.1, 0.95)) - 0.13;
    float legs = min(abs(q.x - 0.15 * step1 * (0.5 - q.y)), abs(q.x + 0.15 * step1 * (0.5 - q.y))) - 0.06;
    legs = max(legs, abs(q.y - 0.2) - 0.22);
    float man2 = min(min(cloak, head), legs);
    float lit = smoothstep(0.02, -0.16, q.x);
    c = mix(c, mix(vec3(0.035, 0.028, 0.03), vec3(0.5, 0.27, 0.13), lit * 0.6), 1.0 - smoothstep(-px, px, man2));
  }
  c += vec3(1.0, 0.5, 0.22) * 0.12 * pow(max(dot(rd, SUN), 0.0), 3.0);
  show(c * 0.42, p);
}`;
