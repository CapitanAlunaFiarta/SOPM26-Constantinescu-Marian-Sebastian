import { createModel, createProgram, pose } from "./gl";
import { motionAt } from "./motion";
import { CHASE, FLIGHT, STORM } from "./screenShaders";
import { CARPET, FOG_FRAGMENT, FOG_VERTEX, GLOSS, LEATHER, LED, METAL, SPARK_FRAGMENT, SPARK_VERTEX } from "./hallShaders";
import { createStage } from "./stage";

const DEG = Math.PI / 180;
const SCREEN = { y: 1.95, z: -10.4, halfW: 5.7, halfH: 5.7 / 2.2 };
const ROOM = { halfW: 7.6, ceiling: 5.7, floor: -1.5 };
const ROWS = [
  { z: -4.6, y: -1 },
  { z: -2.3, y: -0.5 },
  { z: 0, y: 0 }
];
const PLATFORMS = [-3.75, 0, 3.75];
const FOG_LAYERS = 14;

const SCENES = {
  chase: { source: CHASE, start: 1.2, light: 3.2, width: 1280, fog: 0.12, wet: 0.35, sparks: 90, velocity: [0, 0.15, 5.5], spark: [0.004, 0.06, 10, 0.4] },
  storm: { source: STORM, start: 2.5, flash: true, light: 3.2, width: 1100, fog: 0.5, wet: 1, sparks: 420, velocity: [0.35, -1.9, 2.6], spark: [0.005, 0.03, 10, 0.9] },
  flight: { source: FLIGHT, start: 8, light: 1.3, width: 900, fog: 0.18, wet: 0.35, sparks: 110, velocity: [0.1, 0.25, 6.5], spark: [0.004, 0.07, 10, 0.4] }
};

/** Un scaun 4DX văzut din spate: spătar învelit, tetieră cu aripi, carcasă lucioasă cu duze. */
function addSeat(model, x) {
  const wrap = (depth, taper) => ([px, py, pz]) => [px * (1 - taper * py), py, pz - depth * px * px];
  const lean = 0.17;
  model
    .box({ size: [0.6, 0.8, 0.17], radius: 0.075, at: [x, 0.78, 0.2], pitch: lean, material: LEATHER, bend: wrap(0.75, 0.16) })
    .box({ size: [0.36, 0.27, 0.15], radius: 0.07, at: [x, 1.29, 0.27], pitch: lean * 0.6, material: LEATHER, bend: wrap(1.5, 0.12) })
    .box({ size: [0.43, 0.58, 0.05], radius: 0.024, at: [x, 0.8, 0.3], pitch: lean, material: GLOSS, bend: wrap(0.6, 0.2) })
    .box({ size: [0.25, 0.05, 0.03], radius: 0.014, at: [x, 1.0, 0.36], pitch: lean, material: METAL })
    .box({ size: [0.56, 0.2, 0.6], radius: 0.08, at: [x, 0.4, -0.14], pitch: 0.06, material: LEATHER })
    .box({ size: [0.5, 0.26, 0.5], radius: 0.05, at: [x, 0.2, -0.06], material: GLOSS });
  for (const side of [-1, 1]) {
    model
      .box({ size: [0.11, 0.09, 0.56], radius: 0.04, at: [x + side * 0.365, 0.63, -0.08], material: LEATHER })
      .box({ size: [0.07, 0.48, 0.4], radius: 0.03, at: [x + side * 0.365, 0.36, -0.04], material: GLOSS });
  }
}

function buildPlatform() {
  const model = createModel();
  for (let i = 0; i < 4; i++) addSeat(model, (i - 1.5) * 0.82);
  return model
    .box({ size: [3.42, 0.12, 1.2], radius: 0.035, at: [0, 0.04, 0], material: METAL })
    .box({ size: [3.3, 0.014, 0.014], radius: 0.006, at: [0, 0.035, 0.602], material: LED });
}

function buildBases() {
  const model = createModel();
  for (const row of ROWS) {
    const height = row.y - ROOM.floor;
    if (height > 0.1) {
      model.box({ size: [ROOM.halfW * 2 - 0.1, height, 2.28], radius: 0.02, at: [0, row.y - 0.36 - height / 2, row.z + 0.1], material: CARPET });
    }
    for (const x of PLATFORMS) {
      model.box({ size: [2.3, 0.2, 0.72], radius: 0.03, at: [x, row.y - 0.22, row.z], material: GLOSS });
    }
  }
  return model;
}

function camera(aspect, time) {
  const eye = [0.3 * Math.sin(time * 0.11), 3.25, 10.4];
  // Pe ecrane înguste camera se deschide, ca ecranul sălii să încapă pe lățime.
  return { tanY: Math.max(0.215, 0.305 / aspect), eye, matrix: pose(eye, -0.128, 0.015 * Math.sin(time * 0.11), 0) };
}

function build(gl) {
  const fog = createProgram(gl, FOG_VERTEX, FOG_FRAGMENT);
  const sparks = createProgram(gl, SPARK_VERTEX, SPARK_FRAGMENT);
  const platform = buildPlatform().upload(gl);
  const bases = buildBases().upload(gl);

  return {
    programs: [fog, sparks],

    drawSolid({ mesh, scene, time, strength }) {
      gl.uniform3f(mesh.at("uLeather"), 0.03, 0.029, 0.03);
      gl.uniform3f(mesh.at("uFill"), 0.11, 0.095, 0.085);
      gl.uniform1f(mesh.at("uGlow"), 0.75);
      gl.uniformMatrix4fv(mesh.at("uModel"), false, pose([0, 0, 0]));
      bases.draw();
      ROWS.forEach((row, i) =>
        PLATFORMS.forEach((x, j) => {
          // Platformele pornesc la câteva zecimi distanță, ca în sală, nu ca o singură piesă.
          const m = motionAt(scene, time - 0.07 * Math.abs(j - 1) - 0.05 * (2 - i));
          const buzz = Math.sin(time * 71 + i + j) * Math.sin(time * 5.3) * m.shake * 0.006 * strength;
          const at = [x + m.sway * 0.04 * strength, row.y + (0.05 + m.heave * 0.07) * strength + buzz, row.z];
          gl.uniformMatrix4fv(mesh.at("uModel"), false, pose(at, m.pitch * 4 * DEG * strength, 0, -m.roll * DEG * strength));
          platform.draw();
        })
      );
    },

    drawAir({ scene, strength, aspect }, begin) {
      const look = SCENES[scene];
      begin(fog);
      gl.uniform1f(fog.at("uLayers"), FOG_LAYERS);
      gl.uniform1f(fog.at("uFog"), look.fog * strength);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, FOG_LAYERS);
      begin(sparks);
      gl.uniform3fv(sparks.at("uVelocity"), look.velocity);
      gl.uniform4fv(sparks.at("uSpark"), look.spark);
      gl.uniform1f(sparks.at("uAspect"), aspect);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round(look.sparks * strength));
    }
  };
}

export const createHall4dx = (canvas) => createStage(canvas, { scenes: SCENES, screen: SCREEN, room: ROOM, camera, motion: motionAt, build });
