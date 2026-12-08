import { CatmullRomCurve3, MathUtils, PlaneGeometry, Vector3 } from "three";

// Size map symbols in canvas CSS pixels, including when the map is embedded in a narrow pane.
export function ridgeSymbolScale(width: number, height: number) {
  return MathUtils.clamp(Math.min(width / 1000, height / 460), 0.8, 1.3);
}

function lattice(x: number, z: number) {
  let h = Math.imul(x, 374761393) + Math.imul(z, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function noise(x: number, z: number) {
  const i = Math.floor(x),
    j = Math.floor(z);
  const u = x - i,
    v = z - j;
  const a = u * u * (3 - 2 * u),
    b = v * v * (3 - 2 * v);
  return (
    (1 - b) * ((1 - a) * lattice(i, j) + a * lattice(i + 1, j)) +
    b * ((1 - a) * lattice(i, j + 1) + a * lattice(i + 1, j + 1))
  );
}
function spine(x: number) {
  return 2.2 * Math.sin(x * 0.22) + 1.25 * Math.sin(x * 0.57 + 0.8);
}
export function ridgeElevation(x: number, z: number) {
  const warp = noise(x * 0.24, z * 0.24) * 2.2;
  const fold = Math.abs(z - spine(x) - 0.65 * warp);
  const ridge = Math.exp(-fold * 0.42) * (1.9 + 2.3 * noise(0.2 * x, 4));
  const gullies = Math.abs(noise(0.65 * x + warp, z * 0.48) - 0.46);
  return (
    ridge +
    0.52 * noise(x * 0.32, z * 0.34) +
    gullies * 0.68 +
    0.13 * noise(x * 1.8, z * 1.8) +
    0.075 * noise(x * 4, z * 4) -
    2.15
  );
}
export function ridgeTerrain() {
  const mesh = new PlaneGeometry(64, 32, 560, 288);
  mesh.rotateX(-Math.PI / 2);
  const positions = mesh.attributes.position;
  for (let i = 0; i < positions.count; i++)
    positions.setY(i, ridgeElevation(positions.getX(i), positions.getZ(i)));
  mesh.computeVertexNormals();
  return mesh;
}
export function ridgeRoute() {
  return new CatmullRomCurve3(
    Array.from({ length: 520 }, (_, i) => {
      const x = -11 + (22 * i) / 519,
        z = spine(x) + 1.32 + 0.42 * Math.cos(x * 0.42);
      return new Vector3(x, ridgeElevation(x, z) + 0.067, z);
    }),
  );
}

// Fit a camera rail to the broad grade and bends. Its parameter stays in trail
// arc-length units, so inspected changes and arrival poses keep their positions.
export function ridgeCameraRail(route: CatmullRomCurve3) {
  const length = route.getLength();
  const segments = Math.ceil(length / 0.1);
  const routePoints = route.getSpacedPoints(segments);
  const radius = Math.ceil((1.35 * segments) / length);
  const points = routePoints.map((_, index) => {
    const center = new Vector3();
    let weightSum = 0;
    for (let offset = -radius; offset <= radius; offset++) {
      const weight = 1 + Math.cos((Math.PI * offset) / radius);
      const sample = MathUtils.clamp(index + offset, 0, segments);
      center.addScaledVector(routePoints[sample], weight);
      weightSum += weight;
    }
    return center.divideScalar(weightSum);
  });
  return new CatmullRomCurve3(points, false, "catmullrom");
}

export function ridgeWalkingEye(rail: CatmullRomCurve3, progress: number) {
  const eye = rail.getPoint(progress);
  eye.y += 0.88;
  return eye;
}

export function ridgeWalkingAim(
  route: CatmullRomCurve3,
  rail: CatmullRomCurve3,
  progress: number,
  target: number,
) {
  const length = route.getLength();
  const lead = Math.min(target, progress + 3.1 / length);
  const aim = rail.getPoint(lead);
  // Ease off the smoothed grade into the exact, unsmoothed diamond position.
  const remaining = (target - progress) * length;
  aim.lerp(
    route.getPointAt(target),
    1 - MathUtils.smootherstep(remaining, 2.25, 3.5),
  );
  aim.y += 0.29;
  return aim;
}
