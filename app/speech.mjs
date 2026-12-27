// Recognition writes to an editable draft only. No audio upload or server token.
export const localeFor = lang =>
  ({ en: "en-IN", hi: "hi-IN", hinglish: "hi-IN", ta: "ta-IN" })[lang] || "en-IN";

export function recognizer(scope) {
  return scope.SpeechRecognition || scope.webkitSpeechRecognition;
}

export function listen(scope, lang, allowBrowser, onDraft, onEnd) {
  const Recognition = recognizer(scope);
  if (!Recognition) return onEnd("unsupported");
  let active = true;
  let session;
  let timer;
  const finish = status => {
    if (!active) return;
    active = false;
    scope.clearTimeout(timer);
    onEnd(status);
  };
  function abort() {
    if (!active) return;
    active = false;
    scope.clearTimeout(timer);
    session?.abort();
  }
  try {
    session = new Recognition();
    if (!allowBrowser && !("processLocally" in session)) {
      finish("local");
      return;
    }
    if (!allowBrowser) session.processLocally = true;
    session.lang = localeFor(lang);
    session.continuous = false;
    session.interimResults = false;
    session.maxAlternatives = 1;
    session.onresult = event => {
      if (!active) return;
      const text = Array.from(event.results)
        .filter(result => result.isFinal)
        .map(result => result[0]?.transcript || "").join(" ").trim();
      if (!text) return;
      onDraft(text);
      finish("review");
      session.abort();
    };
    session.onerror = event => {
      if (event.error === "not-allowed") finish("denied");
      else if (event.error === "no-speech") finish("silent");
      else finish(allowBrowser ? "error" : "local");
    };
    session.onend = () => finish("silent");
    timer = scope.setTimeout(() => {
      if (!active) return;
      finish("silent");
      session.abort();
    }, 20000);
    session.start();
    return abort;
  } catch {
    finish(allowBrowser ? "error" : "local");
  }
}

export function draftWithSpeech(previous, text) {
  return [previous.trimEnd(), text.trim()].filter(Boolean).join(" ").slice(0, 2000);
}

// Never send shipment-specific text to a remote synthesis voice.
export function narrate(scope, lang, text, finish, generic = false) {
  const api = scope.speechSynthesis;
  const Utterance = scope.SpeechSynthesisUtterance;
  if (!text || !api || !Utterance) return finish("text");
  try {
    const locale = localeFor(lang);
    const voices = api.getVoices().filter(v => generic || v.localService === true);
    const voice = voices.find(v => v.lang === locale) ||
      voices.find(v => v.lang.split(/[-_]/)[0] === locale.slice(0, 2));
    if (!voice && (!generic || voices.length)) return finish("text");
    const utterance = new Utterance(text);
    utterance.lang = locale;
    if (voice) utterance.voice = voice;
    let active = true;
    const end = state => {
      if (!active) return;
      active = false;
      finish(state);
    };
    utterance.onend = () => end("");
    utterance.onerror = e => end(["interrupted", "canceled"].includes(e.error) ? "" : "text");
    api.cancel();
    api.speak(utterance);
    return () => {
      if (!active) return;
      active = false;
      api.cancel();
    };
  } catch {
    finish("text");
  }
}
