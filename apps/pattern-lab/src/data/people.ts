const FIRST = ["Ada", "Alan", "Grace", "Linus", "Margaret", "Dennis", "Barbara", "Ken", "Frances", "John", "Radia", "Tim", "Hedy", "Edsger", "Katherine", "Donald", "Sophie", "Niklaus", "Anita", "Guido", "Shafi", "Bjarne", "Lynn", "Vint", "Joan", "Leslie", "Mary", "Brian", "Evelyn", "James"]
const LAST = ["Lovelace", "Turing", "Hopper", "Torvalds", "Hamilton", "Ritchie", "Liskov", "Thompson", "Allen", "McCarthy", "Perlman", "Berners-Lee", "Lamarr", "Dijkstra", "Johnson", "Knuth", "Wilson", "Wirth", "Borg", "van Rossum", "Goldwasser", "Stroustrup", "Conway", "Cerf", "Clarke", "Lamport", "Keller", "Kernighan", "Boyd", "Gosling", "Abbott", "Baker", "Carter", "Diaz", "Evans", "Fischer", "Garcia", "Hughes", "Ito", "Jensen", "Khan", "Lopez", "Moreau", "Nakamura", "Olsen", "Petrov", "Quinn", "Rossi", "Silva", "Tanaka"]

const PEOPLE = FIRST.map((first, index) => `${first} ${LAST[index]}`)

const COUNTRIES = ["Argentina", "Australia", "Austria", "Belgium", "Brazil", "Canada", "Chile", "China", "Colombia", "Czechia", "Denmark", "Egypt", "Finland", "France", "Germany", "Greece", "Hungary", "India", "Indonesia", "Ireland", "Israel", "Italy", "Japan", "Kenya", "Mexico", "Morocco", "Netherlands", "New Zealand", "Nigeria", "Norway", "Peru", "Poland", "Portugal", "Romania", "South Africa", "South Korea", "Spain", "Sweden", "Switzerland", "Turkey", "Ukraine", "United Kingdom", "United States", "Vietnam"]

const CITIES: Record<string, string[]> = {
  Japan: ["Tokyo", "Osaka", "Kyoto", "Sapporo", "Fukuoka"],
  France: ["Paris", "Lyon", "Marseille", "Toulouse", "Nice"],
  Brazil: ["São Paulo", "Rio de Janeiro", "Brasília", "Salvador"],
  Canada: ["Toronto", "Montreal", "Vancouver", "Calgary"],
}

const PLANS = ["Free", "Starter", "Team", "Enterprise"]

function searchPeople(query: string, delay = 700): Promise<string[]> {
  const words = query.trim().toLowerCase()
  return new Promise((resolve) =>
    setTimeout(() => resolve(words ? PEOPLE.filter((name) => name.toLowerCase().includes(words)) : []), delay)
  )
}

function manyNames(count: number): string[] {
  const names: string[] = []
  for (let index = 0; index < count; index++) {
    names.push(`${FIRST[index % FIRST.length]} ${LAST[Math.floor(index / FIRST.length) % LAST.length]}`)
  }
  return names
}

export { CITIES, COUNTRIES, manyNames, PEOPLE, PLANS, searchPeople }
