# Quizmappa

Ett quizspel för sällskap där alla spelar på sin egen mobil. En spelare skapar spelet och får en kod och QR-kod, de andra går med från sina mobiler. Lagen turas om att välja kategori, och spelet avslutas med finalen Allt eller inget.

Regelutkastet finns i projektets SPELREGLER.md. Den här versionen är den första spelbara versionen enligt planen från 2026-12-16.

## Vad som finns med

- Lobby med spelkod, QR-kod och 2–4 lag med 1–4 spelare per lag. Värden spelar också.
- Lagkapten som roterar varje omgång. Alla i laget ser frågan, kaptenen svarar.
- Kort spel (5 omgångar) eller standard (8 omgångar). Varje kategori kan väljas en gång per spel.
- Minispel: värden kan i lobbyn välja en enda kategori och spela bara den, utan omgångar, boosters och final. Efteråt visas resultatet, och värden kan spela igen, välja ett annat minispel eller gå till lobbyn. Poängen börjar om varje gång.
- Åtta kategorier:
  - **Resan**: ledtrådar om en plats på 10, 8, 6, 4 och 2 poäng. Alla lag spelar samtidigt och stoppar tåget när de vet, men bara ett lag per poängnivå: har ett lag stoppat får de andra vänta på nästa ledtråd. Svaren visas för alla på en gång. Är appen osäker på ett svar dömer ett annat lag.
  - **Topp 10**: laget som valde kategorin börjar, sedan svarar lagen varannan gång med var sin pott. Efter varje rätt svar väljer laget att chansa vidare eller stanna. Fel svar tömmer lagets pott och laget är ute. Lag som stannat är klara och de andra kör vidare.
  - **Tidslinjen**: alla lag placerar samma händelser på sina egna tidslinjer. Rätt = kortet stannar (1 poäng), sedan ta ett kort till eller stanna. Fel tömmer omgångens kort. Högst 6 händelser per omgång.
  - **Procenten**: logiska gåtor (talföljder, bokstavsserier, koder, klurigheter). Lagen turas om att välja svårighet (90 %, 50 %, 10 % eller 1 % = 1, 2, 3 eller 6 poäng) och alla lag får samma fråga. Svarar flera lag rätt får det snabbaste +1. En fråga per lag (2–4) per omgång.
  - **Hjärnsläppet**: fem löjligt enkla frågor med två svarsalternativ. Nästa fråga kommer så fort alla svarat. Rätt +1, fel −1, inget svar 0.
  - **Litar ni på mig?**: en spelare i varje lag svarar i hemlighet, kaptenen gissar om svaret är rätt. Rätt gissning 2 poäng, plus 1 om svaret var rätt och laget litade på det. Ett lag med en spelare får 2 poäng för rätt svar. Två frågor per lag och omgång.
  - **Duellen**: före varje duell en paus där appen visar vem som ska ha telefonen; duellanterna trycker Redo (eller värden startar). Spelare 1 mot spelare 1, sedan 2 mot 2 osv. Antalet dueller följer det största laget (delad telefon räknas med lagets antal spelare), så i mindre lag spelar någon flera gånger. Spelar man en mot en blir det tre dueller. Snabbast rätt vinner frågan, fel låser ute, fem frågor per duell, flest rätt vinner duellen och +2.
  - **Ping-pong**: lagen turas om att ge svar inom ett ämne. Varje lag börjar med 60 sekunder och får 10 till för varje godkänt svar, som en schackklocka: tiden går bara på lagets egen tur och står still medan ett svar döms (högst 15 s). Fel, upprepning eller tiden ute = ute. Svar appen inte känner igen döms av nästa lag (odömt godkänns). Placeringspoäng efter när lagen åker ut: vinnaren 4, tvåan 2, trean 1 (två lag ger 4–2).
  - **Musik**: del 1 är fem låtar från 60-tal till i dag som emojis och årtal, del 2 fem beskrivningar av vad en låt handlar om. Den som trycker "Jag vet" har 10 s att säga låt och artist, andra lagens kaptener dömer: rätt +1, fel −1. Värden kan i lobbyn lägga in egna textrader ("textrad | låt | artist") som används först i del 2. Appen innehåller inga låttexter av upphovsrättsskäl.
  - **Flocken**: frågor utan rätt svar, fem alternativ. Alla spelare svarar (lag med en telefon skickar runt den). Flest lika svar är flocken; varje svar i flocken ger laget 1 poäng. Är lagen olika stora räknas mindre lag upp efter sista frågan, som om de hade lika många spelare som det största laget.
  - **Tiokampen**: en fråga med tio påståenden i en ring (t.ex. "Ligger landet i Afrika?"). Lagen turas om att välja ett och svara. Rätt ger +1 i lagets pott, och laget väljer att stanna (säkra potten) eller chansa vidare. Fel tömmer potten och laget är ute ur frågan. Tre frågor per omgång. Varje fråga ger placeringspoäng efter säkrade svar, alltså högst 12 per omgång: flest 4, tvåan 2, trean 1 (lika delar den högre placeringen, inga säkrade ger 0).
  - **Sport**: sex frågor, två av varje sort. Gissa idrottaren som i Resan men med tre ledtrådar (3, 2 eller 1 poäng, ett lag per nivå, 30 sekunder per ledtråd och en knapp för nästa ledtråd). En startelva där två spelare saknas, +1 per rätt namn (efternamn räcker). Ett världsrekord där närmast vinner +2. Rekorden kontrollerades i december 2026.
  - **Budkrig**: tre ämnen. Först väljer varje lag (dolt ämne) vem som ska svara. Sedan visas ämnet och alla lag bjuder samtidigt och i hemlighet: hur många svar klarar ni? Har laget flera telefoner svarar en spelare och en annan bjuder; med en telefon bjuder man själv (eller spelare 2 för spelare 1). Lika högsta bud: de lagen bjuder igen (höja eller stå kvar) tills ett lag ensamt har högst; står alla kvar vinner den som bjöd först. Högsta budet säger svaren högt på 30 sekunder medan nästa lag räknar godkända svar. Klarat +3, annars +2 till alla andra lag.
  - **Skalan**: en tur per lag. En i laget (kaptenen) ser en skala, t.ex. kallt–varmt, och ett hemligt tal 1–100, och säger en ledtråd högt och trycker "Jag har sagt min ledtråd". Först då får medspelarna en egen ruta där de drar reglaget och låser gissningen: ±3 ger 4 p, ±8 ger 3, ±14 ger 2. Sedan säger varje motståndarlag högre eller lägre (+1 om rätt). Kräver minst två spelare i varje lag (delad telefon räknas); annars är kategorin ospelbar.
  - **Girig**: fem rundor med tre tal (10/20/40, 30/40/60, 50/60/80, 70/80/100, 90/100/120). Först 30 sekunders prat där man får bluffa högt (värden kan trycka "Dags att låsa"), sedan låser varje lags kapten i hemlighet ett tal. Bara ett lag som är ensamt om sitt tal får talet i sin pott. Störst pott efter fem rundor får 4 poäng, tvåan 2 och trean 1 (lika pott delar den högre placeringen, tom pott ger 0). Kräver minst tre lag.
  - **Gissa filmen**: fyra filmer. Varje film är en egen ritad affisch i tre steg (20 sekunder per steg och en knapp för att rita mer). Rätt ger 3, 2 eller 1 poäng, ett lag per steg och ett försök per film. Ritningarna ligger som SVG i `src/content/film.json`, svåraste steget först. De ska vara våra egna: härma aldrig originalaffischer, figurer eller logotyper. Filmer med `"kids": true` är med i barnläget.
  - **Datten**: kull sett uppifrån. En löpare per lag springer i samma rum och styr med tummen. Den som har datten är lite snabbare, och den som har den när tiden är slut åker ut (60 sekunder, och klockan börjar om när någon har åkt ut). Två lag spelar bäst av tre rundor (4 och 2 poäng). Tre eller fyra lag spelar två rundor med 4, 2, 1 och 0 poäng i varje. Lådor ger boosters, och ibland händer något i hela rummet. Datten går bara över när figurerna nuddar varandra. Den som tappat nätet styrs av datorn tills hen är tillbaka.
    - Reglerna, rummen och datorns styrning ligger i `src/shared/tag.ts`. Servern (`tickTag` i `src/server/index.ts`) räknar rummet i minnet och skickar det 20 gånger i sekunden utan att spara. Mobilen kör samma regler (`src/client/rounds/tagEngine.ts`) för att visa rörelsen direkt och rättar sig efter servern.

**Frågehistorik**: servern minns (i en egen Durable Object, `History`) vilka frågor som spelats i alla spel. Nyligen spelade frågor hamnar sist i slumpningen; är alla spelade tas den som spelades längst sedan.

**Boosters**: varje lag har Joker (dubbla poäng i nästa kategori), Sabotage (ett annat lag får hälften av sina pluspoäng) och Stöldrundan (sno hälften av ett annat lags pluspoäng), en av varje per spel och högst en per kategori. Kaptenen aktiverar dem på ställningen eller medan kategorin väljs, inte inför finalen.
  - **Antal spelare per lag** anges i lobbyn; lag kan dela en telefon.
  - **Närmast vinner**: fem frågor med blandat städer och sevärdheter (foto som visas helt, tryck för helskärm), sedan en sista fråga med tre flaggor på en gång. Kaptenen snurrar en jordglob och sätter lagets nål (45 s per fråga). Närmast vinner varje fråga och får placeringspoäng (med N lag får närmast N, tvåan N−1 osv.); slutplaceringen efter de fem frågorna ger spelpoäng 6, 3, 1, 0 (lika delar den högre). I flaggfrågan väljer kaptenen en flagga i taget och sätter en nål per flagga; varje nål i rätt land ger 1 spelpoäng. Landsgränserna kommer från world-atlas (`src/content/flagshapes.json`, byggs med `scripts/flag-shapes.mjs`) och fotona från Wikimedia Commons med fotograf och licens.
- Finalen Allt eller inget med hemliga satsningar och en flervalsfråga, och utslagsfråga (närmast vinner) vid oavgjort. När alla svarat visas allas svar och satsningar, och först när värden trycker Avslöja svaret syns rätt svar och poäng. Utslagsfrågan fungerar likadant.
- Återanslutning: tappar en mobil nätet kommer spelaren tillbaka till sin plats automatiskt. Laddas sidan om (t.ex. efter skärmlås) går man direkt tillbaka in i spelet (sparas i 12 timmar). Kommer någon in mitt i spelet utan lag kan hen välja "Jag är …" bland frånkopplade spelare och ta över den platsen (byte av telefon), eller gå med i ett lag. Poängen ligger alltid kvar hos laget.
- Ljud och vibration: tick de sista fem sekunderna, en signal när tiden är slut och en signal när det blir ens tur (kategorival, Topp 10, Ping-pong, Tiokampen, Skalan, Duellen, Budkrigets leverans). Ljudknapp 🔊/🔇 i lobbyn och överst. Vibration fungerar på Android men inte på iPhone.
- Barnläge (värden slår på i lobbyn): lättare frågor från `src/content/barn.json` och bara kända platser, sevärdheter och flaggor i Närmast vinner (`"kids": true` i `narmast.json`). Resan, Topp 10, Musik och Sport är avstängda i barnläget.
- Slutskärm med höjdpunkter: största poängrycket, tuffaste stunden, snabbaste rätta svaret i Hjärnsläppet, comeback, ledarbyten, jämnaste omgången och varje lags bästa kategori, plus poäng omgång för omgång.
- Röster: efter spelet ger varje spelare tumme upp eller ner för kategorierna som spelades. Rösterna sparas för alla spel (i Durable Object `History`) och "Visa alla röster hittills" listar kategorierna från mest till minst omtyckt.

Inte med än: boosters, Musikrundan, tv-läge, engelska.

## Tolkningar av regelutkastet

- Resan och Tidslinjen spelas av alla lag samtidigt. I Topp 10 turas lagen om.
- Svarstiden är högst 45 sekunder (kortare där reglerna säger det, t.ex. Resan och Budkrigets leverans). Undantag: i Skalan har de som gissar och motståndarna en minut. Kategorivalet har en minut. Introt med regler och poäng före varje kategori har ingen tid: klockan startar när värden trycker Starta. Resultatskärmar har ingen tid: värden trycker Fortsätt (har värden tappat anslutningen kan vem som helst trycka).
- Fritextsvar snälltolkas: versaler, accenter, vanliga stavningsvarianter (c/k, w/v, z/s, dubbelbokstäver) och ungefär ett stavfel per fyra bokstäver godkänns. I Resan avgör ett annat lag svar som appen är osäker på. Svar som inte döms inom 45 sekunder räknas som fel.
- Väljer laget inte kategori inom en minut slumpas en.

## Frågebanken

Frågorna ligger i `src/content/` som JSON-filer:

| Fil | Innehåll |
| --- | --- |
| `resan.json` | Resor: svar, godkända stavningar och fem ledtrådar (svårast först) |
| `topp10.json` | Listor med exakt tio svar och godkända stavningar |
| `tidslinjen.json` | Händelser med årtal (negativt år = före Kristus) |
| `final.json` | Flervalsfrågor till finalen (`correct` räknas från 0) |
| `utslag.json` | Utslagsfrågor där svaret är ett tal |
| `procenten.json` | Logiska gåtor per nivå (90, 50, 10, 1) |
| `hjarnslappet.json` | Löjligt enkla frågor med två alternativ |
| `trivia.json` | Flervalsfrågor till Litar ni på mig? och Duellen |
| `pingpong.json` | Ämnen med kända svar, högst 50 möjliga svar per ämne (andra svar döms av lagen) |

Svaren skickas aldrig till mobilerna i förväg: bara spelservern läser frågebanken.

## Teknik

- Webbapp i React + TypeScript, byggd med Vite.
- Spelserver på Cloudflare Workers med Durable Objects (biblioteket PartyServer). Ett spelrum per spelkod äger spelets tillstånd, timers och hemliga svar.
- Spelreglerna ligger i `src/shared/game.ts` och testas i `src/test/`. Texterna i introt före varje kategori ligger i `src/shared/rules.ts`: ändras en poängregel ska texten ändras där också.

## Köra lokalt

```sh
npm install
npm run dev      # öppna adressen som visas, gärna från flera mobiler på samma wifi
npm test         # spelreglerna och frågebanken
```

## Publicera

Publiceringen sker automatiskt från GitHub när koden hamnar på `main`, så fort två hemligheter finns i förrådet (Settings → Secrets and variables → Actions):

- `CLOUDFLARE_ACCOUNT_ID`
- `CLOUDFLARE_API_TOKEN` (en token med mallen "Edit Cloudflare Workers")

Spelet hamnar då på `https://quizmappa.<ditt-konto>.workers.dev`. Gratisnivån räcker gott för att spela med vänner.

Jordglobens bild (public/earth.jpg) bygger på NASA Blue Marble (public domain) med terrängskuggning och kustlinjer från Natural Earth (public domain).
