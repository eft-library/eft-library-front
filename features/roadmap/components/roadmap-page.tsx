"use client";

import { useSearchParams } from "next/navigation";
import { replaceQueryParams } from "@/lib/utils/replace-query-params";
import { ClearFilterButton } from "@/components/shared/clear-filter-button";
import { useListSearchQuery } from "@/hooks/use-list-search-query";
import { useTransientNotice } from "@/hooks/use-transient-notice";

import Image from "next/image";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import {
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  Panel,
  Position,
  ReactFlow,
  ReactFlowProvider,
  addEdge,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
  type Edge,
  type Node,
  type NodeProps,
  type NodeTypes,
} from "@xyflow/react";
import {
  Check,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ExternalLink,
  Eye,
  RotateCcw,
  Save,
  Search,
  Square,
  Zap,
} from "lucide-react";

import { HorizontalAdBanner } from "@/components/shared/ad-banner";
import { QuestAffinityBadge } from "@/components/shared/quest-affinity-badge";
import type { Locale } from "@/i18n/config";
import { getProgressItems, saveProgressItems } from "@/features/progress/api";
import { getUserRoadmap, saveRoadmap } from "@/features/roadmap/api";
import {
  createQuestCompletionMap,
  toggleQuestCompletion,
} from "@/lib/quest/quest-completion";
import { cn } from "@/lib/utils/class-name";
import { getLocalizedName } from "@/lib/utils/localized-text";
import type { ProgressItemResponse } from "@/types/api/progress";
import type {
  RoadmapEdge,
  RoadmapQuestNode,
  RoadmapResponse,
  RoadmapTraderNode,
} from "@/types/api/roadmap";
import { filterChecklistSelection, rebirthLevels, type RebirthLevel, type RebirthObjective } from "../checklist";
import type { QuestAffinityType, QuestDetailItem } from "@/types/api/quest";

type RoadmapNodeKind = "traderNode" | "questNode";

interface RoadmapNodeData extends Record<string, unknown> {
  id: string;
  normalizedName: string;
  name_en: string;
  name_ko: string;
  name_ja: string;
  image: string;
  traderId: string;
  kappaRequired: boolean;
  minPlayerLevel: number;
  affinityType: RoadmapQuestNode["affinity_type"];
  requirements: string[];
  next: string[];
  completed: boolean;
  hiddenByKappa: boolean;
  searchFocused?: boolean;
  dimmedByAffinity: boolean;
  locale: Locale;
  onToggle?: (node: RoadmapNodeData, checked: boolean) => void;
}

type RoadmapFlowNode = Node<RoadmapNodeData, RoadmapNodeKind>;
type RoadmapFlowEdge = Edge;

interface RoadmapStats {
  allCount: number;
  kappaCount: number;
  completeCount: number;
  kappaCompleteCount: number;
  kappaQuestRate: number;
  completeRate: number;
  kappaCompleteRate: number;
  overallProgressRate: number;
}

const roadmapCopy = {
  ko: {
    title: "퀘스트 로드맵",
    eyebrow: "Roadmap",
    mainQuest: "주요 임무",
    affinityFilter: "우호도 필터",
    kappaFilter: "카파 필터",
    searchPlaceholder: "퀘스트 검색",
    all: "ALL",
    selectTrader: "상인 선택",
    dashboard: "현황판",
    allQuest: "전체 퀘스트",
    kappaQuest: "카파 퀘스트",
    completedQuest: "완료 퀘스트",
    completedKappa: "카파 완료 퀘스트",
    progress: "전체 진행률",
    selectAll: "전체 선택",
    unselectAll: "전체 해제",
    save: "저장",
    viewKappa: "카파 퀘스트 보기",
    viewAll: "전체 퀘스트 보기",
    kappa: "Kappa",
    level: "Lv.",
    saved: "진행 상황을 저장했습니다.",
    saveLoginRequired: "로그인 사용자만 진행 상황을 저장할 수 있습니다.",
    loadFailed: "저장된 로드맵을 불러오지 못했습니다.",
    progressLoadFailed: "아이템 진행 목록을 불러오지 못했습니다.",
    progressLoginRequired: "로그인 사용자만 아이템 목록을 저장할 수 있습니다.",
    notFound: "검색 결과가 없습니다.",
    searchAllTraders: "전체 상인",
    previousResult: "이전 결과",
    nextResult: "다음 결과",
    searchResults: (scope: string, count: string) => `${scope}에서 ${count}건`,
    inputWord: "검색어를 입력해주세요.",
    itemProgressTitle: "아이템 체크리스트",
    itemProgressKappa: "수집가 (Collector)",
    itemProgressRebirth: "환생",
    reset: "초기화",
    complete: "완료",
  },
  en: {
    title: "Quest Roadmap",
    eyebrow: "Roadmap",
    mainQuest: "Main Quest",
    affinityFilter: "Loyalty filter",
    kappaFilter: "Kappa filter",
    searchPlaceholder: "Quest Search",
    all: "ALL",
    selectTrader: "Select Trader",
    dashboard: "Dashboard",
    allQuest: "All Quests",
    kappaQuest: "Kappa Quest",
    completedQuest: "Completed Quests",
    completedKappa: "Kappa Success",
    progress: "Overall Progress",
    selectAll: "Select All",
    unselectAll: "Deselect All",
    save: "Save",
    viewKappa: "View Kappa Quest",
    viewAll: "View All Quests",
    kappa: "Kappa",
    level: "Lv.",
    saved: "Progress saved.",
    saveLoginRequired: "Sign in to save progress.",
    loadFailed: "Failed to load saved roadmap.",
    progressLoadFailed: "Failed to load item progress.",
    progressLoginRequired: "Sign in to save item progress.",
    notFound: "No quest found.",
    searchAllTraders: "all traders",
    previousResult: "Previous result",
    nextResult: "Next result",
    searchResults: (scope: string, count: string) => `${count} found in ${scope}`,
    inputWord: "Enter a search word.",
    itemProgressTitle: "Item Checklist",
    itemProgressKappa: "Collector",
    itemProgressRebirth: "New Beginning",
    reset: "Reset",
    complete: "Complete",
  },
  ja: {
    title: "Quest Roadmap",
    eyebrow: "Roadmap",
    mainQuest: "メイン任務",
    affinityFilter: "親密度フィルター",
    kappaFilter: "カッパフィルター",
    searchPlaceholder: "クエスト検索",
    all: "ALL",
    selectTrader: "トレーダーを選択",
    dashboard: "ダッシュボード",
    allQuest: "すべてのクエスト",
    kappaQuest: "カッパクエスト",
    completedQuest: "完了したクエスト",
    completedKappa: "カッパ成功クエスト",
    progress: "全体の進行度",
    selectAll: "すべて選択",
    unselectAll: "すべて選択解除",
    save: "保存",
    viewKappa: "カッパクエストを見る",
    viewAll: "すべてのクエストを見る",
    kappa: "Kappa",
    level: "Lv.",
    saved: "進行状況を保存しました。",
    saveLoginRequired: "進行状況の保存にはログインが必要です。",
    loadFailed: "保存済みロードマップを読み込めませんでした。",
    progressLoadFailed: "アイテム進行リストを読み込めませんでした。",
    progressLoginRequired: "ログインユーザーのみアイテムリストを保存できます。",
    notFound: "検索結果がありません。",
    searchAllTraders: "すべてのトレーダー",
    previousResult: "前の結果",
    nextResult: "次の結果",
    searchResults: (scope: string, count: string) => `${scope}で ${count}件`,
    inputWord: "検索語を入力してください。",
    itemProgressTitle: "アイテムチェックリスト",
    itemProgressKappa: "Collector",
    itemProgressRebirth: "転生",
    reset: "リセット",
    complete: "完了",
  },
} as const;

const nodeTypes: NodeTypes = {
  questNode: QuestFlowNode,
  traderNode: TraderFlowNode,
};

const affinityTypes: QuestAffinityType[] = [
  "level_1",
  "level_2",
  "level_3",
  "level_4",
  "main_quest",
];

const traderColorMap: Record<string, string> = {
  "5935c25fb3acc3127c3d8cd9": "from-amber-400 to-orange-500 dark:from-yellow-800 dark:to-orange-900",
  "579dc571d53a0658a154fbec": "from-green-400 to-emerald-500 dark:from-green-800 dark:to-emerald-900",
  "638f541a29ffd1183d187f57": "from-blue-400 to-indigo-500 dark:from-blue-800 dark:to-indigo-900",
  "6617beeaa9cfa777ca915b7c": "from-pink-400 to-rose-500 dark:from-pink-800 dark:to-rose-900",
  "5ac3b934156ae10c4430e83c": "from-purple-400 to-violet-500 dark:from-purple-800 dark:to-violet-900",
  "5c0647fdd443bc2504c2d371": "from-cyan-400 to-sky-500 dark:from-cyan-800 dark:to-sky-900",
  "656f0f98d80a697f855d34b1": "from-teal-400 to-green-500 dark:from-teal-800 dark:to-green-900",
  "54cb50c76803fa8b248b4571": "from-lime-400 to-green-500 dark:from-lime-800 dark:to-green-900",
  "54cb57776803fa99248b456e": "from-red-400 to-orange-500 dark:from-red-800 dark:to-orange-900",
  "5a7c2eca46aef81a7ca2145d": "from-fuchsia-400 to-pink-500 dark:from-fuchsia-800 dark:to-pink-900",
};

function getNodeColor(traderId: string) {
  return traderColorMap[traderId] ?? "from-gray-300 to-gray-400 dark:from-slate-700 dark:to-slate-900";
}

function getQuestPosition(
  quest: RoadmapQuestNode,
  tabState: string,
  onlyKappa: boolean,
) {
  if (onlyKappa) {
    return {
      x: tabState === "all" ? quest.total_kappa_x_coordinate : quest.single_kappa_x_coordinate,
      y: tabState === "all" ? quest.total_kappa_y_coordinate : quest.single_kappa_y_coordinate,
    };
  }

  return {
    x: tabState === "all" ? quest.total_x_coordinate : quest.single_x_coordinate,
    y: tabState === "all" ? quest.total_y_coordinate : quest.single_y_coordinate,
  };
}

function createNodes({
  roadmap,
  tabState,
  onlyKappa,
  selectedAffinityTypes,
  locale,
  onToggle,
}: {
  roadmap: RoadmapResponse;
  tabState: string;
  onlyKappa: boolean;
  selectedAffinityTypes: QuestAffinityType[];
  locale: Locale;
  onToggle: (node: RoadmapNodeData, checked: boolean) => void;
}) {
  return roadmap.node_info.flatMap((trader) => {
    if (tabState !== "all" && trader.id !== tabState) {
      return [];
    }

    return trader.quests.flatMap<RoadmapFlowNode>((quest) => {
      if (quest.is_use === false) {
        return [];
      }

      const isTraderStartNode = quest.id === trader.id || quest.id === quest.trader_id;
      const position = getQuestPosition(quest, tabState, onlyKappa);

      if (position.x === null || position.y === null) {
        return [];
      }
      const visiblePosition = { x: position.x, y: position.y };

      return [{
        id: quest.id,
        type: isTraderStartNode ? "traderNode" : "questNode",
        position: visiblePosition,
        sourcePosition: Position.Right,
        targetPosition: Position.Left,
        data: {
          id: quest.id,
          normalizedName: isTraderStartNode ? trader.normalized_name : quest.normalized_name,
          name_en: isTraderStartNode ? trader.name_en : quest.name_en,
          name_ko: isTraderStartNode ? trader.name_ko : quest.name_ko,
          name_ja: isTraderStartNode ? trader.name_ja : quest.name_ja,
          image: trader.image,
          traderId: trader.id,
          kappaRequired: isTraderStartNode ? false : quest.kappa_required,
          minPlayerLevel: quest.min_player_level,
          affinityType: isTraderStartNode ? null : quest.affinity_type,
          requirements: quest.task_requirements,
          next: quest.task_next,
          completed: false,
          hiddenByKappa: onlyKappa && !quest.kappa_required && !isTraderStartNode,
          dimmedByAffinity:
            !isTraderStartNode &&
            selectedAffinityTypes.length > 0 &&
            (!quest.affinity_type || !selectedAffinityTypes.includes(quest.affinity_type)),
          locale,
          onToggle,
        },
      }];
    });
  });
}

function createEdges(
  edgeInfo: RoadmapEdge[],
  nodeIds: Set<string>,
  dimmedNodeIds: Set<string>,
) {
  return edgeInfo
    .filter((edge) => nodeIds.has(edge.source_id) && nodeIds.has(edge.target_id))
    .map<RoadmapFlowEdge>((edge) => ({
      id: edge.id,
      source: edge.source_id,
      target: edge.target_id,
      type: "smoothstep",
      animated: false,
      style: {
        opacity: dimmedNodeIds.has(edge.source_id) || dimmedNodeIds.has(edge.target_id) ? 0.12 : 1,
        stroke: "#38bdf8",
        strokeWidth: 2,
      },
    }));
}

function getStats(nodes: RoadmapFlowNode[], completed: string[], traderIds: Set<string>) {
  const completedSet = new Set(completed);
  const getRate = (numerator: number, denominator: number) => {
    if (denominator <= 0 || numerator <= 0) {
      return 0;
    }

    return (numerator / denominator) * 100;
  };
  const allCount = nodes.filter((node) => !traderIds.has(node.id)).length;
  const kappaCount = nodes.filter((node) => node.data.kappaRequired).length;
  const completeCount = nodes.filter((node) => completedSet.has(node.id)).length;
  const kappaCompleteCount = nodes.filter(
    (node) => node.data.kappaRequired && completedSet.has(node.id),
  ).length;

  return {
    allCount,
    kappaCount,
    completeCount,
    kappaCompleteCount,
    kappaQuestRate: getRate(kappaCount, allCount),
    completeRate: getRate(completeCount, allCount),
    kappaCompleteRate: getRate(kappaCompleteCount, kappaCount),
    overallProgressRate: getRate(completeCount, allCount),
  };
}

export function RoadmapPage({
  roadmap,
  locale,
  rebirth,
}: {
  roadmap: RoadmapResponse;
  locale: Locale;
  rebirth: RebirthObjective[][];
}) {
  return (
    <ReactFlowProvider>
      <RoadmapCanvas roadmap={roadmap} locale={locale} rebirth={rebirth} />
    </ReactFlowProvider>
  );
}

function RoadmapCanvas({
  roadmap,
  locale,
  rebirth,
}: {
  roadmap: RoadmapResponse;
  locale: Locale;
  rebirth: RebirthObjective[][];
}) {
  const copy = roadmapCopy[locale];
  const { data: session } = useSession();
  const accessToken = session?.accessToken;
  const { fitView, fitBounds } = useReactFlow();
  const params = useSearchParams();
  const requestedTrader = params.get("trader");
  const activeTrader = roadmap.node_info.find(({ id }) => id === requestedTrader);
  const tabState = activeTrader?.id ?? "all";
  const onlyKappa = params.get("kappa") === "1";
  const [selectedAffinityTypes, setSelectedAffinityTypes] = useState<QuestAffinityType[]>([]);
  const [completed, setCompleted] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useListSearchQuery({
    write: (values) => replaceQueryParams({ ...values, focus: null }),
  });
  const focusId = params.get("focus");
  const { notice, showNotice } = useTransientNotice();
  const [progressData, setProgressData] = useState<ProgressItemResponse | null>(null);
  const [progressOwner, setProgressOwner] = useState<string | undefined>();
  const [isSavingItems, setIsSavingItems] = useState(false);
  const [selectedKappaItems, setSelectedKappaItems] = useState<string[]>([]);
  const [selectedRebirthItems, setSelectedRebirthItems] = useState<string[]>([]);
  const completedRef = useRef<Set<string>>(new Set());
  const fitViewFrameRef = useRef<number | null>(null);
  const graphRef = useRef<HTMLElement>(null);

  const scheduleFitView = useCallback((position?: RoadmapFlowNode["position"]) => {
    if (fitViewFrameRef.current !== null) {
      cancelAnimationFrame(fitViewFrameRef.current);
    }

    fitViewFrameRef.current = requestAnimationFrame(() => {
      fitViewFrameRef.current = requestAnimationFrame(() => {
        if (position) {
          void fitBounds({ x: position.x, y: position.y, width: 300, height: 220 });
        } else {
          void fitView({ padding: 0.12 });
        }
        fitViewFrameRef.current = null;
      });
    });
  }, [fitBounds, fitView]);

  useEffect(() => {
    return () => {
      if (fitViewFrameRef.current !== null) {
        cancelAnimationFrame(fitViewFrameRef.current);
      }
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    if (!accessToken) {
      setCompleted([]);
      return;
    }

    getUserRoadmap(accessToken)
      .then((questList) => {
        if (!cancelled) {
          setCompleted(questList.filter((value): value is string => typeof value === "string"));
        }
      })
      .catch(() => {
        if (!cancelled) {
          showNotice(copy.loadFailed);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken, copy.loadFailed, showNotice]);

  useEffect(() => {
    let cancelled = false;

    getProgressItems(accessToken)
      .then((data) => {
        if (cancelled) {
          return;
        }

        setProgressData(data);
        setProgressOwner(accessToken);
        setSelectedKappaItems(filterChecklistSelection(data.userKappaList, data.allKappaItemList));
        setSelectedRebirthItems(filterChecklistSelection(data.userRebirthList, data.allRebirthList));
      })
      .catch(() => {
        if (!cancelled) {
          showNotice(copy.progressLoadFailed);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken, copy.progressLoadFailed, showNotice]);

  const completedSet = useMemo(() => new Set(completed), [completed]);
  completedRef.current = completedSet;
  const traderIds = useMemo(
    () => new Set(roadmap.node_info.map((trader) => trader.id)),
    [roadmap.node_info],
  );
  const questById = useMemo(() => {
    return createQuestCompletionMap(
      roadmap.node_info.flatMap((trader) => trader.quests),
    );
  }, [roadmap.node_info]);

  const handleToggleNode = useCallback(
    (node: RoadmapNodeData, checked: boolean) => {
      setCompleted((current) =>
        toggleQuestCompletion({
          checked,
          completed: current,
          questById,
          questId: node.id,
        }),
      );
    },
    [questById],
  );

  const nodes = useMemo(
    () =>
      createNodes({
        roadmap,
        tabState,
        onlyKappa,
        selectedAffinityTypes,
        locale,
        onToggle: handleToggleNode,
      }),
    [roadmap, tabState, onlyKappa, selectedAffinityTypes, locale, handleToggleNode],
  );
  const visibleNodeIds = useMemo(
    () => new Set(nodes.filter((node) => !node.data.hiddenByKappa).map((node) => node.id)),
    [nodes],
  );
  const dimmedNodeIds = useMemo(
    () => new Set(nodes.filter((node) => node.data.dimmedByAffinity).map((node) => node.id)),
    [nodes],
  );
  const edges = useMemo(
    () => createEdges(roadmap.edge_info, visibleNodeIds, dimmedNodeIds),
    [roadmap.edge_info, visibleNodeIds, dimmedNodeIds],
  );
  const searchTerm = searchQuery.trim().toLowerCase();
  const searchMatches = useMemo(() => {
    if (!searchTerm) return [];
    return nodes.filter(
      (node) =>
        !node.data.hiddenByKappa &&
        [node.data.name_en, node.data.name_ko, node.data.name_ja].some((name) =>
          name.toLowerCase().includes(searchTerm),
        ),
    );
  }, [nodes, searchTerm]);

  const focusedMatchIndex = searchMatches.findIndex((node) => node.id === focusId);
  const focusedPosition = searchMatches[focusedMatchIndex]?.position;

  const [flowNodes, setFlowNodes, onNodesChange] = useNodesState<RoadmapFlowNode>(nodes);
  const focusedNodeId = searchMatches[focusedMatchIndex]?.id;
  const displayedNodes = useMemo(() => flowNodes.map((node) => ({
    ...node,
    data: { ...node.data, searchFocused: node.id === focusedNodeId },
  })), [flowNodes, focusedNodeId]);
  const [flowEdges, setFlowEdges, onEdgesChange] = useEdgesState<RoadmapFlowEdge>(edges);
  const stats = useMemo(() => getStats(nodes, completed, traderIds), [nodes, completed, traderIds]);

  useEffect(() => {
    const currentCompleted = completedRef.current;
    setFlowNodes(
      nodes.map((node) => ({
        ...node,
        data: {
          ...node.data,
          completed: currentCompleted.has(node.id),
        },
      })),
    );
    setFlowEdges(edges);
  }, [nodes, edges, setFlowEdges, setFlowNodes]);

  useEffect(() => {
    scheduleFitView(focusedPosition);
  }, [nodes, focusedPosition, scheduleFitView]);

  useEffect(() => {
    setFlowNodes((currentNodes) =>
      currentNodes.map((node) => ({
        ...node,
        data: {
          ...node.data,
          completed: completedSet.has(node.id),
        },
      })),
    );
  }, [completedSet, setFlowNodes]);

  async function handleSave() {
    if (!accessToken) {
      showNotice(copy.saveLoginRequired);
      return;
    }

    try {
      const savedQuestList = await saveRoadmap(completed, accessToken);
      setCompleted(savedQuestList.filter((value): value is string => typeof value === "string"));
      showNotice(copy.saved);
    } catch {
      showNotice(copy.saveLoginRequired);
    }
  }

  async function handleSaveProgressItems() {
    if (!accessToken) {
      showNotice(copy.progressLoginRequired);
      return;
    }

    if (!progressData || progressOwner !== accessToken || isSavingItems) return;
    setIsSavingItems(true);
    try {
      const savedProgress = await saveProgressItems(
        {
          userKappa: filterChecklistSelection(selectedKappaItems, progressData.allKappaItemList),
          userRebirth: filterChecklistSelection(selectedRebirthItems, progressData.allRebirthList),
        },
        accessToken,
      );
      setProgressData(savedProgress);
      setSelectedKappaItems(filterChecklistSelection(savedProgress.userKappaList, savedProgress.allKappaItemList));
      setSelectedRebirthItems(filterChecklistSelection(savedProgress.userRebirthList, savedProgress.allRebirthList));
      showNotice(copy.saved);
    } catch {
      showNotice(copy.progressLoginRequired);
    } finally {
      setIsSavingItems(false);
    }
  }

  function handleSearch() {
    if (!searchTerm) {
      showNotice(copy.inputWord);
      return;
    }

    moveSearchFocus(1);
    if (searchMatches.length) graphRef.current?.scrollIntoView({ block: "nearest" });
  }

  function moveSearchFocus(direction: -1 | 1) {
    const count = searchMatches.length;
    if (!count) return;

    const nextIndex = focusedMatchIndex < 0
      ? (direction === 1 ? 0 : count - 1)
      : (focusedMatchIndex + direction + count) % count;
    const target = searchMatches[nextIndex];
    if (target.id === focusId) scheduleFitView(target.position);
    else replaceQueryParams({ focus: target.id });
  }

  function handleSelectAll() {
    const questIds = nodes
      .filter((node) => !node.data.hiddenByKappa && !traderIds.has(node.id))
      .map((node) => node.id);
    setCompleted(questIds);
  }

  function handleUnselectAll() {
    const questIds = new Set(
      nodes
        .filter((node) => !node.data.hiddenByKappa)
        .map((node) => node.id),
    );
    setCompleted((current) => current.filter((id) => !questIds.has(id)));
  }

  function handleTraderChange(value: string) {
    replaceQueryParams({ trader: value === "all" ? null : value, focus: null });
  }

  function handleAffinityToggle(affinityType: QuestAffinityType) {
    setSelectedAffinityTypes((current) =>
      current.includes(affinityType)
        ? current.filter((type) => type !== affinityType)
        : [...current, affinityType],
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 text-gray-900 dark:bg-[#111418] dark:text-white">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
        <section className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm dark:border-[#2a3038] dark:bg-[#181c21]">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-orange-500">
            {copy.eyebrow}
          </p>
          <h1 className="mt-2 text-3xl font-black">{copy.title}</h1>
        </section>

        <HorizontalAdBanner className="my-0" />

        <TraderTabs
          traders={roadmap.node_info}
          locale={locale}
          activeTrader={tabState}
          copy={copy}
          onChange={handleTraderChange}
        />

        <ControlPanel
          copy={copy}
          locale={locale}
          onlyKappa={onlyKappa}
          selectedAffinityTypes={selectedAffinityTypes}
          searchQuery={searchQuery}
          onSearch={handleSearch}
          onSave={handleSave}
          onSelectAll={handleSelectAll}
          onToggleKappa={() => replaceQueryParams({ kappa: onlyKappa ? null : "1", focus: null })}
          onToggleAffinity={handleAffinityToggle}
          onClearAffinity={() => setSelectedAffinityTypes([])}
          onUnselectAll={handleUnselectAll}
          setSearchQuery={setSearchQuery}
        />

        {searchTerm ? (
          <p role="status" className="text-sm text-gray-600 dark:text-gray-300">
            {copy.searchResults(
              [activeTrader ? getLocalizedName(activeTrader, locale) : copy.searchAllTraders, onlyKappa ? copy.kappa : null].filter(Boolean).join(" · "),
              searchMatches.length.toLocaleString(locale),
            )}
          </p>
        ) : null}

        {searchTerm && nodes.length > 0 && !searchMatches.length ? (
          <div className="flex flex-wrap items-center gap-3 text-sm text-gray-600 dark:text-gray-300">
            <p>{copy.notFound}</p>
            <ClearFilterButton locale={locale} value={searchQuery.trim()} onClear={() => setSearchQuery("")} />
            {activeTrader ? (
              <ClearFilterButton
                locale={locale}
                label={copy.selectTrader}
                value={getLocalizedName(activeTrader, locale)}
                onClear={() => handleTraderChange("all")}
              />
            ) : null}
            {onlyKappa ? (
              <ClearFilterButton locale={locale} label={copy.kappaFilter} onClear={() => replaceQueryParams({ kappa: null, focus: null })} />
            ) : null}
          </div>
        ) : null}

        <StatsPanel copy={copy} onlyKappa={onlyKappa} stats={stats} />

        <section ref={graphRef} className="h-[500px] scroll-mt-16 overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm dark:border-[#2a3038] dark:bg-[#181c21] sm:h-[620px] lg:h-[720px]">
          <ReactFlow<RoadmapFlowNode, RoadmapFlowEdge>
            nodes={displayedNodes}
            edges={flowEdges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={(connection: Connection) =>
              setFlowEdges((currentEdges) => addEdge(connection, currentEdges))
            }
            nodeTypes={nodeTypes}
            nodesDraggable={false}
            fitView={!focusedPosition}
            minZoom={0.03}
            maxZoom={2}
            zoomOnDoubleClick={false}
            className="bg-white dark:bg-[#111418] [--roadmap-grid:rgba(100,116,139,0.28)] dark:[--roadmap-grid:rgba(148,163,184,0.32)]"
          >
            {searchTerm && searchMatches.length > 0 ? (
              <Panel position="bottom-center" className="nodrag nopan m-2">
                <div className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-2 py-1.5 shadow-sm dark:border-[#39414d] dark:bg-[#181c21]">
                  <ActionButton icon={<ChevronLeft className="size-4" />} label={copy.previousResult} onClick={() => moveSearchFocus(-1)} />
                  <span role="status" className="whitespace-nowrap text-xs font-semibold tabular-nums text-gray-700 dark:text-gray-200">
                    {focusedMatchIndex < 0 ? "–" : (focusedMatchIndex + 1).toLocaleString(locale)} / {searchMatches.length.toLocaleString(locale)}
                  </span>
                  <ActionButton icon={<ChevronRight className="size-4" />} label={copy.nextResult} onClick={() => moveSearchFocus(1)} />
                </div>
              </Panel>
            ) : null}
            <Panel position="top-left" className="m-3">
              <div className="flex flex-nowrap items-center gap-2 rounded-lg border border-gray-200 bg-white/95 px-2.5 py-2 text-[10px] font-bold text-gray-600 shadow-sm backdrop-blur-sm dark:border-[#2a3038] dark:bg-[#181c21]/95 dark:text-gray-300">
                {(["level_1", "level_2", "level_3", "level_4"] as const).map(
                  (affinityType, index) => (
                    <span key={affinityType} className="inline-flex shrink-0 items-center gap-1">
                      <QuestAffinityBadge
                        affinityType={affinityType}
                        compact
                        locale={locale}
                        className="size-5 shadow-none"
                      />
                      Lv.{index + 1}
                    </span>
                  ),
                )}
                <span className="inline-flex shrink-0 items-center gap-1">
                  <QuestAffinityBadge
                    affinityType="main_quest"
                    compact
                    locale={locale}
                    className="size-5 shadow-none"
                  />
                  {copy.mainQuest}
                </span>
              </div>
            </Panel>
            <Controls showInteractive={false} className="border border-gray-200 bg-white text-gray-900 dark:border-[#2a3038] dark:bg-[#181c21] dark:text-gray-200 [&_.react-flow__controls-button]:border-gray-200 [&_.react-flow__controls-button]:bg-white [&_.react-flow__controls-button]:text-gray-700 dark:[&_.react-flow__controls-button]:border-[#2a3038] dark:[&_.react-flow__controls-button]:bg-[#181c21] dark:[&_.react-flow__controls-button]:text-gray-300 dark:[&_.react-flow__controls-button:hover]:bg-[#242a32]" />
            <Background
              variant={BackgroundVariant.Dots}
              gap={20}
              size={1}
              color="var(--roadmap-grid)"
            />
          </ReactFlow>
        </section>

        <ProgressTrackerPanel
          copy={copy}
          locale={locale}
          progress={progressOwner === accessToken ? progressData : null}
          rebirth={rebirth}
          isSaving={isSavingItems}
          selectedKappaItems={progressOwner === accessToken ? selectedKappaItems : []}
          selectedRebirthItems={progressOwner === accessToken ? selectedRebirthItems : []}
          onReset={(type) => {
            if (type === "Kappa") {
              setSelectedKappaItems([]);
              return;
            }

            setSelectedRebirthItems([]);
          }}
          onSave={handleSaveProgressItems}
          onToggleKappa={(itemId) => {
            setSelectedKappaItems((current) => current.includes(itemId)
              ? current.filter((id) => id !== itemId)
              : [...current, itemId]);
          }}
          onAdjustFirstRebirth={(goal, change) => {
            const accepted = new Set(goal.items.map(({ id }) => id));
            setSelectedRebirthItems((current) => {
              if (change < 0) return current.filter((id) => !accepted.has(id));
              if (current.some((id) => accepted.has(id))) return current;
              const representative = progressData?.allRebirthList.find(({ id }) => accepted.has(id));
              return representative ? [...current, representative.id] : current;
            });
          }}
        />

        {notice ? (
          <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-gray-950 px-4 py-2 text-sm font-semibold text-white shadow-lg dark:bg-white dark:text-gray-950">
            {notice}
          </div>
        ) : null}
      </div>
    </main>
  );
}

function TraderTabs({
  traders,
  locale,
  activeTrader,
  copy,
  onChange,
}: {
  traders: RoadmapTraderNode[];
  locale: Locale;
  activeTrader: string;
  copy: (typeof roadmapCopy)[Locale];
  onChange: (value: string) => void;
}) {
  return (
    <section className="rounded-lg border border-gray-200 bg-white p-3 shadow-sm dark:border-[#2a3038] dark:bg-[#181c21]">
      <div className="hidden grid-cols-6 gap-2 lg:grid xl:grid-cols-12">
        <TraderTabButton
          active={activeTrader === "all"}
          label={copy.all}
          onClick={() => onChange("all")}
        />
        {traders.map((trader) => (
          <TraderTabButton
            key={trader.id}
            active={activeTrader === trader.id}
            label={getLocalizedName(trader, locale)}
            onClick={() => onChange(trader.id)}
          />
        ))}
      </div>

      <label className="block lg:hidden">
        <span className="mb-2 block text-xs font-bold text-gray-500 dark:text-gray-400">
          {copy.selectTrader}
        </span>
        <select
          value={activeTrader}
          onChange={(event) => onChange(event.target.value)}
          className="h-11 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm font-semibold outline-none dark:border-[#2a3038] dark:bg-[#20242b]"
        >
          <option value="all">{copy.all}</option>
          {traders.map((trader) => (
            <option key={trader.id} value={trader.id}>
              {getLocalizedName(trader, locale)}
            </option>
          ))}
        </select>
      </label>
    </section>
  );
}

function TraderTabButton({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "h-10 truncate rounded-lg px-3 text-xs font-bold transition",
        active
          ? "border border-gray-200 bg-white text-gray-950 shadow-sm dark:border-[#39414d] dark:bg-[#20242b] dark:text-white"
          : "text-gray-500 hover:bg-gray-100 hover:text-gray-950 dark:text-gray-400 dark:hover:bg-[#20242b] dark:hover:text-white",
      )}
    >
      {label}
    </button>
  );
}

function ControlPanel({
  copy,
  locale,
  onlyKappa,
  selectedAffinityTypes,
  searchQuery,
  onClearAffinity,
  onSearch,
  onSave,
  onSelectAll,
  onToggleKappa,
  onToggleAffinity,
  onUnselectAll,
  setSearchQuery,
}: {
  copy: (typeof roadmapCopy)[Locale];
  locale: Locale;
  onlyKappa: boolean;
  selectedAffinityTypes: QuestAffinityType[];
  searchQuery: string;
  onClearAffinity: () => void;
  onSearch: () => void;
  onSave: () => void;
  onSelectAll: () => void;
  onToggleKappa: () => void;
  onToggleAffinity: (affinityType: QuestAffinityType) => void;
  onUnselectAll: () => void;
  setSearchQuery: (value: string) => void;
}) {
  return (
    <section className="space-y-3 rounded-lg border border-gray-200 bg-white p-4 shadow-sm dark:border-[#2a3038] dark:bg-[#181c21]">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-end">
        <div className="relative min-w-0 flex-1 lg:max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            type="search"
            aria-label={copy.searchPlaceholder}
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                onSearch();
              }
            }}
            placeholder={copy.searchPlaceholder}
            className="h-10 w-full rounded-lg border border-gray-200 bg-white pl-9 pr-3 text-sm outline-none transition focus:border-orange-400 dark:border-[#2a3038] dark:bg-[#20242b]"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <ActionButton icon={<Search className="h-4 w-4" />} label={copy.searchPlaceholder} onClick={onSearch} />
          <ActionButton icon={<CheckSquare className="h-4 w-4" />} label={copy.selectAll} onClick={onSelectAll} />
          <ActionButton icon={<Square className="h-4 w-4" />} label={copy.unselectAll} onClick={onUnselectAll} />
          <ActionButton icon={<Check className="h-4 w-4" />} label={copy.save} onClick={onSave} />
        </div>
      </div>
      <div className="grid gap-3 border-t border-gray-100 pt-3 dark:border-[#2a3038] lg:grid-cols-[minmax(0,1fr)_auto]">
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-gray-200 bg-gray-50 p-3 dark:border-[#2a3038] dark:bg-[#20242b]/60">
          <span className="mr-1 text-sm font-black text-gray-900 dark:text-white">
            {copy.affinityFilter}
          </span>
          <button
            type="button"
            aria-pressed={selectedAffinityTypes.length === 0}
            onClick={onClearAffinity}
            className={cn(
              "h-8 rounded-md border px-2.5 text-xs font-bold transition",
              selectedAffinityTypes.length === 0
                ? "border-orange-300 bg-orange-50 text-orange-700 dark:border-orange-500/50 dark:bg-orange-500/10 dark:text-orange-300"
                : "border-gray-200 bg-white text-gray-600 hover:border-orange-300 dark:border-[#39414d] dark:bg-[#181c21] dark:text-gray-300",
            )}
          >
            {copy.all}
          </button>
          {affinityTypes.map((affinityType, index) => {
            const active = selectedAffinityTypes.includes(affinityType);
            return (
              <button
                key={affinityType}
                type="button"
                aria-pressed={active}
                onClick={() => onToggleAffinity(affinityType)}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-md border bg-white px-2 text-xs font-bold text-gray-600 transition dark:bg-[#181c21] dark:text-gray-300",
                  active
                    ? "border-orange-300 bg-orange-50 ring-1 ring-orange-200 dark:border-orange-500/50 dark:bg-orange-500/10 dark:ring-orange-500/20"
                    : "border-gray-200 hover:border-orange-300 dark:border-[#39414d]",
                )}
              >
                <QuestAffinityBadge
                  affinityType={affinityType}
                  compact
                  locale={locale}
                  className="size-5 shadow-none"
                />
                {affinityType === "main_quest" ? copy.mainQuest : `Lv.${index + 1}`}
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-3 rounded-lg border border-gray-200 bg-gray-50 p-3 dark:border-[#2a3038] dark:bg-[#20242b]/60">
          <span className="shrink-0 text-sm font-black text-gray-900 dark:text-white">
            {copy.kappaFilter}
          </span>
          <button
            type="button"
            aria-pressed={onlyKappa}
            onClick={onToggleKappa}
            className={cn(
              "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border bg-white px-2.5 text-xs font-bold transition dark:bg-[#181c21]",
              onlyKappa
                ? "border-purple-300 bg-purple-50 text-purple-700 ring-1 ring-purple-200 dark:border-purple-500/50 dark:bg-purple-500/10 dark:text-purple-300 dark:ring-purple-500/20"
                : "border-gray-200 text-gray-600 hover:border-purple-300 hover:text-purple-700 dark:border-[#39414d] dark:text-gray-300 dark:hover:border-purple-500 dark:hover:text-purple-300",
            )}
          >
            <Eye className="size-3.5" />
            {copy.kappa}
          </button>
        </div>
      </div>
    </section>
  );
}

function ActionButton({
  icon,
  label,
  onClick,
  active = false,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex h-10 items-center justify-center gap-2 rounded-lg border px-3 text-sm font-bold transition",
        active
          ? "border-purple-300 bg-purple-50 text-purple-700 dark:border-purple-500/40 dark:bg-purple-500/10 dark:text-purple-300"
          : "border-gray-200 bg-white text-gray-700 hover:border-orange-300 hover:text-orange-500 dark:border-[#2a3038] dark:bg-[#20242b] dark:text-gray-300 dark:hover:border-orange-500 dark:hover:text-orange-300",
      )}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

type ServerProgressTab = "Kappa" | "Rebirth";
type ChecklistTab = "Kappa" | RebirthLevel;
const checklistTabs = ["Kappa", ...rebirthLevels] as const;
const checklistStorageKey = "roadmap-rebirth-checklist-v1";
const checklistFocus = "focus-visible:outline-2 focus-visible:outline-orange-500 focus-visible:outline-offset-[-2px]";
const checklistButton = "inline-flex shrink-0 items-center justify-center rounded-lg border border-line p-2 text-sm font-semibold hover:bg-surface-elevated disabled:opacity-40";
const checklistCopy = {
  ko: {
    saved: "이 브라우저에 저장했어요.", failed: "이 브라우저에 저장할 수 없어요.", empty: "체크리스트를 불러올 수 없어요.",
    fir: "인레이드", prev: "이전 탭", next: "다음 탭",
    title: (level: number) => `환생 (New Beginning) · 프레스티지 ${level}`,
    categories: { PMC: "PMC 피규어", Scav: "Scav 피규어", Boss: "보스 피규어", Trader: "상인 피규어" },
    eligibility: (quantity: number, kinds: number) => `아래 중 아무거나 ${quantity}개 · ${kinds}종 인정`,
    groupedRule: (quantity: number, total: number) => `PMC · Scav · 보스 · 상인 분류마다 아무 피규어나 ${quantity}개씩 (총 ${total}개)`,
    specificRule: (total: number) => `아래 피규어 ${total}종을 1개씩`,
    collectorRule: (total: number) => `아래 물품 ${total}종을 1개씩 (펜스에게 전달)`,
  },
  en: {
    saved: "Saved in this browser.", failed: "Could not save in this browser.", empty: "The checklist could not be loaded.",
    fir: "Found in raid", prev: "Previous tabs", next: "Next tabs",
    title: (level: number) => `New Beginning · Prestige ${level}`,
    categories: { PMC: "PMC figurine", Scav: "Scav figurine", Boss: "Boss figurine", Trader: "Trader figurine" },
    eligibility: (quantity: number, kinds: number) => `Any ${quantity} below · ${kinds} eligible types`,
    groupedRule: (quantity: number, total: number) => `Any ${quantity} figurines per category: PMC, Scav, boss and trader (${total} total)`,
    specificRule: (total: number) => `One of each of the ${total} figurines below`,
    collectorRule: (total: number) => `Hand over one of each of the ${total} items below to Fence`,
  },
  ja: {
    saved: "このブラウザーに保存しました。", failed: "このブラウザーに保存できませんでした。", empty: "チェックリストを読み込めませんでした。",
    fir: "レイド内入手", prev: "前のタブ", next: "次のタブ",
    title: (level: number) => `転生 (New Beginning) · プレステージ ${level}`,
    categories: { PMC: "PMC フィギュア", Scav: "Scav フィギュア", Boss: "ボスのフィギュア", Trader: "トレーダーのフィギュア" },
    eligibility: (quantity: number, kinds: number) => `以下から任意の${quantity}個 · 対象${kinds}種`,
    groupedRule: (quantity: number, total: number) => `PMC・Scav・ボス・トレーダーの各分類から任意の${quantity}個（計${total}個）`,
    specificRule: (total: number) => `以下のフィギュア${total}種を1個ずつ`,
    collectorRule: (total: number) => `以下のアイテム${total}種を1個ずつFenceに渡す`,
  },
} as const;

function shortFigurineName(item: QuestDetailItem, locale: Locale) {
  const name = getLocalizedName(item, locale);
  return name.replace(/\s*\([^()]*[A-Za-z][^()]*\)\s*$/, "")
    .replace(/\s*(?:figurines?|피규어|フィギュア)$/i, "").trim() || name;
}

function ProgressTrackerPanel({
  copy, locale, progress, rebirth, isSaving, selectedKappaItems, selectedRebirthItems, onReset, onSave, onToggleKappa, onAdjustFirstRebirth,
}: {
  copy: (typeof roadmapCopy)[Locale];
  locale: Locale;
  progress: ProgressItemResponse | null;
  rebirth: RebirthObjective[][];
  isSaving: boolean;
  selectedKappaItems: string[];
  selectedRebirthItems: string[];
  onReset: (type: ServerProgressTab) => void;
  onSave: () => void;
  onToggleKappa: (itemId: string) => void;
  onAdjustFirstRebirth: (goal: RebirthObjective, change: -1 | 1) => void;
}) {
  const text = checklistCopy[locale];
  const [isExpanded, setIsExpanded] = useState(false);
  const [activeTab, setActiveTab] = useState<ChecklistTab>("Kappa");
  const [localDraft, setLocalDraft] = useState<Record<number, string[]>>({});
  const [localNotice, setLocalNotice] = useState("");
  const [overflow, setOverflow] = useState({ left: false, right: false });
  const tabStrip = useRef<HTMLDivElement>(null);
  const tabButtons = useRef(new Map<ChecklistTab, HTMLButtonElement>());
  const serverTab = activeTab === "Kappa" ? "Kappa" : activeTab === 1 ? "Rebirth" : null;
  const objectives = activeTab === "Kappa" ? [] : rebirth[activeTab - 1];
  const grouped = activeTab !== "Kappa" && activeTab <= 4;
  const draft = activeTab === "Kappa" ? selectedKappaItems : activeTab === 1 ? selectedRebirthItems : localDraft[activeTab] ?? [];
  const items = activeTab === "Kappa" ? (progress?.allKappaItemList ?? []).map(({ item }) => item) : objectives.flatMap((goal) => goal.items);
  const blocked = !!serverTab && (!progress || isSaving);

  useEffect(() => {
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(checklistStorageKey) ?? "{}");
      if (!stored || typeof stored !== "object") return;
      setLocalDraft(Object.fromEntries(Object.entries(stored).flatMap(([level, values]) =>
        /^[2-6]$/.test(level) && Array.isArray(values)
          ? [[level, values.filter((value): value is string => typeof value === "string")]]
          : [],
      )));
    } catch {}
  }, []);

  useEffect(() => {
    const strip = tabStrip.current;
    if (!strip) return;
    const update = () => setOverflow({
      left: strip.scrollLeft > 1,
      right: strip.scrollLeft + strip.clientWidth + 1 < strip.scrollWidth,
    });
    update();
    const observer = new ResizeObserver(update);
    observer.observe(strip);
    strip.addEventListener("scroll", update, { passive: true });
    return () => {
      observer.disconnect();
      strip.removeEventListener("scroll", update);
    };
  }, [isExpanded]);

  function getTabTitle(tab: ChecklistTab) {
    return tab === "Kappa" ? copy.itemProgressKappa : `${copy.itemProgressRebirth} ${tab}`;
  }

  function getTabIcon(tab: ChecklistTab) {
    return tab === "Kappa"
      ? "https://assets.tarkov.dev/5c093ca986f7740a1867ab12-8x.webp"
      : `https://assets.tarkov.dev/prestige-${tab}-image.webp`;
  }

  function goalCount(goal: RebirthObjective, tab: RebirthLevel, selected: string[]) {
    const count = tab === 1
      ? filterChecklistSelection(selected, goal.items).length
      : selected.filter((id) => id === goal.id).length;
    return Math.min(goal.quantity, count);
  }

  function progressFor(tab: ChecklistTab) {
    if (tab === "Kappa") {
      const available = progress?.allKappaItemList ?? [];
      return { done: filterChecklistSelection(selectedKappaItems, available).length, total: available.length };
    }
    const goals = rebirth[tab - 1];
    const selected = tab === 1 ? selectedRebirthItems : localDraft[tab] ?? [];
    if (tab <= 4) return {
      done: goals.reduce((count, goal) => count + goalCount(goal, tab, selected), 0),
      total: goals.reduce((count, goal) => count + goal.quantity, 0),
    };
    const available = goals.flatMap((goal) => goal.items);
    return { done: filterChecklistSelection(selected, available).length, total: available.length };
  }

  function selectTab(tab: ChecklistTab, focus = false) {
    setActiveTab(tab);
    setLocalNotice("");
    const button = tabButtons.current.get(tab);
    if (focus) button?.focus({ preventScroll: true });
    button?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  function onTabKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = checklistTabs.length - 1;
    const next = { ArrowLeft: (index + last) % checklistTabs.length, ArrowRight: (index + 1) % checklistTabs.length, Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    selectTab(checklistTabs[next], true);
  }

  function updateLocal(update: (current: string[]) => string[]) {
    if (typeof activeTab !== "number" || activeTab === 1) return;
    setLocalNotice("");
    setLocalDraft((current) => ({ ...current, [activeTab]: update(current[activeTab] ?? []) }));
  }

  function saveActive() {
    if (serverTab) {
      onSave();
      return;
    }
    if (typeof activeTab !== "number") return;
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(checklistStorageKey) ?? "{}");
      const valid = grouped
        ? objectives.flatMap((goal) => Array<string>(goalCount(goal, activeTab, draft)).fill(goal.id))
        : filterChecklistSelection(draft, items);
      localStorage.setItem(checklistStorageKey, JSON.stringify({ ...(saved && typeof saved === "object" ? saved : {}), [activeTab]: valid }));
      setLocalNotice(text.saved);
    } catch {
      setLocalNotice(text.failed);
    }
  }

  function toggleItem(id: string) {
    if (activeTab === "Kappa") onToggleKappa(id);
    else updateLocal((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  }

  function adjustGoal(goal: RebirthObjective, change: -1 | 1) {
    if (activeTab === "Kappa") return;
    if (activeTab === 1) {
      onAdjustFirstRebirth(goal, change);
      return;
    }
    updateLocal((current) => {
      if (change > 0) return goalCount(goal, activeTab, current) < goal.quantity ? [...current, goal.id] : current;
      const index = current.indexOf(goal.id);
      return current.filter((_, itemIndex) => itemIndex !== index);
    });
  }

  const { done, total } = progressFor(activeTab);
  const rate = total ? Math.round(done / total * 100) : 0;
  const questSlug = activeTab === "Kappa" ? "collector" : activeTab === 1 ? "new-beginning" : `new-beginning-${activeTab}`;
  const questName = activeTab === "Kappa" ? "Collector" : activeTab === 1 ? "New Beginning" : `New Beginning ${activeTab}`;
  const rule = activeTab === "Kappa" ? text.collectorRule(total) : grouped
    ? text.groupedRule(objectives[0]?.quantity ?? 0, total)
    : text.specificRule(total);

  return (
    <section className="overflow-hidden rounded-lg border border-line bg-surface shadow-sm">
      <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <button type="button" aria-expanded={isExpanded} aria-controls="roadmap-checklist" onClick={() => setIsExpanded(!isExpanded)} className={`flex min-w-0 flex-1 items-center gap-4 rounded-lg text-left ${checklistFocus}`}>
          <Image src={getTabIcon(activeTab)} alt="" width={56} height={56} className="rounded-lg border border-line bg-surface-elevated object-contain p-1" />
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-semibold text-orange-700 dark:text-orange-300">{copy.itemProgressTitle}</span>
            <span className="block text-xl font-black">{activeTab === "Kappa" ? getTabTitle(activeTab) : text.title(activeTab)}</span>
          </span>
          {isExpanded ? <ChevronUp aria-hidden="true" size={18} /> : <ChevronDown aria-hidden="true" size={18} />}
        </button>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" disabled={blocked || !total} className={`${checklistButton} ${checklistFocus} gap-2`} onClick={() => serverTab ? onReset(serverTab) : updateLocal(() => [])}><RotateCcw aria-hidden="true" size={16} />{copy.reset}</button>
          <button type="button" disabled={blocked || !total} className={`${checklistButton} ${checklistFocus} gap-2`} onClick={saveActive}><Save aria-hidden="true" size={16} />{copy.save}</button>
        </div>
      </div>
      <div className="border-t border-line px-5 py-4">
        <div className="mb-2 flex justify-between text-sm font-semibold"><span>{copy.complete}</span><span className="tabular-nums">{done}/{total} · {rate}%</span></div>
        <div role="progressbar" aria-label={copy.complete} aria-valuenow={rate} className="h-2 overflow-hidden rounded-full bg-surface-elevated">
          <div className="h-full rounded-full bg-orange-500 transition-[width] motion-reduce:transition-none" style={{ width: `${rate}%` }} />
        </div>
      </div>
      <div id="roadmap-checklist" hidden={!isExpanded} className="border-t border-line">
        {isExpanded && <>
          <div className="flex items-center gap-1 px-3 pt-4 sm:px-5">
            {overflow.left && <button type="button" aria-label={text.prev} className={`${checklistButton} ${checklistFocus}`} onClick={() => tabStrip.current?.scrollBy({ left: -150 })}><ChevronLeft size={16} /></button>}
            <div ref={tabStrip} role="tablist" aria-label={copy.itemProgressTitle} className="flex min-w-0 flex-1 gap-2 overflow-x-auto [scrollbar-width:none]">
              {checklistTabs.map((tab, index) => {
                const tally = progressFor(tab);
                return <button key={tab} ref={(button) => { if (button) tabButtons.current.set(tab, button); else tabButtons.current.delete(tab); }} id={`roadmap-checklist-tab-${tab}`} type="button" role="tab" aria-selected={tab === activeTab} aria-controls="roadmap-checklist-panel" tabIndex={tab === activeTab ? 0 : -1} onClick={() => selectTab(tab)} onKeyDown={(event) => onTabKey(event, index)} className={cn(
                  `${checklistFocus} inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border px-3 py-2 text-sm font-bold`,
                  tab === activeTab ? "border-orange-400 bg-orange-50 text-orange-800 dark:border-orange-500/60 dark:bg-orange-500/10 dark:text-orange-300" : "border-line hover:bg-surface-elevated",
                )}>
                  <Image src={getTabIcon(tab)} alt="" width={24} height={24} className="size-6 object-contain" />
                  {getTabTitle(tab)} <span className="text-xs font-medium tabular-nums">{tally.done}/{tally.total}</span>
                </button>;
              })}
            </div>
            {overflow.right && <button type="button" aria-label={text.next} className={`${checklistButton} ${checklistFocus}`} onClick={() => tabStrip.current?.scrollBy({ left: 150 })}><ChevronRight size={16} /></button>}
          </div>
          <div id="roadmap-checklist-panel" role="tabpanel" aria-labelledby={`roadmap-checklist-tab-${activeTab}`} tabIndex={0} className={`space-y-3 p-5 ${checklistFocus}`}>
            {total > 0 && <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm text-gray-600 dark:text-gray-300">
              <span><Link href={`/quest/detail/${questSlug}`} className="font-bold text-orange-700 underline underline-offset-2 dark:text-orange-300">{questName}</Link> — {rule}</span>
              {(activeTab === "Kappa" || objectives.some((goal) => goal.foundInRaid)) && <span className="rounded bg-orange-100 px-1.5 py-0.5 text-xs font-semibold text-orange-900 dark:bg-orange-500/15 dark:text-orange-200">{text.fir}</span>}
            </p>}
            {localNotice && <p role="status" className="text-sm">{localNotice}</p>}
            {!total ? <p role="status" className="text-sm">{text.empty}</p> : grouped && typeof activeTab === "number" ? (
              <ul className="space-y-3">
                {objectives.map((goal) => {
                  const count = goalCount(goal, activeTab, draft);
                  const category = goal.label.en.match(/\b(PMC|Scav|Boss|Trader) figurine\b/i)?.[1]?.toLowerCase();
                  const categoryKey = (["PMC", "Scav", "Boss", "Trader"] as const).find((key) => key.toLowerCase() === category);
                  const label = categoryKey ? text.categories[categoryKey] : goal.label[locale] || goal.label.en;
                  const canAdd = activeTab !== 1 || progress?.allRebirthList.some(({ id }) => goal.items.some((item) => item.id === id));
                  const done = count >= goal.quantity;
                  const partial = count > 0 && !done;
                  return <li key={goal.id} className={`rounded-lg border p-3 transition-colors ${done ? "border-emerald-400 bg-emerald-50 dark:border-emerald-500/60 dark:bg-emerald-500/10" : partial ? "border-orange-400 bg-orange-50 dark:border-orange-500/55 dark:bg-orange-500/[.08]" : "border-line bg-surface-elevated"}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold">{label}</h3>
                        <p className="mt-0.5 text-xs text-gray-600 dark:text-gray-300">{text.eligibility(goal.quantity, goal.items.length)}</p>
                      </div>
                      <div className="flex items-center gap-2 tabular-nums">
                        <button aria-label={`${label} −1`} type="button" disabled={blocked || !count} onClick={() => adjustGoal(goal, -1)} className={`${checklistButton} ${checklistFocus} size-8`}>−</button>
                        <span className={`inline-flex h-[26px] min-w-12 items-center justify-center rounded-full px-2 text-[13px] font-bold ${done ? "text-emerald-700 dark:text-emerald-300" : partial ? "bg-orange-100 text-orange-700 dark:bg-orange-500/[.18] dark:text-orange-300" : "text-gray-600 dark:text-gray-300"}`}>{count}/{goal.quantity}</span>
                        {done ? <span role="img" aria-label={{ko:"완료",en:"Done",ja:"完了"}[locale]} className="grid size-8 place-items-center rounded-lg bg-emerald-500 text-white"><Check size={16} strokeWidth={3}/></span> : <button aria-label={`${label} +1`} type="button" disabled={blocked || !canAdd} onClick={() => adjustGoal(goal, 1)} className={`${checklistButton} ${checklistFocus} size-8`}>+</button>}
                      </div>
                    </div>
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {goal.items.map((item) => (
                        <li key={item.id} className="flex w-[72px] flex-col items-center gap-1 rounded-md border border-line bg-surface px-1 py-2 text-center">
                          {item.image && <Image src={item.image} alt="" width={32} height={32} className="size-8 object-contain" />}
                          <span className="text-xs leading-tight break-words">{shortFigurineName(item, locale)}</span>
                        </li>
                      ))}
                    </ul>
                  </li>;
                })}
              </ul>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-7 xl:grid-cols-8">
                {items.map((item) => <ProgressItemCard key={item.id} item={item} locale={locale} selected={draft.includes(item.id)} disabled={blocked} onToggle={() => toggleItem(item.id)} />)}
              </div>
            )}
          </div>
        </>}
      </div>
    </section>
  );
}

function ProgressItemCard({
  item,
  locale,
  selected,
  onToggle,
  disabled,
}: {
  item: QuestDetailItem;
  locale: Locale;
  selected: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  const itemName = getLocalizedName(item, locale);

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={selected}
      disabled={disabled}
      className={cn(
        "group relative flex min-h-40 focus-visible:outline-2 focus-visible:outline-orange-500 disabled:opacity-60 flex-col overflow-hidden rounded-lg border p-3 text-left transition hover:-translate-y-0.5 hover:shadow-md",
        selected
          ? "border-emerald-400 bg-emerald-50 dark:border-emerald-500/60 dark:bg-emerald-500/10"
          : "border-gray-200 bg-gray-50 hover:border-orange-300 dark:border-[#2a3038] dark:bg-[#20242b] dark:hover:border-orange-500",
      )}
    >
      <span className="relative flex aspect-square w-full items-center justify-center rounded-md bg-white p-2 dark:bg-[#181c21]">
        {item.image && <Image
          src={item.image}
          alt=""
          width={128}
          height={128}
          className={cn(
            "h-full w-full object-contain transition duration-200 group-hover:scale-105",
            selected ? "brightness-75" : "",
          )}
        />}
        {selected ? (
          <span className="absolute inset-0 flex items-center justify-center rounded-md bg-black/15">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg">
              <Check className="h-6 w-6" />
            </span>
          </span>
        ) : null}
      </span>
      <span className="mt-3 line-clamp-2 text-center text-xs font-bold text-gray-800 dark:text-gray-100">
        {itemName}
      </span>
    </button>
  );
}

function StatsPanel({
  copy,
  onlyKappa,
  stats,
}: {
  copy: (typeof roadmapCopy)[Locale];
  onlyKappa: boolean;
  stats: RoadmapStats;
}) {
  const progress = onlyKappa ? stats.kappaCompleteRate : stats.overallProgressRate;

  return (
    <section className="rounded-lg border border-gray-200 bg-white p-5 shadow-sm dark:border-[#2a3038] dark:bg-[#181c21]">
      <div className="mb-4 flex items-center gap-2">
        <span className="h-2 w-2 rounded-full bg-orange-500" />
        <h2 className="text-sm font-black">{copy.dashboard}</h2>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard color="bg-blue-500" label={copy.allQuest} rate={100} value={stats.allCount} />
        <StatsCard
          color="bg-orange-500"
          label={copy.kappaQuest}
          rate={stats.kappaQuestRate}
          value={stats.kappaCount}
        />
        <StatsCard
          color="bg-emerald-500"
          label={copy.completedKappa}
          rate={stats.kappaCompleteRate}
          value={stats.kappaCompleteCount}
        />
        {!onlyKappa ? (
          <StatsCard
            color="bg-purple-500"
            label={copy.completedQuest}
            rate={stats.completeRate}
            value={stats.completeCount}
          />
        ) : null}
      </div>
      <div className="mt-5 border-t border-gray-200 pt-4 dark:border-[#2a3038]">
        <div className="mb-2 flex items-center justify-between text-sm">
          <span className="font-bold text-gray-600 dark:text-gray-300">{copy.progress}</span>
          <span className="font-black text-orange-500">{Math.round(progress)}%</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-[#20242b]">
          <div className="h-full rounded-full bg-orange-500" style={{ width: `${progress}%` }} />
        </div>
      </div>
    </section>
  );
}

function StatsCard({
  color,
  label,
  rate,
  value,
}: {
  color: string;
  label: string;
  rate: number;
  value: number;
}) {
  return (
    <div className="rounded-lg bg-gray-50 p-3 dark:bg-[#20242b]">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2 text-sm font-bold text-gray-600 dark:text-gray-300">
          <span className={cn("h-3 w-3 shrink-0 rounded-full", color)} />
          <span className="truncate">{label}</span>
        </span>
        <span className="rounded bg-white px-2 py-0.5 text-xs font-black dark:bg-[#181c21]">
          {value}
        </span>
      </div>
      <div className="h-1.5 rounded-full bg-gray-200 dark:bg-[#111418]">
        <div className={cn("h-full rounded-full transition-all duration-500", color)} style={{ width: `${rate}%` }} />
      </div>
    </div>
  );
}

const searchFocusRing = "ring-4 ring-orange-600 ring-offset-4 ring-offset-white dark:ring-orange-300 dark:ring-offset-[#111418]";

function QuestFlowNode(props: NodeProps<RoadmapFlowNode>) {
  const name = getLocalizedName(
    {
      name_en: props.data.name_en,
      name_ko: props.data.name_ko,
      name_ja: props.data.name_ja,
    },
    props.data.locale,
  );

  function openQuestDetail() {
    window.open(`/quest/detail/${props.data.normalizedName}`, "_blank", "noopener,noreferrer");
  }

  return (
    <div
      className={cn(
        "group relative flex min-h-32 min-w-60 flex-col rounded-xl transition duration-200",
        "hover:scale-105 hover:shadow-2xl",
        props.data.searchFocused && searchFocusRing,
      )}
      style={{
        opacity: props.data.hiddenByKappa ? 0 : props.data.dimmedByAffinity && !props.data.searchFocused ? 0.2 : 1,
        pointerEvents: props.data.hiddenByKappa ? "none" : "auto",
      }}
    >
      <div className={cn("h-full rounded-xl bg-linear-to-br p-1 shadow-lg", getNodeColor(props.data.traderId))}>
        <div
          className={cn(
            "relative flex h-full min-h-30 flex-col justify-center rounded-lg border-2 bg-white p-4 pt-10 text-center dark:bg-[#232a33]",
            props.data.completed
              ? "border-emerald-400 dark:border-emerald-400"
              : "border-gray-200 dark:border-[#47515f]",
          )}
        >
          <QuestAffinityBadge
            affinityType={props.data.affinityType}
            locale={props.data.locale}
            className="absolute left-3 top-3 z-10 text-[10px]"
          />
          <div className="absolute right-3 top-3">
            <input
              id={`roadmap-quest-${props.data.id}`}
              type="checkbox"
              checked={props.data.completed}
              onChange={(event) => props.data.onToggle?.(props.data, event.target.checked)}
              className="sr-only"
            />
            <label
              htmlFor={`roadmap-quest-${props.data.id}`}
              className={cn(
                "flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border-2 transition",
                props.data.completed
                  ? "border-emerald-500 bg-emerald-500 text-white"
                  : "border-gray-300 bg-white hover:border-emerald-400 dark:border-[#647184] dark:bg-[#1a2028]",
              )}
            >
              {props.data.completed ? <Check className="h-4 w-4" /> : null}
            </label>
          </div>

          <button
            type="button"
            onClick={openQuestDetail}
            className="mx-auto max-w-52 text-balance text-lg font-black leading-tight text-gray-800 transition hover:text-orange-500 dark:text-gray-100 dark:hover:text-orange-300"
          >
            {name}
          </button>
          <div className="relative mt-2 flex items-center justify-center text-xs text-gray-500 dark:text-gray-400">
            <span>Lv.{props.data.minPlayerLevel}</span>
            <ExternalLink className="absolute left-1/2 h-3.5 w-3.5 translate-x-8 opacity-0 transition group-hover:opacity-100" />
          </div>

          {props.data.kappaRequired ? (
            <div className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-orange-500 px-2 py-1 text-xs font-black text-white">
              <Zap className="h-3 w-3" />
              Kappa
            </div>
          ) : null}

          {props.data.completed ? (
            <div className="pointer-events-none absolute inset-0 rounded-lg bg-emerald-400/15" />
          ) : null}
        </div>
      </div>

      <Handle
        type="target"
        position={Position.Left}
        className="h-3 w-3 border-2 border-white bg-sky-500 dark:border-[#232a33]"
        isConnectable={props.isConnectable}
      />
      <Handle
        type="source"
        position={Position.Right}
        className="h-3 w-3 border-2 border-white bg-sky-500 dark:border-[#232a33]"
        isConnectable={props.isConnectable}
      />
    </div>
  );
}

function TraderFlowNode(props: NodeProps<RoadmapFlowNode>) {
  const name = getLocalizedName(
    {
      name_en: props.data.name_en,
      name_ko: props.data.name_ko,
      name_ja: props.data.name_ja,
    },
    props.data.locale,
  );

  function openTraderQuestList() {
    window.open(`/quest/${props.data.normalizedName}`, "_blank", "noopener,noreferrer");
  }

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={openTraderQuestList}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openTraderQuestList();
        }
      }}
      className={cn("group relative min-h-56 min-w-52 cursor-pointer rounded-2xl text-left transition hover:scale-105 hover:shadow-2xl", props.data.searchFocused && searchFocusRing)}
    >
      <div className={cn("h-full rounded-2xl bg-linear-to-br p-1 shadow-lg", getNodeColor(props.data.traderId))}>
        <div className="h-full overflow-hidden rounded-xl border-2 border-gray-200 bg-white dark:border-[#47515f] dark:bg-[#232a33]">
          <div className="flex justify-center px-4 pb-4 pt-8">
            <div className="relative h-28 w-28 overflow-hidden rounded-full ring-4 ring-white dark:ring-[#2f3945]">
              <Image src={props.data.image} alt={name} fill sizes="112px" className="object-cover" />
            </div>
          </div>
          <h3 className="truncate px-4 pb-4 text-center text-lg font-black">{name}</h3>
        </div>
      </div>
      <Handle type="target" position={Position.Left} className="h-3 w-3 bg-sky-500" />
      <Handle type="source" position={Position.Right} className="h-3 w-3 bg-sky-500" />
    </div>
  );
}
