import { CanvasTexture, SRGBColorSpace } from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Color,
  Vector3,
  MathUtils,
  Matrix4,
  Quaternion,
  MeshStandardMaterial,
  PerspectiveCamera,
} from "three";
import {
  ridgeRoute,
  ridgeSymbolScale,
  ridgeCameraRail,
  ridgeTerrain,
  ridgeWalkingEye,
  ridgeWalkingAim,
  ridgeElevation,
} from "../../../utils/ridge";
import { useRidgeCameraDrag } from "../../../hooks/useRidgeCameraDrag";
import { useRidgePalette } from "../../../hooks/useRidgePalette";
import type { TimelineSceneProps } from "./Timeline";
const tubeSegments = 640;
const tubeSides = 8;
const tubeRadius = 0.014;
const vertexLine =
  "#include <begin_vertex>\nvHeight = position.y; vGround=position.xz;";
export function RidgeScene({
  milestones,
  stacked = false,
  showIntro = true,
  position,
  Marker,
  onSelect,
  onArrive,
  reducedMotion,
  focusedMilestoneId,
  onHoverMilestone,
  activeEvidenceId,
  activeEvidenceMilestoneId,
  onPreviewChange,
  resetRequest = 0,
  onViewAdjustedChange,
}: TimelineSceneProps) {
  const {
    gl,
    camera: sceneCamera,
    size: viewportSize,
    invalidate,
  } = useThree();
  const applyDrag = useRidgeCameraDrag(
    gl.domElement,
    sceneCamera,
    invalidate,
    position.phase === "inspecting"
      ? position.milestoneId
      : position.phase === "overview"
        ? "overview"
        : undefined,
    position.phase === "inspecting",
    resetRequest,
    reducedMotion,
    onViewAdjustedChange,
  );
  const palette = useRidgePalette(gl.domElement);
  const surface = useMemo(
    () => gl.domElement.closest<HTMLElement>(".timeline-canvas"),
    [gl],
  );
  useEffect(
    () => () => {
      surface?.style.removeProperty("--ridge-veil");
      if (sceneCamera instanceof PerspectiveCamera)
        sceneCamera.clearViewOffset();
    },
    [surface, sceneCamera],
  );
  const [hovered, setHovered] = useState<string>();
  useEffect(() => {
    const canvas = gl.domElement;
    canvas.classList.toggle("over-waypoint", Boolean(hovered));
    onHoverMilestone?.(hovered);
    return () => {
      canvas.classList.remove("over-waypoint");
      onHoverMilestone?.(undefined);
    };
  }, [gl, hovered, onHoverMilestone]);
  const geometry = useMemo(() => ridgeTerrain(), []);
  const route = useMemo(() => ridgeRoute(), []);
  const cameraRail = useMemo(() => ridgeCameraRail(route), [route]);
  const symbolScale = ridgeSymbolScale(viewportSize.width, viewportSize.height);
  const trailRadiusPerCanvasHeight = useRef({ value: 0 });
  const inspectionDistance = 0.85;
  const evidenceSymbols = useMemo(() => {
    const textures = ["dot", "credited"].map((shape) => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 48;
      const context = canvas.getContext("2d")!;
      if (shape === "credited") {
        context.fillStyle = "#132d40";
        context.beginPath();
        context.arc(24, 24, 22, 0, 2 * Math.PI);
        context.fill();
        context.strokeStyle = "#8eecdf";
        context.lineWidth = 4;
        context.stroke();
      }
      context.fillStyle = shape === "credited" ? "#8eecdf" : "white";
      context.beginPath();
      context.arc(24, 24, shape === "credited" ? 8 : 20, 0, 2 * Math.PI);
      context.fill();
      const texture = new CanvasTexture(canvas);
      texture.colorSpace = SRGBColorSpace;
      return texture;
    });
    return { dot: textures[0], credited: textures[1] };
  }, []);
  useEffect(
    () => () => {
      evidenceSymbols.dot.dispose();
      evidenceSymbols.credited.dispose();
    },
    [evidenceSymbols],
  );
  const terrain = useMemo(() => {
    const material = new MeshStandardMaterial({
      roughness: 0.84,
      transparent: true,
    });
    material.onBeforeCompile = (shader) => {
      shader.vertexShader =
        "varying float vHeight; varying vec2 vGround;\n" +
        shader.vertexShader.replace("#include <begin_vertex>", vertexLine);
      shader.fragmentShader =
        "varying float vHeight; varying vec2 vGround;\n" +
        shader.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
 float grain = fract(sin(dot(floor(vGround*175.),vec2(12.9898,78.233)))*43758.5453);
 diffuseColor.rgb *= .91 + .18*grain;
 diffuseColor.a *= smoothstep(-15.,-7.,vGround.y);
 float level = vHeight * 16.;
 float contour = abs(fract(level + .5)-.5) / max(fwidth(level),.015);
 diffuseColor.rgb += vec3(.018,.042,.053)*(1.-smoothstep(.08,.8,contour)) * (1.-smoothstep(.25,.65,fwidth(level)));`,
        );
    };
    return material;
  }, []);
  useEffect(
    () => () => {
      geometry.dispose();
      terrain.dispose();
    },
    [geometry, terrain],
  );
  const stops = useMemo(
    () =>
      milestones.map((_, i) =>
        milestones.length === 1
          ? 0.5
          : Math.round(
              tubeSegments * (0.07 + (0.86 * i) / (milestones.length - 1)),
            ) / tubeSegments,
      ),
    [milestones],
  );
  const trailOverview = useMemo(() => {
    const startProgress = stops[0] ?? 0.07;
    const start = route.getPointAt(startProgress);
    const ahead = route.getPointAt(Math.min(
      stops[2] ?? stops[1] ?? 0.8,
      startProgress + 0.3,
    ));
    const forward = ahead.clone().sub(start).setY(0).normalize();
    const sideways = new Vector3(-forward.z, 0, forward.x);
    const distance = Math.max(4.5, start.distanceTo(ahead) * 0.9);
    const eye = start.clone()
      .addScaledVector(forward, -distance)
      .addScaledVector(sideways, distance * 0.3);
    eye.y = Math.max(start.y + 4.8, ridgeElevation(eye.x, eye.z) + 3);
    const aim = start.clone().lerp(ahead, 0.53);
    aim.y += 0.42;
    const firstStopEye = eye.clone().lerp(aim, 0.16);
    return { eye, aim, firstStopEye };
  }, [route, stops]);

  // Stop on mesh rings so the visible tube starts and ends exactly at authored points.
  const evidenceStops = useMemo(() => {
    const span = Math.min(
      1.02 / route.getLength(),
      0.65 / (milestones.length + 1),
    );
    return milestones.map((m, index) =>
      m.evidence.map(
        (_, j) =>
          Math.round(
            tubeSegments *
              (stops[index] -
                ((m.evidence.length - j) * span) / (m.evidence.length + 1)),
          ) / tubeSegments,
      ),
    );
  }, [milestones, route, stops]);
  const firstRing = Math.round(
    (evidenceStops[0]?.[0] ?? stops[0] ?? 0) * tubeSegments,
  );
  const lastRing = Math.round((stops.at(-1) ?? 0) * tubeSegments);
  const indicesPerRing = tubeSides * 6;

  const clock = useRef({
    id: -1,
    time: 0,
    progress: 0.5,
    fromProgress: 0.5,
    fading: false,
    veil: 0,
    fromVeil: 0,
    settledHike: null as {
      id: string;
      progress: number;
    } | null,
    start: new Vector3(),
    aim: new Vector3(),
    rotation: new Quaternion(),
    fogMix: 0,
    fromFog: 0,
    lensOffset: 0,
    fromLensOffset: 0,
    fromZoom: 1,
  });
  const look = useRef(new Vector3());
  const near = useMemo(() => new Color(palette.haze), [palette.haze]);
  const far = useMemo(() => new Color(palette.sky), [palette.sky]);
  useFrame(({ camera, scene, size, invalidate }, dt) => {
    const pending = "transitionId" in position;
    const selected =
      "toId" in position
        ? position.toId
        : position.phase === "inspecting"
          ? position.milestoneId
          : undefined;
    const target = stops[milestones.findIndex((m) => m.id === selected)] ?? 0.5;
    const motion = clock.current;
    if (pending && motion.id !== position.transitionId) {
      motion.id = position.transitionId;
      motion.time = 0;
      motion.fromProgress = motion.progress;
      motion.fading =
        position.phase === "relocating" ||
        (position.phase === "travelling" && target <= motion.progress);
      motion.fromVeil = motion.veil;
      motion.start.copy(camera.position);
      motion.rotation.copy(camera.quaternion);
      motion.aim.copy(look.current);
      motion.fromFog = motion.fogMix;
      motion.fromLensOffset = motion.lensOffset;
      motion.fromZoom = camera instanceof PerspectiveCamera ? camera.zoom : 1;
      motion.settledHike = null;
    } else if (pending) {
      const nextTime = motion.time + dt;
      // Render one fully covered frame even when a slow device misses the midpoint.
      motion.time =
        motion.fading && motion.time < 0.32
          ? Math.min(0.32, nextTime)
          : nextTime;
    }
    const length = route.getLength();
    const distance = Math.abs(target - motion.fromProgress) * length;
    const duration = motion.fading
      ? 0.64
      : position.phase === "travelling"
        ? Math.max(2.6, 1.2 + distance / 2.65)
        : position.phase === "returning"
          ? 1.4
          : 1.05;
    const fraction =
      pending && !reducedMotion ? Math.min(1, motion.time / duration) : 1;
    const eased = MathUtils.smoothstep(fraction, 0, 1);
    const aspect = size.width / size.height;
    const overviewEye = stacked ? trailOverview.eye : new Vector3(0.2, 4.3, Math.max(11.5, 35 / aspect));
    const overviewAim = stacked ? trailOverview.aim : new Vector3(0, 1.16, 0);
    const firstStopOnTrail =
      stacked && selected !== undefined && selected === milestones[0]?.id;
    const parked = motion.settledHike;
    const fade = pending && motion.fading && !reducedMotion;
    const veil = fade
      ? fraction < 0.5
        ? MathUtils.lerp(
            motion.fromVeil,
            1,
            MathUtils.smoothstep(fraction, 0, 0.5),
          )
        : 1 - MathUtils.smoothstep(fraction, 0.5, 1)
      : MathUtils.lerp(motion.fromVeil, 0, eased);
    if (motion.veil !== veil) {
      surface?.style.setProperty("--ridge-veil", String(veil));
      motion.veil = veil;
    }
    if (fade && fraction < 0.5) {
      invalidate();
      return;
    }
    if (position.phase === "returning") {
      camera.position.lerpVectors(motion.start, overviewEye, eased);
      // Lift clear of the ridge when exiting from eye level.
      camera.position.y += 1.6 * Math.sin(Math.PI * eased);
      const overviewRotation = new Quaternion().setFromRotationMatrix(
        new Matrix4().lookAt(overviewEye, overviewAim, camera.up),
      );
      camera.quaternion.slerpQuaternions(
        motion.rotation,
        overviewRotation,
        eased,
      );
      camera
        .getWorldDirection(look.current)
        .multiplyScalar(4)
        .add(camera.position);
    } else if (firstStopOnTrail) {
      motion.progress = target;
      const approach = fade ? 1 : eased;
      camera.position.lerpVectors(
        motion.start,
        trailOverview.firstStopEye,
        approach,
      );
      look.current.lerpVectors(motion.aim, trailOverview.aim, approach);
      camera.lookAt(look.current);
    } else if (
      position.phase === "travelling" ||
      position.phase === "relocating" ||
      (position.phase === "inspecting" && parked?.id === selected && parked)
    ) {
      // Stop a few paces short so the marker stays in front of the lens.
      const stopSpacing = stops.length > 1 ? stops[1] - stops[0] : 1;
      const arrival = MathUtils.clamp(
        target -
          inspectionDistance * Math.min(2.25 / length, stopSpacing * 0.58),
        0,
        1,
      );
      const walk = MathUtils.smootherstep(fraction, 0.25 / duration, 1);
      const progress =
        position.phase === "inspecting"
          ? parked!.progress
          : motion.fading
            ? arrival
            : MathUtils.lerp(
                motion.fromProgress,
                Math.max(motion.fromProgress, arrival),
                walk,
              );
      motion.progress = progress;
      const eye = ridgeWalkingEye(cameraRail, progress);
      const aim = ridgeWalkingAim(route, cameraRail, progress, target);
      const turn =
        motion.fading || !pending
          ? 1
          : MathUtils.smootherstep(motion.time, 0, 0.68);
      camera.position.lerpVectors(motion.start, eye, turn);
      camera.position.y = Math.max(
        camera.position.y,
        ridgeElevation(camera.position.x, camera.position.z) + 0.55,
      );
      const walkingRotation = new Quaternion().setFromRotationMatrix(
        new Matrix4().lookAt(eye, aim, camera.up),
      );
      camera.quaternion.slerpQuaternions(
        motion.rotation,
        walkingRotation,
        turn,
      );
      camera
        .getWorldDirection(look.current)
        .multiplyScalar(eye.distanceTo(aim))
        .add(camera.position);
      if (pending && fraction === 1) {
        motion.settledHike = { id: position.toId, progress };
      }
    } else {
      // Keep the original overview and its three-quarter first-selection push-in.
      motion.progress = target;
      const guide = route.getPointAt(target).multiplyScalar(0.5);
      const behind = route.getPointAt(Math.max(0, target - 0.035));
      const ahead = route.getPointAt(Math.min(1, target + 0.035));
      guide.addScaledVector(behind, 0.25).addScaledVector(ahead, 0.25);
      const yaw = -0.24 * Math.atan2(ahead.z - behind.z, ahead.x - behind.x);
      const aim = selected ? guide.add(new Vector3(0, 0.3, 0)) : overviewAim;
      const eye = selected
        ? aim
            .clone()
            .addScaledVector(
              new Vector3(Math.sin(yaw) * 5, 2.5, Math.cos(yaw) * 5),
              inspectionDistance,
            )
        : overviewEye;
      camera.position.lerpVectors(motion.start, eye, eased);
      look.current.lerpVectors(motion.aim, aim, eased);
      camera.lookAt(look.current);
    }
    let zoom = MathUtils.lerp(motion.fromZoom, 1, eased);
    if (!pending) {
      const pivot = selected
        ? route.getPointAt(target).add(new Vector3(0, 0.27, 0))
        : overviewAim;
      zoom = applyDrag(look.current, pivot, dt);
    }
    if (camera instanceof PerspectiveCamera && camera.zoom !== zoom) {
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
    }
    motion.fogMix = MathUtils.lerp(motion.fromFog, selected ? 1 : 0, eased);
    // The vertex shader converts this pixel radius to world units at each point along the trail.
    trailRadiusPerCanvasHeight.current.value =
      (MathUtils.lerp(1.6, 0.95, motion.fogMix) * symbolScale) / size.height;
    if (camera instanceof PerspectiveCamera) {
      const targetOffset = selected && !firstStopOnTrail
        ? (size.width >= 680 ? 0.23 : 0.16)
        : 0;
      motion.lensOffset = MathUtils.lerp(motion.fromLensOffset, targetOffset, eased);
      const offset = size.width * motion.lensOffset;
      if (
        camera.view?.offsetX !== offset ||
        camera.view.fullWidth !== size.width ||
        camera.view.fullHeight !== size.height
      )
        camera.setViewOffset(
          size.width,
          size.height,
          offset,
          0,
          size.width,
          size.height,
        );
    }
    scene.fog?.color.copy(far).lerp(near, motion.fogMix);
    camera.updateMatrixWorld();
    if (pending) {
      if (fraction === 1) onArrive(position.transitionId);
      else invalidate();
    }
  }, -1);
  const active =
    "toId" in position
      ? position.toId
      : position.phase === "inspecting"
        ? position.milestoneId
        : null;
  return (
    <>
      <fogExp2 attach="fog" args={[far, 0.057]} />
      <hemisphereLight intensity={1.1} />
      <directionalLight
        position={[6, 3, -5]}
        color={0xffe4b4}
        intensity={3.2}
      />
      <directionalLight
        position={[-7, 4, 4]}
        color={0xaacde6}
        intensity={1.3}
      />
      <mesh
        geometry={geometry}
        material={terrain}
        material-color={palette.land}
      />
      <mesh>
        <tubeGeometry
          args={[route, tubeSegments, tubeRadius, tubeSides, false]}
          drawRange-start={firstRing * indicesPerRing}
          drawRange-count={(lastRing - firstRing) * indicesPerRing}
        />
        <meshBasicMaterial
          color={palette.route}
          fog={false}
          toneMapped={false}
          onBeforeCompile={(shader) => {
            shader.uniforms.trailRadius = { value: tubeRadius };
            shader.uniforms.radiusPerHeight =
              trailRadiusPerCanvasHeight.current;
            shader.vertexShader =
              "uniform float trailRadius, radiusPerHeight;\n" +
              shader.vertexShader.replace(
                "#include <begin_vertex>",
                `#include <begin_vertex>
                 vec3 center = position - normal * trailRadius;
                 float depth = -(modelViewMatrix * vec4(center, 1.)).z;
                 float minRadius = 2. * depth * radiusPerHeight / projectionMatrix[1][1];
                 transformed = center + normal * max(trailRadius, minRadius);`,
              );
          }}
        />
      </mesh>
      {milestones.map((m, i) => {
        const point = route.getPointAt(stops[i]);
        const selected = position.phase === "inspecting" && active === m.id;
        const focused = m.id === hovered || m.id === focusedMilestoneId;
        const symbolUnit =
          (2 * symbolScale) /
          (viewportSize.height * sceneCamera.projectionMatrix.elements[5]);
        return (
          <group key={m.id} position={point}>
            {m.evidence.map((change, j) => {
              const location = route.getPointAt(evidenceStops[i][j]).sub(point);
              const highlighted =
                (activeEvidenceMilestoneId
                  ? activeEvidenceMilestoneId === m.id
                  : selected) && activeEvidenceId === change.id;
              const owned = change.personalContribution;
              const diameter =
                (highlighted
                  ? owned
                    ? 23
                    : 14
                  : selected
                    ? owned
                      ? 17
                      : 6
                    : owned
                      ? 10
                      : 7) * symbolUnit;
              return (
                <sprite
                  key={change.id}
                  renderOrder={highlighted ? 7 : 6}
                  onPointerOver={(event) => {
                    event.stopPropagation();
                    if (event.pointerType === "touch") return;
                    setHovered(m.id);
                    onPreviewChange?.(m.id, change.id);
                  }}
                  onPointerOut={() => {
                    setHovered(undefined);
                    onPreviewChange?.();
                  }}
                  onClick={(event) => {
                    event.stopPropagation();
                    onSelect(m.id, change.id);
                  }}
                  position={location}
                  scale={[diameter, diameter, 1]}
                >
                  <spriteMaterial
                    map={owned ? evidenceSymbols.credited : evidenceSymbols.dot}
                    sizeAttenuation={false}
                    color={highlighted ? 0xffffff : owned ? 0xcdfaf4 : 0xd0d5cf}
                    opacity={
                      highlighted || (selected && owned)
                        ? 1
                        : selected
                          ? 0.92
                          : owned
                            ? 0.82
                            : 0.8
                    }
                    toneMapped={false}
                    fog={false}
                    transparent
                    depthWrite={false}
                    depthTest={false}
                  />
                </sprite>
              );
            })}
            <group
              position={[0, 0.27, 0]}
              onPointerOver={(e) => {
                e.stopPropagation();
                if (e.pointerType !== "touch") setHovered(m.id);
              }}
              onPointerOut={() =>
                setHovered((old) => (old === m.id ? undefined : old))
              }
              onClick={(e) => {
                e.stopPropagation();
                onSelect(m.id);
              }}
            >
              <Marker
                milestone={m}
                startCue={
                  showIntro &&
                  i === 0 &&
                  position.phase === "overview" &&
                  !hovered &&
                  !focusedMilestoneId
                }
                colors={palette.gem}
                overview={
                  position.phase === "overview" ||
                  position.phase === "returning"
                }
                reducedMotion={reducedMotion}
                focused={focused}
                hovered={m.id === hovered}
                selected={active === m.id}
              />
              <mesh>
                <sphereGeometry args={[0.43, 8, 8]} />
                <meshBasicMaterial transparent opacity={0} depthWrite={false} />
              </mesh>
            </group>
          </group>
        );
      })}
    </>
  );
}
