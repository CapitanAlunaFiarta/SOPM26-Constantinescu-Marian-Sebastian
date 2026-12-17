// Strictul necesar pentru WebGL2: programe, matrice 4x4 și piese cu muchii rotunjite.

export function createProgram(gl, vertex, fragment) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);

  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const locations = {};
  let checked = false;
  return {
    /** Driverul compilează în fundal; până termină, scena rămâne stinsă în loc să blocheze pagina. */
    ready: () => checked || !parallel || gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR),
    use() {
      if (!checked) {
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
          const logs = gl.getAttachedShaders(program).map((s) => gl.getShaderInfoLog(s));
          throw new Error([gl.getProgramInfoLog(program), ...logs].join("\n"));
        }
        checked = true;
      }
      gl.useProgram(program);
    },
    at(name) {
      if (!(name in locations)) locations[name] = gl.getUniformLocation(program, name);
      return locations[name];
    }
  };
}

/* ---------- Matrice pe coloane, ca în WebGL ---------- */

export function multiply(a, b) {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++)
      for (let k = 0; k < 4; k++) out[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return out;
}

export function perspective(tanY, aspect, near, far) {
  const d = near - far;
  return new Float32Array([1 / (tanY * aspect), 0, 0, 0, 0, 1 / tanY, 0, 0, 0, 0, (far + near) / d, -1, 0, 0, (2 * far * near) / d, 0]);
}

/** Rotire (pitch în jurul lui x, yaw în jurul lui y, roll în jurul lui z), apoi mutare. */
export function pose([x, y, z], pitch = 0, yaw = 0, roll = 0) {
  const [cx, sx, cy, sy, cz, sz] = [pitch, yaw, roll].flatMap((a) => [Math.cos(a), Math.sin(a)]);
  return new Float32Array([
    cy * cz + sy * sx * sz, cx * sz, -sy * cz + cy * sx * sz, 0,
    -cy * sz + sy * sx * cz, cx * cz, sy * sz + cy * sx * cz, 0,
    sy * cx, -sx, cy * cx, 0,
    x, y, z, 1
  ]);
}

export function inversePose(m) {
  const out = new Float32Array(16);
  for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) out[c * 4 + r] = m[r * 4 + c];
  for (let r = 0; r < 3; r++) out[12 + r] = -(m[r * 4] * m[12] + m[r * 4 + 1] * m[13] + m[r * 4 + 2] * m[14]);
  out[15] = 1;
  return out;
}

const apply = (m, [x, y, z], w) => [0, 1, 2].map((r) => m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r] * w);

/* ---------- Piese ---------- */

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const normalize = (v) => {
  const l = Math.hypot(...v) || 1;
  return v.map((n) => n / l);
};

/** Câte trepte are muchia rotunjită și câte are partea dreaptă; piesele mici au nevoie de mai puține. */
const FINE = [5, 8];
function edgeSteps(half, radius, [CORNER, MIDDLE]) {
  const inner = half - radius;
  const corner = Array.from({ length: CORNER }, (_, i) => inner + radius * Math.tan(((i + 1) / CORNER) * (Math.PI / 4)));
  const middle = Array.from({ length: MIDDLE + 1 }, (_, i) => inner * ((2 * i) / MIDDLE - 1));
  return [...corner.map((v) => -v).reverse(), ...middle, ...corner];
}

/** Adună piese într-un singur model. Un vârf are: poziție, normală, coordonate pe piesă, material. */
export function createModel() {
  const vertices = [];
  const indices = [];

  return {
    /** size = [lățime, înălțime, adâncime]; bend mută punctele piesei (de exemplu, o curbează). */
    box({ size, radius, at, pitch = 0, yaw = 0, roll = 0, material, bend, detail = FINE }) {
      const half = size.map((s) => s / 2);
      const place = pose(at, pitch, yaw, roll);
      for (let axis = 0; axis < 3; axis++) {
        const u = (axis + 1) % 3;
        const v = (axis + 2) % 3;
        const us = edgeSteps(half[u], radius, detail);
        const vs = edgeSteps(half[v], radius, detail);
        for (const side of [-1, 1]) {
          const start = vertices.length / 10;
          for (const a of us) {
            for (const b of vs) {
              const p = [0, 0, 0];
              p[axis] = half[axis] * side;
              p[u] = a;
              p[v] = b;
              const inner = p.map((n, i) => Math.max(radius - half[i], Math.min(half[i] - radius, n)));
              let normal = normalize(p.map((n, i) => n - inner[i]));
              let point = inner.map((n, i) => n + normal[i] * radius);
              const local = point;
              if (bend) {
                const t1 = normalize(cross(Math.abs(normal[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], normal));
                const t2 = cross(normal, t1);
                const move = (t) => bend(local.map((n, i) => n + t[i] * 1e-3));
                point = bend(local);
                normal = normalize(cross(move(t1).map((n, i) => n - point[i]), move(t2).map((n, i) => n - point[i])));
              }
              vertices.push(...apply(place, point, 1), ...apply(place, normal, 0), ...local, material);
            }
          }
          const n = vs.length;
          for (let i = 0; i < us.length - 1; i++) {
            for (let j = 0; j < n - 1; j++) {
              const k = start + i * n + j;
              if (side > 0) indices.push(k, k + n, k + 1, k + 1, k + n, k + n + 1);
              else indices.push(k, k + 1, k + n, k + 1, k + n + 1, k + n);
            }
          }
        }
      }
      return this;
    },

    /** instances: [x, y, z] pentru fiecare copie; fără ele, modelul se desenează o dată. */
    upload(gl, instances) {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
      [3, 3, 3, 1].reduce((offset, count, i) => {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, count, gl.FLOAT, false, 40, offset * 4);
        return offset + count;
      }, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(indices), gl.STATIC_DRAW);
      if (instances) {
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(instances.flat()), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(4);
        gl.vertexAttribPointer(4, 3, gl.FLOAT, false, 0, 0);
        gl.vertexAttribDivisor(4, 1);
      }
      gl.bindVertexArray(null);
      return {
        draw() {
          gl.bindVertexArray(vao);
          if (instances) gl.drawElementsInstanced(gl.TRIANGLES, indices.length, gl.UNSIGNED_INT, 0, instances.length);
          else gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_INT, 0);
        }
      };
    }
  };
}
