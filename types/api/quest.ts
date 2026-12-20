export type QuestAffinityType = "level_1" | "level_2" | "level_3" | "level_4" | "main_quest";

export interface QuestListEntry {
  id: string;
  normalized_name: string;
  name_en: string;
  name_ko: string;
  name_ja: string;
  trader_id: string | null;
  kappa_required: boolean;
  min_player_level: number | null;
  affinity_type: QuestAffinityType | null;
  trader_name_en?: string | null;
  trader_name_ko?: string | null;
  trader_name_ja?: string | null;
  trader_image?: string | null;
}

export interface QuestFeedEntry {
  id: string;
  normalized_name: string;
  name_en: string;
  name_ko: string;
  name_ja: string;
  guide_en: string | null;
  guide_ko: string | null;
  guide_ja: string | null;
  affinity_type: QuestAffinityType | null;
  update_time: string;
}

export interface QuestTraderEntry {
  id: string;
  name_en: string;
  name_ko: string;
  name_ja: string;
  normalized_name: string;
  image: string;
}

export interface QuestRelatedEntry {
  id: string;
  normalized_name: string;
  name_en: string;
  name_ko: string;
  name_ja: string;
  affinity_type: QuestAffinityType | null;
}

export interface QuestDetailItem {
  id: string;
  normalized_name: string;
  name_en: string;
  name_ko: string;
  name_ja: string;
  image: string | null;
}

export interface QuestObjectiveItem {
  item_type: string;
  item: QuestDetailItem;
}

export interface QuestObjectiveMap {
  id: string;
  normalized_name: string;
  name_en: string;
  name_ko: string;
  name_ja: string;
}

export interface QuestObjectiveLiveMapPoint {
  id: string;
  map: string;
  count: number;
}

export interface QuestObjective {
  objective_id: string;
  type: string;
  description_en: string;
  description_ko: string;
  description_ja: string;
  count: number | null;
  found_in_raid: boolean | null;
  optional: boolean;
  items: QuestObjectiveItem[];
  required_keys: QuestDetailItem[];
  maps: QuestObjectiveMap[];
  live_map_point?: QuestObjectiveLiveMapPoint | null;
}

export interface QuestRewardSkill {
  name_en: string;
  name_ko: string;
  name_ja: string;
  skill_level: number;
  sort_order: number;
}

export interface QuestRewardStanding {
  standing: number;
  trader: QuestTraderEntry;
}

export interface QuestRewardOfferUnlock {
  offer_id: string;
  level: number;
  trader: QuestTraderEntry | null;
  item: QuestDetailItem | null;
}

export interface QuestRewardItem {
  quantity: number;
  item: QuestDetailItem;
}

export interface QuestRewardCraftUnlock {
  craft_id: string;
  station_level: number;
  station?: { id: string; normalized_name: string | null; name_en: string | null; name_ko: string | null; name_ja: string | null; image: string | null } | null;
  reward_item: QuestDetailItem | null;
}

export interface QuestCustomizationItem {
  id: string;
  normalized_name: string | null;
  name_en: string | null;
  name_ko: string | null;
  name_ja: string | null;
  image: string | null;
}

export interface QuestCustomization {
  id: string;
  name_key: string | null;
  name_en: string | null;
  name_ko: string | null;
  name_ja: string | null;
  image_link: string | null;
  customization_type: string | null;
  customization_type_name_key: string | null;
  customization_type_name_en: string | null;
  customization_type_name_ko: string | null;
  customization_type_name_ja: string | null;
  items: QuestCustomizationItem[];
  sort_order: number | null;
}

export interface QuestBase {
  id: string;
  normalized_name: string;
  name_en: string;
  name_ko: string;
  name_ja: string;
  experience: number | null;
  delay_max: number | null;
  delay_min: number | null;
  kappa_required: boolean;
  min_player_level: number | null;
  affinity_type: QuestAffinityType | null;
  wiki_url: string | null;
}

export interface QuestRewardGroup {
  skill_level_reward: QuestRewardSkill[];
  trader_standing: QuestRewardStanding[];
  offer_unlock: QuestRewardOfferUnlock[];
  items: QuestRewardItem[];
  craft_unlock: QuestRewardCraftUnlock[];
  customizations: QuestCustomization[];
}

export interface QuestCustomizationRewardGroup {
  customizations: QuestCustomization[];
}

export interface QuestListWithTraderEntry {
  quest: QuestBase;
  trader: QuestTraderEntry | null;
  require_quests: QuestRelatedEntry[];
  next_quests: QuestRelatedEntry[];
  objectives: QuestObjective[];
  finish_rewards: QuestRewardGroup;
}

export interface QuestListWithTraderResponse {
  quest_list: QuestListWithTraderEntry[];
  trader_list: QuestTraderEntry[];
}

export interface QuestDetailResponse {
  quest: QuestBase & {
    guide_en: string | null;
    guide_ko: string | null;
    guide_ja: string | null;
  };
  trader: QuestTraderEntry | null;
  require_quests: QuestRelatedEntry[];
  next_quests: QuestRelatedEntry[];
  objectives: QuestObjective[];
  start_rewards: QuestCustomizationRewardGroup;
  finish_rewards: QuestRewardGroup;
  failure_rewards: QuestCustomizationRewardGroup;
}
export interface QuestCompletionGraphNode {
  id: string;
  task_requirements: string[];
  task_next: string[];
}
