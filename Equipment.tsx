import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import type { Mode } from './Avatar';

export type Kind = 'treadmill' | 'bench' | 'cable' | 'dumbbell';
export type Machine = { id: string; kind: Kind; label: string; x: number; z: number; ry: number };

export const MACHINES: Machine[] = [
  { id: 'tm1', kind: 'treadmill', label: '러닝머신 1', x: -7, z: -5, ry: 0 },
  { id: 'tm2', kind: 'treadmill', label: '러닝머신 2', x: -4, z: -5, ry: 0 },
  { id: 'bench', kind: 'bench', label: '벤치프레스', x: 0, z: -5, ry: Math.PI / 2 },
  { id: 'cable', kind: 'cable', label: '케이블 풀다운', x: 4, z: -5, ry: 0 },
  { id: 'dumb', kind: 'dumbbell', label: '덤벨 랙', x: -6, z: 1.5, ry: Math.PI / 2 },
];

export function modeFor(k: Kind): Mode {
  if (k === 'treadmill') return 'treadmill';
  if (k === 'bench') return 'bench';
  if (k === 'cable') return 'cable';
  return 'curl';
}

export function Box({ p, s, c }: { p: [number, number, number]; s: [number, number, number]; c: string }) {
  return (
    <mesh position={p}>
      <boxGeometry args={s} />
      <meshStandardMaterial color={c} roughness={0.6} metalness={0.2} />
    </mesh>
  );
}

function Treadmill({ active }: { active: boolean }) {
  const stripes = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const g = stripes.current;
    if (!g) return;
    const off = active ? (clock.elapsedTime * 3) % 0.4 : 0;
    g.children.forEach((c, i) => { c.position.z = ((i * 0.4 + off) % 2.0) - 1.0; });
  });
  return (
    <>
      <Box p={[0, 0.15, 0]} s={[1.0, 0.3, 2.6]} c="#2a2a2a" />
      <Box p={[0, 0.33, 0]} s={[0.8, 0.04, 2.0]} c="#111" />
      <group ref={stripes} position={[0, 0.36, 0]}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <mesh key={i}>
            <boxGeometry args={[0.8, 0.01, 0.05]} />
            <meshStandardMaterial color="#777" />
          </mesh>
        ))}
      </group>
      <Box p={[-0.5, 0.9, -1.1]} s={[0.08, 1.8, 0.08]} c="#555" />
      <Box p={[0.5, 0.9, -1.1]} s={[0.08, 1.8, 0.08]} c="#555" />
      <Box p={[0, 1.75, -1.1]} s={[1.2, 0.5, 0.1]} c="#222" />
      <mesh position={[0, 1.75, -1.04]}>
        <planeGeometry args={[0.8, 0.3]} />
        <meshStandardMaterial color={active ? '#2ecc71' : '#2c3e50'} emissive={active ? '#2ecc71' : '#000000'} emissiveIntensity={0.9} />
      </mesh>
    </>
  );
}

function Bench({ active }: { active: boolean }) {
  const bar = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!bar.current) return;
    bar.current.position.y = 1.25 + (active ? 0.55 * (0.5 + 0.5 * Math.sin(clock.elapsedTime * 2)) : 0);
  });
  return (
    <>
      <Box p={[0, 0.45, 0]} s={[1.6, 0.1, 0.6]} c="#2d2d2d" />
      <Box p={[-0.6, 0.2, 0.22]} s={[0.1, 0.4, 0.1]} c="#555" />
      <Box p={[0.6, 0.2, 0.22]} s={[0.1, 0.4, 0.1]} c="#555" />
      <Box p={[-0.6, 0.2, -0.22]} s={[0.1, 0.4, 0.1]} c="#555" />
      <Box p={[0.6, 0.2, -0.22]} s={[0.1, 0.4, 0.1]} c="#555" />
      <Box p={[-0.9, 0.95, 0]} s={[0.08, 1.9, 0.08]} c="#444" />
      <Box p={[0.9, 0.95, 0]} s={[0.08, 1.9, 0.08]} c="#444" />
      <group ref={bar} position={[0, 1.25, 0]}>
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.025, 0.025, 2.2, 12]} />
          <meshStandardMaterial color="#c8c8c8" metalness={0.8} roughness={0.3} />
        </mesh>
        {[-1.0, 1.0].map((x) => (
          <mesh key={x} position={[x, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.22, 0.22, 0.1, 16]} />
            <meshStandardMaterial color="#222" />
          </mesh>
        ))}
      </group>
    </>
  );
}

function Cable({ active }: { active: boolean }) {
  const stack = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!stack.current) return;
    stack.current.position.y = active ? 0.35 * (0.5 + 0.5 * Math.sin(clock.elapsedTime * 1.6)) : 0;
  });
  return (
    <>
      <Box p={[-0.6, 1.2, -0.5]} s={[0.08, 2.4, 0.08]} c="#444" />
      <Box p={[0.6, 1.2, -0.5]} s={[0.08, 2.4, 0.08]} c="#444" />
      <Box p={[0, 2.4, -0.5]} s={[1.3, 0.08, 0.08]} c="#444" />
      <Box p={[-0.3, 0.12, -0.5]} s={[0.6, 0.24, 0.8]} c="#222" />
      <group ref={stack}>
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <Box key={i} p={[-0.3, 0.4 + i * 0.1, -0.5]} s={[0.4, 0.09, 0.3]} c={i === 7 ? '#e74c3c' : '#2a2a2a'} />
        ))}
        <Box p={[0, 1.5, -0.5]} s={[0.5, 0.05, 0.05]} c="#999" />
      </group>
    </>
  );
}

function DumbbellRack({ active }: { active: boolean }) {
  const shelves = [0.5, 1.0, 1.5];
  const xs = [-0.6, -0.3, 0, 0.3, 0.6];
  return (
    <>
      {shelves.map((y) => (<Box key={y} p={[0, y, 0]} s={[1.8, 0.06, 0.5]} c="#3a3a3a" />))}
      <Box p={[-0.9, 0.9, 0]} s={[0.06, 1.8, 0.5]} c="#3a3a3a" />
      <Box p={[0.9, 0.9, 0]} s={[0.06, 1.8, 0.5]} c="#3a3a3a" />
      {shelves.map((y) => xs.map((x) => (
        <group key={y + '_' + x} position={[x, y + 0.1, 0.05]}>
          <Box p={[0, 0, 0]} s={[0.22, 0.04, 0.04]} c="#999" />
          <Box p={[-0.11, 0, 0]} s={[0.06, 0.12, 0.12]} c="#222" />
          <Box p={[0.11, 0, 0]} s={[0.06, 0.12, 0.12]} c="#222" />
        </group>
      )))}
      <Box p={[0, 1.95, 0.25]} s={[1.8, 0.05, 0.05]} c={active ? '#2ecc71' : '#444'} />
    </>
  );
}

export function Equipment({ m, active }: { m: Machine; active: boolean }) {
  return (
    <group position={[m.x, 0, m.z]} rotation={[0, m.ry, 0]}>
      {m.kind === 'treadmill' && <Treadmill active={active} />}
      {m.kind === 'bench' && <Bench active={active} />}
      {m.kind === 'cable' && <Cable active={active} />}
      {m.kind === 'dumbbell' && <DumbbellRack active={active} />}
      <Html position={[0, 2.4, 0]} center>
        <div className={active ? 'tag busy' : 'tag'}>{m.label}{active ? ' · 사용 중' : ''}</div>
      </Html>
    </group>
  );
}
