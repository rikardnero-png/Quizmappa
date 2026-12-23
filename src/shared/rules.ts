import type { CategoryId } from "./types";

/** Det i sällskapet som påverkar hur reglerna förklaras. */
export interface RulesContext {
  /** Antal lag i spelet. */
  teams: number;
  /** Finns det något lag med bara en spelare? */
  soloTeam: boolean;
  /** Har lagen olika många spelare? */
  unevenTeams?: boolean;
}

export interface CategoryRules {
  /** Så spelar ni, i den ordning det händer. */
  how: string[];
  /** Vad som ger poäng: [händelse, poäng]. */
  points: [string, string][];
  /** Det som är lätt att missa om poängen. */
  note?: string;
}

/** Bara så många placeringar som det finns lag. */
function places(points: number[], teams: number, first: string): [string, string][] {
  const names = [first, "Tvåa", "Trea", "Fyra"];
  return points.slice(0, teams).map((p, i) => [names[i], p ? `+${p}` : "0"]);
}

/**
 * Reglerna som visas inför varje kategori. Poängen ska stämma med konstanterna i
 * src/shared/categories/ och game.ts, vilket kontrolleras i src/test/rules.test.ts.
 */
export function categoryRules(category: CategoryId, { teams, soloTeam, unevenTeams }: RulesContext): CategoryRules {
  switch (category) {
    case "resan":
      return {
        how: [
          "Ni får fem ledtrådar om en plats, den svåraste först.",
          "Stoppa tåget och svara när ni tror att ni vet. Ni har bara ett försök.",
          "Bara ett lag kan stoppa på varje ledtråd.",
        ],
        points: [
          ["Rätt på första ledtråden", "+10"],
          ["Rätt på ledtråd 2, 3, 4 eller 5", "8, 6, 4, 2"],
          ["Fel svar", "0"],
        ],
      };
    case "topp10":
      return {
        how: [
          "En lista har tio dolda svar. Lagen turas om att gissa ett i taget.",
          "Efter ett rätt svar väljer ni nästa gång det är er tur: chansa vidare eller stanna.",
          "Svarar ni fel eller för sent är ni ute.",
        ],
        points: [
          ["Rätt svar", "+1 i potten"],
          ["Stanna", "Potten säkras"],
          ["Fel svar", "Potten töms"],
        ],
      };
    case "tidslinjen":
      return {
        how: [
          "Alla lag får samma händelse och placerar den på sin egen tidslinje.",
          "Efter varje rätt placering väljer ni: ta ett kort till eller stanna.",
          "Det kommer högst sex händelser.",
        ],
        points: [
          ["Varje rätt placerat kort", "+1"],
          ["Fel placering", "Ni förlorar alla kort"],
        ],
      };
    case "procenten":
      return {
        how: [
          "Lagen turas om att välja svårighet: hur många procent som brukar klara gåtan.",
          "Alla lag får samma gåta och svarar samtidigt.",
        ],
        points: [
          ["Rätt på 90 %", "+1"],
          ["Rätt på 50 %", "+2"],
          ["Rätt på 10 %", "+3"],
          ["Rätt på 1 %", "+6"],
          ["Snabbast, om minst två lag har rätt", "+1 extra"],
          ["Fel svar", "0"],
        ],
      };
    case "hjarnslappet":
      return {
        how: ["Fem enkla men luriga frågor med två svar att välja på.", "Nästa fråga kommer direkt när alla lag har svarat."],
        points: [
          ["Rätt inom 5 sekunder", "+2"],
          ["Rätt men långsammare", "+1"],
          ["Fel svar", "−1"],
          ["Inget svar", "0"],
        ],
      };
    case "litar":
      return {
        how: [
          "Två frågor per lag. En i laget svarar i hemlighet.",
          "Kaptenen gissar sedan: var svaret rätt eller fel?",
          ...(soloTeam ? ["Är du ensam i laget svarar du bara på frågan."] : []),
        ],
        points: [
          ["Ni litar på svaret och det är rätt", "+3"],
          ["Ni tror att svaret är fel och det är fel", "+2"],
          ["Ni gissar fel om svaret", "0"],
          ...(soloTeam ? ([["Ensam i laget: rätt svar", "+2"]] as [string, string][]) : []),
        ],
      };
    case "duellen":
      return {
        how: [
          teams === 2 && soloTeam && !unevenTeams
            ? "Ni möts i tre dueller. Tryck Redo före varje duell."
            : "En från varje lag möts i taget. Appen visar vem som ska ha telefonen.",
          "Varje duell har fem frågor. Snabbast rätt vinner frågan.",
          "Svarar du fel är du utelåst till nästa fråga.",
        ],
        points: [
          ["Flest vunna frågor i duellen", "+2"],
          ["Lika i toppen", "0"],
        ],
      };
    case "pingpong":
      return {
        how: [
          "Alla får samma ämne. Lagen turas om att skriva ett svar som passar.",
          "Varje lag börjar med 60 sekunder. Klockan går bara när det är er tur, och varje rätt svar ger 10 sekunder till.",
          "Fel svar, ett svar som redan sagts eller slut på tid: då är ni ute.",
          "Känner appen inte igen svaret får nästa lag döma.",
        ],
        points: places([4, 2, 1, 0], teams, "Sist kvar"),
      };
    case "narmast":
      return {
        how: [
          "Fem frågor om städer och sevärdheter. Snurra jordgloben och sätt er nål.",
          "Ju närmare ni är, desto bättre placering får ni på frågan. Placeringarna räknas ihop.",
          "Sist kommer tre flaggor på en gång: sätt en nål i varje land.",
        ],
        points: [
          ...places([6, 3, 1, 0], teams, "Bäst efter fem frågor"),
          ["Varje flagga i rätt land", "+1"],
        ],
      };
    case "musik":
      return {
        how: [
          "Först fem låtar som emojis, sedan fem där ni får veta vad låten handlar om.",
          "Tryck Jag vet och säg låt och artist högt inom 10 sekunder. Först till knappen får svara.",
          "De andra lagen dömer om svaret var rätt.",
        ],
        points: [
          ["Rätt svar", "+1"],
          ["Fel svar", "−1"],
        ],
      };
    case "flocken":
      return {
        how: [
          "Fyra frågor utan rätt svar. Försök tänka som alla andra.",
          "Alla spelare svarar i hemlighet, var och en för sig.",
          "Det svar som flest valt är flocken.",
        ],
        points: [
          ["Varje spelare i laget som är med i flocken", "+1"],
          ["Utanför flocken", "0"],
        ],
        ...(unevenTeams ? { note: "Lagen är olika stora, så mindre lag får sina poäng uppräknade som om de vore lika många som det största." } : {}),
      };
    case "tiokampen":
      return {
        how: [
          "Tre frågor med tio alternativ var. Lagen turas om att välja ett och svara.",
          "Varje rätt svar hamnar i er pott. När det är er tur kan ni i stället stanna och säkra den.",
          "Svarar ni fel töms potten och ni är ute till nästa fråga.",
        ],
        points: places([4, 2, 1, 0], teams, "Flest säkrade svar efter tre frågor"),
        note: "Det ni säkrat på tidigare frågor kan ni inte förlora. Inga säkrade svar ger 0 poäng.",
      };
    case "sport":
      return {
        how: [
          "Sex frågor av tre sorter.",
          "Gissa idrottaren: tre ledtrådar, ett försök och bara ett lag per ledtråd.",
          "Startelvan: skriv de två spelare som saknas.",
          "Världsrekordet: gissa resultatet.",
        ],
        points: [
          ["Idrottaren på ledtråd 1, 2 eller 3", "3, 2, 1"],
          ["Varje rätt spelare i startelvan", "+1"],
          ["Närmast världsrekordet", "+2"],
        ],
      };
    case "budkrig":
      return {
        how: [
          "Välj vem i laget som ska svara. Sedan visas ämnet.",
          "Alla lag bjuder i hemlighet: hur många svar klarar ni?",
          "Högsta budet ska säga så många svar högt på 30 sekunder. Ett annat lag räknar.",
          "Ni spelar tre ämnen.",
        ],
        points: [
          ["Laget klarar sitt bud", "+3"],
          ["Laget missar sitt bud", teams > 2 ? "+2 till alla andra lag" : "+2 till det andra laget"],
        ],
      };
    case "skalan":
      return {
        how: [
          "En i laget ser ett hemligt tal 1–100 på en skala, till exempel kallt–varmt, och säger en ledtråd högt.",
          "Resten av laget gissar var på skalan talet ligger.",
          "Motståndarna säger om talet är högre eller lägre än gissningen.",
        ],
        points: [
          ["Högst 3 steg från talet", "+4"],
          ["Högst 8 steg från talet", "+3"],
          ["Högst 14 steg från talet", "+2"],
          ["Motståndare med rätt högre eller lägre", "+1"],
        ],
      };
    case "girig":
      return {
        how: [
          "Fem rundor med tre tal att välja på. Först 30 sekunder prat, och det är tillåtet att bluffa.",
          "Sedan låser varje lag ett tal i hemlighet.",
          "Är ni ensamma om talet hamnar det i er pott. Har fler valt samma får ingen av er något.",
        ],
        points: places([4, 2, 1, 0], teams, "Störst pott efter fem rundor"),
        note: "Talen i potten avgör bara placeringen. Tom pott ger 0 poäng.",
      };
    case "hinderbana":
      return {
        how: [
          "Alla lag springer samma bana samtidigt. Tryck var som helst för att hoppa, och håll kvar för att hoppa högre.",
          "Farten ökar hela tiden. Krockar ni eller ramlar ner i ett hål är ni ute, och löpningen är slut när bara ett lag är kvar.",
          "Varje lag får två löpningar, och ni byter löpare om ni är flera. Den längsta räknas.",
        ],
        points: places([4, 2, 1, 0], teams, "Längst löpning"),
      };
    case "film":
      return {
        how: [
          "Fyra filmer. Varje film är en egen affisch som ritas i tre steg och blir tydligare för varje steg.",
          "Svara när ni tror att ni vet. Ni har bara ett försök per film.",
          "Bara ett lag kan svara på varje steg.",
        ],
        points: [
          ["Rätt på första steget", "+3"],
          ["Rätt på steg 2 eller 3", "2, 1"],
          ["Fel svar", "0"],
        ],
      };
    case "datten":
      return {
        how: [
          "En från varje lag springer i samma rum. Dra med tummen var som helst på skärmen för att styra.",
          "Den som har datten är lite snabbare än de andra. Spring ikapp någon på samma nivå för att ge bort den.",
          "Den som har datten när 60 sekunder har gått åker ut. Lådor, studsmattor och portaler hjälper er undan.",
          `Sist kvar vinner rundan. ${teams === 2 ? "Bäst av tre rundor" : "Ni spelar två rundor"}, och är ni flera i laget byter ni löpare.`,
        ],
        points:
          teams === 2
            ? [
                ["Vinner två rundor", "+4"],
                ["Tvåa", "+2"],
              ]
            : places([4, 2, 1, 0], teams, "Vinner en runda"),
        note: teams === 2 ? undefined : "Poängen från båda rundorna räknas ihop.",
      };
    case "knuffrummen":
      return {
        how: [
          "Knuffa väskorna till plattorna, så öppnas dörren ut. Ni kan bara knuffa, aldrig dra.",
          "Kaptenen styr genom att dra med fingret eller trycka på en ruta. Resten av laget ser rummet och hjälper till.",
          "Alla lag löser samma tre rum samtidigt, från lätt till svårt. Kör ni fast kan ni ångra eller börja om.",
          "Ni har 4 minuter. När första laget är ute ur alla rum har de andra 30 sekunder kvar.",
        ],
        points: places([4, 2, 1, 0], teams, "Först ut ur alla tre rummen"),
        note: "Hinner ingen ut räknas flest klarade rum, sedan vem som var snabbast. Inget klarat rum ger 0 poäng.",
      };
  }
}
