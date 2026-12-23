import { useEffect, useState } from "react";
import type { BidView as R } from "../../shared/types";
import { HostSkip, type Ctx } from "../GameScreen";
import { AnswerBox, TeamDot } from "./common";

export function BidView({ ctx, r }: { ctx: Ctx; r: R }) {
  const { view, send } = ctx;
  const me = view.me!;
  const myTeam = me.teamId;
  const min = r.tieBid ?? 1;
  const [bid, setBid] = useState(5);
  useEffect(() => setBid(r.tieBid ?? 5), [r.index, r.tieBid]);
  const inBidding = !!myTeam && (!r.tied || r.tied.includes(myTeam));

  const pointsRow = (
    <div className="near-wins">
      {view.teams.map((t) => (
        <span key={t.id} style={{ background: t.color }}>
          {t.name}: {r.points[t.id] ?? 0}
        </span>
      ))}
    </div>
  );

  if (r.step === "done") {
    return (
      <section>
        <h2 className="title">Budkrig</h2>
        <p className="answer-reveal">Budkriget är slut! 💰</p>
        {pointsRow}
        <HostSkip ctx={ctx} />
      </section>
    );
  }

  const answererName = (teamId: string) => {
    const id = r.answerer[teamId];
    if (id) return ctx.playerName(id);
    return r.answererNum[teamId] ? ctx.slotName(teamId, r.answererNum[teamId] - 1) : null;
  };
  const myTeamObj = view.teams.find((t) => t.id === myTeam);
  const phones = view.players.filter((p) => p.teamId === myTeam).length;
  const sharedPhone = phones === 1 && (myTeamObj?.size ?? 1) > 1;
  const iAnswer = !!myTeam && r.answerer[myTeam] === me.id;
  const bidder = r.high?.teamId;

  return (
    <section>
      <h2 className="title">Budkrig</h2>
      <p className="hint">
        Ämne {r.index + 1} av {r.total}
      </p>
      {r.step !== "pick" && (
        <p className="question big-q" key={r.index}>
          {r.topic}
        </p>
      )}

      {r.step === "pick" && (
        <>
          <p className="question big-q">Vem i laget ska svara?</p>
          <p className="hint">Ämnet visas när alla lag har valt. Sedan bjuder någon annan i laget på hur många hen klarar.</p>
          {myTeam && !r.picked.includes(myTeam) && (
            <AnswerBox label="Välj vem som svarar">
              <div className="options">
                {phones >= 2
                  ? view.players
                      .filter((p) => p.teamId === myTeam)
                      .map((p) => (
                        <button key={p.id} className="option" onClick={() => send({ type: "bidPick", playerId: p.id })}>
                          {p.name}
                          {p.id === me.id ? " (jag)" : ""}
                        </button>
                      ))
                  : Array.from({ length: myTeamObj?.size ?? 1 }, (_, i) => (
                      <button key={i} className="option" onClick={() => send({ type: "bidPick", num: i + 1 })}>
                        {ctx.slotName(myTeam, i)}
                      </button>
                    ))}
              </div>
            </AnswerBox>
          )}
          {myTeam && r.picked.includes(myTeam) && (
            <p className="locked">
              {answererName(myTeam) ? `${answererName(myTeam)} svarar för er.` : "Klart!"} Väntar på de andra lagen…
            </p>
          )}
          <ul className="status-list">
            {r.order.map((id) => (
              <li key={id}>
                <TeamDot color={ctx.teamColor(id)} /> {ctx.teamName(id)}: {r.picked.includes(id) ? "har valt ✓" : "väljer…"}
              </li>
            ))}
          </ul>
        </>
      )}

      {r.step === "bid" && (
        <>
          {r.tied ? (
            <p className="pass-phone">
              ⚖️ Lika bud på {r.tieBid}! {r.tied.map((id) => ctx.teamName(id)).join(" och ")} bjuder igen i hemlighet: höj
              eller stå kvar. Står alla kvar vinner den som bjöd först.
            </p>
          ) : (
            <p className="hint">Alla lag bjuder samtidigt. Ingen ser de andras bud förrän alla bjudit.</p>
          )}
          {inBidding && r.myBid !== undefined && (
            <p className="locked">
              Ert bud: <strong>{r.myBid}</strong>. Väntar på de andra lagen…
            </p>
          )}
          {inBidding && r.myBid === undefined && iAnswer && (
            <p className="pass-phone">🎤 Du ska svara! Din lagkamrat bjuder på hur många du klarar.</p>
          )}
          {inBidding && r.myBid === undefined && !iAnswer && (
            <AnswerBox label="Lägg ert bud">
              <p className="hint">
                {sharedPhone
                  ? `Någon annan än ${answererName(myTeam!) ?? "den som svarar"} bjuder: hur många klarar hen på 30 sekunder? Visa inte de andra lagen!`
                  : answererName(myTeam)
                    ? `Hur många tror du att ${answererName(myTeam)} klarar på 30 sekunder?`
                    : "Hur många klarar du på 30 sekunder?"}
              </p>
              <div className="bid-stepper">
                <button onClick={() => setBid(Math.max(min, bid - 1))} disabled={bid <= min}>
                  −
                </button>
                <strong>{bid}</strong>
                <button onClick={() => setBid(Math.min(50, bid + 1))}>+</button>
              </div>
              <button className="primary big" onClick={() => send({ type: "bidRaise", bid })}>
                {r.tieBid && bid === r.tieBid ? `Stå kvar på ${bid}` : `Bjud ${bid} i hemlighet`}
              </button>
            </AnswerBox>
          )}
          <ul className="status-list">
            {(r.tied ?? r.order).map((id) => (
              <li key={id}>
                <TeamDot color={ctx.teamColor(id)} /> {ctx.teamName(id)}
                {answererName(id) && <span className="hint"> · {answererName(id)} svarar</span>}
                {r.bidded.includes(id) ? " · har bjudit ✓" : " · tänker…"}
              </li>
            ))}
          </ul>
        </>
      )}

      {r.step === "deliver" && r.high && (
        <>
          <p className="answer-reveal">
            {ctx.teamName(bidder!)}
            {answererName(bidder!) ? ` (${answererName(bidder!)})` : ""} säger {r.high.bid} svar högt!
          </p>
          {r.bids && (
            <p className="hint">
              Buden: {r.order.map((id) => `${ctx.teamName(id)} ${r.bids![id] ?? "–"}`).join(" · ")}
            </p>
          )}
          <div className="bid-count">
            <strong>{r.count}</strong> / {r.high.bid}
          </div>
          {myTeam && myTeam !== bidder && (!r.judge || r.judge === myTeam) ? (
            <AnswerBox label="Räkna svaren">
              <div className="options two">
                <button className="primary big" onClick={() => send({ type: "bidCount", delta: 1 })}>
                  ✓ Godkänt svar
                </button>
                <button onClick={() => send({ type: "bidCount", delta: -1 })} disabled={r.count === 0}>
                  Ångra
                </button>
              </div>
            </AnswerBox>
          ) : (
            <p className="hint">{r.judge ? `${ctx.teamName(r.judge)} räknar godkända svar.` : ""}</p>
          )}
        </>
      )}

      {r.step === "result" && r.high && (
        <>
          <p className={`feed ${r.success ? "correct" : "timeout"}`}>
            {r.success
              ? `${ctx.teamName(r.high.teamId)} klarade ${r.high.bid}! +3`
              : `${ctx.teamName(r.high.teamId)} klarade bara ${r.count} av ${r.high.bid}. Alla andra lag får +2.`}
          </p>
          {pointsRow}
          <HostSkip ctx={ctx} label={r.index + 1 < r.total ? "Nästa ämne" : "Fortsätt"} />
        </>
      )}
    </section>
  );
}
