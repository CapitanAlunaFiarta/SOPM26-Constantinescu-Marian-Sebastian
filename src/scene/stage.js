import { createProgram, inversePose, multiply, perspective } from "./gl";
import { flashAt } from "./motion";
import { MESH_VERTEX, QUAD_VERTEX, meshFragment, roomFragment } from "./hallShaders";

const DEG = Math.PI / 180;
const STILL = { roll: 0, pitch: 0, heave: 0, sway: 0, shake: 0 };
const ease = (x) => x * x * (3 - 2 * x);

function createNoise(gl) {
  const size = 32;
  const data = new Uint8Array(size ** 3);
  let s = 7;
  for (let i = 0; i < data.length; i++) {
    s = (s * 16807) % 2147483647;
    data[i] = s & 255;
  }
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_3D, texture);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, size, size, size, 0, gl.RED, gl.UNSIGNED_BYTE, data);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  return texture;
}

/**
 * O sală de cinema 3D pe un canvas: filmul se desenează într-o textură, iar sala e luminată de ea.
 * Întoarce null dacă browserul nu are WebGL2.
 *
 * scenes: { id: { source, start, width, light, wet, flash } }
 *   start = momentul în care cadrul fix arată cel mai bine, pentru cine a oprit animațiile din sistem
 * screen / room: dimensiunile sălii, în metri; defines: opțiuni pentru shaderele comune
 * camera(aspect, time, scene): { tanY, eye, matrix }; motion(scene, time): mișcarea camerei din film
 * build(gl): { programs, draw(context) }, adică scaunele și efectele proprii sălii
 */
export function createStage(canvas, { scenes, screen, room: size, defines = "", camera, motion = () => STILL, build }) {
  const gl = canvas.getContext?.("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" });
  if (!gl) return null;

  const films = Object.fromEntries(Object.entries(scenes).map(([id, { source }]) => [id, createProgram(gl, QUAD_VERTEX, source)]));
  const room = createProgram(gl, QUAD_VERTEX, roomFragment(defines));
  const mesh = createProgram(gl, MESH_VERTEX, meshFragment(defines));
  const hall = build(gl);
  const programs = [room, mesh, ...hall.programs];
  const empty = gl.createVertexArray();
  const noise = createNoise(gl);
  const image = gl.createTexture();
  const target = gl.createFramebuffer();
  const ratio = screen.halfW / screen.halfH;
  const picture = { w: 0, h: 0 };

  let scene = null;
  let time = 0;
  let fade = 0;
  let quality = 1;
  let slow = 0;

  function resizePicture(width) {
    const w = Math.round(width * quality);
    if (picture.w === w) return;
    picture.w = w;
    picture.h = Math.round(w / ratio);
    gl.bindTexture(gl.TEXTURE_2D, image);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, picture.w, picture.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, image, 0);
  }

  function drawPicture(strength) {
    const m = motion(scene, time);
    const program = films[scene];
    resizePicture(scenes[scene].width);
    program.use();
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.viewport(0, 0, picture.w, picture.h);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.uniform1i(program.at("uNoise"), 1);
    gl.uniform2f(program.at("uSize"), picture.w, picture.h);
    gl.uniform1f(program.at("uTime"), time);
    gl.uniform1f(program.at("uFlash"), scenes[scene].flash ? flashAt(time) : 0);
    gl.uniform1f(program.at("uFade"), strength);
    gl.uniform4f(program.at("uMotion"), m.roll * DEG, m.pitch, m.heave, m.sway);
    gl.bindVertexArray(empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindTexture(gl.TEXTURE_2D, image);
    gl.generateMipmap(gl.TEXTURE_2D);
  }

  function drawHall(strength) {
    const look = scenes[scene];
    const { width, height } = canvas;
    const aspect = width / height;
    const { tanY, eye, matrix } = camera(aspect, time, scene);
    const view = multiply(perspective(tanY, aspect, 0.1, 80), inversePose(matrix));
    const context = { gl, mesh, empty, scene, time, strength, aspect };

    const begin = (program) => {
      program.use();
      gl.uniform1i(program.at("uScreen"), 0);
      gl.uniform1i(program.at("uNoise"), 1);
      gl.uniform3fv(program.at("uEye"), eye);
      gl.uniform1f(program.at("uTime"), time);
      gl.uniform1f(program.at("uLight"), look.light);
      gl.uniform4f(program.at("uRect"), screen.y, screen.z, screen.halfW, screen.halfH);
      gl.uniform4f(program.at("uRoom"), size.halfW, size.ceiling, size.floor, look.wet);
      gl.uniformMatrix4fv(program.at("uView"), false, view);
      hall.prepare?.(program, context);
    };

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);

    begin(room);
    gl.uniform2f(room.at("uSize"), width, height);
    gl.uniform2f(room.at("uTan"), tanY * aspect, tanY);
    gl.uniformMatrix4fv(room.at("uCamera"), false, matrix);
    gl.bindVertexArray(empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.vertexAttrib3f(4, 0, 0, 0);
    begin(mesh);
    hall.drawSolid(context);
    gl.disable(gl.CULL_FACE);

    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(empty);
    hall.drawAir(context, begin);
    gl.disable(gl.DEPTH_TEST);
  }

  return {
    /**
     * Desenează un cadru. `elapsed` = secundele trecute, `moving` = scena e pornită.
     * Întoarce true când nu mai e nicio tranziție în curs, deci un cadru fix poate rămâne pe ecran.
     */
    frame(wanted, elapsed, moving) {
      const dpr = Math.min(window.devicePixelRatio || 1, quality < 1 ? 1 : 1.75);
      const w = Math.round(canvas.clientWidth * dpr);
      const h = Math.round(canvas.clientHeight * dpr);
      if (!w || !h) return false;
      if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });

      if (scene !== wanted) {
        fade -= elapsed / 0.4;
        if (fade <= 0 || !scene) {
          fade = 0;
          scene = wanted;
          time = scenes[wanted].start;
        }
      }
      if (![films[scene], ...programs].every((p) => p.ready())) return false;
      if (scene === wanted) fade = Math.min(1, fade + elapsed / 0.9);
      if (moving) time += elapsed;

      // Dacă placa video nu ține pasul, scade rezoluția o singură dată, fără să se vadă saltul.
      if (moving && fade === 1) slow = elapsed > 0.03 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 45 && quality === 1) quality = 0.62;

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_3D, noise);
      gl.activeTexture(gl.TEXTURE0);
      const strength = ease(Math.max(0, fade));
      drawPicture(strength);
      drawHall(strength);
      return scene === wanted && fade === 1;
    }
  };
}
