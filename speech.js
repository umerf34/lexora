let active;
export function stop() {
  if (active) {
    active.onend = active.onerror = null;
    active = null;
    window.speechSynthesis?.cancel();
  }
}
export function speak(text, p, notify, next, lang = 'en-' + p.accent) {
  stop();
  const synth = window.speechSynthesis;
  if (!synth || !window.SpeechSynthesisUtterance) {
    notify(
      'Speech is unavailable. Use the phonetic guide or try a browser with speech support.',
    );
    return;
  }
  const u = (active = new SpeechSynthesisUtterance(text));
  u.lang = lang;
  u.rate = p.rate;
  const voices = synth
    .getVoices()
    .filter((v) => v.lang.replace('_', '-') === lang);
  u.voice =
    voices.find((v) => /natural|premium|google/i.test(v.name)) ||
    voices[0] ||
    null;
  u.onend = () => {
    active = null;
    next?.();
  };
  u.onerror = () => {
    active = null;
    notify('Playback unavailable. Check your device voices for ' + lang + '.');
  };
  synth.speak(u);
}
