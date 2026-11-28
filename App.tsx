import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { Avatar, type Mode } from './Avatar';
import { Box, Equipment, MACHINES, modeFor } from './Equipment';
import { connect, online, type ChatMsg, type PlayerState } from './net';

const COLORS = ['#e74c3c', '#3498db', '#2ecc71', '#f1c40f', '#9b59b6', '#e67e22'];
const uid = () => Math.random().toString(36).slice(2, 10);

function Gym() {
  return (
    <>
      <color attach="background" args={['#15171c']} />
      <ambientLight intensity={0.6} />
      <directionalLight position={[6, 12, 4]} intensity={0.9} castShadow />
      {[-6, 0, 6].map((x) => (
        <pointLight key={x} position={[x, 4.5, 0]} intensity={0.5} color="#fff4e0" />
      ))}
      <Box p={[0, -0.05, 0]} s={[24, 0.1, 18]} c="#2b2e36" />
      <Box p={[0, 2.5, -9]} s={[24, 5, 0.2]} c="#3c4150" />
      <Box p={[-12, 2.5, 0]} s={[0.2, 5, 18]} c="#3c4150" />
      <Box p={[12, 2.5, 0]} s={[0.2, 5, 18]} c="#3c4150" />
      <Box p={[0, 5, 0]} s={[24, 0.2, 18]} c="#20232b" />
      <mesh position={[0, 2, -8.88]}>
        <planeGeometry args={[18, 3.5]} />
        <meshStandardMaterial color="#9fd6ff" metalness={0.9} roughness={0.05} />
      </mesh>
      <Box p={[-6, 0.9, 8.9]} s={[1, 0.06, 0.3]} c="#e74c3c" />
      {MACHINES.map((m) => (
        <Equipment key={m.id} m={m} active={false} />
      ))}
      <Box p={[8, 0.6, 3]} s={[2.5, 1.2, 1.5]} c="#7f8c8d" />
      <Box p={[-2, 0.3, 4]} s={[2, 0.6, 0.6]} c="#16a085" />
    </>
  );
}

type Live = { x: number; z: number; ry: number; mode: Mode; using: string | null };

export default function App() {
  const [joined, setJoined] = useState(false);
  const [name, setName] = useState('');
  const [color, setColor] = useState(COLORS[0]);
  const [status, setStatus] = useState('offline');
  const [players, setPlayers] = useState<Record<string, PlayerState>>({});
  const [chat, setChat] = useState<ChatMsg[]>([]);
  const [text, setText] = useState('');
  const [usingId, setUsingId] = useState<string | null>(null);
  const [nearId, setNearId] = useState<string | null>(null);
  const me = useMemo(() => ({ id: uid(), name: 'me', color: COLORS[0] }), []);
  const netRef = useRef<ReturnType<typeof connect> | null>(null);
  const live = useRef<Live>({ x: 0, z: 6, ry: Math.PI, mode: 'idle', using: null });
  const keys = useRef<Record<string, boolean>>({});
  const [, force] = useState(0);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      keys.current[e.key.toLowerCase()] = true;
      if (e.key.toLowerCase() === 'e' && joined) toggleUse();
    };
    const up = (e: KeyboardEvent) => { keys.current[e.key.toLowerCase()] = false; };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  });

  function toggleUse() {
    const near = nearest();
    if (!near) return;
    const L = live.current;
    if (L.using === near.id) { L.using = null; L.mode = 'idle'; setUsingId(null); }
    else { L.using = near.id; L.mode = modeFor(near.kind); setUsingId(near.id); }
  }
  function nearest() {
    let best: (typeof MACHINES)[number] | null = null;
    let bd = 2.2;
    for (const m of MACHINES) {
      const d = Math.hypot(live.current.x - m.x, live.current.z - m.z);
      if (d < bd) { bd = d; best = m; }
    }
    return best;
  }

  function join() {
    if (!name.trim()) return;
    setJoined(true);
    const net = connect({ id: me.id, name: name.trim(), color }, {
      onPlayers: (p) => setPlayers(p),
      onChat: (m) => setChat((c) => [...c.slice(-49), m]),
      onStatus: (s) => setStatus(s),
    });
    netRef.current = net;
  }
  useEffect(() => () => netRef.current?.close(), []);

  function sendChat() {
    const t = text.trim();
    if (!t || !netRef.current) return;
    const m: ChatMsg = { id: uid(), name: name.trim(), text: t, t: Date.now() };
    netRef.current.chat(m);
    setChat((c) => [...c.slice(-49), m]);
    setText('');
  }

  if (!joined) {
    return (
      <div className="join">
        <h1>온라인 3D 헬스장</h1>
        <input placeholder="닉네임" value={name} maxLength={12} onChange={(e) => setName(e.target.value)} />
        <div className="colors">
          {COLORS.map((c) => (
            <button key={c} className={c === color ? 'sel' : ''} style={{ background: c }} onClick={() => setColor(c)} />
          ))}
        </div>
        <button onClick={join} disabled={!name.trim()}>입장</button>
        <p className="hint">WASD/방향키 이동 · E 기구 사용/정지 · 아래 입력창에서 채팅</p>
      </div>
    );
  }

  return (
    <div className="app">
      <Canvas shadows camera={{ position: [0, 4, 14], fov: 55 }}>
        <Gym />
        <Player live={live} keys={keys} name={name} color={color} net={netRef} onNear={setNearId} nearest={nearest} />
        {Object.values(players).map((p) => (
          <Avatar key={p.id} x={p.x} z={p.z} ry={p.ry} mode={p.mode as Mode} name={p.name} color={p.color} />
        ))}
        <Net net={netRef} />
      </Canvas>
      <div className="hud">
        <div>상태: {online ? status : '오프라인(Supabase 키 없음)'} · 접속 {Object.keys(players).length + 1}명</div>
        {nearId && <div>[E] {MACHINES.find((m) => m.id === nearId)?.label} {usingId === nearId ? '정지' : '사용'}</div>}
      </div>
      <div className="chat">
        <div className="log">
          {chat.map((m) => (<div key={m.id}><b>{m.name}</b>: {m.text}</div>))}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); sendChat(); }}>
          <input value={text} placeholder="채팅 입력 후 Enter" onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.stopPropagation()} />
        </form>
      </div>
    </div>
  );
}

function Net({ net }: { net: React.MutableRefObject<ReturnType<typeof connect> | null> }) {
  return null;
}

function Player({ live, keys, name, color, net, onNear, nearest }: any) {
  const ref = useRef<THREE.Group>(null);
  const [, setTick] = useState(0);
  const last = useRef(0);
  useFrame((_, dt) => {
    const L = live.current;
    const k = keys.current;
    const onTreadOrBench = L.using !== null;
    if (!onTreadOrBench) {
      let dx = 0, dz = 0;
      if (k['w'] || k['arrowup']) dz -= 1;
      if (k['s'] || k['arrowdown']) dz += 1;
      if (k['a'] || k['arrowleft']) dx -= 1;
      if (k['d'] || k['arrowright']) dx += 1;
      if (dx || dz) {
        const len = Math.hypot(dx, dz);
        const sp = 3.2 * dt;
        L.x = THREE.MathUtils.clamp(L.x + (dx / len) * sp, -11, 11);
        L.z = THREE.MathUtils.clamp(L.z + (dz / len) * sp, -8, 8);
        L.ry = Math.atan2(dx, dz);
        L.mode = 'walk';
      } else if (L.mode === 'walk') {
        L.mode = 'idle';
      }
    }
    const near = nearest();
    onNear(near ? near.id : null);
    last.current += dt;
    if (last.current > 0.1 && net.current) {
      last.current = 0;
      net.current.send({ x: L.x, z: L.z, ry: L.ry, mode: L.mode, using: L.using });
    }
    setTick((t: number) => (t + 1) % 1000000);
  });
  return (
    <group ref={ref}>
      <Avatar x={live.current.x} z={live.current.z} ry={live.current.ry} mode={live.current.mode} name={name} color={color} local />
    </group>
  );
}
