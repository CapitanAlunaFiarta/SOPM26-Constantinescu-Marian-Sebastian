import { createModel, pose } from "./gl";
import { motionAt } from "./motion";
import { CHASE, DUNES, FLYBY, STORM } from "./screenShaders";
import { CARPET, GLOSS, LEATHER, LED } from "./hallShaders";
import { soundsAt } from "./sound";
import { createStage } from "./stage";

// Ecranul are 24 m lățime și raportul 1.43:1, ca în sala 10.
const SCREEN = { y: 9.3, z: -26, halfW: 12, halfH: 12 / 1.43 };
const ROOM = { halfW: 15, ceiling: 19.4, floor: 0 };
const SIDE_SEATS = 9, MIDDLE_SEATS = 15, SEAT_GAP = 0.84, AISLE = 1.2;
const ROWS = Array.from({ length: 15 }, (_, i) => ({ z: -3.4 - i * 1.15, y: 4.2 - i * 0.29, shift: i % 2 ? SEAT_GAP / 2 : 0 }));
const NEAR_ROWS = 2;
const AISLE_X = (MIDDLE_SEATS * SEAT_GAP + AISLE) / 2;

const SCENES = {
  front: { source: DUNES, start: 3, light: 1.6, width: 1100, wet: 0.3 },
  sides: { source: CHASE, start: 1.2, light: 2.8, width: 1280, wet: 0.3, film: "chase" },
  rear: { source: FLYBY, start: 1.9, light: 1.3, width: 900, wet: 0.3, film: "flight" },
  ceiling: { source: STORM, start: 2.7, light: 2.8, width: 1000, wet: 0.5, film: "storm", flash: true }
};

function seatOffsets(rows) {
  const count = SIDE_SEATS * 2 + MIDDLE_SEATS;
  return rows.flatMap((row) =>
    Array.from({ length: count }, (_, i) => {
      const aisle = i < SIDE_SEATS ? -AISLE : i >= SIDE_SEATS + MIDDLE_SEATS ? AISLE : 0;
      return [(i - (count - 1) / 2) * SEAT_GAP + aisle + row.shift, row.y, row.z];
    })
  );
}

/** Fotoliu văzut din spate; rândurile din față, mari pe ecran, au muchii mai fine. */
function buildSeat(detail) {
  const wrap = (depth, taper) => ([x, y, z]) => [x * (1 - taper * y), y, z - depth * x * x];
  const lean = 0.18;
  const model = createModel()
    .box({ size: [0.64, 0.82, 0.18], radius: 0.08, at: [0, 0.78, 0.2], pitch: lean, material: LEATHER, bend: wrap(0.7, 0.1), detail })
    .box({ size: [0.46, 0.25, 0.16], radius: 0.075, at: [0, 1.26, 0.28], pitch: lean * 0.6, material: LEATHER, bend: wrap(1.1, 0.08), detail })
    .box({ size: [0.52, 0.66, 0.05], radius: 0.024, at: [0, 0.74, 0.3], pitch: lean, material: GLOSS, bend: wrap(0.6, 0.12), detail })
    .box({ size: [0.6, 0.2, 0.6], radius: 0.08, at: [0, 0.4, -0.12], material: LEATHER, detail });
  return model
    .box({ size: [0.12, 0.09, 0.56], radius: 0.04, at: [0.42, 0.64, -0.06], material: LEATHER, detail })
    .box({ size: [0.07, 0.6, 0.44], radius: 0.03, at: [0.42, 0.32, -0.02], material: GLOSS, detail });
}

function buildRisers() {
  const model = createModel();
  const detail = [1, 1];
  for (const row of ROWS) {
    model.box({ size: [ROOM.halfW * 2 - 0.05, row.y + 0.3, 1.17], radius: 0.015, at: [0, (row.y - 0.3) / 2, row.z], material: CARPET, detail });
    for (const x of [-AISLE_X, AISLE_X]) {
      model.box({ size: [AISLE * 0.8, 0.02, 0.02], radius: 0.008, at: [x, row.y + 0.005, row.z + 0.585], material: LED, detail });
    }
  }
  return model;
}

function camera(aspect, time, scene) {
  const up = scene === "ceiling";
  const eye = [0.35 * Math.sin(time * 0.1), 7.2, 2.5];
  // Pe ecrane înguste camera se deschide, ca ecranul sălii să încapă pe lățime.
  const tanY = Math.max(up ? 0.52 : 0.435, (up ? 0.76 : 0.69) / aspect);
  return { tanY, eye, matrix: pose(eye, Math.atan(tanY - (up ? 0.39 : 0.46)), 0.012 * Math.sin(time * 0.1), 0) };
}

const motion = (scene, time) => {
  const m = motionAt(SCENES[scene].film ?? "flight", time);
  // Aici nu se înclină nimic în sală, deci și camera din film stă mai liniștită.
  return { ...m, roll: m.roll * 0.35 };
};

function build(gl) {
  const near = buildSeat([4, 6]).upload(gl, seatOffsets(ROWS.slice(0, NEAR_ROWS)));
  const far = buildSeat([2, 3]).upload(gl, seatOffsets(ROWS.slice(NEAR_ROWS)));
  const risers = buildRisers().upload(gl);
  const sounds = new Float32Array(16);

  return {
    programs: [],

    prepare(program, { scene, time, strength }) {
      // Când sunetul vine din spate, lumina lui cade chiar pe scaunele din fața ta.
      const gain = strength * (scene === "rear" ? 2.4 : 1);
      sounds.fill(0);
      soundsAt(scene, time).forEach(([x, y, z, level], i) => sounds.set([x, y, z, level * gain], i * 4));
      gl.uniform4fv(program.at("uSounds"), sounds);
    },

    drawSolid({ mesh }) {
      gl.uniform3f(mesh.at("uLeather"), 0.03, 0.029, 0.031);
      gl.uniform3f(mesh.at("uFill"), 0.1, 0.09, 0.085);
      gl.uniform1f(mesh.at("uGlow"), 0.5);
      gl.uniformMatrix4fv(mesh.at("uModel"), false, pose([0, 0, 0]));
      risers.draw();
      near.draw();
      far.draw();
    },

    drawAir() {}
  };
}

export const createHallImax = (canvas) =>
  createStage(canvas, { scenes: SCENES, screen: SCREEN, room: ROOM, defines: "#define SOUND", camera, motion, build });