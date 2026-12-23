import type { Bank, GameState, MapPlace, PercentPuzzle, SportLineup, SportRecord, TenQuestion } from "./types";
import trips from "../content/resan.json";
import lists from "../content/topp10.json";
import events from "../content/tidslinjen.json";
import finals from "../content/final.json";
import tiebreaks from "../content/utslag.json";
import puzzles from "../content/procenten.json";
import brain from "../content/hjarnslappet.json";
import trivia from "../content/trivia.json";
import topics from "../content/pingpong.json";
import places from "../content/narmast.json";
import music from "../content/musik.json";
import flock from "../content/flocken.json";
import ten from "../content/tiokampen.json";
import sport from "../content/sport.json";
import bids from "../content/budkrig.json";
import scales from "../content/skalan.json";
import films from "../content/film.json";
import rooms from "../content/knuffrummen.json";
import kids from "../content/barn.json";

/** Frågebanken. Importeras bara av servern, så att svaren aldrig skickas till mobilerna. */
export const bank: Bank = {
  trips,
  lists,
  events,
  finals,
  tiebreaks,
  puzzles: puzzles as PercentPuzzle[],
  brain,
  trivia,
  topics,
  places: places as MapPlace[],
  music,
  flock,
  ten: ten as TenQuestion[],
  bids,
  scales,
  films,
  rooms: rooms.filter((r) => !("kids" in r)),
  sport: { athletes: sport.athletes, lineups: sport.lineups as SportLineup[], records: sport.records as SportRecord[] },
};

/** Barnläget: lättare frågor. Kategorier utan barnfrågor är spärrade (se KIDS_BLOCKED). */
export const kidsBank: Bank = {
  ...bank,
  trivia: kids.trivia,
  brain: kids.brain,
  events: kids.events,
  finals: kids.finals,
  tiebreaks: kids.tiebreaks,
  topics: kids.topics,
  bids: kids.bids,
  ten: kids.ten as TenQuestion[],
  puzzles: kids.puzzles as PercentPuzzle[],
  places: bank.places.filter((p) => p.kids),
  films: bank.films.filter((f) => f.kids),
  rooms: rooms.filter((r) => "kids" in r),
};

export function bankFor(s: GameState | null): Bank {
  return s?.settings.kids ? kidsBank : bank;
}
