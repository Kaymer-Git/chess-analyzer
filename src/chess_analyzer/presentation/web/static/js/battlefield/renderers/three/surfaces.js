// The one material of all miniatures and scenery: painted cloth, leather, steel, mail, wood,
// hair, stone and soil. Every vertex says which it is, together with its colour, how much sky
// it sees and how worn it is. The textures are projected from three sides, so the models
// need no texture coordinates.
import * as THREE from "../../../../vendor/three.module.min.js";
import { COLORS } from "../../armies/miniatures.js";

// In the order of the texture's layers. `size` is how many squares wide a texture is.
const LAYERS = [
  { name: "paint", size: 0.34, relief: 0.35, metal: 0 }, { name: "wool", size: 0.17, relief: 0.8, metal: 0, fuzz: 0.5 },
  { name: "linen", size: 0.15, relief: 0.6, metal: 0, fuzz: 0.25 }, { name: "leather", size: 0.26, relief: 0.8, metal: 0 },
  { name: "steel", size: 0.42, relief: 0.35, metal: 1 }, { name: "gold", size: 0.36, relief: 0.35, metal: 1 },
  { name: "mail", size: 0.13, relief: 1.2, metal: 1 }, { name: "wood", size: 0.3, relief: 0.8, metal: 0 },
  { name: "hair", size: 0.16, relief: 0.9, metal: 0, fuzz: 0.2 }, { name: "coat", size: 0.3, relief: 0.5, metal: 0, fuzz: 0.12 },
  { name: "stone", size: 0.5, relief: 0.9, metal: 0 }, { name: "soil", size: 0.42, relief: 1.1, metal: 0 },
];
const [GLOW, DARK, LINE] = ["glow", "dark", "line"].map((name) => COLORS.indexOf(name));
const STONE = LAYERS.findIndex(({ name }) => name === "stone");

const VERTEX = /* glsl */ `
attribute vec4 surface;
flat varying vec2 vKind;
varying vec2 vWear;
varying vec3 vRest, vRestNormal, vAcross, vUpward;
varying float vTone;
`;
const VERTEX_MAIN = /* glsl */ `
vKind = floor(surface.xy * 255.0 + 0.5);
vWear = surface.zw;
vRest = position * uSize;
vRestNormal = normal;
vec3 across = vec3(1.0, 0.0, 0.0), upward = vec3(0.0, 1.0, 0.0);
vTone = 0.0;
#ifdef USE_SKINNING
  mat3 bent = mat3(bindMatrixInverse) * mat3(skinMatrix) * mat3(bindMatrix);
  across = bent * across;
  upward = bent * upward;
#endif
#ifdef USE_INSTANCING
  across = mat3(instanceMatrix) * across;
  upward = mat3(instanceMatrix) * upward;
  vTone = fract(sin(dot(instanceMatrix[3].xz, vec2(12.99, 78.23))) * 437.58) - 0.5;
#endif
vAcross = normalMatrix * across;
vUpward = normalMatrix * upward;
`;

const FRAGMENT = /* glsl */ `
uniform highp sampler2DArray uColor, uDetail;
uniform vec3 uPaint[${COLORS.length}];
uniform vec4 uLayers[${LAYERS.length}];
uniform vec3 uInside, uVeins;
uniform float uFront;
flat varying vec2 vKind;
varying vec2 vWear;
varying vec3 vRest, vRestNormal, vAcross, vUpward;
varying float vTone;
vec3 surfaceBump;
float surfaceRough, surfaceSky;
`;
const FRAGMENT_COLOR = /* glsl */ `
int kind = int(vKind.x + 0.5), paint = int(vKind.y + 0.5);
vec4 layer = uLayers[kind];
vec3 at = vRest / layer.x;
vec3 side = pow(abs(normalize(vRestNormal)), vec3(5.0));
side /= side.x + side.y + side.z;
// Each side has its own patch, so that no seam shows a mirror image.
vec2 ux = vec2(at.z, -at.y) + 0.37, uy = vec2(at.x, at.z) + 0.71, uz = vec2(at.x, -at.y);
float l = float(kind);
vec3 grain = texture(uColor, vec3(ux, l)).rgb * side.x + texture(uColor, vec3(uy, l)).rgb * side.y + texture(uColor, vec3(uz, l)).rgb * side.z;
vec3 dx = texture(uDetail, vec3(ux, l)).rgb, dy = texture(uDetail, vec3(uy, l)).rgb, dz = texture(uDetail, vec3(uz, l)).rgb;
surfaceRough = dx.b * side.x + dy.b * side.y + dz.b * side.z;
vec2 bx = dx.xy * 2.0 - 1.0, by = dy.xy * 2.0 - 1.0, bz = dz.xy * 2.0 - 1.0;
surfaceBump = (vec3(0.0, bx.y, bx.x) * side.x + vec3(by.x, 0.0, -by.y) * side.y + vec3(bz.x, bz.y, 0.0) * side.z) * layer.y;

// A larger blotchiness, as handling and weather leave it.
float blotch = texture(uColor, vec3(at.xy * 0.21 + at.z * 0.17, 0.0)).g * 2.0 - 1.0;
float metal = layer.z;
float bend = vWear.y * 2.0 - 1.0;
float edge = smoothstep(0.12, 0.65, bend + blotch * 0.5), crease = smoothstep(0.05, 0.6, -bend + blotch * 0.25);
surfaceSky = vWear.x;
float grime = clamp((1.0 - smoothstep(0.1, 0.85, surfaceSky)) * 0.62 + crease * 0.45, 0.0, 0.85);

vec3 color = uPaint[paint] * grain * 2.0 * (1.0 + blotch * 0.35) * (1.0 + vTone * 0.55);
// Painted edges are rubbed lighter, metal edges are polished, and dirt settles in the depths.
color = mix(color, color * 1.25 + (metal > 0.5 ? 0.06 : 0.035), edge * (kind == 1 || kind == 2 || kind == 7 || kind == 8 ? 0.3 : 0.75));
color = mix(color, color * vec3(0.3, 0.25, 0.2), grime);
surfaceRough = clamp(surfaceRough + grime * 0.3 - edge * metal * 0.14, 0.12, 1.0);
diffuseColor.rgb = color;
`;
const FRAGMENT_NORMAL = /* glsl */ `
vec3 axisX = normalize(vAcross), axisY = normalize(vUpward), axisZ = cross(axisX, axisY);
normal = normalize(normal + (axisX * surfaceBump.x + axisY * surfaceBump.y + axisZ * surfaceBump.z) * faceDirection);
// Cloth and hair catch light at grazing angles.
diffuseColor.rgb *= 1.0 + layer.w * pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0) * 1.6;
`;
const FRAGMENT_SKY = /* glsl */ `
{
  float seen = mix(surfaceSky, 1.0, 0.08);
  reflectedLight.indirectDiffuse *= seen;
  reflectedLight.indirectSpecular *= computeSpecularOcclusion(saturate(dot(geometryNormal, geometryViewDir)), seen, material.roughness);
  reflectedLight.directSpecular *= smoothstep(0.0, 0.5, surfaceSky);
}
`;

/** `paints` are the colours by name. `size` is how much larger than modelled it is shown. */
export function surfaceMaterial(textures, paints, { size = 1 } = {}) {
  const colors = COLORS.map((name) => new THREE.Color(paints[name] ?? "#808080"));
  return withSurfaces(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }), {
    uColor: { value: textures.color }, uDetail: { value: textures.detail }, uPaint: { value: colors }, uSize: { value: size },
    uLayers: { value: LAYERS.map(({ size: wide, relief, metal, fuzz = 0 }) => new THREE.Vector4(wide, relief, metal, fuzz)) },
  });
}

function withSurfaces(material, shared) {
  // Every copy shines on its own.
  const lights = { uInside: { value: new THREE.Color(0) }, uVeins: { value: new THREE.Color(0) }, uFront: { value: 0 } };
  const uniforms = { ...shared, ...lights };
  material.userData.lights = lights;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = `uniform float uSize;\n${VERTEX}${shader.vertexShader}`.replace("#include <project_vertex>", `${VERTEX_MAIN}\n#include <project_vertex>`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${FRAGMENT}`)
      .replace("#include <map_fragment>", FRAGMENT_COLOR)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = surfaceRough;")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = metal * (1.0 - grime * 0.6);")
      .replace("#include <normal_fragment_maps>", FRAGMENT_NORMAL)
      .replace("#include <emissivemap_fragment>", `
// Light from behind catches the outline, so that the paint stays visible.
float rim = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.5);
totalEmissiveRadiance = totalEmissiveRadiance * (0.03 + rim * 1.7) + (paint == ${GLOW} ? uPaint[${GLOW}] * 1.5 : vec3(0.0));
// Fortresses: light behind the dark of windows and gates, and a front of it climbing between the stones.
if (paint == ${DARK}) totalEmissiveRadiance += uInside;
float front = exp(-pow((vRest.y - uFront) * 6.5, 2.0));
float joint = paint == ${LINE} ? 1.0 : (kind == ${STONE} ? crease * 0.5 + grime * 0.35 : 0.06);
totalEmissiveRadiance += uVeins * joint * (front + 0.12);`)
      .replace("#include <aomap_fragment>", FRAGMENT_SKY);
  };
  material.customProgramCacheKey = () => "surfaces";
  // three.js doesn't copy the changes to the shader.
  material.clone = () => withSurfaces(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }), shared);
  return material;
}

/** Models carry the surface data as their vertex colour, which tools understand. */
export function prepareGeometry(geometry) {
  if (geometry.attributes.color) {
    geometry.setAttribute("surface", geometry.attributes.color);
    geometry.deleteAttribute("color");
  }
  return geometry;
}
