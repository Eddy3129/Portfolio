"use client";

// The contact page is reception: the room is in the 3D world behind, and this is its HTML. You are
// walked up to the counter, and greeted. Seated, the visitor types straight onto the sheet in the machine:
// the form's real fields lie unseen over the bar's steps, so keyboards, autofill and screen readers use them as ever,
// and every keystroke is mirrored to the store, which the sheet, carriage and typebars follow. On a phone, or with no
// 3D world, the same form shows as an ordinary sheet (all of that is CSS: .desk-form[data-paper]).
// Posting keeps the Web3Forms submission (access key, hCaptcha, honeypot) exactly as before.
import { useEffect, useRef, useState } from "react";
import HCaptcha from "@hcaptcha/react-hcaptcha";
import { getCentre, setCentre, useCentre } from "@/lib/centre/store";
import { hail } from "@/lib/centre/things";
import { SFX } from "@/lib/sfx";
import Action from "@/components/ui/Action";

const ACCESS_KEY = "2547556b-b432-436a-abbb-5df814268c6c";
const SITE_KEY = "50b2fe65-b00b-4b9e-ad62-3ba471098be2";
const BLANK = { message: "", name: "", email: "" };

// from each part of the letter, the next, and how it is asked for
const NEXT = { message: ["name", "Sign it"], name: ["email", "Add your email"], email: ["message", "Back to the letter"] };

let greeted = false;

export default function FrontDesk() {
  const mode = useCentre((s) => s.desk);
  const world = useCentre((s) => s.world);
  const arrived = useCentre((s) => s.arrived);
  const near = useCentre((s) => s.aim?.id === "type");
  const [letter, setLetter] = useState(BLANK);
  const [field, setField] = useState("message");
  const [at, setAt] = useState(0); // the caret, so the carriage stands where the next letter goes
  const [token, setToken] = useState(null);
  const [asking, setAsking] = useState(false); // the captcha, asked for once the letter is ready to go
  const [error, setError] = useState("");
  const sitButton = useRef(null);
  const messageBox = useRef(null);
  const form = useRef(null);
  const wasSeated = useRef(false);

  // arrive in the room; leaving the page stands the visitor up
  useEffect(() => {
    setCentre({ desk: "lobby" });
    return () => setCentre({ desk: "lobby", letter: null });
  }, []);
  // walked up to the counter, you are spoken to: once a visit
  useEffect(() => {
    if (!arrived || mode !== "lobby" || greeted) return;
    const id = setTimeout(() => {
      const s = getCentre();
      if (s.aim?.id !== "reception" || s.talk || s.tour) return;
      greeted = true;
      hail("reception")();
    }, 700);
    return () => clearTimeout(id);
  }, [arrived, mode]);
  // the typewriter mirrors the form
  useEffect(() => {
    setCentre({ letter: { ...letter, field, at } });
  }, [letter, field, at]);
  // seated: the cursor goes to the letter; standing up: back to the button that sat you down
  useEffect(() => {
    if (mode === "typing") messageBox.current?.focus({ preventScroll: true });
    if (mode === "lobby" && wasSeated.current) sitButton.current?.focus();
    wasSeated.current = mode !== "lobby";
  }, [mode]);
  // Esc stands up from the typewriter
  useEffect(() => {
    if (mode !== "typing") return;
    const onKey = (e) => {
      if (e.key === "Escape" && !e.defaultPrevented) setCentre({ desk: "lobby" });
      else if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) form.current?.requestSubmit();
      // a click on the room takes the focus off the letter; typing goes back to it
      else if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey && document.activeElement === document.body) document.getElementById(`letter-${getCentre().letter?.field ?? "message"}`)?.focus({ preventScroll: true });
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [mode]);

  const sit = () => {
    setError("");
    setCentre({ desk: "typing" });
  };
  const standUp = () => {
    setCentre({ desk: "lobby" });
  };
  const edit = (e) => {
    const { name, value, selectionStart } = e.target;
    setLetter((l) => ({ ...l, [name]: value }));
    setAt(selectionStart ?? value.length); // an email field has no selection to read
  };
  const fieldProps = (name) => ({ id: `letter-${name}`, name, value: letter[name], onChange: edit, onFocus: () => { setField(name); setAt(letter[name].length); }, onSelect: (e) => setAt(e.target.selectionStart ?? letter[name].length), required: true });

  const submit = (e) => {
    e.preventDefault();
    // honeypot
    if (e.currentTarget.elements.botcheck.checked) {
      setError("Spam detected");
      return;
    }
    setError("");
    if (token) send(token);
    else setAsking(true); // the letter goes as soon as the captcha is ticked
  };
  const send = async (captcha) => {
    setAsking(false);
    setCentre({ desk: "posting" });
    try {
      const response = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ access_key: ACCESS_KEY, ...letter, "h-captcha-response": captcha }),
      });
      const result = await response.json();
      if (!result.success) throw new Error(result.message || "Transmission Failed");
      setCentre({ desk: "posted" });
    } catch (err) {
      console.error("Error submitting form:", err);
      setError(err instanceof TypeError ? "Connection interrupted. Please try again." : err.message);
      setToken(null);
      setCentre({ desk: "typing" });
    }
  };
  // after posting: a fresh sheet, at the typewriter or back in the room
  const fresh = (desk) => {
    SFX.play("tick");
    setLetter(BLANK);
    setField("message");
    setAt(0);
    setToken(null);
    setCentre({ desk });
  };

  const whole = Object.values(letter).every((v) => v.trim()); // all three written
  const step = (name, label, input) => (
    <div className="desk-step" data-on={field === name || undefined} data-done={letter[name].trim() ? "" : undefined}>
      <label className="desk-field" htmlFor={`letter-${name}`}>{label}</label>
      {input}
    </div>
  );

  return (
    <section className="desk" aria-label="Reception: write Eddy a letter">
      {mode === "lobby" && (
        <>
          <h1 className="sr-only">Write Eddy a letter</h1>
          {/* on foot, the typewriter's own prompt says this whenever it is in reach (components/centre/Hud.jsx) */}
          <nav className="desk-line" data-near={near || undefined} data-off={!arrived || undefined} aria-label="Reception">
            <Action ref={sitButton} hot="f" className="plate" onAct={sit}>Type a letter</Action>
            <Action hot="t" className="plate" onAct={hail("reception")}>Talk to reception</Action>
          </nav>
        </>
      )}

      {mode === "typing" && (
        <form ref={form} className="desk-form" data-paper={world || undefined} data-seated={arrived || undefined} onSubmit={submit} aria-labelledby="desk-form-title">
          <h1 id="desk-form-title" className="sr-only">Your letter, at the typewriter</h1>
          <input type="checkbox" name="botcheck" style={{ display: "none" }} tabIndex={-1} aria-hidden="true" />
          <div className="desk-steps">
            {step("message", "Your letter", <textarea ref={messageBox} rows={5} className="desk-input desk-message" maxLength={4000} placeholder="Hi Eddy, …" {...fieldProps("message")} />)}
            {step("name", "Signed", <input type="text" className="desk-input" autoComplete="name" placeholder="Your name" {...fieldProps("name")} />)}
            {step("email", "Reply to", <input type="email" className="desk-input" autoComplete="email" placeholder="you@example.com" {...fieldProps("email")} />)}
          </div>
          {(asking || error) && (
            <div className="desk-check">
              {error && <p className="desk-error" role="alert">{error}</p>}
              {asking && (
                <>
                  <p>One check, then it goes in the post.</p>
                  <HCaptcha sitekey={SITE_KEY} reCaptchaCompat={false} onVerify={(t) => { setToken(t); send(t); }} onExpire={() => setToken(null)} />
                </>
              )}
            </div>
          )}
          {/* what comes next, and nothing else: signing, an address to answer to, the post */}
          <div className="desk-line">
            {world && <Action cap="Tab" type="button" className="desk-next" main={!whole} onAct={() => document.getElementById(`letter-${NEXT[field][0]}`)?.focus({ preventScroll: true })}>{NEXT[field][1]}</Action>}
            <Action main type="submit" className="desk-post" data-ready={whole || !world || undefined} cap={/Mac|iP/.test(navigator.platform) ? "⌘ ↵" : "Ctrl ↵"}>Post the letter</Action>
            <Action cap="Esc" onAct={standUp}>Stand up</Action>
          </div>
        </form>
      )}

      {(mode === "posting" || mode === "posted") && (
        <div className="desk-bar" aria-live="polite">
          {mode === "posting" ? (
            <div className="desk-bar-say">
              <h1>Posting…</h1>
              <p>Folding your letter into its envelope.</p>
            </div>
          ) : (
            <>
              <div className="desk-bar-say">
                <h1>Your letter is posted</h1>
                <p>Thank you, {letter.name || "friend"}. I’ll reply to {letter.email || "you"}.</p>
              </div>
              <Action main hot="e" onAct={() => fresh("typing")}>Write another</Action>
              <Action hot="Escape" cap="Esc" onAct={() => fresh("lobby")}>Stand up</Action>
            </>
          )}
        </div>
      )}
    </section>
  );
}
