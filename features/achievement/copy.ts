export const topics = ["boss", "combat", "survive", "story", "quest", "prestige", "season", "event", "retired", "other"] as const;
export const rarities = ["common", "rare", "legendary", "seasonal"] as const;
export const sorts = ["topic", "completion-asc", "completion-desc", "name", "recent"] as const;

export const copy = {
  ko: {
    title: "업적", all: "전체", hidden: "히든", mine: "내 업적", achieved: "달성", mark: "달성 체크", results: "개 업적", search: "업적 검색", filters: "필터", rarity: "희귀도", mode: "게임 모드", rewardsOnly: "보상", incomplete: "달성한 업적 숨기기", completedLabel: "남은 업적", applied: "적용 중", clearAll: "모두 지우기", reset: "조건 지우기", sort: "정렬", empty: "조건에 맞는 업적이 없어요.", unavailable: "업적을 불러올 수 없어요.", notes: "자세한 조건", rewards: "보상", event: "이벤트", unmeasured: "달성률 집계 전", rate: (n: string) => `플레이어 ${n}% 달성`, faqTitle: "자주 묻는 질문", import: "업적 불러오기", reimport: "다시 불러오기", disconnect: "연결 끊기", confirm: "이 모드의 프로필과 직접 체크한 기록을 지울까요?", noProfile: "프로필을 불러오거나 카드에서 직접 체크하세요.", close: "닫기", profile: "내 업적 불러오기", nickname: "플레이어 이름", open: "tarkov.dev에서 열기 ↗", invalidName: "플레이어 이름 형식을 확인해 주세요.", saveProfile: "프로필 이름 오른쪽 저장 아이콘(Save profile)을 눌러 JSON 파일을 받으세요.", file: "JSON 파일을 끌어다 놓거나 선택하세요", replace: "이 모드에 불러온 프로필을 교체합니다.", mismatch: "입력한 이름과 파일의 닉네임이 다릅니다.", apply: "이 프로필로 연동하기", help: "잘 안 될 때", privacy: "파일은 이 브라우저 안에서만 읽습니다. 서버로 보내지 않고 이 기기에만 저장됩니다.", imported: "불러옴", storageError: "이 브라우저에 기록을 저장하지 못했어요.", prestige: "프레스티지", manual: "직접 체크", prev: "이전 분류", next: "다음 분류",
    side: { pmc: "PMC 전용", scav: "스캐브 전용" },
    errors: { size: "5MB 이하의 파일을 선택해 주세요.", json: "유효한 JSON 파일을 선택해 주세요.", info: "프로필 정보(info 또는 닉네임)가 없어요.", achievements: "프로필의 업적 기록 형식이 올바르지 않아요." },
    preview: (n: number, mode: string) => `달성한 업적 ${n}개를 ${mode} 내 업적으로 체크합니다.`, skipped: (n: number) => `목록에 없는 업적 또는 잘못된 기록 ${n}개를 건너뜁니다.`,
    categories: ["보스", "전투", "생존·탐험", "스토리", "퀘스트·기타", "프레스티지", "시즌", "이벤트", "종료", "미분류"],
    summaries: ["보스·광신도·웨지 분대 처치", "PMC·스캐브 처치 기록", "생존·탈출·맵 탐험", "스토리 챕터 완료·선택·결말", "상인 퀘스트·카파·지인 초대", "프레스티지 1~6", "시즌 업적", "이벤트 업적", "종료된 업적", ""],
    rarityLabels: ["일반", "희귀", "전설", "시즌"], sortLabels: ["분류별", "달성률 낮은 순", "달성률 높은 순", "이름순", "내 달성일 최신순"], season: "시즌",
  },
  en: {
    title: "Achievements", all: "All", hidden: "Hidden", mine: "My achievements", achieved: "Completed", mark: "Mark complete", results: " achievements", search: "Search achievements", filters: "Filters", rarity: "Rarity", mode: "Game mode", rewardsOnly: "Rewards", incomplete: "Hide completed", completedLabel: "Remaining", applied: "Active", clearAll: "Clear all", reset: "Clear filters", sort: "Sort", empty: "No achievements match your filters.", unavailable: "Could not load achievements.", notes: "Requirement details", rewards: "Rewards", event: "Event", unmeasured: "Completion rate unavailable", rate: (n: string) => `${n}% of players completed`, faqTitle: "Frequently asked questions", import: "Import achievements", reimport: "Import again", disconnect: "Disconnect", confirm: "Remove the imported profile and manual checks for this mode?", noProfile: "Import a profile or mark achievements manually.", close: "Close", profile: "Import my achievements", nickname: "Player name", open: "Open on tarkov.dev ↗", invalidName: "Check the player name format.", saveProfile: "Use the Save profile icon next to the profile name to download the JSON file.", file: "Drop or select a JSON file", replace: "This replaces the imported profile for this mode.", mismatch: "The file nickname differs from the name you entered.", apply: "Use this profile", help: "Troubleshooting", privacy: "The file is read in this browser and saved on this device. It is never uploaded.", imported: "Imported", storageError: "Could not save progress in this browser.", prestige: "Prestige", manual: "Manually checked", prev: "Previous categories", next: "Next categories",
    side: { pmc: "PMC only", scav: "Scav only" },
    errors: { size: "Choose a file up to 5 MB.", json: "Choose a valid JSON file.", info: "Profile information or nickname is missing.", achievements: "Invalid achievement records in this profile." },
    preview: (n: number, mode: string) => `Mark ${n} achievements as completed in ${mode}.`, skipped: (n: number) => `Skipping ${n} unknown or invalid records.`,
    categories: ["Bosses", "Combat", "Survival & exploration", "Story", "Quests & other", "Prestige", "Seasonal", "Events", "Retired", "Uncategorized"],
    summaries: ["Boss, cultist and Wedge squad eliminations", "PMC and Scav eliminations", "Survival, extraction and exploration", "Story chapters, decisions and endings", "Trader quests, Kappa and referrals", "Prestige levels 1–6", "Seasonal achievements", "Event achievements", "Retired achievements", ""],
    rarityLabels: ["Common", "Rare", "Legendary", "Seasonal"], sortLabels: ["Category", "Lowest completion rate", "Highest completion rate", "Name", "Recently completed"], season: "Season",
  },
  ja: {
    title: "実績", all: "すべて", hidden: "隠し", mine: "自分の実績", achieved: "達成", mark: "達成をチェック", results: "件の実績", search: "実績を検索", filters: "フィルター", rarity: "レア度", mode: "ゲームモード", rewardsOnly: "報酬", incomplete: "達成済みを隠す", completedLabel: "残りの実績", applied: "適用中", clearAll: "すべてクリア", reset: "条件をクリア", sort: "並び順", empty: "条件に一致する実績がありません。", unavailable: "実績を読み込めませんでした。", notes: "条件の詳細", rewards: "報酬", event: "イベント", unmeasured: "達成率集計前", rate: (n: string) => `プレイヤーの${n}%が達成`, faqTitle: "よくある質問", import: "実績を読み込む", reimport: "再読み込み", disconnect: "連携解除", confirm: "このモードのプロフィールと手動チェックを削除しますか？", noProfile: "プロフィールを読み込むか、実績を手動でチェックできます。", close: "閉じる", profile: "自分の実績を読み込む", nickname: "プレイヤー名", open: "tarkov.devで開く ↗", invalidName: "プレイヤー名の形式を確認してください。", saveProfile: "プロフィール名の横の保存アイコン（Save profile）からJSONを保存してください。", file: "JSONファイルをドロップまたは選択", replace: "このモードのプロフィールを上書きします。", mismatch: "入力した名前とファイルのニックネームが異なります。", apply: "このプロフィールを使う", help: "うまくいかないとき", privacy: "ファイルはブラウザー内で読み込み、この端末に保存されます。サーバーへは送信されません。", imported: "読み込み済み", storageError: "このブラウザーに記録を保存できませんでした。", prestige: "プレステージ", manual: "手動チェック", prev: "前の分類", next: "次の分類",
    side: { pmc: "PMC専用", scav: "Scav専用" },
    errors: { size: "5MB以下のファイルを選んでください。", json: "有効なJSONファイルを選んでください。", info: "プロフィール情報または名前がありません。", achievements: "実績データの形式が正しくありません。" },
    preview: (n: number, mode: string) => `${mode}の実績${n}件を達成済みにします。`, skipped: (n: number) => `一覧にないか無効な記録${n}件を除外します。`,
    categories: ["ボス", "戦闘", "生存・探索", "ストーリー", "クエスト・その他", "プレステージ", "シーズン", "イベント", "終了", "未分類"],
    summaries: ["ボス・カルト教団・ウェッジ部隊の撃破", "PMC・Scavの撃破", "生存・脱出・マップ探索", "ストーリーの章・選択・結末", "トレーダークエスト・Kappa・招待", "プレステージ1〜6", "シーズン実績", "イベント実績", "終了した実績", ""],
    rarityLabels: ["一般", "レア", "伝説", "シーズン"], sortLabels: ["分類", "達成率が低い順", "達成率が高い順", "名前順", "達成日の新しい順"], season: "シーズン",
  },
} as const;

export const faq = {
  ko: [
    ["내 업적은 어떻게 불러오나요?", "게임 모드를 고르고 tarkov.dev에서 플레이어 프로필을 엽니다. 이름 옆 Save profile로 파일을 받은 뒤 팝업에 놓으면 달성 업적을 체크합니다."],
    ["이름만 넣으면 바로 불러올 수는 없나요?", "tarkov.dev는 보안 확인 뒤 플레이어 정보를 보여 줍니다. 프로필 파일을 직접 받아야 합니다."],
    ["다른 사람의 업적도 불러올 수 있나요?", "네. 이름을 알면 같은 방법으로 프로필을 불러올 수 있습니다."],
    ["새로 딴 업적은 어떻게 반영하나요?", "프로필 파일을 다시 받아 오거나 카드에서 달성 체크를 누르세요."],
    ["초기화(와이프)나 프레스티지를 하면 업적도 사라지나요?", "달성한 업적과 보상은 유지됩니다. 달성 전 진행 기록은 처음부터 다시 셉니다."],
    ["히든 업적은 무엇인가요?", "달성 전에는 게임에서 조건이 보이지 않는 업적입니다. 여기에서는 조건을 볼 수 있습니다."],
    ["달성률은 무엇인가요?", "해당 업적을 가진 플레이어의 비율입니다. 숫자가 낮을수록 드문 업적입니다."],
  ],
  en: [
    ["How do I import my achievements?", "Choose a mode, open your profile on tarkov.dev, download it with Save profile, and drop the JSON file into the import dialog."],
    ["Can I import using only a name?", "tarkov.dev requires a security check before showing player profiles. Download the profile file first."],
    ["Can I import another player's achievements?", "Yes. Open their profile and follow the same steps."],
    ["How do I update my achievements?", "Import a fresh profile or manually mark your new achievements complete."],
    ["Does a wipe or prestige remove achievements?", "Completed achievements and rewards stay. Any progress toward unfinished achievements resets."],
    ["What are hidden achievements?", "The game conceals their requirements until completion. You can see the requirements here."],
    ["What is the completion rate?", "It is the percentage of players who earned the achievement."],
  ],
  ja: [
    ["実績を読み込むには？", "モードを選び、tarkov.devのプロフィールを開いてSave profileから保存し、JSONファイルをダイアログに追加します。"],
    ["名前だけで読み込めますか？", "tarkov.devではプロフィールの表示前にセキュリティ確認が必要です。ファイルを先に保存してください。"],
    ["他のプレイヤーの実績も読み込めますか？", "はい。同じ手順でプロフィールを読み込めます。"],
    ["新しく達成した実績を反映するには？", "プロフィールを再度読み込むか、手動で達成をチェックしてください。"],
    ["ワイプやプレステージで実績は消えますか？", "達成済みの実績と報酬は維持されます。未達成の進捗はリセットされます。"],
    ["隠し実績とは何ですか？", "ゲーム内では達成前に条件が表示されない実績です。このページで条件を確認できます。"],
    ["達成率とは何ですか？", "その実績を獲得したプレイヤーの割合です。"],
  ],
} as const;
