export type CategoryId = "resan" | "topp10" | "tidslinjen";

export const CATEGORY_IDS: CategoryId[] = ["resan", "topp10", "tidslinjen"];

export const CATEGORY_INFO: Record<CategoryId, { name: string; short: string }> = {
  resan: {
    name: "Resan",
    short: "Ledtrådar om en plats, från svåra till lätta. Stoppa tåget när ni vet!",
  },
  topp10: {
    name: "Topp 10",
    short: "Tio dolda svar. Chansa vidare eller stanna och spara potten.",
  },
  tidslinjen: {
    name: "Tidslinjen",
    short: "Placera händelser rätt i tiden. Ett fel och omgångens kort är borta.",
  },
};

// ---------- Frågebank ----------

export interface Trip {
  id: string;
  answer: string;
  accept?: string[];
  clues: string[]; // 5 ledtrådar, svårast först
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

export interface Bank {
  trips: Trip[];
  lists: TopList[];
  events: TimelineEvent[];
  finals: FinalQuestion[];
  tiebreaks: TiebreakQuestion[];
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
}

export type Phase = "lobby" | "choose" | "round" | "standings" | "final" | "tiebreak" | "finished";

export type Verdict = "correct" | "wrong" | "pending";

export interface ResanRound {
  kind: "resan";
  tripId: string;
  clueIndex: number;
  step: "clues" | "reveal";
  answers: Record<string, { text: string; points: number; verdict: Verdict }>;
}

export interface Topp10Feed {
  teamId: string;
  text: string;
  result: "correct" | "wrong" | "duplicate" | "timeout";
}

export interface Topp10Round {
  kind: "topp10";
  listId: string;
  activeTeamId: string;
  stealTeamId: string | null;
  found: (string | null)[];
  pot: number;
  lostPot: number;
  step: "answer" | "decide" | "steal" | "done";
  feed: Topp10Feed[];
  deltas: Record<string, number>;
}

export interface TimelineTeam {
  timeline: string[];
  roundCards: string[];
  status: "active" | "stopped" | "busted" | "finished";
  placement: number | null;
  last: "correct" | "wrong" | null;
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

export type RoundState = ResanRound | Topp10Round | TimelineRound;

export interface FinalState {
  step: "bet" | "question" | "reveal";
  questionId: string;
  bets: Record<string, number>;
  answers: Record<string, number>;
  deltas: Record<string, number>;
}

export interface TiebreakState {
  step: "question" | "reveal";
  questionId: string;
  teamIds: string[];
  answers: Record<string, number>;
}

export interface GameState {
  code: string;
  hostId: string | null;
  players: Player[];
  teams: Team[];
  settings: { rounds: number };
  phase: Phase;
  roundNo: number;
  chooserIndex: number;
  categoryUses: Record<CategoryId, number>;
  used: string[];
  deadline: number | null;
  round: RoundState | null;
  lastRoundResult: { category: CategoryId; deltas: Record<string, number> } | null;
  final: FinalState | null;
  tiebreak: TiebreakState | null;
  winners: string[] | null;
  nextOrder: number;
  updatedAt: number;
}

// ---------- Meddelanden från mobilen ----------

export type Action =
  | { type: "join"; name: string; create?: boolean }
  | { type: "setTeam"; teamId: string }
  | { type: "addTeam" }
  | { type: "renameTeam"; teamId: string; name: string }
  | { type: "setRounds"; rounds: number }
  | { type: "start" }
  | { type: "chooseCategory"; category: CategoryId }
  | { type: "resanAnswer"; text: string }
  | { type: "topp10Answer"; text: string }
  | { type: "topp10Decide"; cont: boolean }
  | { type: "timelinePlace"; position: number }
  | { type: "timelineDecide"; cont: boolean }
  | { type: "judge"; teamId: string; ok: boolean }
  | { type: "finalBet"; amount: number }
  | { type: "finalAnswer"; option: number }
  | { type: "tiebreakAnswer"; value: number }
  | { type: "skip" }
  | { type: "newGame" };

// ---------- Det mobilen får se ----------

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
    }
  | {
      kind: "topp10";
      step: Topp10Round["step"];
      question: string;
      activeTeamId: string;
      stealTeamId: string | null;
      slots: ({ text: string; teamId: string | null } | null)[];
      pot: number;
      lostPot: number;
      feed: Topp10Feed[];
      deltas: Record<string, number>;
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
          last: TimelineTeam["last"];
          decided: boolean;
          roundCards: number;
        }
      >;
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
  settings: { rounds: number };
  roundNo: number;
  chooserTeamId: string | null;
  categories: { id: CategoryId; name: string; short: string; usesLeft: number }[];
  currentCategory: CategoryId | null;
  round: RoundView | null;
  lastRoundResult: GameState["lastRoundResult"];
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
}

export type ServerMessage =
  | { type: "state"; view: View }
  | { type: "error"; message: string }
  | { type: "notFound" };
