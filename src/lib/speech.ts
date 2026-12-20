// Splits a reply into narration (*...*) and speech ("..."), like Emochi does,
// so each part can get its own voice.
export type Segment = { kind: "narrator" | "speaker"; text: string };

export function splitSegments(text: string): Segment[] {
  const out: Segment[] = [];
  const re = /\*([^*]+)\*|"([^"]+)"|“([^”]+)”/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const before = text.slice(last, m.index).trim();
    if (before) out.push({ kind: "narrator", text: before });
    if (m[1]) out.push({ kind: "narrator", text: m[1].trim() });
    else out.push({ kind: "speaker", text: (m[2] ?? m[3]).trim() });
    last = re.lastIndex;
  }
  const rest = text.slice(last).trim();
  if (rest) out.push({ kind: "narrator", text: rest });
  return out;
}

// Demo stand-in for a real TTS service: the browser's own Turkish voice.
// Narration is read lower and slower, speech higher.
export function speakWithBrowser(text: string, narrator: boolean, onEnd: () => void) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    onEnd();
    return false;
  }
  const synth = window.speechSynthesis;
  synth.cancel();
  const tr = synth.getVoices().find((v) => v.lang.toLowerCase().startsWith("tr"));
  const segs = splitSegments(text).filter((s) => narrator || s.kind === "speaker");
  if (segs.length === 0) {
    onEnd();
    return true;
  }
  segs.forEach((s, i) => {
    const u = new SpeechSynthesisUtterance(s.text);
    u.lang = "tr-TR";
    if (tr) u.voice = tr;
    u.pitch = s.kind === "narrator" ? 0.8 : 1.25;
    u.rate = s.kind === "narrator" ? 0.95 : 1.05;
    if (i === segs.length - 1) u.onend = onEnd;
    synth.speak(u);
  });
  return true;
}

export function stopSpeaking() {
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}
