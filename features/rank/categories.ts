import type { Locale } from "@/i18n/config";

/**
 * 랭크 페이지 위쪽의 선택 버튼. value 는 주소(?categories=)에 쓰고, categories 는 API 의 category 값(영어).
 * 아이템 데이터의 분류 이름이 바뀌어 여기 없는 값이 와도 '기타'에 나오므로 아이템이 사라지지 않음.
 */
export const rankCategoryGroups = [
  {
    value: "Key",
    label: { ko: "열쇠", en: "Key", ja: "鍵" },
    categories: [
      "Keycard", "Mechanical Key",
    ],
  },
  {
    value: "Weapon",
    label: { ko: "무기", en: "Weapon", ja: "武器" },
    categories: [
      "Assault carbine", "Assault rifle", "SMG", "Shotgun", "Marksman rifle", "Sniper rifle",
      "Machinegun", "L M G", "S A W", "Handgun", "Revolver", "Revolver Pistol", "Revolver Shotgun",
      "Revolver Launcher", "Grenade launcher", "Rocket Launcher", "Throwable weapon",
      "Volumetric Throw Weapon", "Knife", "One Handed Long Melee", "One Handed Short Melee",
      "Two Handed Melee",
    ],
  },
  {
    value: "Ammo",
    label: { ko: "탄약", en: "Ammo", ja: "弾薬" },
    categories: [
      "Ammo", "Ammo container", "Rocket",
    ],
  },
  {
    value: "Armor",
    label: { ko: "방어구", en: "Armor", ja: "防具" },
    categories: [
      "Armor", "Armored equipment", "Plate Carrier", "Armor Plate", "Plates", "Headwear", "Helmet",
      "Helmet Armor", "Helmet Cover", "Face Shields", "Ballistic Mask",
    ],
  },
  {
    value: "Gear",
    label: { ko: "착용 장비", en: "Gear", ja: "装備品" },
    categories: [
      "Hat", "Face Cover", "Mask", "Gas Mask", "Vis. observ. device", "Arm Band", "Headphones",
      "Head Set", "Helmet Head Set", "Night Vision", "Thermal Vision",
    ],
  },
  {
    value: "Container",
    label: { ko: "가방·보관함", en: "Bags and containers", ja: "バッグ・コンテナ" },
    categories: [
      "Backpack", "Chest rig", "Chest Rig", "Port. container", "Common container", "Locking container",
      "Random Loot Container",
    ],
  },
  {
    value: "Meds",
    label: { ko: "의약품", en: "Meds", ja: "医薬品" },
    categories: [
      "Drug", "Medical item", "Medikit", "Stimulant",
    ],
  },
  {
    value: "Food and drink",
    label: { ko: "음식물", en: "Food and drink", ja: "食品" },
    categories: [
      "Drink", "Food",
    ],
  },
  {
    value: "Barter item",
    label: { ko: "물물교환", en: "Barter item", ja: "交換用アイテム" },
    categories: [
      "Battery", "Building material", "Electronics", "Household goods", "Jewelry", "Lubricant", "Fuel",
      "Medical supplies", "Tool", "Other", "Tarko",
    ],
  },
  {
    value: "Sights",
    label: { ko: "조준경", en: "Sights", ja: "サイト" },
    categories: [
      "Assault scope", "Compact reflex sight", "Ironsight", "Reflex sight", "Scope", "Special scope",
    ],
  },
  {
    value: "Weapon parts",
    label: { ko: "무기 부품", en: "Weapon parts", ja: "武器パーツ" },
    categories: [
      "Auxiliary Mod", "Barrel", "Bipod", "Charging handle", "Comb. muzzle device", "Comb. tact. device",
      "Cylinder Magazine", "Flashhider", "Flashlight", "Foregrip", "Gas block", "Handguard", "Magazine",
      "Mount", "Pistol grip", "Receiver", "Silencer", "Spring Driven Cylinder", "Stock", "UBGL",
    ],
  },
  {
    value: "Other",
    label: { ko: "기타", en: "Other", ja: "その他" },
    categories: [
      "Info", "Notes", "Tapes", "Map", "Flyer", "Money", "Dialog Item", "Loot", "Quest Item",
      "Special item", "Compass", "Cultist Amulet", "G P S", "Mark of the Unheard", "Multitools",
      "Planting Kits", "Portable Range Finder", "Radio Transmitter", "Recorder", "Repair Kits",
    ],
  },
] as const;

const FALLBACK_GROUP = "Other";

const groupByCategory = new Map<string, string>(
  rankCategoryGroups.flatMap(({ value, categories }) => categories.map((category) => [category, value] as const)),
);

export function getRankCategoryGroup(category: string) {
  return groupByCategory.get(category) ?? FALLBACK_GROUP;
}

/**
 * 아이템 카드에 나오는 종류 이름.
 * 인게임 번역을 쓰고, 메뉴에 이미 있는 이름(가방·전술 조끼·헤드셋·안경)은 메뉴에 맞춤. 인게임에도 없는 것만 우리가 옮김.
 */
const categoryNames: Record<string, { ko: string; ja: string }> = {
  Keycard: { ko: "키카드", ja: "キーカード" },
  "Mechanical Key": { ko: "열쇠", ja: "鍵" },
  "Assault carbine": { ko: "돌격카빈", ja: "アサルトカービン" },
  "Assault rifle": { ko: "돌격소총", ja: "アサルトライフル" },
  SMG: { ko: "기관단총", ja: "サブマシンガン" },
  Shotgun: { ko: "산탄총", ja: "ショットガン" },
  "Marksman rifle": { ko: "지정사수 소총", ja: "マークスマンライフル" },
  "Sniper rifle": { ko: "저격소총", ja: "スナイパーライフル" },
  Machinegun: { ko: "기관총", ja: "マシンガン" },
  "L M G": { ko: "기관총", ja: "マシンガン" },
  "S A W": { ko: "기관총", ja: "マシンガン" },
  Handgun: { ko: "권총", ja: "ハンドガン" },
  Revolver: { ko: "리볼버", ja: "リボルバー" },
  "Revolver Pistol": { ko: "리볼버", ja: "リボルバー" },
  "Revolver Shotgun": { ko: "리볼버식 산탄총", ja: "リボルバー式ショットガン" },
  "Revolver Launcher": { ko: "리볼버식 유탄발사기", ja: "リボルバー式ランチャー" },
  "Grenade launcher": { ko: "유탄발사기", ja: "グレネードランチャー" },
  "Rocket Launcher": { ko: "로켓 발사기", ja: "ロケットランチャー" },
  "Throwable weapon": { ko: "투척 무기", ja: "投擲武器" },
  "Volumetric Throw Weapon": { ko: "투척 무기", ja: "投擲武器" },
  Knife: { ko: "칼", ja: "ナイフ" },
  "One Handed Long Melee": { ko: "근접 무기", ja: "近接武器" },
  "One Handed Short Melee": { ko: "근접 무기", ja: "近接武器" },
  "Two Handed Melee": { ko: "근접 무기", ja: "近接武器" },
  Ammo: { ko: "탄약", ja: "弾薬" },
  "Ammo container": { ko: "탄약 보관함", ja: "弾薬コンテナ" },
  Rocket: { ko: "로켓", ja: "ロケット" },
  Armor: { ko: "보호구", ja: "アーマー" },
  "Armored equipment": { ko: "방호 장비", ja: "アーマー装備" },
  "Plate Carrier": { ko: "플레이트 캐리어", ja: "プレートキャリア" },
  "Armor Plate": { ko: "방탄판", ja: "アーマープレート" },
  Plates: { ko: "방탄판", ja: "アーマープレート" },
  Headwear: { ko: "머리 장비", ja: "ヘッドウェア" },
  Helmet: { ko: "헬멧", ja: "ヘルメット" },
  "Helmet Armor": { ko: "헬멧 방탄 부품", ja: "ヘルメット装甲" },
  "Helmet Cover": { ko: "헬멧 커버", ja: "ヘルメットカバー" },
  "Face Shields": { ko: "안면 보호대", ja: "フェイスシールド" },
  "Ballistic Mask": { ko: "방탄 마스크", ja: "防弾マスク" },
  Hat: { ko: "모자", ja: "帽子" },
  "Face Cover": { ko: "얼굴 커버", ja: "フェイスカバー" },
  Mask: { ko: "마스크", ja: "マスク" },
  "Gas Mask": { ko: "방독면", ja: "ガスマスク" },
  "Vis. observ. device": { ko: "안경", ja: "観測装置" },
  "Arm Band": { ko: "완장", ja: "腕章" },
  Headphones: { ko: "헤드셋", ja: "ヘッドフォン" },
  "Head Set": { ko: "헤드셋", ja: "ヘッドセット" },
  "Helmet Head Set": { ko: "헬멧용 헤드셋", ja: "ヘルメット用ヘッドセット" },
  "Night Vision": { ko: "야간 투시경", ja: "ナイトビジョン" },
  "Thermal Vision": { ko: "열화상 장비", ja: "サーマルビジョン" },
  Backpack: { ko: "가방", ja: "バックパック" },
  "Chest rig": { ko: "전술 조끼", ja: "チェストリグ" },
  "Chest Rig": { ko: "전술 조끼", ja: "チェストリグ" },
  "Port. container": { ko: "휴대용 보관함", ja: "携帯コンテナ" },
  "Common container": { ko: "일반 보관함", ja: "汎用コンテナ" },
  "Locking container": { ko: "잠금 보관함", ja: "施錠コンテナ" },
  "Random Loot Container": { ko: "랜덤 상자", ja: "ランダムコンテナ" },
  Drug: { ko: "약물", ja: "薬" },
  "Medical item": { ko: "의료 장비", ja: "医療品" },
  Medikit: { ko: "구급키트", ja: "救急キット" },
  Stimulant: { ko: "자극제", ja: "興奮剤" },
  Drink: { ko: "음료", ja: "飲料" },
  Food: { ko: "음식", ja: "食料" },
  Battery: { ko: "배터리", ja: "バッテリー" },
  "Building material": { ko: "건설 재료", ja: "建築資材" },
  Electronics: { ko: "전자 제품", ja: "電子機器" },
  "Household goods": { ko: "가정 용품", ja: "家庭用品" },
  Jewelry: { ko: "보석류", ja: "貴金属" },
  Lubricant: { ko: "윤활유", ja: "潤滑剤" },
  Fuel: { ko: "연료", ja: "燃料" },
  "Medical supplies": { ko: "의료 용품", ja: "医薬品" },
  Tool: { ko: "도구", ja: "ツール" },
  Other: { ko: "기타", ja: "その他" },
  Tarko: { ko: "피규어", ja: "フィギュア" },
  "Assault scope": { ko: "돌격 조준경", ja: "アサルトスコープ" },
  "Compact reflex sight": { ko: "소형 반사 조준경", ja: "コンパクトリフレックスサイト" },
  Ironsight: { ko: "기계식 조준기", ja: "アイアンサイト" },
  "Reflex sight": { ko: "반사 조준경", ja: "リフレックスサイト" },
  Scope: { ko: "망원 조준경", ja: "スコープ" },
  "Special scope": { ko: "특수 조준경", ja: "スペシャルスコープ" },
  "Auxiliary Mod": { ko: "보조 부품", ja: "補助mod" },
  Barrel: { ko: "총열", ja: "バレル" },
  Bipod: { ko: "양각대", ja: "バイポッド" },
  "Charging handle": { ko: "장전 손잡이", ja: "チャージングハンドル" },
  "Comb. muzzle device": { ko: "복합 총구 장치", ja: "複合マズルデバイス" },
  "Comb. tact. device": { ko: "복합 전술 장비", ja: "複合戦術デバイス" },
  "Cylinder Magazine": { ko: "실린더 탄창", ja: "シリンダーマガジン" },
  Flashhider: { ko: "소염기", ja: "フラッシュハイダー" },
  Flashlight: { ko: "손전등", ja: "フラッシュライト" },
  Foregrip: { ko: "전방 손잡이", ja: "フォアグリップ" },
  "Gas block": { ko: "가스블록", ja: "ガスブロック" },
  Handguard: { ko: "총열덮개", ja: "ハンドガード" },
  Magazine: { ko: "탄창", ja: "マガジン" },
  Mount: { ko: "마운트", ja: "マウント" },
  "Pistol grip": { ko: "권총 손잡이", ja: "ピストルグリップ" },
  Receiver: { ko: "총몸", ja: "レシーバー" },
  Silencer: { ko: "소음기", ja: "サイレンサー" },
  "Spring Driven Cylinder": { ko: "스프링 실린더", ja: "スプリング式シリンダー" },
  Stock: { ko: "개머리판", ja: "ストック" },
  UBGL: { ko: "총열 하부 유탄발사기", ja: "UBGL" },
  Info: { ko: "정보", ja: "情報" },
  Notes: { ko: "문서", ja: "文書" },
  Tapes: { ko: "테이프", ja: "テープ" },
  Map: { ko: "지도", ja: "マップ" },
  Flyer: { ko: "포스터", ja: "ポスター" },
  Money: { ko: "돈", ja: "金銭" },
  "Dialog Item": { ko: "대화 아이템", ja: "会話アイテム" },
  Loot: { ko: "퀘스트 아이템", ja: "クエストアイテム" },
  "Quest Item": { ko: "퀘스트 아이템", ja: "クエストアイテム" },
  "Special item": { ko: "특수 아이템", ja: "特殊アイテム" },
  Compass: { ko: "나침반", ja: "コンパス" },
  "G P S": { ko: "GPS", ja: "GPS" },
  Multitools: { ko: "멀티툴", ja: "マルチツール" },
  "Planting Kits": { ko: "설치 키트", ja: "設置キット" },
  "Portable Range Finder": { ko: "거리 측정기", ja: "レンジファインダー" },
  "Radio Transmitter": { ko: "무선 송신기", ja: "無線送信機" },
  Recorder: { ko: "녹음기", ja: "レコーダー" },
  "Repair Kits": { ko: "수리 키트", ja: "修理キット" },
};

/** 이름이 없는 새 카테고리는 영어 값 그대로 */
export function getRankCategoryName(category: string, locale: Locale) {
  return locale === "en" ? category : categoryNames[category]?.[locale] ?? category;
}
