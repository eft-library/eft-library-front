/** 은신처 화면 부품이 같이 쓰는 모양 */
export const card = "rounded-xl border border-line bg-surface";
export const muted = "text-gray-600 dark:text-gray-300";
export const focusRing = "focus-visible:outline-2 focus-visible:outline-accent";
export const plainButton = `inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-line bg-surface px-3.5 text-sm font-bold hover:bg-surface-elevated ${focusRing}`;
export const primaryButton = "inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-orange-700 px-5 text-sm font-extrabold text-white hover:bg-orange-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent dark:bg-orange-300 dark:text-orange-950 dark:hover:bg-orange-200";
/** 묶음 안에서 하나를 고르는 단추 */
export const segmentGroup = "inline-flex shrink-0 gap-0.5 rounded-lg border border-line bg-surface-elevated p-1";
export const segment = (selected: boolean) =>
  `rounded-md px-3 py-1.5 text-sm whitespace-nowrap ${focusRing} ${selected ? "bg-surface font-extrabold text-orange-700 shadow-sm dark:text-orange-300" : "font-semibold hover:bg-surface"}`;
/** 켜고 끄는 거르기 단추 */
export const toggle = (on: boolean) =>
  `inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 py-1 text-left text-sm font-semibold ${focusRing} ${on ? "border-orange-300 bg-orange-50 text-orange-800 dark:border-orange-400/40 dark:bg-orange-400/10 dark:text-orange-200" : "border-line hover:bg-surface-elevated"}`;
export const doneText = "text-emerald-700 dark:text-emerald-300";
