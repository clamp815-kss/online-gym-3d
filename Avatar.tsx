import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';

export type Mode = 'idle' | 'walk' | 'treadmill' | 'bench' | 'cable' | 'curl';

type Props = { x: number; z: number; ry: number; mode: Mode; name: string; color: string; local?: boolean };

export function Avatar({ x, z, ry, mode, name, color }: Props) {
  const root = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const legL = useRef<THREE.Group>(null);
  const legR = useRef<THREE.Group>(null);
  const bodyY = useRef(0);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (root.current) {
      root.current.position.set(x, bodyY.current, z);
      root.current.rotation.y = ry;
    }
    const swing = mode === 'walk' || mode === 'treadmill' ? Math.sin(t * 8) * 0.6 : 0;
    if (legL.current) legL.current.rotation.x = swing;
    if (legR.current) legR.current.rotation.x = -swing;
    let al = 0, ar = 0;
    if (mode === 'walk') { al = -swing; ar = swing; }
    if (mode === 'treadmill') { al = -swing; ar = swing; }
    if (mode === 'bench') { al = -Math.PI / 2; ar = -Math.PI / 2; }
    if (mode === 'cable') { al = -Math.PI * 0.9 + Math.sin(t * 1.6) * 0.3; ar = al; }
    if (mode === 'curl') { al = -0.4 - 1.2 * Math.abs(Math.sin(t * 2)); ar = al; }
    if (armL.current) armL.current.rotation.x = al;
    if (armR.current) armR.current.rotation.x = ar;
    bodyY.current = mode === 'bench' ? 0.5 : 0;
  });

  const skin = '#f2c6a0';
  return (
    <group ref={root}>
      <mesh position={[0, 0.95, 0]} castShadow>
        <boxGeometry args={[0.5, 0.7, 0.3]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <mesh position={[0, 1.5, 0]} castShadow>
        <sphereGeometry args={[0.22, 16, 12]} />
        <meshStandardMaterial color={skin} />
      </mesh>
      <group position={[-0.34, 1.25, 0]} ref={armL}>
        <mesh position={[0, -0.3, 0]}><boxGeometry args={[0.16, 0.6, 0.16]} /><meshStandardMaterial color={color} /></mesh>
      </group>
      <group position={[0.34, 1.25, 0]} ref={armR}>
        <mesh position={[0, -0.3, 0]}><boxGeometry args={[0.16, 0.6, 0.16]} /><meshStandardMaterial color={color} /></mesh>
      </group>
      <group position={[-0.14, 0.6, 0]} ref={legL}>
        <mesh position={[0, -0.3, 0]}><boxGeometry args={[0.2, 0.6, 0.2]} /><meshStandardMaterial color="#334" /></mesh>
      </group>
      <group position={[0.14, 0.6, 0]} ref={legR}>
        <mesh position={[0, -0.3, 0]}><boxGeometry args={[0.2, 0.6, 0.2]} /><meshStandardMaterial color="#334" /></mesh>
      </group>
      <Html position={[0, 2.0, 0]} center>
        <div className="tag name">{name}</div>
      </Html>
    </group>
  );
}
