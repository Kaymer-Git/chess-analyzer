// Everything around the pieces: board, land, scenery and light. What it is made of is
// described in environments/dioramas.js.
import * as THREE from "../../../../vendor/three.module.min.js";
import { PAINTS } from "../../armies/miniatures.js";
import { dioramaOf } from "../../environments/dioramas.js";
import { loadGround, loadScenery, loadSky, loadSurfaces } from "./assets.js";
import { buildBoard, buildLand, landOf, strew } from "./ground.js";
import { prepareGeometry, surfaceMaterial } from "./surfaces.js";

const SUN_DISTANCE = 22;
/** How wide the light sources are. Larger ones have softer shadows. */
const SUN_SPREAD = 0.05;

export class World extends THREE.Group {
  static async load(environment) {
    return new World(environment.id, dioramaOf(environment), await World.fetch(environment));
  }

  /** The files it is made of. They are kept, so a second call is instant. */
  static async fetch(environment) {
    const { board, ground, light, scenery } = dioramaOf(environment);
    const names = [...new Set([board.light, board.dark, board.frame, ground.base, ground.patch, ground.bare].map(({ map }) => map))];
    const [surfaces, sky, models, ...scans] = await Promise.all([
      loadSurfaces(), loadSky(light.sky), Object.keys(scenery).length ? loadScenery(environment.id) : null, ...names.map(loadGround),
    ]);
    return { surfaces, sky, models, scans: Object.fromEntries(names.map((name, i) => [name, scans[i]])) };
  }

  constructor(id, { board, ground, scatter, scenery, light, paint }, { surfaces, sky, models, scans }) {
    super();
    this.light = light;
    this.sky = sky;
    const height = landOf(ground);
    const land = buildLand(ground, scans);
    this.add(buildBoard(board, scans), land);

    const paints = { ...PAINTS[id].white, ...(scatter.color && { grass: scatter.color }), ...paint };
    this.material = surfaceMaterial(surfaces, paints);
    // Petals share a colour with banners, unless they have their own.
    this.add(strew(scatter, height, scatter.petal ? surfaceMaterial(surfaces, { ...paints, accent: scatter.petal }) : this.material));
    for (const [name, places] of Object.entries(scenery)) this.add(this.arrange(models.getObjectByName(name), places, height));
    this.addLights(light);
  }

  arrange(model, places, height) {
    const mesh = new THREE.InstancedMesh(prepareGeometry(model.geometry), this.material, places.length);
    mesh.userData.shared = true;
    const [matrix, up] = [new THREE.Matrix4(), new THREE.Vector3(0, 1, 0)];
    places.forEach(([x, z, turn, size], i) => {
      matrix.compose(new THREE.Vector3(x, height(x, z) - 0.03, z), new THREE.Quaternion().setFromAxisAngle(up, turn), new THREE.Vector3(size, size, size));
      mesh.setMatrixAt(i, matrix);
    });
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    return mesh;
  }

  addLights({ sun, dome }) {
    const shadowed = (color, strength, size, reach) => {
      const lamp = new THREE.DirectionalLight(color, strength);
      lamp.castShadow = true;
      lamp.shadow.mapSize.set(size, size);
      lamp.shadow.normalBias = 0.012;
      lamp.shadow.bias = -0.0004;
      lamp.shadow.radius = 3;
      Object.assign(lamp.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 2, far: 46 });
      this.add(lamp);
      return lamp;
    };
    this.sun = shadowed(sun.color, sun.strength, 2048, 9.5);
    // The open sky. It has a direction only for a moment: see sampleLight.
    this.dome = shadowed("#e8ebee", dome, 1024, 9.5);
    this.levels = [this.sun, this.dome].map((lamp) => [lamp, lamp.intensity]);
    // Azimuth 0 is behind the board, seen from White's side.
    const [azimuth, elevation] = [sun.azimuth, sun.elevation].map(THREE.MathUtils.degToRad);
    this.toSun = new THREE.Vector3(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), -Math.cos(azimuth) * Math.cos(elevation));
    this.sampleLight(null);
  }

  /**
   * Real lights are not points. For a still picture, many are drawn with the light coming
   * from slightly different places each time, given by four numbers from 0 to 1; together
   * they have soft shadows, and darkness gathers in every corner. Null is the middle.
   */
  sampleLight(sample) {
    const [a, b, c, d] = sample ?? [0, 0, 0, 0];
    const [across, up] = [new THREE.Vector3(this.toSun.z, 0, -this.toSun.x).normalize(), new THREE.Vector3()];
    up.crossVectors(this.toSun, across);
    const wide = Math.sqrt(a) * SUN_SPREAD;
    this.sun.position.copy(this.toSun).addScaledVector(across, Math.cos(b * 6.283) * wide).addScaledVector(up, Math.sin(b * 6.283) * wide).multiplyScalar(SUN_DISTANCE);
    // From anywhere in the sky, more often from high up.
    const slant = sample ? Math.sqrt(c) * 0.97 : 0.35;
    const turn = sample ? d * 6.283 : Math.atan2(-this.toSun.x, -this.toSun.z);
    this.dome.position.set(Math.sin(turn) * slant, Math.sqrt(1 - slant * slant), Math.cos(turn) * slant).multiplyScalar(SUN_DISTANCE);
  }

  /** Put the sky into the scene. Its bright part is turned to where the sun is. */
  hang(scene) {
    const { light, sky } = this;
    scene.environment = scene.background = sky.texture;
    const turn = Math.atan2(this.toSun.x, this.toSun.z) - Math.PI / 2 + sky.turn;
    scene.environmentRotation.set(0, turn, 0);
    scene.backgroundRotation.set(0, turn, 0);
    scene.backgroundBlurriness = 0.12;
    scene.fog = new THREE.Fog(light.haze, light.far[0], light.far[1]);
    this.scene = scene;
    this.haze = scene.fog.color.clone();
    this.dim(0);
  }

  /** 0 is normal light, 1 is dark. */
  dim(amount) {
    for (const [lamp, level] of this.levels) lamp.intensity = level * (1 - amount);
    if (!this.scene) return;
    this.scene.environmentIntensity = this.light.sky_level * (1 - amount);
    this.scene.backgroundIntensity = (this.light.backdrop ?? this.light.sky_level) * (1 - amount);
    this.scene.fog.color.copy(this.haze).multiplyScalar(1 - amount);
  }

  dispose() {
    this.traverse((node) => {
      if (!node.userData.shared) node.geometry?.dispose(); // models are kept for next time
      for (const material of [node.material ?? []].flat()) {
        if (material.map?.isCanvasTexture) material.map.dispose();
        material.dispose();
      }
      if (node.isInstancedMesh) node.dispose();
    });
    this.sun.dispose();
    this.dome.dispose();
  }
}
