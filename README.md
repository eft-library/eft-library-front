# 타르코프 도서관 · Frontend

[타르코프 도서관](https://eftlibrary.com)의 웹 Frontend입니다. **Next.js App Router와 React, TypeScript**를 사용해 게임 정보와 사용자 화면을 제공하며, FastAPI API 및 WebSocket과 연동합니다.

한국어·영어·일본어를 지원하며, 모바일과 데스크톱에서 같은 컴포넌트를 반응형으로 사용합니다. 라이트·다크 모드를 함께 지원합니다.

## 전체 서비스에서 맡은 역할

<img width="1344" height="1178" alt="261029_detail_arch" src="https://github.com/user-attachments/assets/b995e80f-8827-49a1-9d35-13d3db581014" />

게임 데이터 수집과 정기 갱신은 Airflow가, 데이터 조회·저장과 실시간 이벤트 처리는 FastAPI가 담당합니다.
이 저장소는 화면 렌더링, Google 로그인, 사용자 상호작용, 지도 및 실시간 상태 표시를 맡습니다. PostgreSQL이나 Redis에 직접 접속하지 않습니다.

## 제공하는 기능

| 영역             | 기능                                                                               | 주요 코드                                                                                                                              |
| ---------------- | ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| 게임 정보        | 아이템·퀘스트·지도·보스·은신처·스토리·이벤트 조회                                  | `features/item`, `features/quest`, `features/map`, `features/boss`, `features/hideout`, `features/story`, `features/information-board` |
| 시세·랭킹        | PVP·PVE·시즌 PVP 가격, 가격 이력, 상인 가격, 시즌 선택과 가치 랭킹                 | `features/price`, `features/rank`                                                                                                      |
| 진행 관리        | 퀘스트 로드맵과 사용자 진행 상태                                                   | `features/roadmap`                                                                                                                     |
| 라이브 맵        | 층·마커·목표 위치 표시, 내 위치 찾기, 지도 자동 전환, 레이드 타이머, BTR 예상 경로 | `features/live-map`                                                                                                                    |
| 파티·채팅        | 파티 모집·초대, 위치·마커 공유, 접속자·채팅, 초대 수신 설정과 관리자 제재          | `features/live-map/party`, `features/live-map/chat`                                                                                    |
| 커뮤니티·내 정보 | 게시글·댓글·반응, 프로필·북마크·알림 등 사용자 화면                                | `features/community`, `features/mypage`                                                                                                |
| 콘텐츠·운영      | 배틀패스, KORD·BREACH, 공지·패치노트·와이프, 배포 안내                             | `features/battle-pass`, `features/kord-breach`, `features/deployment-notice` 등                                                        |

내 위치 찾기 프로그램 자체는 별도 프로젝트입니다. 이 저장소는 백엔드가 전달한 위치와 레이드 상태를 받아 웹 지도에 반영합니다.

## 개발 환경과 실행

**Node.js 24와 pnpm**을 사용합니다.

```bash
nvm use 24
pnpm install --frozen-lockfile
```

개발 및 배포 환경의 연결과 인증 설정은 별도로 관리합니다.

```bash
pnpm dev
```

개발 서버는 `http://localhost:4000`에서 실행됩니다. 공개 데이터 조회에는 FastAPI 또는 생성된 JSON이 필요하고, 로그인·파티·채팅·내 위치 찾기를 확인하려면 관련 백엔드 서비스도 준비해야 합니다.

## 검증

```bash
pnpm exec tsc --noEmit
pnpm lint
pnpm build
```

페이지는 [app](app), 기능별 코드는 [features](features), 공통 UI는 [components](components)에서 확인할 수 있습니다.

[개발 기록 · Velog](https://velog.io/@poeynus/series/%ED%94%84%EB%A1%A0%ED%8A%B8%EC%97%94%EB%93%9C-%EA%B0%9C%EB%B0%9C)
