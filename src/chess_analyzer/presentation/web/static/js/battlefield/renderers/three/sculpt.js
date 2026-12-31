// Builds one mesh out of many simple shapes, so that a detailed model costs a single
// draw call. Colours are stored per vertex.
import * as THREE from "../../../../vendor/three.module.min.js";

export class Sculpt {
  parts = [];

  /** `at` moves, `turn` rotates (radians) and `scale` stretches the shape. */
  add(geometry, color, { at = [0, 0, 0], turn = [0, 0, 0], scale = [1, 1, 1] } = {}) {
    const placement = new THREE.Matrix4().compose(
      new THREE.Vector3(...at),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)),
      new THREE.Vector3(...scale),
    );
    const shape = geometry.index ? geometry.toNonIndexed() : geometry;
    this.parts.push({ shape: shape.applyMatrix4(placement), color: new THREE.Color(color) });
    return this;
  }

  box(width, height, depth, color, place) {
    return this.add(new THREE.BoxGeometry(width, height, depth), color, place);
  }
  /** `top` and `bottom` are radii. */
  tube(top, bottom, height, color, place, segments = 12) {
    return this.add(new THREE.CylinderGeometry(top, bottom, height, segments), color, place);
  }
  ball(radius, color, place, segments = 12) {
    return this.add(new THREE.SphereGeometry(radius, segments, Math.ceil(segments * 0.7)), color, place);
  }
  /** The upper half of a ball. */
  dome(radius, color, place) {
    return this.add(new THREE.SphereGeometry(radius, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), color, place);
  }
  ring(radius, thickness, color, place, arc = Math.PI * 2) {
    return this.add(new THREE.TorusGeometry(radius, thickness, 6, 18, arc), color, place);
  }
  /** A shape turned on a lathe, from [radius, height] points. */
  lathe(profile, color, place, segments = 18) {
    return this.add(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments), color, place);
  }
  /** A flat outline from [x, y] points, given some depth. */
  plate(outline, depth, color, place) {
    const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
    return this.add(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2), color, place);
  }
  /** Part of an open cone, such as a cape. The arc is centred on the back. */
  drape(top, bottom, height, arc, color, place) {
    return this.add(new THREE.CylinderGeometry(top, bottom, height, 12, 1, true, Math.PI - arc / 2, arc), color, place);
  }

  build() {
    const count = this.parts.reduce((sum, { shape }) => sum + shape.attributes.position.count, 0);
    const [position, normal, colors] = [0, 1, 2].map(() => new Float32Array(count * 3));
    let offset = 0;
    for (const { shape, color } of this.parts) {
      position.set(shape.attributes.position.array, offset);
      normal.set(shape.attributes.normal.array, offset);
      for (let i = 0; i < shape.attributes.position.array.length; i += 3) color.toArray(colors, offset + i);
      offset += shape.attributes.position.array.length;
    }
    const merged = new THREE.BufferGeometry();
    merged.setAttribute("position", new THREE.BufferAttribute(position, 3));
    merged.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
    merged.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return merged;
  }
}
