// The camera's side of 3D: how a scene becomes a photograph. A moving scene is drawn once per
// frame. As soon as it stands still, many pictures with slightly different light, lens and
// film positions are added up, which gives what a real photograph has: soft shadows, ambient
// occlusion, depth of field and smooth edges. After that nothing more is drawn.
import * as THREE from "../../../../vendor/three.module.min.js";

/** A finished photograph has this many pictures. Slow computers stop after `patience` seconds with fewer. */
export const PHOTO = { samples: 72, patience: 9 };
const SHOWN_FROM = [6, 30]; // the photograph fades in between these numbers of pictures
const FILM = { vignette: 0.3, grain: 0.012, contrast: 1.1, saturation: 1.0 };

const FULL_SCREEN = "varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
const pass = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ uniforms, vertexShader: FULL_SCREEN, fragmentShader, depthTest: false, depthWrite: false });

export class Picture {
  constructor(renderer) {
    this.renderer = renderer;
    renderer.toneMapping = THREE.NoToneMapping; // the last step does it
    renderer.autoClear = false;
    const target = (options) => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...options });
    this.live = target({ samples: 4, depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType) });
    this.sample = target({});
    this.sums = [0, 1].map(() => target({ type: THREE.FloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }));
    this.count = 0;

    this.stage = new THREE.Scene();
    this.flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.sheet.frustumCulled = false;
    this.stage.add(this.sheet);
    this.adding = pass({ tSum: { value: null }, tNew: { value: null }, uShare: { value: 1 } }, `
      varying vec2 vUv; uniform sampler2D tSum, tNew; uniform float uShare;
      // Single glints are held back, or they would show as dots.
      void main() { gl_FragColor = vec4(mix(texture2D(tSum, vUv).rgb, min(texture2D(tNew, vUv).rgb, vec3(12.0)), uShare), 1.0); }`);
    this.developing = pass({
      tLive: { value: this.live.texture }, tDepth: { value: this.live.depthTexture }, tSum: { value: null }, uPhoto: { value: 0 },
      uFocus: { value: 10 }, uBlur: { value: 0 }, uNear: { value: 1 }, uFar: { value: 90 }, uAspect: { value: 1 }, toneMappingExposure: { value: 1 },
    }, `
      #include <common>
      #include <packing>
      #include <tonemapping_pars_fragment>
      varying vec2 vUv;
      uniform sampler2D tLive, tDepth, tSum;
      uniform float uPhoto, uFocus, uBlur, uNear, uFar, uAspect;
      float blurAt(vec2 at) {
        float away = -perspectiveDepthToViewZ(texture2D(tDepth, at).r, uNear, uFar);
        return clamp((1.0 - uFocus / away) * uBlur, -0.02, 0.02);
      }
      // Depth of field for the moving picture: neighbours count if they are blurred enough to reach here.
      vec3 throughLens() {
        float own = blurAt(vUv);
        vec3 sum = texture2D(tLive, vUv).rgb;
        float total = 1.0;
        if (uBlur > 0.0) {
          for (int i = 1; i < 30; i++) {
            float r = sqrt(float(i) / 30.0), a = float(i) * 2.39996;
            float reach = max(abs(own), 0.004 * min(1.0, uBlur * 60.0));
            vec2 at = vUv + vec2(cos(a), sin(a) * uAspect) * r * reach;
            float theirs = blurAt(at);
            float counts = smoothstep(0.0, 0.0015, max(abs(theirs) * step(theirs, own + 0.001), min(abs(theirs), abs(own))) - r * reach + 0.0015);
            sum += min(texture2D(tLive, at).rgb, vec3(12.0)) * counts;
            total += counts;
          }
        }
        return sum / total;
      }
      void main() {
        vec3 light = uPhoto < 1.0 ? throughLens() : vec3(0.0);
        light = mix(light, texture2D(tSum, vUv).rgb, uPhoto);
        vec2 fromMiddle = (vUv - 0.5) * vec2(1.0, 1.0 / max(uAspect, 0.001));
        light *= 1.0 - ${FILM.vignette.toFixed(3)} * smoothstep(0.1, 0.75, dot(fromMiddle, fromMiddle) * 2.0);
        // AgX: bright colours fade towards white as they do on film, instead of clipping.
        vec3 color = AgXToneMapping(light);
        color = pow(color, vec3(${FILM.contrast.toFixed(3)})) * ${(1.03).toFixed(3)};
        float grey = dot(color, vec3(0.2126, 0.7152, 0.0722));
        color = max(mix(vec3(grey), color, ${FILM.saturation.toFixed(3)}), 0.0);
        gl_FragColor = linearToOutputTexel(vec4(color, 1.0));
        gl_FragColor.rgb += (rand(vUv * 91.7) - 0.5) * ${FILM.grain.toFixed(4)};
      }`);
  }

  resize(width, height, ratio) {
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height);
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    for (const target of [this.live, this.sample, ...this.sums]) target.setSize(size.x, size.y);
    this.size = size;
    this.restart();
  }

  restart() {
    this.count = 0;
  }

  /** `lens` is { focus, aperture }: the distance that is sharp, and the width of the opening. */
  setLens({ focus, aperture }, exposure) {
    this.lens = { focus, aperture };
    this.developing.uniforms.toneMappingExposure.value = exposure;
  }

  /** Draw the scene as it is now. */
  draw(scene, camera, world) {
    world.sampleLight(null);
    this.into(this.live, scene, camera);
    this.restart();
  }

  /** Add one more picture. Returns whether more are needed. */
  refine(scene, camera, world, now) {
    if (this.count === 0) this.began = now;
    const n = ++this.count;
    const [u, v, s, t, a, b, c, d] = SEQUENCE.map((step) => (0.5 + n * step) % 1);
    world.sampleLight([a, b, c, d]);
    const { focus, aperture } = this.lens;
    const [r, angle] = [Math.sqrt(s) * aperture, t * Math.PI * 2];
    const [x, y] = [Math.cos(angle) * r, Math.sin(angle) * r];
    const place = camera.position.clone();
    camera.setViewOffset(this.size.x, this.size.y, u - 0.5, v - 0.5, this.size.x, this.size.y);
    camera.translateX(x).translateY(y);
    // The frame is moved back, so that what is in focus stays where it is.
    camera.projectionMatrix.elements[8] -= (x / focus) * camera.projectionMatrix.elements[0];
    camera.projectionMatrix.elements[9] -= (y / focus) * camera.projectionMatrix.elements[5];
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    this.into(this.sample, scene, camera);
    camera.position.copy(place);
    camera.clearViewOffset();
    camera.updateMatrixWorld();

    const { tSum, tNew, uShare } = this.adding.uniforms;
    tSum.value = this.sums[0].texture;
    tNew.value = this.sample.texture;
    uShare.value = 1 / n;
    this.onSheet(this.adding, this.sums[1]);
    this.sums.reverse();
    return n < PHOTO.samples && now - this.began < PHOTO.patience;
  }

  /** Show what there is. `overlay` is drawn on top, untouched by lens and film. */
  show(overlay, camera) {
    const { uniforms } = this.developing;
    uniforms.tSum.value = this.sums[0].texture;
    uniforms.uPhoto.value = this.count ? THREE.MathUtils.smoothstep(this.count, ...SHOWN_FROM) : 0;
    uniforms.uFocus.value = this.lens.focus;
    uniforms.uBlur.value = (this.lens.aperture / this.lens.focus) * camera.projectionMatrix.elements[0] * 0.5;
    uniforms.uNear.value = camera.near;
    uniforms.uFar.value = camera.far;
    uniforms.uAspect.value = this.size.x / this.size.y;
    this.onSheet(this.developing, null);
    this.renderer.clearDepth();
    this.renderer.render(overlay, camera);
  }

  into(target, scene, camera) {
    this.renderer.setRenderTarget(target);
    this.renderer.clear();
    this.renderer.render(scene, camera);
    this.renderer.setRenderTarget(null);
  }

  onSheet(material, target) {
    this.sheet.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.stage, this.flat);
    this.renderer.setRenderTarget(null);
  }

  dispose() {
    this.live.depthTexture.dispose();
    for (const target of [this.live, this.sample, ...this.sums]) target.dispose();
    for (const material of [this.adding, this.developing]) material.dispose();
    this.sheet.geometry.dispose();
  }
}

/** Steps that fill eight dimensions evenly, however many samples are taken. */
const SEQUENCE = (() => {
  let root = 1.1;
  for (let i = 0; i < 60; i++) root = (1 + root) ** (1 / 9);
  return Array.from({ length: 8 }, (_, i) => (1 / root) ** (i + 1));
})();
