/** 초성만 이어서 치면 자판이 두 글자를 하나로 합침: ㄹㅍ → ㄿ */
const mergedConsonants: Record<string, string> = {
  ㄳ: "ㄱㅅ", ㄵ: "ㄴㅈ", ㄶ: "ㄴㅎ", ㄺ: "ㄹㄱ", ㄻ: "ㄹㅁ", ㄼ: "ㄹㅂ", ㄽ: "ㄹㅅ", ㄾ: "ㄹㅌ", ㄿ: "ㄹㅍ", ㅀ: "ㄹㅎ", ㅄ: "ㅂㅅ",
};

/** 띄어쓰기·기호를 빼고 비교: "그래픽카드" 로 쳐도 "GPU 그래픽 카드" 가 나옴 */
export function normalizeSearchText(value: string) {
  return value
    .toLowerCase()
    .replace(/[\s\-_.,()[\]"“”'’·/]+/g, "")
    .replace(/[ㄳㄵㄶㄺ-ㅀㅄ]/g, (letter) => mergedConsonants[letter] ?? letter);
}

const initialConsonants = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";

/** 그래픽 카드 → ㄱㄹㅍㅋㄷ */
export function toInitialConsonants(value: string) {
  return Array.from(value, (letter) => {
    const index = letter.charCodeAt(0) - 0xac00;
    return index >= 0 && index < 11172 ? initialConsonants[Math.floor(index / 588)] : letter;
  }).join("");
}

export function isInitialConsonantQuery(keyword: string) {
  return /^[ㄱ-ㅎ]{2,}$/.test(keyword);
}

/** 이름들 가운데 하나라도 검색어를 담고 있는지. keyword 는 normalizeSearchText 를 거친 값 */
export function matchesSearchText(names: readonly (string | null)[], keyword: string) {
  const isInitials = isInitialConsonantQuery(keyword);
  return !keyword || names.some((name) => {
    const text = normalizeSearchText(name ?? "");
    return (isInitials ? toInitialConsonants(text) : text).includes(keyword);
  });
}
