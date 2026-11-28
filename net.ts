import { createClient } from '@supabase/supabase-js';

export type PlayerState = {
  id: string;
  name: string;
  color: string;
  hair: number;
  x: number;
  z: number;
  ry: number;
  mode: string;
  using: string | null;
  t: number;
};
export type StateOut = { x: number; z: number; ry: number; mode: string; using: string | null };
export type ChatMsg = { id: string; name: string; text: string; t: number; from?: string };
type Handlers = {
  onPlayers: (p: Record<string, PlayerState>) => void;
  onChat: (m: ChatMsg) => void;
  onStatus: (s: string) => void;
};
type Me = { id: string; name: string; color: string; hair: number };

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
export const online = Boolean(url && anonKey);

export function connect(me: Me, h: Handlers) {
  if (!url || !anonKey) {
    h.onStatus('offline');
    return { send: (_s: StateOut) => {}, chat: (_m: ChatMsg) => {}, close: () => {} };
  }
  const sb = createClient(url, anonKey);
  const players: Record<string, PlayerState> = {};
  const ch = sb.channel('online-gym-room', { config: { broadcast: { self: false }, presence: { key: me.id } } });
  ch.on('broadcast', { event: 'state' }, ({ payload }: any) => {
    const p = payload as PlayerState;
    if (p.id === me.id) return;
    players[p.id] = { ...p, t: Date.now() };
    h.onPlayers({ ...players });
  })
    .on('broadcast', { event: 'chat' }, ({ payload }: any) => h.onChat(payload as ChatMsg))
    .on('presence', { event: 'leave' }, ({ key: k }: any) => {
      delete players[k];
      h.onPlayers({ ...players });
    })
    .subscribe(async (st: string) => {
      if (st === 'SUBSCRIBED') {
        await ch.track({ name: me.name });
        h.onStatus('connected');
      } else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') {
        h.onStatus('error');
      }
    });
  const prune = window.setInterval(() => {
    const now = Date.now();
    let changed = false;
    for (const k of Object.keys(players)) {
      if (now - players[k].t > 6000) { delete players[k]; changed = true; }
    }
    if (changed) h.onPlayers({ ...players });
  }, 1000);
  return {
    send: (s: StateOut) => {
      ch.send({
        type: 'broadcast',
        event: 'state',
        payload: { ...s, id: me.id, name: me.name, color: me.color, hair: me.hair, t: Date.now() },
      });
    },
    chat: (m: ChatMsg) => {
      ch.send({ type: 'broadcast', event: 'chat', payload: m });
    },
    close: () => {
      window.clearInterval(prune);
      sb.removeChannel(ch);
    },
  };
}
