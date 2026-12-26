import type { Snapshot } from "./tag";

export type CategoryId =
  | "resan"
  | "topp10"
  | "tidslinjen"
  | "procenten"
  | "hjarnslappet"
  | "litar"
  | "duellen"
  | "pingpong"
  | "narmast"
  | "musik"
  | "flocken"
  | "tiokampen"
  | "sport"
  | "budkrig"
  | "skalan"
  | "girig"
  | "hinderbana"
  | "film"
  | "knuffrummen"
  | "datten";

export const CATEGORY_IDS: CategoryId[] = [
  "resan",
  "topp10",
  "tidslinjen",
  "procenten",
  "hjarnslappet",
  "litar",
  "duellen",
  "pingpong",
  "narmast",
  "musik",
  "flocken",
  "tiokampen",
  "sport",
  "budkrig",
  "skalan",
  "girig",
  "hinderbana",
  "film",
  "knuffrummen",
  "datten",
];

export const CATEGORY_INFO: Record<CategoryId, { name: string; short: string }> = {
  resan: {
    name: "Resan",
    short: "Ledtrådar om en plats, från svåra till lätta. Stoppa tåget när ni vet!",
  },
  topp10: {
    name: "Topp 10",
    short: "Tio dolda svar. Lagen svarar varannan gång. Chansa vidare eller stanna och spara potten.",
  },
  tidslinjen: {
    name: "Tidslinjen",
    short: "Placera händelser rätt i tiden. Ett fel och omgångens kort är borta.",
  },
  procenten: {
    name: "Procenten",
    short: "Logiska gåtor. Ett lag i taget väljer hur svårt, sedan får alla lag samma fråga.",
  },
  hjarnslappet: {
    name: "Hjärnsläppet",
    short: "Fem luriga frågor med två svar. Rätt ger +1, rätt inom 5 sekunder +2, fel −1.",
  },
  litar: {
    name: "Litar ni på mig?",
    short: "En i laget svarar i hemlighet. Resten gissar om svaret var rätt.",
  },
  duellen: {
    name: "Duellen",
    short: "Spelare 1 mot spelare 1, sedan 2 mot 2 och så vidare. Fem frågor per duell, snabbast rätt vinner frågan. Flest rätt vinner duellen (+2).",
  },
  pingpong: {
    name: "Ping-pong",
    short: "Lagen turas om att ge svar inom ett ämne. Varje lag har 60 sekunder som bara går på er tur, och varje rätt svar ger 10 sekunder till. Vinnaren får 4 poäng, tvåan 2 och trean 1.",
  },
  narmast: {
    name: "Närmast vinner",
    short: "Fem frågor på jordgloben, städer och sevärdheter: slutplaceringen ger 6, 3 eller 1 poäng. Sist tre flaggor på en gång: 1 poäng per nål i rätt land.",
  },
  musik: {
    name: "Musik",
    short: "Del 1: låten från emojis. Del 2: vad handlar låten om? Tryck Jag vet och säg låt och artist inom 10 sekunder: rätt +1, fel −1.",
  },
  flocken: {
    name: "Flocken",
    short: "Frågor utan rätt svar. Alla svarar i hemlighet, och den som tänker som flest får poäng.",
  },
  tiokampen: {
    name: "Tiokampen",
    short: "En fråga, tio alternativ. Lagen turas om att svara. Rätt fyller potten: stanna och säkra, eller chansa vidare. Fel tömmer den. Flest säkrade svar på varje fråga 4 poäng, tvåan 2, trean 1.",
  },
  sport: {
    name: "Sport",
    short: "Gissa idrottaren på tre ledtrådar (3, 2 eller 1 poäng), startelvor där två spelare saknas och världsrekord där närmast vinner.",
  },  budkrig: {
    name: "Budkrig",
    short: "Alla lag bjuder samtidigt i hemlighet: hur många svar i ämnet klarar ni? Högsta budet har 30 sekunder att leverera högt. Klarat +3, annars får de andra lagen +2.",
  },  skalan: {
    name: "Skalan",
    short: "En i laget ser ett hemligt tal 1–100 på en skala, t.ex. kallt–varmt, och ger en ledtråd. Laget gissar var på skalan, och motståndarna säger högre eller lägre. Kräver minst två i varje lag.",
  },
  girig: {
    name: "Girig",
    short: "Fem rundor med tre tal. Lagen pratar och bluffar, sedan låser alla i hemlighet. Bara den som är ensam om sitt tal får det i potten. Störst pott 4 poäng, tvåan 2, trean 1.",
  },
  hinderbana: {
    name: "Hinderbanan",
    short: "Alla lag springer samma bana samtidigt. Tryck för att hoppa över hindren. Farten ökar hela tiden. Längst löpning får 4 poäng, tvåan 2 och trean 1.",
  },
  film: {
    name: "Gissa filmen",
    short: "Fyra filmer som egna affischer. Bilden ritas i tre steg och blir tydligare: svara tidigt för 3, 2 eller 1 poäng.",
  },
  knuffrummen: {
    name: "Knuffrummen",
    short: "Knuffa resväskor till rätt plattor så att dörren öppnas. Tre rum, från lätt till svårt, och alla lag löser samma rum samtidigt. Först ut får 4 poäng, tvåan 2 och trean 1.",
  },
  datten: {
    name: "Datten",
    short: "Kull i ett rum fullt av möbler, ramper och lådor. En från varje lag springer. Den som har datten är snabbast, men den som har den när tiden är slut åker ut.",
  },
};

// ---------- Frågebank ----------

export interface Trip {
  id: string;
  answer: string;
  accept?: string[];
  clues: string[]; // 5 ledtrådar, svårast först
  image?: TripImage;
}

/** Fritt licensierat foto (Wikimedia Commons), visas när svaret avslöjas. */
export interface TripImage {
  url: string;
  credit: string;
  license: string;
  source: string;
}

export interface TopList {
  id: string;
  question: string;
  answers: { text: string; accept?: string[] }[]; // exakt 10
}

export interface TimelineEvent {
  id: string;
  text: string;
  year: number;
}

export interface FinalQuestion {
  id: string;
  question: string;
  options: string[];
  correct: number;
}

export interface TiebreakQuestion {
  id: string;
  question: string;
  answer: number;
  unit?: string;
}

/** Flervalsfråga, används i Hjärnsläppet, Litar ni på mig? och Duellen. */
export interface ChoiceQuestion {
  id: string;
  question: string;
  options: string[];
  correct: number;
}

export type PercentLevel = 90 | 50 | 10 | 1;

export interface PercentPuzzle {
  id: string;
  level: PercentLevel;
  question: string;
  answer: string;
  accept?: string[];
  /** Svaret måste stämma bokstav för bokstav (t.ex. koder). */
  exact?: boolean;
}

export interface PingTopic {
  id: string;
  topic: string;
  /** Öppet ämne: svar som inte finns i listan döms av ett annat lag. */
  open?: boolean;
  answers: { text: string; accept?: string[] }[];
}

export interface MapPlace {
  id: string;
  name: string;
  /** Med i barnläget (känd plats, flagga eller sevärdhet). */
  kids?: boolean;
  /** Kort förtydligande, t.ex. land, så att platsen inte går att förväxla. */
  hint?: string;
  lat: number;
  lon: number;
  /** "flag": pricka rätt land (lat/lon = landets mitt). "sight": foto på sevärdheten. Annars en namngiven plats. */
  type?: "flag" | "sight";
  /** Landets ISO-nummer i world-atlas (flaggfrågor). */
  country?: string;
  flag?: string;
  image?: TripImage;
}

export interface MusicLine {
  id: string;
  line: string;
  song: string;
  by: string;
}

/** Del 2 i Musik: en textrad eller en beskrivning av låten. Laget säger låt och artist högt. */
export interface MusicClue {
  id: string;
  text: string;
  song: string;
  by: string;
}

export interface FlockQuestion {
  id: string;
  question: string;
  options: string[];
}

export interface TenQuestion {
  id: string;
  question: string;
  /** Svarsalternativen för varje påstående, t.ex. ["Ja", "Nej"]. */
  options: string[];
  /** Exakt tio påståenden med rätt svar (index i options). */
  items: { text: string; answer: number }[];
}

/** Sport: gissa idrottaren, tre ledtrådar från svår till lätt. */
export interface SportAthlete {
  id: string;
  answer: string;
  accept?: string[];
  clues: string[];
}

/** Sport: en startelva, rad för rad från målvakten. */
export interface SportLineup {
  id: string;
  title: string;
  rows: string[][];
  /** Fler godkända stavningar per spelare. */
  accept?: Record<string, string[]>;
}

/** Sport: ett världsrekord. Meter eller sekunder. */
export interface SportRecord {
  id: string;
  event: string;
  answer: number;
  unit: "m" | "s";
  holder: string;
}

export interface BidTopic {
  id: string;
  topic: string;
}

export interface ScalePair {
  id: string;
  left: string;
  right: string;
}

/** Gissa filmen: en egen affisch i tre steg, svårast först. */
export interface Film {
  id: string;
  answer: string;
  accept?: string[];
  year: number;
  /** Med i barnläget. */
  kids?: boolean;
  bg: string;
  /** SVG-innehåll (300×400) som läggs ovanpå varandra. Egna ritningar, aldrig efter originalaffischen. */
  layers: string[];
}

/** Tre rum i Knuffrummen, från lätt till svårt. Tecknen förklaras i push.ts. */
export interface PushSet {
  id: string;
  kids?: boolean;
  rooms: { rows: string[]; /** Kortaste lösningen. */ sol: string }[];
}

export interface Bank {
  rooms: PushSet[];
  films: Film[];
  trips: Trip[];
  lists: TopList[];
  events: TimelineEvent[];
  finals: FinalQuestion[];
  tiebreaks: TiebreakQuestion[];
  puzzles: PercentPuzzle[];
  brain: ChoiceQuestion[];
  trivia: ChoiceQuestion[];
  topics: PingTopic[];
  places: MapPlace[];
  music: { lines: MusicLine[]; about: MusicClue[] };
  flock: FlockQuestion[];
  ten: TenQuestion[];
  bids: BidTopic[];
  scales: ScalePair[];
  sport: { athletes: SportAthlete[]; lineups: SportLineup[]; records: SportRecord[] };
}

// ---------- Spelets tillstånd (bara på servern) ----------

export interface Player {
  id: string;
  name: string;
  teamId: string | null;
  order: number;
  connected: boolean;
}

export interface Team {
  id: string;
  name: string;
  color: string;
  score: number;
  /** Antal spelare i laget (sätts i lobbyn, viktigt när laget delar en telefon). */
  size?: number;
  /** Namn på lagets spelare (för lag som delar telefon). */
  names?: string[];
}

export type Phase = "lobby" | "choose" | "intro" | "round" | "standings" | "final" | "tiebreak" | "finished";

export type Verdict = "correct" | "wrong" | "pending";

export interface ResanRound {
  kind: "resan";
  tripId: string;
  clueIndex: number;
  step: "clues" | "reveal";
  answers: Record<string, { text: string; points: number; verdict: Verdict }>;
  /** Lag som vill gå vidare till nästa ledtråd direkt. */
  nextVotes?: string[];
}

export interface Topp10Feed {
  teamId: string;
  text: string;
  result: "correct" | "wrong" | "duplicate" | "timeout";
}

export interface Topp10Team {
  pot: number;
  status: "active" | "stopped" | "busted";
}

export interface Topp10Round {
  kind: "topp10";
  listId: string;
  turnTeamId: string;
  teams: Record<string, Topp10Team>;
  found: (string | null)[];
  step: "answer" | "decide" | "done";
  feed: Topp10Feed[];
}

/** Facit för lagets senaste placering. */
export interface TimelineResult {
  index: number; // vilken händelse i omgången
  eventId: string;
  correct: boolean;
  placement: number | null; // null = hann inte placera
  timeline: string[]; // tidslinjen som den såg ut när laget placerade
  roundCards: string[]; // omgångens kort innan placeringen (försvinner vid fel)
}

export interface TimelineTeam {
  timeline: string[];
  roundCards: string[];
  status: "active" | "stopped" | "busted" | "finished";
  placement: number | null;
  /** Saknas i spel som startade innan fältet fanns. */
  result?: TimelineResult | null;
  decided: boolean;
}

export interface TimelineRound {
  kind: "tidslinjen";
  startId: string;
  events: string[];
  index: number;
  step: "place" | "decide" | "done";
  teams: Record<string, TimelineTeam>;
}

export interface PercentRound {
  kind: "procenten";
  question: number; // 0-baserat, vilken fråga i omgången
  step: "level" | "answer" | "reveal";
  /** Antal frågor i omgången (ett lag väljer svårighet per fråga, i tur och ordning). */
  questions?: number;
  /** Lagen i den ordning de väljer svårighet. */
  order?: string[];
  /** När svarstiden började (ms). */
  answerStart?: number | null;
  teams: Record<
    string,
    {
      level: PercentLevel | null;
      puzzleId: string | null;
      answer: string | null;
      /** När laget svarade (ms), för bonusen till det lag som svarar rätt först. */
      answeredAt?: number | null;
      correct: boolean | null;
      bonus?: boolean;
      total: number;
    }
  >;
}

export interface BrainRound {
  kind: "hjarnslappet";
  questions: string[];
  index: number;
  step: "question" | "reveal";
  answers: Record<string, (number | null)[]>;
  /** När frågan visades (ms). */
  questionStart?: number;
  /** Hur många ms det tog för laget att svara, per fråga. */
  times?: Record<string, (number | null)[]>;
}

export interface TrustRound {
  kind: "litar";
  step: "answer" | "reveal";
  /** Vilken fråga i omgången (0-baserat). */
  index: number;
  /** Poängen hittills i omgången. */
  points: Record<string, number>;
  teams: Record<
    string,
    {
      answererId: string;
      questionId: string;
      answer: number | null;
      guess: "right" | "wrong" | null;
      solo: boolean;
      /** Laget har en telefon men flera spelare: den skickas till svararen och sedan tillbaka. */
      shared?: boolean;
    }
  >;
}

export interface DuelRound {
  kind: "duellen";
  questions: string[];
  index: number;
  /** "ready": paus innan varje duell så att rätt spelare hinner ta telefonen. */
  step: "ready" | "question" | "result" | "done";
  /** Lag vars duellant tryckt Redo. */
  ready?: string[];
  /** Vilken duell (0-baserat) och hur många det blir: lika många som spelarna i det största laget, men tre vid en mot en. */
  duel: number;
  duels: number;
  /** Duellanten per lag och duell. Mindre lag låter någon spela flera gånger. */
  lineup: Record<string, string[]>;
  /** Aktuella duellanter (lineup för aktuell duell). */
  duelists: Record<string, string>;
  /** Vunna frågor i aktuell duell. */
  hits: Record<string, number>;
  /** Vunna dueller i omgången. */
  wins: Record<string, number>;
  /** Frågor spelade i aktuell duell. */
  asked: number;
  /** Vinnaren av den senast avgjorda duellen (null = oavgjord). */
  duelWinner?: string[] | null;
  locked: string[];
  winner: string | null;
}

export interface PingRound {
  kind: "pingpong";
  topicId: string;
  turnTeamId: string;
  step: "answer" | "judge" | "done";
  said: { teamId: string; text: string; slot: number | null }[];
  pending: { teamId: string; text: string; judgeTeamId: string } | null;
  out: { teamId: string; reason: "time" | "repeat" | "wrong" }[];
  /** Millisekunder kvar för lag som har svarat minst en gång. */
  clock?: Record<string, number>;
}

export interface MapPin {
  lat: number;
  lon: number;
}

export interface NearRound {
  kind: "narmast";
  places: string[];
  index: number;
  step: "place" | "result" | "done";
  /** pins[lagId][platsindex] */
  pins: Record<string, (MapPin | null)[]>;
  /** Sista frågan: tre flaggor samtidigt, en nål per flagga (1 poäng per nål i rätt land). */
  flags?: string[];
  flagPins?: Record<string, (MapPin | null)[] | null>;
}

export interface MusicRound {
  kind: "musik";
  lines: string[];
  /** Del 2: textrader (värdens egna) eller beskrivningar, kopierade in i omgången. */
  clues: { text: string; song: string; by: string; own?: boolean }[];
  /** "buzz" = emojigåtan, "lyric" = textraden / vad låten handlar om. */
  part: "buzz" | "lyric";
  index: number;
  step: "listen" | "answer" | "judge" | "result" | "done";
  buzz: { teamId: string; playerId: string } | null;
  votes: Record<string, boolean>;
  /** Utfallet av "Jag vet" på den aktuella raden. */
  verdict: boolean | null;
  points: Record<string, number>;
}

export interface FlockRound {
  kind: "flocken";
  questions: string[];
  index: number;
  step: "answer" | "result" | "done";
  /** Alla svar per lag på aktuell fråga (en per spelare). */
  answers: Record<string, number[]>;
  /** Vilka telefoner som svarat (när alla har egen telefon). */
  answeredBy: string[];
  /** Vem som gav varje svar (namn), i samma ordning som answers. */
  answerNames?: Record<string, string[]>;
  /** Antal svar i flocken per lag. Räknas om i slutet om lagen är olika stora. */
  points: Record<string, number>;
}

export interface TenRound {
  kind: "tiokampen";
  questions: string[];
  index: number;
  /** "turn": laget vars tur det är väljer ett alternativ och svarar, eller stannar och säkrar potten. */
  step: "turn" | "result" | "done";
  /** Turordningen för den aktuella frågan. */
  order: string[];
  turn: string | null;
  /** Tagna påståenden: vem som svarade och om det var rätt. */
  taken: Record<number, { teamId: string; option: number; correct: boolean }>;
  /** Det senast besvarade påståendet i frågan, så att alla ser om det var rätt. */
  last?: number;
  status: Record<string, "in" | "stopped" | "out">;
  pots: Record<string, number>;
  /** Placeringspoäng för den senaste frågan, när den är slut. */
  gained?: Record<string, number>;
  /** Placeringspoäng i hela omgången. */
  points: Record<string, number>;
}

export type RoundState =
  | ResanRound
  | Topp10Round
  | TimelineRound
  | PercentRound
  | BrainRound
  | TrustRound
  | DuelRound
  | PingRound
  | NearRound
  | MusicRound
  | FlockRound
  | TenRound
  | SportRound
  | BidRound
  | ScaleRound
  | GreedRound
  | HurdleRound
  | FilmRound
  | PushRound
  | TagRound;

export interface TagRound {
  kind: "datten";
  /** "ready": telefonen lämnas till löparen. "run": alla springer i samma rum. */
  step: "ready" | "run" | "done";
  heat: number;
  /** Vem som springer varje runda, per lag. */
  lineup: Record<string, string[]>;
  ready: string[];
  firstMap: number;
  seed: number;
  startAt: number;
  /** Lagen i varje spelad runda, med vinnaren först. */
  placings: string[][];
}

export interface PushRound {
  kind: "knuffrummen";
  setId: string;
  /** "count": nedräkning. "play": alla lag löser rummen samtidigt. */
  step: "count" | "play" | "done";
  startedAt: number;
  /** Dragen i rummet laget är i, och när varje rum klarades (ms från start). */
  teams: Record<string, { moves: string; at: number[] }>;
}

export interface FilmRound {
  kind: "film";
  films: string[];
  index: number;
  step: "answer" | "result" | "done";
  /** Hur många steg utöver det första som är ritade (0–2). */
  level: number;
  answers: Record<string, { text: string; points: number; ok: boolean }>;
  /** Lag som vill se nästa steg direkt. */
  nextVotes: string[];
  points: Record<string, number>;
}

export interface GreedRound {
  kind: "girig";
  index: number;
  /** "talk": 30 s prat och bluff. "lock": kaptenerna låser i hemlighet. */
  step: "talk" | "lock" | "result" | "done";
  /** Lagets låsta tal (index i rundans tal), null = inte låst. */
  picks: Record<string, number | null>;
  /** Vad varje lag fick i den senaste rundan. */
  gained: Record<string, number>;
  pots: Record<string, number>;
}

export interface HurdleRound {
  kind: "hinderbana";
  /** "ready": telefonen lämnas till löparen. "run": alla springer samtidigt. */
  step: "ready" | "run" | "done";
  heat: number;
  /** Vem som springer varje löpning, per lag. */
  lineup: Record<string, string[]>;
  ready: string[];
  /** Banans frö: samma frö ger samma bana på alla mobiler. */
  seed: number;
  easy: boolean;
  /** Serverns tid när löpningen börjar. */
  startAt: number;
  /** Meter för de lag som åkt ut i den här löpningen. */
  out: Record<string, number>;
  /** Meter per löpning. */
  results: Record<string, number[]>;
}

export interface ScaleRound {
  kind: "skalan";
  /** En tur per lag: vem som ger ledtråden, vilken skala och det hemliga talet. */
  turns: { teamId: string; giver: string | null; scaleId: string; target: number }[];
  index: number;
  /** "clue": ledtrådsgivaren ser talet och säger ledtråden. "guess": medspelarna drar reglaget. "counter": motståndarna säger högre eller lägre. */
  step: "clue" | "guess" | "counter" | "result" | "done";
  guess: number | null;
  counter: Record<string, "higher" | "lower">;
  /** Poäng på den senaste turen. */
  gained: Record<string, number>;
  points: Record<string, number>;
}

export interface BidRound {
  kind: "budkrig";
  topics: string[];
  index: number;
  /** "pick": varje lag väljer vem som ska svara (ämnet är dolt). "bid": alla lag bjuder samtidigt i hemlighet. "deliver": högsta budet säger svaren högt. */
  step: "pick" | "bid" | "deliver" | "result" | "done";
  /** Lag som valt vem som svarar. */
  picked?: string[];
  /** Lag som delar telefon: vilken spelare (1-baserat) som svarar. */
  answererNum?: Record<string, number>;
  order: string[];
  /** Dolda bud. */
  bids: Record<string, { bid: number; at: number }>;
  /** Lika högsta bud: de lagen bjuder igen (höjer eller står kvar) tills ett lag ensamt har högst. */
  tied?: string[];
  tieBid?: number;
  /** När varje lag lämnade sitt första bud (avgör om ingen vill höja). */
  firstAt?: Record<string, number>;
  high: { teamId: string; bid: number } | null;
  /** Vem i varje lag som ska svara (bjuder gör någon annan i laget). */
  answerer: Record<string, string | null>;
  /** Laget som räknar godkända svar. */
  judge: string | null;
  count: number;
  success: boolean | null;
  points: Record<string, number>;
}

export type SportQuestionType = "athlete" | "lineup" | "record";

export interface SportAnswer {
  text?: string;
  /** Gissa idrottaren: poängnivån laget stoppade på. */
  points?: number;
  names?: string[];
  value?: number;
}

export interface SportRound {
  kind: "sport";
  questions: { type: SportQuestionType; id: string; hidden?: number[] }[];
  index: number;
  step: "answer" | "result" | "done";
  /** Lagets svar på aktuell fråga. */
  answers: Record<string, SportAnswer>;
  /** Gissa idrottaren: vilken ledtråd som visas, och lag som vill ha nästa direkt. */
  clueIndex?: number;
  nextVotes?: string[];
  points: Record<string, number>;
}

export interface FinalState {
  /** "answers": alla ser vad lagen svarat, men inte vad som är rätt. */
  step: "bet" | "question" | "answers" | "reveal";
  questionId: string;
  bets: Record<string, number>;
  answers: Record<string, number>;
  deltas: Record<string, number>;
}

export interface TiebreakState {
  step: "question" | "answers" | "reveal";
  questionId: string;
  teamIds: string[];
  answers: Record<string, number>;
}

export type BoosterType = "joker" | "sabotage" | "stold";

export interface Boosters {
  /** Boosters som varje lag redan använt (en av varje per spel). */
  used: Record<string, BoosterType[]>;
  /** Aktiverade inför nästa kategori. */
  pending: { teamId: string; type: BoosterType; target?: string }[];
}

export interface GameState {
  code: string;
  hostId: string | null;
  players: Player[];
  teams: Team[];
  settings: { rounds: number; kids?: boolean };
  phase: Phase;
  roundNo: number;
  chooserIndex: number;
  categoryUses: Record<CategoryId, number>;
  used: string[];
  deadline: number | null;
  /** Minispel: en enda kategori spelas för sig, utan omgångar, boosters och final. */
  mini?: boolean;
  /** Vald kategori som förklaras innan omgången börjar (fasen intro). */
  introCategory?: CategoryId | null;
  round: RoundState | null;
  lastRoundResult: { category: CategoryId; deltas: Record<string, number>; notes?: string[] } | null;
  boosters?: Boosters;
  final: FinalState | null;
  tiebreak: TiebreakState | null;
  winners: string[] | null;
  nextOrder: number;
  updatedAt: number;
  /** Värdens egna textrader till Musik (visas aldrig för spelarna i förväg). */
  customLyrics?: { text: string; song: string; by: string }[];
  /** När spelet startade (för röster och höjdpunkter). */
  startedAt?: number;
  /** Poängen per omgång, i ordning (till slutskärmens höjdpunkter). */
  log?: RoundLog[];
  /** Snabbaste rätta svaret i Hjärnsläppet. */
  fastest?: { teamId: string; ms: number } | null;
  /** Spelarnas tummar upp/ner för kategorierna efter spelet. */
  votes?: Record<string, Partial<Record<CategoryId, 1 | -1>>>;
}

export interface RoundLog {
  category: CategoryId | "final";
  deltas: Record<string, number>;
}

// ---------- Meddelanden från mobilen ----------

export type Action =
  | { type: "join"; name: string; create?: boolean }
  /** En spelare utan lag lämnar spelet (t.ex. för att ta över en annan plats). */
  | { type: "leaveGame" }
  | { type: "setKids"; kids: boolean }
  /** Tumme upp (1), ner (−1) eller ta bort (0) för en spelad kategori. */
  | { type: "voteCategory"; category: CategoryId; vote: 1 | -1 | 0 }
  | { type: "setTeam"; teamId: string }
  | { type: "addTeam" }
  | { type: "renameTeam"; teamId: string; name: string }
  | { type: "setRounds"; rounds: number }
  | { type: "start" }
  /** Värden spelar en valfri kategori för sig, från lobbyn eller efter förra minispelet. */
  | { type: "playMini"; category: CategoryId }
  | { type: "chooseCategory"; category: CategoryId }
  | { type: "resanAnswer"; text: string }
  | { type: "resanNext" }
  | { type: "topp10Answer"; text: string }
  | { type: "topp10Decide"; cont: boolean }
  | { type: "timelinePlace"; position: number }
  | { type: "timelineDecide"; cont: boolean }
  | { type: "judge"; teamId: string; ok: boolean }
  | { type: "percentLevel"; level: PercentLevel }
  | { type: "percentAnswer"; text: string }
  | { type: "brainAnswer"; option: number }
  | { type: "trustAnswer"; option: number }
  | { type: "trustGuess"; guess: "right" | "wrong" }
  | { type: "duelAnswer"; option: number }
  | { type: "duelReady" }
  | { type: "pingAnswer"; text: string }
  | { type: "pingJudge"; ok: boolean }
  | { type: "mapPin"; lat: number; lon: number }
  | { type: "mapFlagPins"; pins: (MapPin | null)[] }
  | { type: "musicBuzz" }
  | { type: "musicJudge"; ok: boolean }
  | { type: "setCustomLyrics"; text: string }
  | { type: "setTeamSize"; teamId: string; size: number }
  | { type: "setPlayerNames"; teamId: string; names: string[] }
  | { type: "flockAnswer"; option: number }
  | { type: "greedPick"; option: number }
  | { type: "hurdleReady" }
  /** last: laget var ensamt kvar och stoppades, det krockade inte. */
  | { type: "hurdleOut"; metres: number; last?: boolean }
  /** Ett hopp, så att de andra ser figuren hoppa. Skickas vidare direkt och sparas inte. */
  | { type: "hurdleJump"; at: number; cut: number | null }
  | { type: "tagReady" }
  /** Löparens riktning från steg n. Går direkt till rummet på servern och sparas inte. */
  | { type: "tagInput"; n: number; x: number; y: number }
  | { type: "filmAnswer"; text: string }
  | { type: "filmNext" }
  | { type: "pushMoves"; room: number; moves: string }
  | { type: "tenAnswer"; item: number; option: number }
  | { type: "tenStop" }
  | { type: "scaleClueGiven" }
  | { type: "scaleGuess"; value: number }
  | { type: "scaleCounter"; dir: "higher" | "lower" }
  | { type: "bidPick"; playerId?: string; num?: number }
  | { type: "bidRaise"; bid: number }
  | { type: "bidCount"; delta: 1 | -1 }
  | { type: "useBooster"; booster: BoosterType; target?: string }
  | { type: "sportNext" }
  | { type: "sportAnswer"; text?: string; names?: string[]; value?: number }
  | { type: "finalBet"; amount: number }
  | { type: "finalAnswer"; option: number }
  | { type: "tiebreakAnswer"; value: number }
  | { type: "skip" }
  | { type: "newGame" }
  | { type: "abortGame" };

// ---------- Det mobilen får se ----------

export interface TimelineResultView {
  index: number;
  correct: boolean;
  card: CardView;
  placement: number | null;
  /** Platsen där kortet hör hemma i `timeline`. */
  rightPlacement: number;
  timeline: CardView[];
}

export interface CardView {
  id: string;
  text: string;
  year: number;
  isNew: boolean;
}

export type RoundView =
  | {
      kind: "resan";
      step: ResanRound["step"];
      clues: string[];
      clueIndex: number;
      currentPoints: number;
      answers: Record<string, { points: number; text?: string; verdict?: Verdict }>;
      correctAnswer?: string;
      image?: TripImage;
      /** Bild under ledtrådarna (via servern, suddig i början). */
      hintImage?: string;
      nextVotes: string[];
    }
  | {
      kind: "topp10";
      step: Topp10Round["step"];
      question: string;
      turnTeamId: string;
      teams: Record<string, Topp10Team>;
      slots: ({ text: string; teamId: string | null } | null)[];
      feed: Topp10Feed[];
    }
  | {
      kind: "tidslinjen";
      step: TimelineRound["step"];
      index: number;
      total: number;
      current: { text: string; year?: number };
      teams: Record<
        string,
        {
          timeline: CardView[];
          status: TimelineTeam["status"];
          placed: boolean;
          placement: number | null;
          /** Bara för det egna laget. */
          result: TimelineResultView | null;
          decided: boolean;
          roundCards: number;
        }
      >;
    }
  | PercentView
  | BrainView
  | TrustView
  | DuelView
  | PingView
  | NearView
  | MusicView
  | FlockView
  | SportView
  | BidView
  | ScaleView
  | GreedView
  | HurdleView
  | FilmView
  | PushView
  | TagView
  | TenView;

export type TagView = {
  kind: "datten";
  step: TagRound["step"];
  heat: number;
  /** Högsta antalet rundor. Med två lag kan det ta slut tidigare. */
  heats: number;
  /** Lagen i samma ordning som figurerna i rummet. */
  order: string[];
  runners: Record<string, string>;
  /** Lag som delar en telefon: vilken spelare i laget (0-baserat) som springer. */
  shared: Record<string, number>;
  ready: string[];
  map: number;
  startAt: number;
  placings: string[][];
  /** Två lag: vunna rundor. Fler lag: poäng hittills. */
  totals: Record<string, number>;
  points?: Record<string, number>;
};

export type PushView = {
  kind: "knuffrummen";
  step: PushRound["step"];
  total: number;
  /** Rummet mitt lag är i. Saknas när laget är ute ur alla. */
  room?: { index: number; rows: string[]; moves: string };
  /** Lösningen på rummet mitt lag fastnade i, när omgången är slut. */
  solution?: string;
  /** När varje lag klarade sina rum (ms från start). */
  at: Record<string, number[]>;
  placement?: Record<string, number>;
};

export type FilmView = {
  kind: "film";
  step: FilmRound["step"];
  index: number;
  total: number;
  bg: string;
  /** Bara stegen som hittills ritats. */
  layers: string[];
  currentPoints: number;
  /** Lag som svarat, och på vilken poängnivå. */
  taken: Record<string, number>;
  nextVotes: string[];
  myAnswer?: { text: string; points: number };
  points: Record<string, number>;
  result?: { title: string; year: number; answers: FilmRound["answers"] };
};

export type GreedView = {
  kind: "girig";
  step: GreedRound["step"];
  index: number;
  total: number;
  numbers: number[];
  locked: Record<string, boolean>;
  /** Mitt lags låsta tal (index), bara för mitt lag. */
  myPick: number | null;
  /** Alla lags tal, först när alla låst. */
  picks?: Record<string, number | null>;
  gained?: Record<string, number>;
  pots: Record<string, number>;
  /** Placeringspoäng när alla fem rundor är spelade. */
  placement?: Record<string, number>;
};

export type HurdleView = {
  kind: "hinderbana";
  step: HurdleRound["step"];
  heat: number;
  heats: number;
  /** Löparens spelar-id per lag i den här löpningen. */
  runners: Record<string, string>;
  /** Lag som delar telefon: vilken spelare i laget (0-baserat) som springer. */
  shared: Record<string, number>;
  ready: string[];
  seed: number;
  easy: boolean;
  startAt: number;
  out: Record<string, number>;
  results: Record<string, number[]>;
  placement?: Record<string, number>;
};

export type ScaleView = {
  kind: "skalan";
  step: ScaleRound["step"];
  index: number;
  total: number;
  teamId: string;
  /** Den som ger ledtråden (null om laget delar telefon). */
  giver: string | null;
  left: string;
  right: string;
  /** Bara ledtrådsgivaren (eller lagets delade telefon) ser talet innan resultatet. */
  target?: number;
  guess: number | null;
  counter: Record<string, "higher" | "lower">;
  gained?: Record<string, number>;
  points: Record<string, number>;
};

export type BidView = {
  kind: "budkrig";
  step: BidRound["step"];
  index: number;
  total: number;
  topic: string;
  order: string[];
  /** Vilka lag som bjudit. Buden syns först när budgivningen är klar. */
  bidded: string[];
  bids?: Record<string, number>;
  tied?: string[];
  tieBid?: number;
  myBid?: number;
  high: BidRound["high"];
  answerer: Record<string, string | null>;
  answererNum: Record<string, number>;
  picked: string[];
  judge: string | null;
  count: number;
  success: boolean | null;
  points: Record<string, number>;
};

export type SportView = {
  kind: "sport";
  step: SportRound["step"];
  index: number;
  total: number;
  type: SportQuestionType;
  athlete?: { clues: string[]; points: number; taken: Record<string, number>; nextVotes: string[] };
  /** Startelvan; dolda spelare är null tills resultatet visas. */
  lineup?: { title: string; rows: (string | null)[][]; hidden: string[] };
  record?: { event: string; unit: "m" | "s" };
  answered: Record<string, boolean>;
  myAnswer?: SportAnswer;
  result?: {
    correct: string;
    holder?: string;
    answers: Record<string, { text: string; gained: number; ok: boolean[] }>;
  };
  points: Record<string, number>;
};

export type FlockView = {
  kind: "flocken";
  step: FlockRound["step"];
  index: number;
  total: number;
  question: string;
  options: string[];
  /** Hur många svar varje lag har lämnat, och hur många som behövs. */
  progress: Record<string, { given: number; needed: number }>;
  iAnswered: boolean;
  /** Efter frågan: antal svar per alternativ och lag, och vilka alternativ som var flocken. */
  result?: { counts: Record<string, number[]>; flock: number[]; gained: Record<string, number>; voters?: Record<string, { option: number; name: string }[]> };
  /** Antal svar i flocken hittills. */
  points: Record<string, number>;
  /** Omgångens poäng, omräknade om lagen är olika stora. */
  finalPoints: Record<string, number>;
  /** Antal spelare i det största laget, om lagen är olika stora. */
  scaledTo?: number;
};

export type TenView = {
  kind: "tiokampen";
  step: TenRound["step"];
  index: number;
  total: number;
  question: string;
  options: string[];
  /** Påståendena; svaret syns när det är taget eller frågan är slut. */
  items: { text: string; taken?: { teamId: string; option: number; correct: boolean }; answer?: number }[];
  /** Index för det senast besvarade påståendet. */
  last?: number;
  order: string[];
  turn: string | null;
  status: Record<string, "in" | "stopped" | "out">;
  pots: Record<string, number>;
  points: Record<string, number>;
  /** Placeringspoäng för frågan när den är slut. */
  gained?: Record<string, number>;
};

export type MusicView = {
  kind: "musik";
  part: MusicRound["part"];
  step: MusicRound["step"];
  index: number;
  total: number;
  line: string;
  /** Visas när någon tryckt Jag vet (eller tiden gått ut). */
  answer?: { song: string; by: string };
  buzz: { teamId: string; playerId: string } | null;
  /** Lag som ska döma, och vad de röstat (syns efteråt). */
  judges: string[];
  voted: string[];
  verdict: boolean | null;
  /** Del 2: raden är värdens egen textrad (annars en beskrivning). */
  own?: boolean;
  points: Record<string, number>;
};

export type NearView = {
  kind: "narmast";
  step: NearRound["step"];
  index: number;
  total: number;
  /** Namnet visas för flaggor och foton först efteråt. */
  place: { type: "place" | "flag" | "sight"; name?: string; hint?: string; flag?: string; image?: string; credit?: TripImage };
  /** Lagen som har satt sin nål på den aktuella platsen. */
  placed: Record<string, boolean>;
  myPin: MapPin | null;
  /** Visas efter varje plats: rätt position, alla nålar och avstånd i km. */
  result?: {
    target: MapPin;
    pins: Record<string, { pin: MapPin; km: number; inCountry?: boolean } | null>;
    winners: string[];
    /** Placeringspoäng för frågan. */
    points: Record<string, number>;
  };
  wins: Record<string, number>;
  /** Sista frågan med tre flaggor (namnen syns efteråt). */
  flags?: { flag: string; name?: string }[];
  myFlagPins?: (MapPin | null)[] | null;
  flagResult?: {
    targets: MapPin[];
    pins: Record<string, ({ pin: MapPin; inCountry: boolean } | null)[]>;
    hits: Record<string, number>;
  };
  /** Rätt satta flaggnålar (1 poäng var). */
  flagHits?: Record<string, number>;
  /** Visas när alla frågor är spelade. */
  roundWinners?: string[];
  /** Spelpoäng efter slutplacering. */
  roundPoints?: Record<string, number>;
};

export type PercentView = {
  kind: "procenten";
  step: PercentRound["step"];
  question: number;
  total: number;
  /** Laget som väljer svårighet på den här frågan. */
  chooser: string;
  teams: Record<
    string,
    {
      level: PercentLevel | null;
      hasLevel: boolean;
      puzzle?: string;
      answer?: string | null;
      hasAnswered: boolean;
      correct?: boolean | null;
      correctAnswer?: string;
      /** Laget svarade rätt först och fick bonuspoäng. */
      bonus?: boolean;
      /** Sekunder det tog att svara (visas efteråt). */
      seconds?: number | null;
      total: number;
    }
  >;
};

export type BrainView = {
  kind: "hjarnslappet";
  step: BrainRound["step"];
  index: number;
  total: number;
  current?: { question: string; options: string[] };
  answered: Record<string, boolean>;
  myAnswer?: number | null;
  summary?: {
    question: string;
    options: string[];
    correct: number;
    answers: Record<string, number | null>;
    /** Lag som svarade rätt inom 5 sekunder och fick bonus. */
    fast: string[];
  }[];
};

export type TrustView = {
  kind: "litar";
  step: TrustRound["step"];
  index: number;
  total: number;
  points: Record<string, number>;
  teams: Record<
    string,
    {
      answererId: string;
      solo: boolean;
      shared?: boolean;
      question?: string;
      options?: string[];
      answer?: number | null;
      hasAnswered: boolean;
      guess?: "right" | "wrong" | null;
      hasGuessed: boolean;
      correct?: number;
      points?: number;
    }
  >;
};

export type DuelView = {
  kind: "duellen";
  step: DuelRound["step"];
  index: number;
  total: number;
  question: string;
  options: string[];
  correct?: number;
  duel: number;
  duels: number;
  duelists: Record<string, string>;
  hits: Record<string, number>;
  wins: Record<string, number>;
  /** Satt när en duell just har avgjorts. */
  duelWinner?: string[] | null;
  /** Lag som delar telefon: vilken spelare i laget som ska hålla i telefonen (1-baserat) och hur många de är. */
  shared: Record<string, { player: number; of: number }>;
  locked: string[];
  winner: string | null;
  ready: string[];
};

export type PingView = {
  kind: "pingpong";
  step: PingRound["step"];
  topic: string;
  turnTeamId: string;
  said: { teamId: string; text: string }[];
  pending: PingRound["pending"];
  out: PingRound["out"];
  validCount: number;
  /** Sekunder kvar per lag, som de stod när turen började. */
  clock: Record<string, number>;
  winner?: string;
  points?: Record<string, number>;
};

export interface View {
  code: string;
  phase: Phase;
  serverNow: number;
  deadline: number | null;
  me: { id: string; name: string; teamId: string | null; isHost: boolean; isCaptain: boolean } | null;
  hostId: string | null;
  players: { id: string; name: string; teamId: string | null; connected: boolean }[];
  teams: (Team & { captainId: string | null })[];
  settings: { rounds: number; kids?: boolean };
  /** Bara för värden: hur många egna textrader som är sparade till Musik. */
  customLyrics?: number;
  roundNo: number;
  /** Minispel pågår: bara en kategori, ingen final. */
  mini: boolean;
  chooserTeamId: string | null;
  categories: { id: CategoryId; name: string; short: string; usesLeft: number; blocked?: string }[];
  /** Kategorin som spelas, eller som förklaras i introt. */
  currentCategory: CategoryId | null;
  round: RoundView | null;
  lastRoundResult: GameState["lastRoundResult"];
  boosters: Boosters & { open: boolean };
  final:
    | {
        step: FinalState["step"];
        question?: string;
        options?: string[];
        correct?: number;
        teams: Record<string, { bet?: number; hasBet: boolean; answer?: number; hasAnswered: boolean; delta?: number }>;
      }
    | null;
  tiebreak:
    | {
        step: TiebreakState["step"];
        question: string;
        unit?: string;
        answer?: number;
        teamIds: string[];
        answers: Record<string, { value?: number; hasAnswered: boolean }>;
      }
    | null;
  winners: string[] | null;
  /** Slutskärmen: poäng per omgång och snabbaste svaret. */
  log?: RoundLog[];
  fastest?: { teamId: string; ms: number } | null;
  myVotes?: Partial<Record<CategoryId, 1 | -1>>;
  /** Alla röster hittills, från alla spel (fylls i av servern). */
  voteTotals?: Partial<Record<CategoryId, { up: number; down: number }>>;
}

export type ServerMessage =
  | { type: "state"; build: string; view: View }
  | { type: "error"; message: string }
  | { type: "hurdleJump"; teamId: string; at: number; cut: number | null }
  /** Rummet i Datten, 20 gånger i sekunden. */
  | { type: "tag"; snap: Snapshot }
  | { type: "notFound" };
