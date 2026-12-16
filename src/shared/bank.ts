import type { Bank } from "./types";
import trips from "../content/resan.json";
import lists from "../content/topp10.json";
import events from "../content/tidslinjen.json";
import finals from "../content/final.json";
import tiebreaks from "../content/utslag.json";

/** Frågebanken. Importeras bara av servern, så att svaren aldrig skickas till mobilerna. */
export const bank: Bank = { trips, lists, events, finals, tiebreaks };
