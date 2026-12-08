import { useRef, useMemo } from "react";
import { useThree, useFrame } from "@react-three/fiber";
import {
  Group,
  Mesh,
  MeshBasicMaterial,
  ShaderMaterial,
  AdditiveBlending,
  Color,
  DoubleSide,
  Vector3,
  MathUtils,
} from "three";
import type { TimelineMarkerProps } from "./Timeline";
import { ridgeSymbolScale } from "../../../utils/ridge";

// Separate reflected bands on each cut plane stay legible against the terrain.
// Local coordinates produce an illuminated seam through the stone on arrival.
const vertex = `
varying vec3 vCut, vEye, vLocal;
void main() {
 vec4 mv=modelViewMatrix*vec4(position,1.);
 vCut=normalize(normalMatrix*normal); vEye=-mv.xyz; vLocal=position;
 gl_Position=projectionMatrix*mv;
}`;
const fragment = `
uniform float uActive,uHover;
uniform vec3 uDark,uGold,uEdge,uHoverTint;
varying vec3 vCut,vEye,vLocal;
void main() {
 vec3 n=normalize(vCut),v=normalize(vEye);
 vec3 r=reflect(-v,n);
 float rim=pow(1.-abs(dot(n,v)),2.6);
 float window=smoothstep(-.55,.78,dot(r,normalize(vec3(-.45,.65,.6))));
 float stripe=pow(max(0.,1.-abs(dot(r,normalize(vec3(.93,.22,.3)))-.24)),18.);
 float seam=exp(-abs(vLocal.y+.075*vLocal.x)*19.)*exp(-abs(vLocal.x)*2.);
 vec3 cold=mix(uDark,uEdge,.23*window+.15*stripe);
 vec3 warm=uGold*(.24+1.2*window)+uEdge*(stripe*.48+seam*.9);
 vec3 base=mix(cold,warm,uActive);
 float facing=smoothstep(-.5,.75,dot(n,normalize(vec3(-.5,.7,.45))));
 vec3 hoveredFacet=mix(uGold*.30,uHoverTint,facing)+uEdge*(stripe*.32+seam*.55);
 gl_FragColor=vec4(mix(base,hoveredFacet,uHover)+uEdge*.34*rim,1.);
 #include <colorspace_fragment>
}`;
const haloFragment = `varying vec2 coord;uniform float power;void main(){
 vec2 p=coord*2.-1.;float d=length(p);
 float aura=exp(-d*6.)*(1.-smoothstep(.5,1.,d));
 float star=exp(-abs(p.x)*100.)*exp(-abs(p.y)*6.)+exp(-abs(p.y)*135.)*exp(-abs(p.x)*5.);
 gl_FragColor=vec4(1.,.70,.32,(aura*.85+star*.46)*power);}`;

export function DiamondMarker({
  selected,
  focused,
  hovered = false,
  colors,
  overview = false,
  startCue = false,
  reducedMotion = false,
}: TimelineMarkerProps) {
  const gem = useRef<Group>(null),
    ring = useRef<Mesh>(null),
    ringMaterial = useRef<MeshBasicMaterial>(null);
  const gemMaterial = useRef<ShaderMaterial>(null);
  const edgeMaterial = useRef<MeshBasicMaterial>(null);
  const haloMaterial = useRef<ShaderMaterial>(null);
  const floating = useRef<Group>(null);
  const activation = useRef(0);
  const viewScale = useRef(overview ? 1.35 : 1.18);
  const waveTime = useRef(0);
  const cueTime = useRef(0);
  const worldCenter = useMemo(() => new Vector3(), []);
  const hover = useRef(0);
  const spin = useRef(0);
  const invalidate = useThree((s) => s.invalidate);
  const uniforms = useMemo(
    () => ({
      uActive: { value: 0 },
      uHover: { value: 0 },
      uHoverTint: {
        value: new Color(colors?.hover ?? colors?.edge ?? "#fff1c0"),
      },
      uDark: { value: new Color(colors?.idle ?? "#101e2a") },
      uGold: { value: new Color(colors?.active ?? "#ffa83d") },
      uEdge: { value: new Color(colors?.edge ?? "#fff4cf") },
    }),
    [colors],
  );
  const glow = useMemo(() => ({ power: { value: 0 } }), []);
  useFrame(({ camera, size }, dt) => {
    if (
      !gem.current ||
      !floating.current ||
      !ring.current ||
      !ringMaterial.current
    )
      return;
    const step = Math.min(dt, 0.08);
    // Two quiet ripples on the opening view, then leave the starting facet lit.
    if (!overview) cueTime.current = 0;
    if (startCue && !reducedMotion) cueTime.current += step;
    const rippling = startCue && !reducedMotion && cueTime.current < 4.8;
    const cuePhase = (cueTime.current % 2.4) / 2.4;
    const glint = rippling ? Math.sin(Math.PI * cuePhase) ** 2 : 0;
    const cue = startCue ? 0.55 + 0.45 * glint : 0;
    const target = selected ? 1 : 0;
    const focus = focused ? 1 : 0;
    activation.current = reducedMotion
      ? target
      : MathUtils.damp(activation.current, target, selected ? 6 : 5, step);
    hover.current = reducedMotion
      ? focus
      : MathUtils.damp(hover.current, focus, 13, step);
    if (Math.abs(activation.current - target) < 0.002)
      activation.current = target;
    const strength = activation.current;
    if (!reducedMotion && strength > 0) {
      waveTime.current += step;
      spin.current = (spin.current + step * 0.16 * strength) % (2 * Math.PI);
    } else {
      waveTime.current = 0;
    }
    // Close perspective should reveal facets without letting the stone fill the shot.
    floating.current
      .getWorldPosition(worldCenter)
      .applyMatrix4(camera.matrixWorldInverse);
    const worldPerPixel =
      (2 * Math.abs(worldCenter.z)) /
      (size.height * camera.projectionMatrix.elements[5]);
    const targetScale = overview ? 1.35 : 1.18;
    viewScale.current = reducedMotion
      ? targetScale
      : MathUtils.damp(viewScale.current, targetScale, 9, step);
    const symbolScale = ridgeSymbolScale(size.width, size.height);
    const nominalRadius = Math.min(0.2, 21 * worldPerPixel);
    const radius =
      (overview ? Math.max(nominalRadius, 9 * worldPerPixel) : nominalRadius) *
      viewScale.current *
      symbolScale;
    gem.current.scale.setScalar(
      radius * (1 + 0.105 * strength + 0.045 * hover.current + 0.09 * glint),
    );
    gem.current.rotation.y =
      0.42 + spin.current + 0.12 * hover.current + 0.32 * glint;
    floating.current.position.y =
      Math.max(-0.06, 1.32 * radius - 0.23) +
      0.09 * strength +
      0.023 * hover.current +
      (reducedMotion
        ? 0
        : 0.024 * strength * Math.sin(waveTime.current * 1.55));
    const facetTarget = hovered ? 1 : 0;
    let facetsSettling = false;
    if (gemMaterial.current) {
      const facet = gemMaterial.current.uniforms.uHover;
      facet.value = reducedMotion
        ? facetTarget
        : MathUtils.damp(facet.value, facetTarget, 16, step);
      facetsSettling = Math.abs(facet.value - facetTarget) > 0.002;
      if (!facetsSettling) facet.value = facetTarget;
      gemMaterial.current.uniforms.uActive.value = Math.max(
        strength,
        cue,
        0.94 * hover.current,
      );
    }
    if (edgeMaterial.current)
      edgeMaterial.current.opacity =
        0.53 + 0.47 * Math.max(strength, hover.current);
    if (haloMaterial.current)
      haloMaterial.current.uniforms.power.value = Math.max(
        cue * 0.8,
        0.62 * strength,
        0.8 * hover.current,
      );
    // Each ripple starts inside the stone and disappears before the next begins.
    const wave = rippling ? cuePhase : (waveTime.current % 3.8) / 3.8;
    ring.current.scale.setScalar(radius * (0.3 + (rippling ? 4 : 2.8) * wave));
    ringMaterial.current.opacity = reducedMotion
      ? 0
      : Math.max(strength, rippling ? 0.75 : 0) *
        0.8 *
        Math.sin(Math.PI * wave) *
        (1 - wave);
    if (
      !reducedMotion &&
      (selected ||
        rippling ||
        strength > 0 ||
        facetsSettling ||
        Math.abs(hover.current - focus) > 0.002)
    )
      invalidate();
  });
  return (
    <group ref={floating}>
      <mesh>
        <planeGeometry />
        <shaderMaterial
          ref={haloMaterial}
          uniforms={glow}
          vertexShader={`varying vec2 coord;void main(){coord=uv;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy*1.25;gl_Position=projectionMatrix*p;}`}
          fragmentShader={haloFragment}
          transparent
          depthWrite={false}
          blending={AdditiveBlending}
        />
      </mesh>
      <group ref={gem} scale={0.2}>
        <group scale={[1, 1.32, 0.88]}>
          <mesh>
            <octahedronGeometry />
            <shaderMaterial
              ref={gemMaterial}
              uniforms={uniforms}
              vertexShader={vertex}
              fragmentShader={fragment}
            />
          </mesh>
          <mesh scale={1.009}>
            <octahedronGeometry />
            <meshBasicMaterial
              ref={edgeMaterial}
              transparent
              color={0xffeac3}
              toneMapped={false}
              fog={false}
              wireframe
            />
          </mesh>
        </group>
      </group>
      <mesh ref={ring} rotation={[-Math.PI / 2 + 0.2, 0, 0]}>
        <ringGeometry args={[0.96, 1, 96]} />
        <meshBasicMaterial
          ref={ringMaterial}
          color={0xffdea4}
          blending={AdditiveBlending}
          toneMapped={false}
          fog={false}
          transparent
          depthWrite={false}
          side={DoubleSide}
        />
      </mesh>
    </group>
  );
}
