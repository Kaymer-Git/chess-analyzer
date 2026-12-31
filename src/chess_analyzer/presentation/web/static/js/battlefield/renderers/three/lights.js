// Effects made of light: on the piece, around it, and over the battlefield.
import * as THREE from "../../../../vendor/three.module.min.js";
import { along } from "../../../tracks.js";
import { signTexture, spotTexture, waveTexture } from "./textures.js";
import { easeOut, envelope, NOTHING, temporary } from "./timing.js";

const { clamp, smoothstep } = THREE.MathUtils;
const additive = (values) => ({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...values });

/** Light that lies on the board ends at its edge. */
function onBoard(material) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vPlace;").replace("#include <project_vertex>", "vPlace = (modelMatrix * vec4(transformed, 1.0)).xz;\n#include <project_vertex>");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vPlace;")
      .replace("#include <map_fragment>", `#include <map_fragment>\ndiffuseColor.a *= 1.0 - smoothstep(${EDGE - 0.35}, ${EDGE}, max(abs(vPlace.x), abs(vPlace.y)));`);
  };
  material.customProgramCacheKey = () => "on board";
  return material;
}
const EDGE = 4.65;

export const LIGHTS = {
  /**
   * The light of the scene, over time: `dim` darkens the world (below 0 it brightens), and `lamp`
   * is the strength of a light at the piece, `height` above the board and `reach` squares wide.
   */
  lighting(stage, { to, color }, { dim, lamp, height, reach = 7 }) {
    const piece = stage.pieceOn(to);
    const light = stage.lamp;
    const usual = light.distance;
    light.color.set(color);
    light.distance = reach;
    return {
      update(p, seconds) {
        const time = p * dim.at(-1)[0];
        stage.world.dim(along(dim, time));
        light.position.copy(piece?.position ?? stage.placeOf(to)).y = height ?? (piece?.height ?? 1) + 0.5;
        light.intensity = Math.max(0, along(lamp, time)) * (0.95 + 0.05 * Math.sin(seconds * 9));
      },
      dispose() {
        stage.world.dim(0);
        light.intensity = 0;
        light.distance = usual;
      },
    };
  },

  /** The piece's outline lights up, with a soft halo behind it. */
  glow(stage, { to, color }, { strength = 1 }) {
    const piece = stage.pieceOn(to);
    if (!piece) return NOTHING;
    const material = piece.light();
    material.emissive.set(color);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial(additive({ map: spotTexture(), color })));
    halo.scale.setScalar(piece.height * 2.4);
    const shown = temporary(stage, halo, (p, seconds) => {
      const level = envelope(p) * strength * (0.94 + 0.06 * Math.sin(seconds * 7));
      material.emissiveIntensity = level * 0.5;
      halo.material.opacity = level * 0.2;
      halo.position.copy(piece.position).y += piece.height * 0.5;
    });
    return {
      update: shown.update,
      dispose() {
        shown.dispose();
        material.emissiveIntensity = 0;
        piece.unlight();
      },
    };
  },

  /** Light behind the windows and gates of a fortress, and running up between its stones. */
  fortress(stage, { to, color }, { windows = 1, veins = 0, climbs = 1 }) {
    const piece = stage.pieceOn(to);
    if (!piece) return NOTHING;
    const { uInside, uVeins, uFront } = piece.light().userData.lights;
    return {
      update(p, seconds) {
        const flicker = 0.93 + 0.07 * Math.sin(seconds * 11) * Math.sin(seconds * 4.3);
        uInside.value.set(color).multiplyScalar(envelope(p, 0.32, 0.25) * windows * flicker * 3.2);
        uVeins.value.set(color).multiplyScalar(envelope(p, 0.3, 0.3) * veins * 2.2);
        uFront.value = ((p * climbs * 1.7) % 1) * 1.4 - 0.1;
      },
      dispose() {
        uInside.value.set(0, 0, 0);
        uVeins.value.set(0, 0, 0);
        piece.unlight();
      },
    };
  },

  /** Light at the end of what the piece holds, such as a bishop's staff. */
  staffLight(stage, { to, color }, { strength = 1 }) {
    const piece = stage.pieceOn(to);
    if (!piece) return NOTHING;
    // A small bright core with a wider shine. Drawn on top, because out of focus it would be a blot.
    const star = new THREE.Group();
    const [core, shine] = [0.16, 0.62].map((size) => {
      const spot = new THREE.Sprite(new THREE.SpriteMaterial(additive({ map: spotTexture(), color, depthTest: false })));
      spot.userData.size = size;
      star.add(spot);
      return spot;
    });
    core.material.color.lerp(new THREE.Color("#fff"), 0.7);
    const shown = temporary(stage, star, (p, seconds) => {
      const level = envelope(p) * strength * (0.93 + 0.07 * Math.sin(seconds * 12));
      piece.tip(star.position);
      for (const spot of star.children) spot.scale.setScalar(spot.userData.size * (0.5 + 0.5 * level));
      core.material.opacity = Math.min(1, level);
      shine.material.opacity = Math.min(0.55, level * 0.45);
    }, { on: stage.overlay });
    return {
      update: shown.update,
      dispose() {
        shown.dispose();
        for (const spot of star.children) spot.material.dispose();
      },
    };
  },

  /** Light lying on the board around the piece. `reach` is in squares. */
  groundLight(stage, { to, color }, { reach = 1.5, strength = 1 }) {
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), onBoard(new THREE.MeshBasicMaterial(additive({ map: spotTexture(), color }))));
    pool.rotation.x = -Math.PI / 2;
    pool.position.copy(stage.placeOf(to)).y = 0.025;
    return temporary(stage, pool, (p) => {
      pool.scale.setScalar(reach * (0.35 + 0.65 * easeOut(Math.min(1, p * 2.2))));
      pool.material.opacity = Math.min(0.85, envelope(p, 0.22, 0.45) * strength * 0.5);
    });
  },

  /** A shell of light that grows and thins out, like a breath. */
  shell(stage, { to, color }, { reach = 2, strength = 1 }) {
    const material = new THREE.ShaderMaterial(additive({
      uniforms: { uColor: { value: new THREE.Color(color) }, uLevel: { value: 0 } },
      vertexShader: "varying vec3 vN, vV; varying float vY; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -p.xyz; vY = position.y; gl_Position = projectionMatrix * p; }",
      fragmentShader: "uniform vec3 uColor; uniform float uLevel; varying vec3 vN, vV; varying float vY; void main() { float rim = 1.0 - abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(uColor * (pow(rim, 3.5) + 0.03) * uLevel * (1.0 - vY * 0.6), 1.0); }",
    }));
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2), material);
    dome.position.copy(stage.placeOf(to));
    return temporary(stage, dome, (p) => {
      dome.scale.setScalar(0.45 + easeOut(p) * reach);
      material.uniforms.uLevel.value = Math.sin(Math.min(1, p * 5) * Math.PI * 0.5) * (1 - p) ** 1.3 * strength * 1.4;
    });
  },

  /** One bright moment, gone at once. */
  flare(stage, { to, color }, { size = 3 }) {
    const piece = stage.pieceOn(to);
    const flash = new THREE.Sprite(new THREE.SpriteMaterial(additive({ map: spotTexture(), color })));
    flash.position.copy(stage.placeOf(to)).y = (piece?.height ?? 1) * 0.65;
    return temporary(stage, flash, (p) => {
      flash.scale.setScalar(size * (0.5 + easeOut(p)));
      flash.material.opacity = Math.min(1, p * 25) * (1 - p) ** 3 * 0.75;
    });
  },

  /** A ring of light running outwards over the board. `reach` is in squares. */
  shockwave(stage, { to, color }, { reach = 3, strength = 1 }) {
    const material = onBoard(new THREE.MeshBasicMaterial({ map: waveTexture(), color, transparent: true, depthWrite: false }));
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    ring.rotation.x = -Math.PI / 2;
    ring.position.copy(stage.placeOf(to)).y = 0.05;
    return temporary(stage, ring, (p) => {
      ring.scale.setScalar(0.3 + easeOut(p) * reach);
      material.opacity = (1 - p * p) * 0.95 * Math.min(1, strength);
    });
  },

  /** Light on the piece's square. */
  pulse(stage, { to, color }, { beats = 1, strength = 1 }) {
    const material = new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false });
    const square = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
    square.rotation.x = -Math.PI / 2;
    square.position.copy(stage.placeOf(to)).y = 0.02;
    return temporary(stage, square, (p) => { material.opacity = Math.sin(p * beats * Math.PI) ** 2 * 0.65 * strength; });
  },

  /** The symbol, large and glowing above the piece. */
  sign(stage, { to, color, symbol }, { size = 1 }) {
    const piece = stage.pieceOn(to);
    const base = stage.placeOf(to);
    const texture = signTexture(symbol, color);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false }));
    sprite.renderOrder = 5;
    stage.showBadge(false); // the sign stands in for it
    const shown = temporary(stage, sprite, (p, seconds) => {
      const grow = Math.min(1, p / 0.16);
      const overshoot = 1 + Math.sin(grow * Math.PI) * 0.35;
      // Up close it would fill the picture.
      const apparent = size * (stage.camera.position.distanceTo(sprite.position) / 15) ** 0.75;
      sprite.scale.setScalar(apparent * easeOut(grow) * overshoot * (1 - smoothstep(p, 0.88, 1) * 0.6) || 0.001);
      sprite.material.opacity = 1 - smoothstep(p, 0.88, 1);
      sprite.position.copy(base).y += (piece?.height ?? 1) + 0.2 + apparent * 0.5 + Math.sin(seconds * 3) * 0.04;
    }, { on: stage.overlay });
    return {
      update: shown.update,
      dispose() {
        shown.dispose();
        texture.dispose();
        stage.showBadge(true);
      },
    };
  },
};
