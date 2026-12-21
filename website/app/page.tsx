"use client";
import { useState, useRef, useEffect, type FormEvent } from "react";
import {
  ChevronDown,
  Sun,
  Moon,
  ArrowRight,
  ArrowUpRight,
  Languages,
} from "lucide-react";
import { Benefits, Credit, Download } from "./Benefits";
import { destination, translate } from "../translate.js";
import { copy, languageNames, locales, themes, situations } from "./copy";
function Picker({ className = "", ...props }: React.ComponentProps<"select">) {
  return (
    <span className={"relative inline-flex max-w-full " + className}>
      <select {...props} className="w-full appearance-none pr-9!" />
      <ChevronDown
        aria-hidden="true"
        size={16}
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-accent"
      />
    </span>
  );
}
export default function Home() {
  const [language, setLanguage] = useState(1),
    [tone, setTone] = useState(2);
  const [topic, setTopic] = useState(0);
  const [ui, U] = useState(0),
    names = languageNames[ui],
    t = copy[ui],
    example = situations[topic][language],
    meaning = situations[topic][ui];
  useEffect(() => {
    document.documentElement.lang = locales[ui];
    document.title = "Yakkie · " + t[3] + " " + t[4];
  }, [ui, t]);
  const [light, setLight] = useState(false);
  useEffect(() => {
    try {
      setLight(localStorage.getItem("theme") === "light");
    } catch {
      /* Private browsing may disable local storage. */
    }
  }, []);
  function toggle() {
    setLight(!light);
    try {
      localStorage.setItem("theme", light ? "dark" : "light");
    } catch {
      /* Private browsing may disable local storage. */
    }
  }
  const [result, setResult] = useState(""),
    [busy, setBusy] = useState(false);
  const active = useRef<AbortController | null>(null);
  function clear() {
    active.current?.abort();
    active.current = null;
    setResult("");
    setBusy(false);
  }
  useEffect(() => {
    const reset = () => document.querySelector("form")?.reset();
    window.addEventListener("pagehide", reset);
    return () => {
      window.removeEventListener("pagehide", reset);
      active.current?.abort();
    };
  }, []);
  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    clear();
    const value = (id: string) =>
      (document.getElementById(id) as HTMLInputElement).value;
    const fields = {
      endpoint: value("endpoint"),
      model: value("model"),
      source: value("source"),
      target: value("target"),
      input: value("input"),
    };
    try {
      destination(fields.endpoint);
    } catch {
      setResult(t[38]);
      return;
    }
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setResult(t[39]);
    const timer = setTimeout(() => controller.abort(), 60000);
    try {
      const answer = await translate(fields, controller.signal);
      if (active.current === controller) setResult(answer);
    } catch {
      if (active.current === controller) setResult(t[40]);
    } finally {
      clearTimeout(timer);
      if (active.current === controller) {
        active.current = null;
        setBusy(false);
      }
    }
  }
  return (
    <div
      className="site min-h-screen bg-canvas text-[17px] leading-[1.55] text-ink"
      data-theme={light ? "light" : "dark"}
    >
      <header className="shell flex flex-wrap items-center justify-between gap-2.5 border-b border-stroke py-5.5 max-[400px]:gap-1">
        <a
          className="flex items-center gap-1 text-[26px] font-extrabold tracking-[-2px] max-[400px]:text-[22px] wide:gap-2.5 wide:text-[32px]"
          href="#home"
        >
          <img
            className="size-[46px] rounded-[14px] bg-midnight p-[5px] max-[400px]:size-[34px]"
            src="/yak.svg"
            alt=""
            width="46"
            height="46"
          />
          Yakkie
        </a>
        <Picker
          id="ui"
          className="ml-auto max-[400px]:max-w-[115px]"
          aria-label={t[0]}
          value={ui}
          onChange={(e) => {
            clear();
            const next = +e.target.value;
            for (const id of ["source", "target"]) {
              const input = document.getElementById(id) as HTMLInputElement;
              const selected = names.indexOf(input.value);
              if (selected >= 0) input.value = languageNames[next][selected];
            }
            U(next);
          }}
        >
          {names.map((n, i) => (
            <option key={n} value={i}>
              {n}
            </option>
          ))}
        </Picker>
        <button
          id="theme"
          className="grid size-11 place-items-center p-0"
          type="button"
          aria-label={themes[ui][Number(light)]}
          onClick={toggle}
        >
          {light ? <Moon size={21} /> : <Sun size={21} />}
        </button>
        <a
          href="#connect"
          className="hidden items-center font-bold underline underline-offset-4 min-[601px]:inline-flex max-wide:text-sm"
        >
          {t[1]} <ArrowUpRight size={16} />
        </a>
      </header>
      <main id="home" className="shell">
        <div className="items-center gap-[4%] pt-5.5 pb-12 wide:grid wide:grid-cols-[1.15fr_1fr] wide:pt-12.5 wide:pb-20 [&>*]:min-w-0">
          <div>
            <p className="label">{t[2]}</p>
            <h1 className="text-[clamp(39px,5.4vw,74px)] max-[400px]:text-[clamp(35px,10vw,43px)]">
              {t[3]}
              <br />
              <em className="text-accent not-italic">{t[4]}</em>
            </h1>
            <p className="my-6.5 max-w-[440px] text-lg text-muted wide:text-[21px]">
              {t[5]}
            </p>
            <div className="flex flex-wrap items-center gap-x-5">
              <a className="primary" href="#connect">
                {t[6]} <ArrowRight size={18} />
              </a>
              <Download ui={ui} />
            </div>
            <p className="my-3.5 text-sm text-muted">{t[7]}</p>
          </div>
          <section
            className="demo relative mt-14 rounded-[36px] px-[4%] pt-[115px] pb-8 wide:mt-0 wide:px-[6%]"
            aria-label={meaning[0]}
          >
            <img
              className="absolute -top-[19px] left-1/2 size-32 -translate-x-1/2 -rotate-6"
              src="/yak.svg"
              alt=""
              width="170"
              height="135"
            />
            <div className="rounded-3xl border border-stroke bg-surface p-4 shadow-[0_14px_48px_#02061730] wide:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <Picker
                  id="situation"
                  aria-label={
                    ["Situation", "Helyzet", "Situación", "Situation"][ui]
                  }
                  value={topic}
                  onChange={(e) => setTopic(+e.target.value)}
                >
                  {situations.map((scene, i) => (
                    <option key={i} value={i}>
                      {scene[ui][0]}
                    </option>
                  ))}
                </Picker>
                <Picker
                  id="language"
                  aria-label={t[9]}
                  value={names[language]}
                  onChange={(e) => setLanguage(e.target.selectedIndex)}
                >
                  {names.map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </Picker>
              </div>
              <div className="my-4.5 rounded-[18px] rounded-bl-sm bg-panel px-4.5 py-3.5 text-[15px]">
                <b className="text-lg" lang={locales[language]}>
                  {example[1]}
                </b>
                <br />
                {meaning[1]}
              </div>
              <p className="label">{t[11]}</p>
              <div
                id="tones"
                className="mt-3 flex flex-wrap gap-1 wide:gap-2.5"
              >
                {t.slice(12, 15).map((label, i) => (
                  <button
                    key={label}
                    className="flex-1 px-1 py-2 aria-pressed:border-brand aria-pressed:bg-brand aria-pressed:text-on-brand"
                    aria-pressed={tone === i}
                    onClick={() => setTone(i)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div
                className="mt-4.5 min-h-[122px] rounded-[18px] rounded-br-sm bg-reply px-4.5 py-3.5 text-[15px]"
                aria-live="polite"
              >
                <strong className="text-lg" id="reply" lang={locales[language]}>
                  {example[2 + tone]}
                </strong>
                <p className="my-1 text-muted">{meaning[2 + tone]}</p>
              </div>
            </div>
          </section>
        </div>
        <Benefits ui={ui} />
        <section id="connect" className="section">
          <p className="label">{t[18]}</p>
          <h2>{t[19]}</h2>
          <p className="mb-4">{t[20]}</p>
          <form
            onSubmit={send}
            onReset={clear}
            onInput={clear}
            autoComplete="off"
            className="rounded-3xl border border-stroke bg-surface p-[5%]"
          >
            <div className="fields">
              <label>
                {t[21]}
                <input
                  required
                  type="url"
                  id="endpoint"
                  placeholder={t[22]}
                  spellCheck={false}
                />
              </label>
              <label>
                {t[23]}
                <input
                  required
                  id="model"
                  maxLength={160}
                  placeholder={t[24]}
                />
              </label>
            </div>
            <datalist id="langs">
              {names.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
            <div className="fields">
              <label>
                {t[25]}
                <input
                  list="langs"
                  id="source"
                  placeholder={t[26]}
                  maxLength={60}
                />
              </label>
              <label>
                {t[27]}
                <input
                  list="langs"
                  required
                  id="target"
                  defaultValue={names[0]}
                  maxLength={60}
                />
              </label>
            </div>
            <label>
              {t[28]}
              <textarea
                id="input"
                required
                maxLength={4000}
                rows={3}
                placeholder={t[29]}
                spellCheck={false}
              />
            </label>
            <p className="my-3.5 text-sm text-muted">{t[30]}</p>
            <button className="primary" type="submit" disabled={busy}>
              {t[31]} <Languages size={18} />
            </button>{" "}
            <button type="reset">{t[32]}</button>
            <output
              className="mt-4.5 block rounded-[10px] border border-[#718198] bg-panel p-3 text-base wrap-anywhere whitespace-pre-wrap empty:hidden"
              aria-live="polite"
              dir="auto"
            >
              {result}
            </output>
          </form>
        </section>
        <section className="section [&_p]:py-4">
          <h2>{t[33]}</h2>
          <details className="group" open>
            <summary className="flex items-center justify-between list-none">
              {t[34]}
              <ChevronDown
                aria-hidden="true"
                size={18}
                className="text-accent group-open:rotate-180"
              />
            </summary>
            <p>{t[35]}</p>
          </details>
          <details className="group">
            <summary className="flex items-center justify-between list-none">
              {t[36]}
              <ChevronDown
                aria-hidden="true"
                size={18}
                className="text-accent group-open:rotate-180"
              />
            </summary>
            <p>{t[37]}</p>
          </details>
        </section>
      </main>
      <footer className="shell border-b border-stroke py-5.5 text-center text-muted">
        Yakkie · GetYakk.ie · <Credit ui={ui} />
      </footer>
    </div>
  );
}
