# online-gym-3d

Three.js + React Three Fiber 온라인 3D 헬스장. 실시간 동기화는 Supabase Realtime(broadcast + presence)을 사용합니다.

## 실행
npm install
cp .env.example .env.local   # VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY 입력
npm run dev

키가 없으면 오프라인 모드(혼자 걷기·기구 사용만 가능)로 동작합니다.

## 조작
- WASD / 방향키: 이동
- E: 가까운 기구에서 사용 시작/정지
- 하단 입력창: 채팅

## 배포
Vercel에 이 repo를 import하고 환경변수 VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY를 설정하세요. 비밀키는 저장소에 넣지 않습니다.
