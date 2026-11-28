import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { Avatar, type Mode, type Bubble, type Pose } from './Avatar';
import { Box, Equipment, MACHINES, modeFor } from './Equipment';
import { connect, online, type ChatMsg, type PlayerState } from './net';
import { Joystick } from './Joystick';

const COLORS = ['#e74c3c', '#3498db', '#2ecc71', '#f1c40f', '#9b59b6', '#e67e22', '#1abc9c', '#ecf0f1'];
const HAIRS = [
  { id: 0, label: '단발' },
  { id: 1, label: '캡모자' },
  { id: 2, label: '포니테일' },
];
const uid = () => Math.random().toString(36).slice(2, 10);

const isTouchDevice = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0);

function Gym() {
  return (
    <>
      <color attach="background" args={['#101216']} />
      <fog attach="fog" args={['#101216', 20, 46]} />
      <hemisphereLight args={['#dfe8ff', '#1a1410', 0.55]} />
      <directionalLight
        position={[6, 12, 5]}
        intensity={0.9}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-14}
        shadow-camera-right={14}
        shadow-camera-top={14}
        shadow-camera-bottom={-14}
        shadow-bias={-0.0005}
      />
      {[-6, 0, 6].map((x) => (
        <pointLight key={x} position={[x, 4.5, 0]} intensity={0.6} color="#ffe3bf" distance={14} />
      ))}
      {/* floor: rubber tiles with a subtle centre stripe */}
      <Box p={[0, -0.05, 0]} s={[24, 0.1, 18]} c="#262a33" />
      <Box p={[0, 0.002, 0]} s={[8, 0.01, 0.12]} c="#e67e22" />
      <Box p={[0, 0.002, 0]} s={[0.12, 0.01, 18]} c="#2c3e50" />
      <Box p={[0, 2.5, -9]} s={[24, 5, 0.2]} c="#303543" />
      <Box p={[-12, 2.5, 0]} s={[0.2, 5, 18]} c="#303543" />
      <Box p={[12, 2.5, 0]} s={[0.2, 5, 18]} c="#303543" />
      <Box p={[0, 5, 0]} s={[24, 0.2, 18]} c="#181b22" />
      {/* mirror wall */}
      <mesh position={[0, 2, -8.88]}>
        <planeGeometry args={[18, 3.5]} />
        <meshStandardMaterial color="#a8d8ff" metalness={0.95} roughness={0.04} emissive="#1d3a52" emissiveIntensity={0.25} />
      </mesh>
      <Box p={[-6, 0.9, 8.9]} s={[1, 0.06, 0.3]} c="#e74c3c" />
      {/* neon brand strip */}
      <Box p={[0, 4.2, -8.85]} s={[10, 0.06, 0.05]} c="#ff7a3d" />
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
  const [hair, setHair] = useState(0);
  const [touch, setTouch] = useState<boolean>(() => isTouchDevice());
  const [status, setStatus] = useState('offline');
  const [players, setPlayers] = useState<Record<string, PlayerState>>({});
  const [chat, setChat] = useState<ChatMsg[]>([]);
  const [bubbles, setBubbles] = useState<Record<string, Bubble>>({});
  const [text, setText] = useState('');
  const [chatOpen, setChatOpen] = useState(false);
  const [usingId, setUsingId] = useState<string | null>(null);
  const [nearId, setNearId] = useState<string | null>(null);
  const me = useMemo(() => ({ id: uid() }), []);
  const netRef = useRef<ReturnType<typeof connect> | null>(null);
  const live = useRef<Live>({ x: 0, z: 6, ry: Math.PI, mode: 'idle', using: null });
  const pose = useRef<Pose>({ x: 0, z: 6, ry: Math.PI, mode: 'idle' });
  const keys = useRef<Record<string, boolean>>({});
  const joy = useRef({ x: 0, y: 0 });
  const yaw = useRef(0);
  const [, force] = useState(0);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (chatOpen) return;
      const k = e.key.toLowerCase();
      keys.current[k] = true;
      if (k === 'e' && joined && !e.repeat) toggleUse();
      if (k === 'enter' && joined) setChatOpen(true);
    };
    const up = (e: KeyboardEvent) => { keys.current[e.key.toLowerCase()] = false; };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  });

  // expire chat bubbles after 5s
  useEffect(() => {
    const iv = window.setInterval(() => {
      const now = Date.now();
      setBubbles((b) => {
        const next: Record<string, Bubble> = {};
        let changed = false;
        for (const [k, v] of Object.entries(b)) {
          if (now - v.t < 5000) next[k] = v; else changed = true;
        }
        return changed ? next : b;
      });
    }, 500);
    return () => window.clearInterval(iv);
  }, []);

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
    const net = connect({ id: me.id, name: name.trim(), color, hair }, {
      onPlayers: (p) => setPlayers(p),
      onChat: (m) => {
        setChat((c) => [...c.slice(-49), m]);
        if (m.from) setBubbles((b) => ({ ...b, [m.from!]: { text: m.text, t: Date.now() } }));
      },
      onStatus: (s) => setStatus(s),
    });
    netRef.current = net;
  }
  useEffect(() => () => netRef.current?.close(), []);

  function sendChat() {
    const t = text.trim();
    if (!t || !netRef.current) { setChatOpen(false); return; }
    const m: ChatMsg = { id: uid(), name: name.trim(), text: t, t: Date.now(), from: me.id };
    netRef.current.chat(m);
    setChat((c) => [...c.slice(-49), m]);
    setBubbles((b) => ({ ...b, [me.id]: { text: t, t: Date.now() } }));
    setText('');
    setChatOpen(false);
  }

  if (!joined) {
    return <Entry
      name={name} setName={setName} color={color} setColor={setColor}
      hair={hair} setHair={setHair} touch={touch} setTouch={setTouch} onJoin={join} />;
  }

  const near = nearId ? MACHINES.find((m) => m.id === nearId) : null;
  const busy = usingId !== null;

  return (
    <div className={'app' + (touch ? ' touch' : '')}>
      <Canvas
        shadows={touch ? 'basic' : true}
        dpr={touch ? [1, 1.5] : [1, 2]}
        camera={{ position: [0, 4, 14], fov: 50 }}
        gl={{ antialias: !touch, powerPreference: 'high-performance' }}
      >
        <Gym />
        <Rig yaw={yaw} pose={pose} />
        <Player live={live} pose={pose} keys={keys} joy={joy} yaw={yaw} touch={touch} net={netRef} onNear={setNearId} nearest={nearest} />
        <LocalAvatar pose={pose} name={name} color={color} hair={hair} bubble={bubbles[me.id] ?? null} />
        {Object.values(players).map((p) => (
          <Avatar key={p.id} x={p.x} z={p.z} ry={p.ry} mode={p.mode as Mode} name={p.name} color={p.color} hair={p.hair ?? 0} bubble={bubbles[p.id] ?? null} />
        ))}
      </Canvas>

      {/* drag anywhere on the screen to look around (touch and mouse) */}
      <LookPad yaw={yaw} />

      <div className="hud top">
        <div className="brand">3D 온라인 헬스장</div>
        <div className="pills">
          <span className={'pill ' + (online ? status : 'offline')}>
            {online ? ({ connected: '연결됨', error: '연결 오류', offline: '오프라인' } as Record<string, string>)[status] ?? '연결 중' : '오프라인 모드'}
          </span>
          <span className="pill">👥 {Object.keys(players).length + 1}명</span>
          <button className="pill btn" onClick={() => setTouch((t) => !t)}>{touch ? '🎮 터치 끄기' : '📱 터치 켜기'}</button>
        </div>
      </div>

      {touch && <Joystick onMove={(x, y) => { joy.current = { x, y }; }} />}

      {near && (
        <div className="prompt">
          <span>{near.label}</span>
          <b>{busy && usingId === near.id ? '정지 (E)' : '사용 (E)'}</b>
        </div>
      )}

      {touch && (
        <div className="actions">
          <button className="chatbtn" onClick={() => setChatOpen(true)} aria-label="채팅">💬</button>
          <button
            className={'useBtn' + (near ? ' on' : '') + (busy ? ' busy' : '')}
            disabled={!near && !busy}
            onPointerDown={(e) => { e.preventDefault(); toggleUse(); }}
          >
            {busy ? '정지' : 'E'}
            <small>{busy ? '' : '사용'}</small>
          </button>
        </div>
      )}
      {!touch && <button className="chatbtn desk" onClick={() => setChatOpen(true)}>💬 채팅 (Enter)</button>}

      <div className={'chat' + (chatOpen ? ' open' : '')}>
        <div className="log">
          {chat.slice(-30).map((m) => (<div key={m.id}><b>{m.name}</b> {m.text}</div>))}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); sendChat(); }}>
          <input
            value={text}
            placeholder="메시지 입력 후 Enter"
            maxLength={120}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') setChatOpen(false); }}
            onKeyUp={(e) => e.stopPropagation()}
          />
          <button type="submit">전송</button>
        </form>
      </div>
      {!touch && <div className="desk-hint">WASD/방향키 이동 · 드래그 시점 · E 사용/정지 · Enter 채팅</div>}
    </div>
  );
}

function Entry(p: {
  name: string; setName: (v: string) => void; color: string; setColor: (v: string) => void;
  hair: number; setHair: (v: number) => void; touch: boolean; setTouch: (v: boolean) => void; onJoin: () => void;
}) {
  return (
    <div className="entry">
      <div className="entry-card">
        <div className="logo">🏋️</div>
        <h1>3D 온라인 헬스장</h1>
        <p className="sub">친구들과 함께 운동해요</p>
        <div className="preview">
          <Canvas dpr={[1, 1.5]} camera={{ position: [0, 1.5, 4.2], fov: 35 }} gl={{ antialias: true }}>
            <hemisphereLight args={['#dfe8ff', '#1a1410', 0.9]} />
            <directionalLight position={[3, 5, 4]} intensity={1.1} />
            <Turntable>
              <Avatar name="" color={p.color} hair={p.hair} mode="idle" x={0} z={0} ry={0} />
            </Turntable>
          </Canvas>
        </div>
        <label className="field">닉네임
          <input placeholder="닉네임 (최대 12자)" value={p.name} maxLength={12} onChange={(e) => p.setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') p.onJoin(); }} />
        </label>
        <div className="field">옷 색상
          <div className="swatches">
            {COLORS.map((c) => (
              <button key={c} className={c === p.color ? 'sel' : ''} style={{ background: c }} onClick={() => p.setColor(c)} aria-label={c} />
            ))}
          </div>
        </div>
        <div className="field">헤어 / 모자
          <div className="chips">
            {HAIRS.map((h) => (
              <button key={h.id} className={h.id === p.hair ? 'sel' : ''} onClick={() => p.setHair(h.id)}>{h.label}</button>
            ))}
          </div>
        </div>
        <label className="toggle">
          <input type="checkbox" checked={p.touch} onChange={(e) => p.setTouch(e.target.checked)} />
          <span>터치 조작 (모바일 화면 · 조이스틱)</span>
        </label>
        <button className="enter" onClick={p.onJoin} disabled={!p.name.trim()}>입장하기</button>
        <p className="hint">{p.touch ? '왼쪽 아래 조이스틱으로 이동 · 화면 드래그로 시점 · E 버튼으로 기구 사용' : 'WASD/방향키 이동 · 드래그 시점 · E 사용/정지 · Enter 채팅'}</p>
      </div>
    </div>
  );
}

function Turntable({ children }: { children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null);
  useFrame((_, dt) => { if (g.current) g.current.rotation.y += dt * 0.6; });
  return <group ref={g}>{children}</group>;
}

// Camera follows the local player and orbits with the look yaw.
function Rig({ yaw, pose }: { yaw: React.MutableRefObject<number>; pose: React.MutableRefObject<Pose> }) {
  const { camera } = useThree();
  const want = useMemo(() => new THREE.Vector3(), []);
  const look = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, dt) => {
    const d = 9.5, h = 4.2;
    const p = pose.current;
    want.set(p.x + Math.sin(yaw.current) * d, h, p.z + Math.cos(yaw.current) * d);
    camera.position.lerp(want, 1 - Math.exp(-dt * 6));
    look.set(p.x, 1.2, p.z);
    camera.lookAt(look);
  });
  return null;
}

function LocalAvatar({ pose, name, color, hair, bubble }: { pose: React.MutableRefObject<Pose>; name: string; color: string; hair: number; bubble: Bubble | null }) {
  return <Avatar name={name} color={color} hair={hair} target={pose} bubble={bubble} />;
}

function Player({ live, pose, keys, joy, yaw, touch, net, onNear, nearest }: any) {
  const last = useRef(0);
  useFrame((_, dt) => {
    const L = live.current;
    const k = keys.current;
    const onMachine = L.using !== null;
    if (!onMachine) {
      // desktop keys + joystick, expressed in camera space
      let ix = 0, iz = 0;
      if (k['w'] || k['arrowup']) iz -= 1;
      if (k['s'] || k['arrowdown']) iz += 1;
      if (k['a'] || k['arrowleft']) ix -= 1;
      if (k['d'] || k['arrowright']) ix += 1;
      ix += joy.current.x;
      iz += joy.current.y;
      const mag = Math.min(1, Math.hypot(ix, iz));
      if (mag > 0.08) {
        const len = Math.hypot(ix, iz) || 1;
        const nx = ix / len, nz = iz / len;
        // rotate by camera yaw so "up" points away from the camera
        const c = Math.cos(yaw.current), s = Math.sin(yaw.current);
        const wx = nx * c + nz * s;
        const wz = -nx * s + nz * c;
        const sp = 3.4 * mag * dt;
        L.x = THREE.MathUtils.clamp(L.x + wx * sp, -11, 11);
        L.z = THREE.MathUtils.clamp(L.z + wz * sp, -8, 8);
        L.ry = Math.atan2(wx, wz);
        L.mode = 'walk';
      } else if (L.mode === 'walk') {
        L.mode = 'idle';
      }
    }
    pose.current.x = L.x;
    pose.current.z = L.z;
    pose.current.ry = L.ry;
    pose.current.mode = L.mode;
    const near = nearest();
    onNear(near ? near.id : null);
    last.current += dt;
    if (last.current > 0.1 && net.current) {
      last.current = 0;
      net.current.send({ x: L.x, z: L.z, ry: L.ry, mode: L.mode, using: L.using });
    }
  });
  return null;
}

// Drag on empty screen to rotate the camera; works with touch and mouse.
function LookPad({ yaw }: { yaw: React.MutableRefObject<number> }) {
  const drag = useRef<{ id: number; x: number } | null>(null);
  return (
    <div
      className="lookpad"
      onPointerDown={(e) => {
        drag.current = { id: e.pointerId, x: e.clientX };
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || d.id !== e.pointerId) return;
        yaw.current -= (e.clientX - d.x) * 0.008;
        d.x = e.clientX;
      }}
      onPointerUp={() => { drag.current = null; }}
      onPointerCancel={() => { drag.current = null; }}
    />
  );
}
