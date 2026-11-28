import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';

export type Mode = 'idle' | 'walk' | 'treadmill' | 'bench' | 'cable' | 'curl';
export type Bubble = { text: string; t: number };
export type Pose = { x: number; z: number; ry: number; mode: Mode };

type Props = {
  x?: number;
  z?: number;
  ry?: number;
  mode?: Mode;
  name: string;
  color: string;
  hair?: number;
  bubble?: Bubble | null;
  target?: { current: Pose };
};

const SKIN = '#f3c9a4';
const HAIR = '#2a1d15';
const PANTS = '#2e3440';
const SHOE = '#f4f4f6';

function wrap(a: number) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

// Stylised rounded low-poly avatar. Origin = feet, facing +z.
export function Avatar({ x = 0, z = 0, ry = 0, mode = 'idle', name, color, hair = 0, bubble, target }: Props) {
  const root = useRef<THREE.Group>(null);
  const lift = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const hipL = useRef<THREE.Group>(null);
  const hipR = useRef<THREE.Group>(null);
  const shL = useRef<THREE.Group>(null);
  const shR = useRef<THREE.Group>(null);
  const elL = useRef<THREE.Group>(null);
  const elR = useRef<THREE.Group>(null);
  const props = useRef<Pose>({ x, z, ry, mode });
  props.current = { x, z, ry, mode };
  const smooth = useRef<Pose | null>(null);

  useFrame(({ clock }, dt) => {
    const src = target ? target.current : props.current;
    if (!smooth.current) smooth.current = { ...src };
    const s = smooth.current;
    const k = 1 - Math.exp(-dt * 12);
    s.x += (src.x - s.x) * k;
    s.z += (src.z - s.z) * k;
    s.ry += wrap(src.ry - s.ry) * k;
    s.mode = src.mode;
    const m = s.mode;
    if (root.current) {
      root.current.position.set(s.x, 0, s.z);
      root.current.rotation.y = s.ry;
    }
    const t = clock.elapsedTime;
    const breath = Math.sin(t * 2.4);
    const running = m === 'walk' || m === 'treadmill';
    const ph = Math.sin(t * (m === 'treadmill' ? 10 : 7));
    let legL = 0, legR = 0, aL = breath * 0.04, aR = -breath * 0.04, eL = -0.12, eR = -0.12;
    let lean = 0, liftY = 0, scaleY = 1 + breath * 0.012;
    if (running) {
      const amp = m === 'treadmill' ? 0.9 : 0.65;
      legL = ph * amp; legR = -ph * amp;
      aL = -ph * (m === 'treadmill' ? 1.0 : 0.6); aR = -aL;
      eL = eR = m === 'treadmill' ? -1.2 : -0.3;
      lean = m === 'treadmill' ? 0.12 : 0.03;
    } else if (m === 'bench') {
      const press = 0.5 + 0.5 * Math.sin(t * 1.8);
      liftY = 0.5; lean = -1.1;
      legL = legR = 1.3;
      aL = aR = -1.5 + press * 0.9;
      eL = eR = -0.05;
    } else if (m === 'cable') {
      const p = 0.5 + 0.5 * Math.sin(t * 1.6);
      lean = 0.15; legL = 0.2; legR = -0.2;
      aL = aR = -2.6 + p * 2.5;
      eL = eR = -0.15;
    } else if (m === 'curl') {
      const c1 = 0.5 + 0.5 * Math.sin(t * 2);
      aL = aR = -0.08;
      eL = -(0.3 + 1.9 * c1);
      eR = -(0.3 + 1.9 * (1 - c1));
    }
    const set = (r: React.RefObject<THREE.Group>, v: number) => { if (r.current) r.current.rotation.x = v; };
    set(hipL, legL); set(hipR, legR);
    set(shL, aL); set(shR, aR); set(elL, eL); set(elR, eR);
    if (body.current) body.current.rotation.x = lean;
    if (lift.current) lift.current.position.y = liftY;
    if (torso.current) torso.current.scale.y = scaleY;
  });

  const hairStyle = hair === 1 ? 'cap' : 'short';
  return (
    <group ref={root}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
        <circleGeometry args={[0.34, 28]} />
        <meshBasicMaterial color="#000" transparent opacity={0.3} depthWrite={false} />
      </mesh>
      <group ref={lift}>
        <group ref={hipL} position={[-0.13, 0.78, 0]}>
          <RoundedBox args={[0.19, 0.6, 0.2]} radius={0.07} smoothness={3} position={[0, -0.3, 0]} castShadow>
            <meshStandardMaterial color={PANTS} roughness={0.7} />
          </RoundedBox>
          <RoundedBox args={[0.21, 0.12, 0.3]} radius={0.05} smoothness={3} position={[0, -0.68, 0.04]} castShadow>
            <meshStandardMaterial color={SHOE} roughness={0.45} />
          </RoundedBox>
        </group>
        <group ref={hipR} position={[0.13, 0.78, 0]}>
          <RoundedBox args={[0.19, 0.6, 0.2]} radius={0.07} smoothness={3} position={[0, -0.3, 0]} castShadow>
            <meshStandardMaterial color={PANTS} roughness={0.7} />
          </RoundedBox>
          <RoundedBox args={[0.21, 0.12, 0.3]} radius={0.05} smoothness={3} position={[0, -0.68, 0.04]} castShadow>
            <meshStandardMaterial color={SHOE} roughness={0.45} />
          </RoundedBox>
        </group>
        <group ref={body} position={[0, 0.78, 0]}>
          <group ref={torso}>
            <RoundedBox args={[0.48, 0.6, 0.3]} radius={0.15} smoothness={4} position={[0, 0.3, 0]} castShadow>
              <meshStandardMaterial color={color} roughness={0.55} />
            </RoundedBox>
          </group>
          <group ref={shL} position={[-0.31, 0.5, 0]}>
            <RoundedBox args={[0.17, 0.44, 0.17]} radius={0.07} smoothness={3} position={[0, -0.22, 0]} castShadow>
              <meshStandardMaterial color={color} roughness={0.55} />
            </RoundedBox>
            <group ref={elL} position={[0, -0.44, 0]}>
              <RoundedBox args={[0.15, 0.4, 0.15]} radius={0.06} smoothness={3} position={[0, -0.2, 0]} castShadow>
                <meshStandardMaterial color={SKIN} roughness={0.6} />
              </RoundedBox>
              <mesh position={[0, -0.42, 0]} castShadow>
                <sphereGeometry args={[0.085, 14, 10]} />
                <meshStandardMaterial color={SKIN} roughness={0.6} />
              </mesh>
            </group>
          </group>
          <group ref={shR} position={[0.31, 0.5, 0]}>
            <RoundedBox args={[0.17, 0.44, 0.17]} radius={0.07} smoothness={3} position={[0, -0.22, 0]} castShadow>
              <meshStandardMaterial color={color} roughness={0.55} />
            </RoundedBox>
            <group ref={elR} position={[0, -0.44, 0]}>
              <RoundedBox args={[0.15, 0.4, 0.15]} radius={0.06} smoothness={3} position={[0, -0.2, 0]} castShadow>
                <meshStandardMaterial color={SKIN} roughness={0.6} />
              </RoundedBox>
              <mesh position={[0, -0.42, 0]} castShadow>
                <sphereGeometry args={[0.085, 14, 10]} />
                <meshStandardMaterial color={SKIN} roughness={0.6} />
              </mesh>
            </group>
          </group>
          {/* head */}
          <group position={[0, 0.86, 0]}>
            <mesh castShadow scale={[1, 1.04, 0.98]}>
              <sphereGeometry args={[0.21, 24, 18]} />
              <meshStandardMaterial color={SKIN} roughness={0.55} />
            </mesh>
            <mesh position={[-0.205, 0, 0]}><sphereGeometry args={[0.05, 10, 8]} /><meshStandardMaterial color={SKIN} /></mesh>
            <mesh position={[0.205, 0, 0]}><sphereGeometry args={[0.05, 10, 8]} /><meshStandardMaterial color={SKIN} /></mesh>
            {/* eyes */}
            {[-0.075, 0.075].map((ex) => (
              <group key={ex} position={[ex, 0.02, 0.185]}>
                <mesh><sphereGeometry args={[0.031, 12, 10]} /><meshStandardMaterial color="#1b1b1f" roughness={0.3} /></mesh>
                <mesh position={[0.011, 0.012, 0.026]}><sphereGeometry args={[0.009, 8, 6]} /><meshBasicMaterial color="#ffffff" /></mesh>
              </group>
            ))}
            {/* blush + mouth */}
            {[-0.12, 0.12].map((bx) => (
              <mesh key={bx} position={[bx, -0.045, 0.17]}>
                <sphereGeometry args={[0.035, 10, 8]} />
                <meshStandardMaterial color="#ff8a9b" transparent opacity={0.55} />
              </mesh>
            ))}
            <RoundedBox args={[0.07, 0.016, 0.02]} radius={0.008} smoothness={2} position={[0, -0.07, 0.2]}>
              <meshStandardMaterial color="#8a3a3a" />
            </RoundedBox>
            {/* hair / hat */}
            {hairStyle === 'cap' ? (
              <>
                <mesh castShadow>
                  <sphereGeometry args={[0.226, 22, 14, 0, Math.PI * 2, 0, 1.2]} />
                  <meshStandardMaterial color={color} roughness={0.5} />
                </mesh>
                <RoundedBox args={[0.27, 0.03, 0.2]} radius={0.012} smoothness={2} position={[0, 0.1, 0.25]} rotation={[-0.12, 0, 0]} castShadow>
                  <meshStandardMaterial color={color} roughness={0.5} />
                </RoundedBox>
              </>
            ) : (
              <>
                <mesh position={[0, 0.02, -0.01]} castShadow>
                  <sphereGeometry args={[0.224, 22, 14, 0, Math.PI * 2, 0, 1.2]} />
                  <meshStandardMaterial color={HAIR} roughness={0.6} />
                </mesh>
                {hair === 2 && (
                  <mesh position={[0, 0.25, -0.12]} castShadow>
                    <sphereGeometry args={[0.1, 14, 10]} />
                    <meshStandardMaterial color={HAIR} roughness={0.6} />
                  </mesh>
                )}
              </>
            )}
          </group>
        </group>
      </group>
      {/* name tag and chat bubble */}
      <Html position={[0, 2.12, 0]} center>
        <div className="nametag"><i style={{ background: color }} />{name}</div>
      </Html>
      {bubble && (
        <Html position={[0, 2.5, 0]} center>
          <div key={bubble.t} className="bubble">{bubble.text}</div>
        </Html>
      )}
    </group>
  );
}
