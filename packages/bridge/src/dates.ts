import { collapse, words } from "./text"
import { isTag } from "./dom"

type When = { year?: number; month?: number; day?: number; hour?: number; minute?: number; second?: number }

type Part = "year" | "month" | "day" | "hour" | "minute" | "second" | "meridiem"

type DatePart = "year" | "month" | "day"

type Segment = { el: HTMLElement; part: Part | null }

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"]
const MONTH_PREFIX = 3
const RANGE_SPLIT = /\s+(?:to|until|till|through|thru)\s+|\s*[–—]\s*|\s+-\s+/i
const RANGE_LEAD = /^\s*(?:from|between)\s+/i
const RANGE_AND = /\s+and\s+/i
const CLOCK = /(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s*([ap])\.?\s?m\b\.?)?/i
const HOUR_ONLY = /\b(\d{1,2})\s*([ap])\.?\s?m\b\.?/i
const ISO_DAY = /(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/
const NUMERIC_DAY = /(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})\b/
const ORDINAL = /^(\d{1,2})(?:st|nd|rd|th)?$/
const BIDI = /[‎‏‪-‮⁦-⁩]/g
const DEFAULT_ORDER: DatePart[] = ["month", "day", "year"]
const TWO_DIGIT_CENTURY = 2000
const PART_WORDS: Record<string, Part> = {
  year: "year",
  years: "year",
  month: "month",
  months: "month",
  day: "day",
  days: "day",
  hour: "hour",
  hours: "hour",
  minute: "minute",
  minutes: "minute",
  second: "second",
  seconds: "second",
  meridiem: "meridiem",
  dayperiod: "meridiem",
  am: "meridiem",
  pm: "meridiem",
}
const EXTRA_PARTS = new Set(["era", "weekday", "timezonename", "timezone"])
const DATE_PARTS = new Set<Part>(["year", "month", "day"])
const NATIVE_DATES = new Set(["date", "time", "datetime-local", "month"])

function monthOf(word: string) {
  if (word.length < MONTH_PREFIX) return null
  const at = MONTHS.findIndex((month) => month.startsWith(word))
  return at < 0 ? null : at + 1
}

function fullYear(text: string) {
  const year = Number(text)
  return text.length <= 2 ? TWO_DIGIT_CENTURY + year : year
}

function timeOf(text: string): { when: When; rest: string } {
  const clock = CLOCK.exec(text)
  const hourOnly = clock ? null : HOUR_ONLY.exec(text)
  const found = clock ?? hourOnly
  if (!found) return { when: {}, rest: text }
  let hour = Number(found[1])
  const minute = clock ? Number(clock[2]) : 0
  const second = clock?.[3] ? Number(clock[3]) : undefined
  const meridiem = (clock ? clock[4] : hourOnly![2])?.toLowerCase()
  if (meridiem) {
    if (hour < 1 || hour > 12) return { when: {}, rest: text }
    hour = (hour % 12) + (meridiem === "p" ? 12 : 0)
  }
  if (hour > 23 || minute > 59 || (second !== undefined && second > 59)) return { when: {}, rest: text }
  const rest = `${text.slice(0, found.index)} ${text.slice(found.index + found[0].length)}`
  return { when: { hour, minute, ...(second !== undefined ? { second } : {}) }, rest }
}

function dayOf(text: string, order: DatePart[]): When {
  const iso = ISO_DAY.exec(text)
  if (iso) return { year: Number(iso[1]), month: Number(iso[2]), day: Number(iso[3]) }
  const numeric = NUMERIC_DAY.exec(text)
  if (numeric) {
    const a = Number(numeric[1])
    const b = Number(numeric[2])
    const dayFirst = a > 12 || (b <= 12 && order.indexOf("day") < order.indexOf("month"))
    return { year: fullYear(numeric[3]), month: dayFirst ? b : a, day: dayFirst ? a : b }
  }
  const when: When = {}
  for (const word of words(text.replace(/T(?=\d)/, " "))) {
    const month = monthOf(word)
    if (month !== null && when.month === undefined) {
      when.month = month
      continue
    }
    if (/^\d{4}$/.test(word) && when.year === undefined) {
      when.year = Number(word)
      continue
    }
    const day = ORDINAL.exec(word)
    if (day && when.day === undefined && Number(day[1]) >= 1 && Number(day[1]) <= 31) when.day = Number(day[1])
  }
  return when.month === undefined ? {} : when
}

function valid(when: When) {
  if (when.month !== undefined && (when.month < 1 || when.month > 12)) return false
  if (when.day !== undefined && (when.day < 1 || when.day > 31)) return false
  return Object.keys(when).length > 0
}

function parseWhen(text: string, order: DatePart[] = DEFAULT_ORDER): When | null {
  const { when: time, rest } = timeOf(collapse(text))
  const when = { ...dayOf(rest, order), ...time }
  return valid(when) ? when : null
}

function parseRange(text: string, order: DatePart[] = DEFAULT_ORDER): [When, When] | null {
  const plain = collapse(text)
  const lead = RANGE_LEAD.exec(plain)
  const body = lead ? plain.slice(lead[0].length) : plain
  const parts = body.split(RANGE_SPLIT)
  const pair = parts.length === 2 ? parts : lead ? body.split(RANGE_AND) : parts
  if (pair.length !== 2) return null
  const start = parseWhen(pair[0], order)
  const end = parseWhen(pair[1], order)
  if (!start || !end) return null
  for (const part of ["year", "month"] as const) {
    if (start[part] === undefined && end[part] !== undefined) start[part] = end[part]
    if (end[part] === undefined && start[part] !== undefined) end[part] = start[part]
  }
  return [start, end]
}

function sameDay(a: When, b: When) {
  return a.year === b.year && a.month === b.month && a.day === b.day
}

function sameWhen(a: When, b: When) {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)] as (keyof When)[])
  return [...keys].every((key) => (a[key] ?? 0) === (b[key] ?? 0) || (key === "second" && (a[key] === undefined || b[key] === undefined)))
}

function sameDates(read: string, expected: string, order: DatePart[] = DEFAULT_ORDER) {
  const pair = parseRange(read, order)
  const wanted = pair ? parseRange(expected, order) : null
  if (pair && wanted) return sameWhen(pair[0], wanted[0]) && sameWhen(pair[1], wanted[1])
  const one = parseWhen(read, order)
  const other = parseWhen(expected, order)
  return one !== null && other !== null && sameWhen(one, other)
}

function pad(value: number, size = 2) {
  return String(value).padStart(size, "0")
}

function iso(when: When) {
  return `${pad(when.year ?? 0, 4)}-${pad(when.month ?? 0)}-${pad(when.day ?? 0)}`
}

function partOf(el: Element): Part | null | undefined {
  for (const text of [el.getAttribute("data-type"), el.getAttribute("aria-label"), el.getAttribute("title")]) {
    const first = words(text ?? "")[0]
    if (!first) continue
    if (PART_WORDS[first]) return PART_WORDS[first]
    if (EXTRA_PARTS.has(first)) return null
  }
  return undefined
}

function segmentsOf(group: Element): Segment[] {
  return [...group.querySelectorAll<HTMLElement>("[role=spinbutton]")]
    .filter((el) => el.parentElement?.closest("[role=group]") === group && el.checkVisibility({ visibilityProperty: true }))
    .map((el) => ({ el, part: partOf(el) ?? null }))
}

function dateFieldRole(el: Element): "datefield" | "timefield" | null {
  if (el.getAttribute("role") !== "group") return null
  const spins = [...el.querySelectorAll("[role=spinbutton]")].filter((spin) => spin.parentElement?.closest("[role=group]") === el)
  if (spins.length < 2) return null
  const parts = spins.map(partOf)
  if (parts.some((part) => part === undefined)) return null
  const known = parts.filter((part): part is Part => Boolean(part))
  if (known.length < 2) return null
  return known.some((part) => DATE_PARTS.has(part)) ? "datefield" : "timefield"
}

function runsOf(segments: Segment[]): Segment[][] {
  const runs: Segment[][] = []
  let run: Segment[] = []
  for (const segment of segments) {
    if (segment.part && run.some((other) => other.part === segment.part)) {
      runs.push(run)
      run = []
    }
    run.push(segment)
  }
  if (run.length) runs.push(run)
  return runs
}

function isEmpty(el: Element) {
  return !el.hasAttribute("aria-valuenow") || el.getAttribute("aria-valuetext") === "Empty"
}

function runText(run: Segment[]) {
  if (run.every((segment) => !segment.part || isEmpty(segment.el))) return ""
  const range = document.createRange()
  range.setStartBefore(run[0].el)
  range.setEndAfter(run.at(-1)!.el)
  return collapse(range.toString().replace(BIDI, ""))
}

function dateFieldValue(group: Element): string | null {
  const texts = runsOf(segmentsOf(group)).map(runText)
  return texts.some(Boolean) ? collapse(texts.join(" – ")) : null
}

function orderOf(run: Segment[]): DatePart[] {
  const parts = run.map((segment) => segment.part).filter((part): part is DatePart => part !== null && DATE_PARTS.has(part))
  return parts.length ? parts : DEFAULT_ORDER
}

function keysFor(part: Part, when: When, twelve: boolean): string | null {
  switch (part) {
    case "year":
      return when.year === undefined ? null : pad(when.year, 4)
    case "month":
      return when.month === undefined ? null : pad(when.month)
    case "day":
      return when.day === undefined ? null : pad(when.day)
    case "hour":
      return when.hour === undefined ? null : pad(twelve ? when.hour % 12 || 12 : when.hour)
    case "minute":
      return when.hour === undefined ? null : pad(when.minute ?? 0)
    case "second":
      return when.hour === undefined ? null : pad(when.second ?? 0)
    case "meridiem":
      return when.hour === undefined ? null : when.hour >= 12 ? "P" : "A"
  }
}

function partReads(segment: Segment, when: When, twelve: boolean) {
  const { el, part } = segment
  if (!part) return true
  if (isEmpty(el)) return false
  const text = collapse(el.textContent ?? "")
  const now = Number(el.getAttribute("aria-valuenow"))
  if (part === "meridiem") {
    const pm = (when.hour ?? 0) >= 12
    if (/\bp\.?m\b/i.test(text)) return pm
    if (/\ba\.?m\b/i.test(text)) return !pm
    return now === (pm ? 1 : 0)
  }
  const wanted = Number(keysFor(part, when, twelve))
  return now === wanted || Number(text.replace(/\D/g, "")) === wanted || (part === "hour" && now === when.hour)
}

function nativeDate(el: Element): el is HTMLInputElement {
  return isTag(el, "input") && NATIVE_DATES.has(el.type)
}

function nativeValue(type: string, when: When): string | null {
  const day = when.year !== undefined && when.month !== undefined && when.day !== undefined ? iso(when) : null
  const time = when.hour !== undefined ? `${pad(when.hour)}:${pad(when.minute ?? 0)}${when.second ? `:${pad(when.second)}` : ""}` : null
  if (type === "date") return day
  if (type === "time") return time
  if (type === "month") return when.year !== undefined && when.month !== undefined ? `${pad(when.year, 4)}-${pad(when.month)}` : null
  return day && time ? `${day}T${time}` : null
}

export {
  type DatePart,
  dateFieldRole,
  dateFieldValue,
  iso,
  keysFor,
  nativeDate,
  nativeValue,
  orderOf,
  parseRange,
  parseWhen,
  partReads,
  runsOf,
  sameDates,
  sameDay,
  type Segment,
  segmentsOf,
  type When,
}
