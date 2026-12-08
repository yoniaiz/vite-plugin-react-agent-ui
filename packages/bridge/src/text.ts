function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
}

function words(text: string): string[] {
  return normalize(text).match(/[\p{L}\p{N}]+/gu) ?? []
}

function hasWords(haystack: readonly string[], needle: readonly string[]) {
  return needle.length > 0 && needle.every((word) => haystack.includes(word))
}

function sameWords(a: string, b: string) {
  return words(a).join(" ") === words(b).join(" ")
}

function asNumber(text: string) {
  return text.trim() === "" ? NaN : Number(text)
}

function sameNumber(a: string, b: string) {
  const left = asNumber(a)
  return Number.isFinite(left) && left === asNumber(b)
}

function collapse(text: string) {
  return text.replace(/\s+/g, " ").trim()
}

function quote(text: string) {
  return `"${text}"`
}

export { collapse, hasWords, normalize, quote, sameNumber, sameWords, words }
