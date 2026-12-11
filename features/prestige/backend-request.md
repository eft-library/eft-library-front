# 프레스티지 V3 백엔드 반영 요청

2026-12-11 운영 `GET /api/prestige/v3/all` 확인 기준입니다. 스토리 챕터, Ticket from Tarkov, New Beginning·Collector, PVE TarCoin은 응답값을 사용합니다.

## 남은 스키마 및 응답 변경

| 필드 | 저장 및 응답 요구사항 |
| --- | --- |
| `game_mode` | 기존 `prestige_levels.game_mode`를 응답에 포함합니다. 값은 `pvp` 또는 `pve`입니다. |
| `achievement_en`, `achievement_ko`, `achievement_ja` | `prestige_levels`에 언어별 업적명 열을 추가하고 응답 최상위 레벨 객체에 포함합니다. 값은 데이터 담당자가 입력합니다. |
| `extra_daily_tasks`, `extra_weekly_tasks` | `prestige_levels`에 정수 열을 추가하고 응답 최상위 레벨 객체에 포함합니다. 두 모드의 2레벨은 각각 1, 보너스가 없는 레벨은 0으로 반환합니다. |

운영에서 각 모드 6개 레벨, 업적명, 2레벨의 일일·주간 보너스를 확인한 뒤 프론트의 `pending-api-data.ts` 및 작전 과제 임시값을 제거할 수 있습니다.

## 보상 분류명 정비

`customizations.customization_type_name_{locale}`은 이미 응답에 포함됩니다. 데브 수집이 아래 값을 덮어쓰지 않도록 원본 수집 매핑도 함께 확인해 주세요.

| 유형 | 한국어 | English | 日本語 |
| --- | --- | --- | --- |
| Body | 상의 | Top | トップス |
| Head | 캐릭터 외형 | Character appearance | キャラクターの見た目 |
| Voice | 캐릭터 음성 | Character voice | キャラクターボイス |
| DogTags | 인식표 | Dogtag | ドッグタグ |
| Stub | 프로필 아이콘 | Profile icon | プロフィールアイコン |
| Floor | 은신처 바닥 | Hideout floor | 床 |
| Wall | 은신처 벽 | Hideout walls | 壁 |
| Ceiling | 은신처 천장 | Hideout ceiling | 天井 |
| ShootingRangeMark | 사격장 표적 | Shooting range target | ターゲット |
| MannequinPose | 마네킹 포즈 | Mannequin pose | マネキンのポーズ |
| Gestures | 제스처 | Gesture | ジェスチャー |
| EnvironmentUI | 메인 메뉴 배경 | Main menu background | メインメニューの背景 |
