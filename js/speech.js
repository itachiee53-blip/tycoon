/**
 * Real Microphone Speech Recognition & Pronunciation Scorer
 * Uses browser Web Speech API + normalized Levenshtein & word-level matching
 */

function normalizeText(str) {
  return (str || '')
    .toLowerCase()
    .replace(/[^a-z0-9'\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

export function scorePronunciation(expected, spoken) {
  const exp = normalizeText(expected);
  const spk = normalizeText(spoken);
  if (!exp || !spk) {
    return { score: 0, passed: false, words: exp.split(' ').map((w) => ({ word: w, hit: false })) };
  }

  const dist = levenshtein(exp, spk);
  const maxLen = Math.max(exp.length, spk.length);
  const charScore = Math.max(0, Math.round((1 - dist / maxLen) * 100));

  const expWords = exp.split(' ');
  const spkWords = spk.split(' ');
  let hits = 0;
  const words = expWords.map((ew) => {
    const matched = spkWords.some((sw) => sw === ew || (ew.length >= 4 && levenshtein(ew, sw) <= 1));
    if (matched) hits++;
    return { word: ew, hit: matched };
  });
  const wordScore = Math.round((hits / expWords.length) * 100);
  const score = Math.round(charScore * 0.45 + wordScore * 0.55);

  return {
    score,
    passed: score >= 70,
    words,
  };
}

export function isSpeechRecognitionSupported() {
  return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export function listenOnce({ lang = 'en-US', onResult, onError, onEnd }) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    onError?.('เบราว์เซอร์นี้ไม่รองรับการตรวจเสียงผ่านไมค์');
    onEnd?.();
    return null;
  }

  const rec = new SR();
  rec.lang = lang;
  rec.interimResults = false;
  rec.maxAlternatives = 3;

  let gotResult = false;
  rec.onresult = (ev) => {
    gotResult = true;
    const alts = [];
    for (let i = 0; i < ev.results[0].length; i++) {
      alts.push(ev.results[0][i].transcript);
    }
    onResult?.(alts);
  };
  rec.onerror = (ev) => {
    const msg =
      ev.error === 'not-allowed'
        ? 'กรุณาอนุญาตการใช้ไมโครโฟน'
        : ev.error === 'no-speech'
          ? 'ไม่ได้ยินเสียง ลองพูดใหม่อีกครั้ง'
          : 'ตรวจจับเสียงไม่สำเร็จ';
    onError?.(msg);
  };
  rec.onend = () => {
    if (!gotResult) onEnd?.();
    else onEnd?.();
  };

  try {
    rec.start();
  } catch {
    onError?.('ไม่สามารถเปิดไมค์ได้');
    onEnd?.();
  }
  return rec;
}
