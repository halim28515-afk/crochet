# Stitch Studio

React · TypeScript · Canvas · IndexedDB

1. src/source.ts 에서 이미지와 글자 레이어를 합성하고 게이지에 맞춰 Grid로 변환한다.
2. src/Board.tsx 에서 위에서 아래로 저장한 Grid를 편집한다. 화면의 1단은 맨 아래다.
3. src/engine.ts 에서 단별 작업 방향에 따라 공유 기둥과 이전 단의 사슬 공간을 계산한다.
4. Progress는 현재 명령과 완료 기록을 분리한다. 위치 이동은 완료 기록을 변경하지 않는다.
5. src/main.tsx 에서 편집, 설명서, 집중 모드가 동일한 프로젝트를 구독한다.
6. src/export.ts 에서 파일과 인쇄용 페이지를 생성한다.

npm ci
npm run dev

현재 구현 · 모눈 좌표, 단별 명령, 진행 기록 및 편집 후 기록 대조
현재 구현 · 이미지와 글자 합성, 7가지 변환 모드, 48 × 48 장미 샘플
