"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { CardView } from "@/components/CardView";
import { SEEN } from "@/components/intro-script";
import { CARDS, SUBJECTS } from "@/game/cards";
import { SUBJECT_COLOR, SUBJECT_DARK } from "@/game/art";

/** The clip and the animation both last this long; intro.css is timed to its beats. */
const LENGTH = 30000;
const LEAVE_AT = 29500;
const SONG = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/intro.mp3?v=2`; // Raise v with each new clip, or browsers may keep the old one.

/** One scene per subject, with three of its rarest cards that have different drawings. */
const SCENES = SUBJECTS.map((s) => ({
  ...s,
  cards: ["legendary", "epic", "rare"].flatMap((rarity) => CARDS.filter((c) => c.subject === s.id && c.rarity === rarity))
    .filter((c, i, all) => all.findIndex((other) => other.art === c.art) === i).slice(0, 3),
  style: { "--light": SUBJECT_COLOR[s.id], "--dark": SUBJECT_DARK[s.id] } as React.CSSProperties,
}));
/** Those cards again, mixed, as three rows that stream past. */
const ROWS = [0, 1, 2].map((row) => SCENES.map((s, i) => s.cards[(i + row) % 3]));

/** The body on the left, its invaders on the right. */
const TEAMS = ["Left ventricle", "Purkinje cell", "Neutrophil", "Influenza virus", "Staphylococcus aureus", "Candida albicans"]
  .map((name) => CARDS.find((c) => c.name === name)!);
const SPARKS = Array.from({ length: 28 }, (_, i) => ({
  "--angle": `${(i * 360) / 28 + (i % 3) * 5}deg`,
  "--far": `${34 + ((i * 17) % 30)}vmax`,
  "--size": `${10 + ((i * 7) % 14)}px`,
}) as React.CSSProperties);

type Stage = "loading" | "ready" | "playing" | "leaving" | "over";

export function Intro() {
  const [stage, setStage] = useState<Stage>("loading");
  const song = useRef<HTMLAudioElement | null>(null);
  const timers = useRef<number[]>([]);
  const over = useRef(false);
  const root = useRef<HTMLDivElement>(null);

  const stop = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    song.current?.pause();
  }, []);

  const finish = useCallback(() => {
    over.current = true;
    stop();
    try { sessionStorage.setItem(SEEN, "1"); } catch { /* It plays again on the next page load. */ }
    delete document.documentElement.dataset.intro;
    setStage("over");
  }, [stop]);

  const play = useCallback(() => {
    // Skipped while the song was still loading.
    if (over.current) return;
    setStage("playing");
    timers.current.push(window.setTimeout(() => setStage("leaving"), LEAVE_AT), window.setTimeout(finish, LENGTH));
  }, [finish]);

  useEffect(() => {
    const page = document.documentElement;
    if (!page.dataset.intro) { setStage("over"); return; }
    page.dataset.intro = "on";
    const audio = new Audio(SONG);
    audio.preload = "auto";
    song.current = audio;
    // Most browsers refuse sound before the first tap. Then the opening waits for one.
    let settled = false;
    const settle = (next: () => void) => { if (!settled) { settled = true; next(); } };
    const ask = () => settle(() => { audio.pause(); setStage("ready"); });
    audio.play().then(() => settle(play), ask);
    timers.current.push(window.setTimeout(ask, 2500));
    return () => { settled = true; stop(); };
  }, [play, stop]);

  // Drawing the first frame takes a moment on a phone, so the animation catches up with the song.
  useEffect(() => {
    if (stage !== "playing" || !song.current || song.current.paused) return;
    const now = song.current.currentTime * 1000;
    for (const a of root.current?.getAnimations({ subtree: true }) ?? []) a.currentTime = now;
  }, [stage]);

  // Leaving the tab or locking the phone ends the opening, and the song with it.
  useEffect(() => {
    if (stage !== "playing" && stage !== "leaving") return;
    const onHide = () => { if (document.hidden) finish(); };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [stage, finish]);

  // The page behind stays out of reach of the keyboard and of screen readers.
  useEffect(() => {
    if (stage === "over") return;
    if (!document.documentElement.dataset.intro) return;
    const behind = document.querySelectorAll<HTMLElement>("body > header, body > main");
    behind.forEach((e) => { e.inert = true; });
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") finish(); };
    addEventListener("keydown", onKey);
    return () => { behind.forEach((e) => { e.inert = false; }); removeEventListener("keydown", onKey); };
  }, [stage, finish]);

  /** Called straight from the tap, which is what allows the sound. */
  function start() {
    const audio = song.current;
    let started = false;
    const go = () => { if (!started) { started = true; play(); } };
    if (!audio) return go();
    audio.currentTime = 0;
    audio.play().then(() => { if (!started) go(); else audio.pause(); }, go);
    // On a very slow connection the opening plays without the song.
    timers.current.push(window.setTimeout(go, 1500));
  }

  if (stage === "over") return null;
  const moving = stage === "playing" || stage === "leaving";
  return (
    <div ref={root} className={`intro ${stage}`} role="dialog" aria-label="Grand Rounds opening">
      <div className="intro-rays" />
      {moving && <>
        <Pulse />
        {SCENES.map((scene, i) => (
          <div key={scene.id} className="intro-scene" style={{ ...scene.style, "--n": i } as React.CSSProperties} aria-hidden="true">
            <h2>{scene.name}</h2>
            <div className="intro-trio">{scene.cards.map((c) => <div key={c.id}><CardView card={c} /></div>)}</div>
          </div>
        ))}
        <div className="intro-stream" aria-hidden="true">
          <div className="intro-rows">{ROWS.map((row, i) => <div key={i}>{row.map((c) => <CardView key={c.id} card={c} />)}</div>)}</div>
          <h2>{CARDS.length.toLocaleString("en")} cards</h2>
        </div>
        <Pulse again />
        <div className="intro-cards" aria-hidden="true">
          {TEAMS.map((c) => <div key={c.id} className="intro-card"><div><CardView card={c} /></div></div>)}
        </div>
        <div className="intro-ring" /><div className="intro-ring late" />
        <div className="intro-sparks" aria-hidden="true">{SPARKS.map((style, i) => <i key={i} style={style} />)}</div>
      </>}
      <div className="intro-logo">
        <Emblem />
        <div className="intro-name" data-text="Grand Rounds">Grand Rounds</div>
      </div>
      {moving && <div className="intro-flash" />}
      {stage === "ready" && <button className="intro-start" onClick={start}><span>Tap to start</span></button>}
      {(moving || stage === "ready") && <button className="intro-skip" onClick={finish}>Skip</button>}
    </div>
  );
}

/** The heartbeat line: slow at the start, and once more before the two teams meet. */
function Pulse({ again }: { again?: boolean }) {
  return (
    <svg className={`intro-pulse${again ? " again" : ""}`} viewBox="0 0 1000 200" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 100h170l18-22 18 22h40l14 16 26-104 30 168 20-80h110l18-22 18 22h40l14 16 26-104 30 168 20-80h110l18-22 18 22h40l14 16 26-104 30 168 20-80h110" />
    </svg>
  );
}

/** The card-and-heartbeat sign of the site as a shield, over two crossed reflex hammers. */
function Emblem() {
  const hammer = (
    <g stroke="#0b2023" strokeWidth="6" strokeLinejoin="round">
      <rect x="113" y="52" width="14" height="186" rx="7" fill="#c3d0d2" />
      <rect x="110" y="178" width="20" height="62" rx="9" fill="#2b6167" />
      <path d="M78 20h84q9 0 6 9l-16 34q-3 7-10 7H98q-7 0-10-7L72 29q-3-9 6-9z" fill="#c9502f" />
      <path d="M86 31h68" stroke="#f08a66" strokeWidth="7" strokeLinecap="round" />
    </g>
  );
  return (
    <svg className="intro-emblem" viewBox="-10 -4 260 250" aria-hidden="true">
      <g className="hammer"><g transform="rotate(-48 120 130)">{hammer}</g></g>
      <g className="hammer"><g transform="rotate(48 120 130)">{hammer}</g></g>
      <path d="M120 26c24 16 50 22 78 22 4 74-14 134-78 172C56 182 38 122 42 48c28 0 54-6 78-22z" fill="#8a5a12" stroke="#0b2023" strokeWidth="7" strokeLinejoin="round" transform="translate(0 9)" />
      <path d="M120 26c24 16 50 22 78 22 4 74-14 134-78 172C56 182 38 122 42 48c28 0 54-6 78-22z" fill="#f0bd45" stroke="#0b2023" strokeWidth="7" strokeLinejoin="round" />
      <path d="M120 47c20 12 40 17 61 18 1 60-15 104-61 134-46-30-62-74-61-134 21-1 41-6 61-18z" fill="#fbf5e6" stroke="#0b2023" strokeWidth="5" strokeLinejoin="round" />
      <path d="M120 47c20 12 40 17 61 18 1 60-15 104-61 134z" fill="#ead9b4" />
      <path d="M66 122h24l10-24 20 56 14-74 12 42h28" fill="none" stroke="#c9502f" strokeWidth="11" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
