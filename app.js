"use strict";

window.__QUIZ_APP_READY__ = true;

const PEER_PREFIX = "quiz-paola-";
const PEER_OPTIONS = {
  debug: 0,
  config: {
    iceServers: [
      { urls: "stun:stun.l.google.com:19302" },
      { urls: "stun:stun1.l.google.com:19302" },
      { urls: "stun:stun2.l.google.com:19302" },
      { urls: "stun:stun.cloudflare.com:3478" }
    ]
  }
};
const JOIN_ATTEMPT_TIMEOUT_MS = 15000;
const MAX_JOIN_RETRIES = 3;
const MAX_UNAVAILABLE_RETRIES = 4;

const TRANSITION_PHOTOS = [
  "foto/WhatsApp Image 2026-11-28 at 8.20.00 PM.jpeg",
  "foto/WhatsApp Image 2026-11-28 at 8.20.07 PM.jpeg",
  "foto/WhatsApp Image 2026-11-28 at 8.21.25 PM (1).jpeg",
  "foto/WhatsApp Image 2026-11-28 at 8.21.25 PM.jpeg",
  "foto/WhatsApp Image 2026-11-28 at 8.22.27 PM.jpeg",
  "foto/WhatsApp Image 2026-11-28 at 8.23.25 PM.jpeg",
  "foto/WhatsApp Image 2026-11-28 at 8.24.10 PM.jpeg",
  "foto/WhatsApp Image 2026-11-28 at 8.25.45 PM.jpeg",
  "foto/WhatsApp Image 2026-11-28 at 8.32.59 PM.jpeg",
  "foto/WhatsApp Image 2026-11-28 at 8.36.28 PM.jpeg",
  "foto/WhatsApp Image 2026-11-28 at 8.38.57 PM(1).jpeg",
  "foto/WhatsApp Image 2026-11-28 at 8.38.57 PM.jpeg"
];

const OPTION_SHAPES = ["▲", "◆", "●", "■", "★", "✚"];

const FALLBACK_QUESTIONS = [
  {
    text: "Qual è il linguaggio di programmazione creato da Guido van Rossum?",
    options: ["Java", "Python", "C++", "Rust"],
    correctIndices: [1],
    timer: null,
    image: null
  },
  {
    text: "In che anno è uscito il primo iPhone?",
    options: ["2005", "2007", "2008", "2010"],
    correctIndices: [1],
    timer: 15,
    image: null
  },
  {
    text: "Il Sole è una stella più grande di Giove.",
    options: ["Vero", "Falso"],
    correctIndices: [0],
    timer: null,
    image: null
  },
  {
    text: "Quale pianeta del Sistema Solare ha il giorno più lungo?",
    options: ["Marte", "Venere", "Nettuno", "Mercurio"],
    correctIndices: [1],
    timer: 25,
    image: null
  },
  {
    text: "Quale tra queste città italiane NON è sul mare?",
    options: ["Napoli", "Genova", "Bologna", "Palermo"],
    correctIndices: [2],
    timer: null,
    image: null
  },
  {
    text: "Come si chiama il protocollo che permette ai browser di comunicare P2P?",
    options: ["WebRTC", "FTP", "SMTP", "POP3"],
    correctIndices: [0],
    timer: null,
    image: null
  }
];

/* ======= IDENTITÀ PERSISTENTE CLIENT ======= */
// sessionStorage = un'identità per ogni scheda (due schede sullo stesso PC/telefono
// sono due giocatori diversi), ma sopravvive a ricarica pagina e ritorno da WhatsApp.
function getOrCreateClientId() {
  const key = "quiz_paola_client_id";
  let id = null;
  try {
    id = sessionStorage.getItem(key);
  } catch (_) {}
  if (!id) {
    id = "p_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    try {
      sessionStorage.setItem(key, id);
    } catch (_) {}
  }
  return id;
}

function getSavedNickname() {
  try {
    return localStorage.getItem("quiz_paola_nickname") || "";
  } catch (_) {
    return "";
  }
}

function saveNickname(name) {
  try {
    localStorage.setItem("quiz_paola_nickname", name);
  } catch (_) {}
}

let myClientId = getOrCreateClientId();

function regenerateClientId() {
  const newId = "p_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  myClientId = newId;
  try {
    sessionStorage.setItem("quiz_paola_client_id", newId);
  } catch (_) {}
  return newId;
}

/* ======= EFFETTI AUDIO WEB AUDIO API ======= */
const SoundFX = {
  ctx: null,
  unlocked: false,
  muted: (() => {
    try {
      return localStorage.getItem("quiz_paola_muted") === "true";
    } catch (_) {
      return false;
    }
  })(),

  ensureCtx() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  },

  unlock() {
    if (this.unlocked) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      if (!this.ctx) this.ctx = new AudioCtx();
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      const buffer = this.ctx.createBuffer(1, 1, 22050);
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(this.ctx.destination);
      source.start(0);
      this.unlocked = true;
    } catch (_) {}
  },

  tone(freq, durationSec, type = "sine", gainLevel = 0.14, delaySec = 0) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime + delaySec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainLevel, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + durationSec + 0.02);
    } catch (_) {}
  },

  tick() {
    this.tone(660, 0.07, "triangle", 0.09);
  },

  urgentTick() {
    this.tone(920, 0.09, "sine", 0.16);
  },

  lockIn() {
    this.tone(520, 0.08, "sine", 0.12, 0);
    this.tone(740, 0.1, "sine", 0.12, 0.06);
  },

  correct() {
    this.tone(523.25, 0.12, "triangle", 0.16, 0);
    this.tone(659.25, 0.12, "triangle", 0.16, 0.09);
    this.tone(783.99, 0.24, "triangle", 0.18, 0.18);
  },

  wrong() {
    this.tone(310, 0.16, "sawtooth", 0.09, 0);
    this.tone(220, 0.25, "sawtooth", 0.09, 0.14);
  },

  transition() {
    this.tone(440, 0.14, "sine", 0.1, 0);
    this.tone(554.37, 0.22, "sine", 0.1, 0.1);
  },

  podium() {
    this.tone(523.25, 0.13, "triangle", 0.16, 0);
    this.tone(659.25, 0.13, "triangle", 0.16, 0.11);
    this.tone(783.99, 0.13, "triangle", 0.16, 0.22);
    this.tone(1046.5, 0.36, "triangle", 0.2, 0.34);
  }
};

function updateMuteUI() {
  const btn = document.getElementById("muteBtn");
  if (!btn) return;
  btn.textContent = SoundFX.muted ? "🔇 Audio OFF" : "🔊 Audio ON";
}

/* ======= UTILITY ======= */
function generateCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 5; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function extractRoomCode(raw) {
  const str = String(raw || "").trim();
  if (!str) return "";
  // Se l'utente ha incollato l'intero link o se un social ha aggiunto parametri extra (es. ?fbclid=...)
  const urlMatch = str.match(/[?&]stanza=([a-zA-Z0-9]{4,8})/i);
  if (urlMatch) return urlMatch[1].toUpperCase();
  // Se c'è un parametro malformato tipo "ABCDE?fbclid=..." prendi la parte prima di ? o &
  const beforeQuery = str.split(/[?&#]/)[0].trim();
  const tokens = beforeQuery.split(/[^a-zA-Z0-9]+/).filter(Boolean);
  if (tokens.length > 1) {
    // Es. "Stanza ABCDE" o "Codice: ABCDE" -> prendi l'ultimo token valido di 4-8 caratteri
    for (let i = tokens.length - 1; i >= 0; i--) {
      if (tokens[i].length >= 4 && tokens[i].length <= 8) {
        return tokens[i].toUpperCase();
      }
    }
  }
  return beforeQuery.replace(/[^a-zA-Z0-9]/g, "").slice(0, 8).toUpperCase();
}

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[m]));
}

function showBanner(msg, type = "info") {
  const el = document.getElementById("globalBanner");
  el.textContent = msg;
  el.className = "banner " + type;
}

function hideBanner() {
  const el = document.getElementById("globalBanner");
  el.className = "banner hidden";
  el.textContent = "";
}

function showReconnectBar(msg) {
  const bar = document.getElementById("reconnectBar");
  const txt = document.getElementById("reconnectText");
  if (!bar || !txt) return;
  txt.textContent = msg || "Connessione persa con l'Host.";
  bar.classList.remove("hidden");
}

function hideReconnectBar() {
  const bar = document.getElementById("reconnectBar");
  if (bar) bar.classList.add("hidden");
}

function fallbackCopyText(text) {
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-9999px";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch (_) {
    return false;
  }
}

function calculatePoints(isCorrect, responseMs, timerSec) {
  if (!isCorrect) return 0;
  const totalMs = Math.max(1000, timerSec * 1000);
  const clampedRatio = Math.min(1, Math.max(0, responseMs / totalMs));
  return Math.floor((1 - clampedRatio / 2) * 1000);
}

/* ======= PARSER DOMANDE.TXT ======= */
function parseQuestionsText(raw) {
  const cleaned = String(raw)
    .replace(/^\uFEFF/, "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .filter((line) => {
      const t = line.trim();
      return !t.startsWith("#") && !t.startsWith("//");
    })
    .join("\n")
    .trim();

  if (!cleaned) return [];

  const blocks = cleaned.split(/\n\s*\n/);
  const parsed = [];

  for (const block of blocks) {
    const lines = block
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 3) continue;

    let firstLine = lines[0];
    let timer = null;
    const timerMatch = firstLine.match(/^\[(\d+)\]\s*(.+)$/);
    if (timerMatch) {
      const sec = parseInt(timerMatch[1], 10);
      timer = Math.min(180, Math.max(5, sec));
      firstLine = timerMatch[2].trim();
    }

    const options = [];
    const correctIndices = [];
    let image = null;

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      const imgMatch = line.match(/^img:\s*(.+)$/i);
      if (imgMatch) {
        image = imgMatch[1].trim();
        continue;
      }

      if (line.startsWith("*")) {
        const text = line.slice(1).trim();
        if (text) {
          correctIndices.push(options.length);
          options.push(text);
        }
      } else {
        options.push(line);
      }
    }

    if (firstLine && options.length >= 2 && correctIndices.length >= 1) {
      parsed.push({
        text: firstLine,
        options,
        correctIndices,
        timer,
        image
      });
    }
  }

  return parsed;
}

async function loadQuestions() {
  try {
    const res = await fetch("./domande.txt?v=" + Date.now(), { cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const txt = await res.text();
    const list = parseQuestionsText(txt);
    if (!list.length) {
      showBanner("domande.txt non contiene domande valide: uso domande di esempio.", "info");
      return [...FALLBACK_QUESTIONS];
    }
    return list;
  } catch (_) {
    showBanner("Modalità locale senza server HTTP: uso domande di esempio integrate.", "info");
    return [...FALLBACK_QUESTIONS];
  }
}

/* ======= STATO APPLICAZIONE ======= */
let peer = null;
let isHost = false;
let hostConn = null;
let roomCode = "";
let receivedFirstState = false;
let joinRetryInterval = null;
let joinTimeoutTimer = null;
let guestHeartbeatInterval = null;
let guestAutoReconnectTimer = null;
let guestReconnectAttempt = 0;
let lastHostActivityMs = 0;
let isIntentionalLeave = false;
let wakeLockSentinel = null;

// Stato privato dell'Host
let masterQuestions = [];
let activeDeck = [];
let photoQueue = [];
let hostPhaseTimer = null;
let hostCountdownTimer = null;
let hostEarlyFinishTimer = null;
let hostOpenTimeout = null;
let hostWatchdogInterval = null;
const clientConns = new Map(); // clientId -> DataConnection
const peerToClient = new Map(); // conn.peer -> clientId

let hostState = createEmptyHostState();

// Stato pubblico sincronizzato lato client (Host incluso tramite render)
let publicState = null;
let lastPhaseSeq = -1;
let lastRenderedPhase = "";
let renderedQuestionKey = "";
let localPhaseEndWallMs = 0;
let localPhaseTotalMs = 0;
let localAnswer = { questionIndex: -1, optionIndex: null };
let uiTickInterval = null;
let lastCountdownBeep = -1;
let lastUrgentBeep = -1;
let lastOutcomePlayedSeq = -1;
let lastTransitionSoundSeq = -1;
let lastPodiumSoundSeq = -1;
let preloadedPhotoSrc = "";

function createEmptyHostState() {
  return {
    phase: "LOBBY", // LOBBY | COUNTDOWN | QUESTION | RESULT | TRANSITION | FINISHED
    phaseSeq: 0,
    roomCode: "",
    hostId: myClientId,
    settings: readSettingsFromStartScreen(),
    countdownLeft: 0,
    questionIndex: 0,
    phaseEndMs: 0,
    phaseTotalMs: 0,
    questionStartMs: 0,
    players: {} // clientId -> player record
  };
}

function readSettingsFromStartScreen() {
  return {
    title: document.getElementById("cfgTitle").value.trim() || "Quiz tra Amici",
    hostPlays: document.getElementById("cfgHostPlays").value === "true",
    defaultTimer: parseInt(document.getElementById("cfgDefaultTimer").value, 10) || 20,
    countdownSec: parseInt(document.getElementById("cfgCountdown").value, 10),
    resultAdvanceSec: parseInt(document.getElementById("cfgResultAdvance").value, 10),
    transitionSec: parseInt(document.getElementById("cfgTransitionSec").value, 10),
    minPlayers: parseInt(document.getElementById("cfgMinPlayers").value, 10) || 2,
    shuffleQuestions: document.getElementById("cfgShuffleQuestions").checked,
    shuffleOptions: document.getElementById("cfgShuffleOptions").checked
  };
}

function clearHostTimers() {
  if (hostPhaseTimer) {
    clearTimeout(hostPhaseTimer);
    hostPhaseTimer = null;
  }
  if (hostCountdownTimer) {
    clearInterval(hostCountdownTimer);
    hostCountdownTimer = null;
  }
  if (hostEarlyFinishTimer) {
    clearTimeout(hostEarlyFinishTimer);
    hostEarlyFinishTimer = null;
  }
  if (hostOpenTimeout) {
    clearTimeout(hostOpenTimeout);
    hostOpenTimeout = null;
  }
}

function stopHostWatchdog() {
  if (hostWatchdogInterval) {
    clearInterval(hostWatchdogInterval);
    hostWatchdogInterval = null;
  }
}

function startHostWatchdog() {
  stopHostWatchdog();
  hostWatchdogInterval = setInterval(() => {
    checkHostPhaseDeadline();
    if (isHost && roomCode && !isIntentionalLeave) {
      if (!peer || peer.destroyed || peer.disconnected) {
        ensureHostPeerAlive();
      }
    }
  }, 1500);
}

function checkHostPhaseDeadline() {
  if (!isHost || hostState.phaseEndMs <= 0) return;
  if (Date.now() < hostState.phaseEndMs) return;

  if (hostState.phase === "QUESTION") {
    finishQuestion();
  } else if (hostState.phase === "RESULT") {
    advanceAfterResult();
  } else if (hostState.phase === "TRANSITION") {
    startQuestion(hostState.questionIndex + 1);
  }
}

function clearGuestTimers() {
  if (joinRetryInterval) {
    clearInterval(joinRetryInterval);
    joinRetryInterval = null;
  }
  if (joinTimeoutTimer) {
    clearTimeout(joinTimeoutTimer);
    joinTimeoutTimer = null;
  }
  if (guestHeartbeatInterval) {
    clearInterval(guestHeartbeatInterval);
    guestHeartbeatInterval = null;
  }
  if (guestAutoReconnectTimer) {
    clearTimeout(guestAutoReconnectTimer);
    guestAutoReconnectTimer = null;
  }
}

async function requestWakeLock() {
  if (!("wakeLock" in navigator) || document.visibilityState !== "visible") return;
  try {
    if (wakeLockSentinel && !wakeLockSentinel.released) return;
    wakeLockSentinel = await navigator.wakeLock.request("screen");
    wakeLockSentinel.addEventListener("release", () => {
      wakeLockSentinel = null;
    });
  } catch (_) {}
}

async function releaseWakeLock() {
  if (!wakeLockSentinel) return;
  try {
    await wakeLockSentinel.release();
  } catch (_) {}
  wakeLockSentinel = null;
}

function cleanupPeer() {
  clearHostTimers();
  stopHostWatchdog();
  clearGuestTimers();
  if (hostConn) {
    try { hostConn.close(); } catch (_) {}
    hostConn = null;
  }
  for (const conn of clientConns.values()) {
    try { conn.close(); } catch (_) {}
  }
  clientConns.clear();
  peerToClient.clear();
  if (peer) {
    try { peer.destroy(); } catch (_) {}
    peer = null;
  }
  receivedFirstState = false;
  renderedQuestionKey = "";
}

/* ======= RICONNESSIONE MOBILE ======= */
let hostRecreateLock = false;

function ensureHostPeerAlive() {
  if (!isHost || !roomCode || isIntentionalLeave || hostRecreateLock) return;

  if (!peer || peer.destroyed) {
    hostRecreateLock = true;
    showBanner("Ripristino connessione stanza " + roomCode + "...", "info");
    setTimeout(() => {
      hostRecreateLock = false;
      if (isHost && roomCode && !isIntentionalLeave && (!peer || peer.destroyed)) {
        bindHostPeer(true);
      }
    }, 300);
    return;
  }

  if (peer.disconnected) {
    showBanner("Riconnessione della stanza " + roomCode + " in corso...", "info");
    const targetPeer = peer;
    try { targetPeer.reconnect(); } catch (_) {}
    setTimeout(() => {
      if (isHost && roomCode && !isIntentionalLeave && peer === targetPeer && (targetPeer.destroyed || targetPeer.disconnected)) {
        try { targetPeer.destroy(); } catch (_) {}
        peer = null;
        bindHostPeer(true);
      }
    }, 2800);
  }
}

function checkMobileReconnection() {
  if (!roomCode || isIntentionalLeave) return;

  requestWakeLock();

  if (isHost) {
    checkHostPhaseDeadline();
    ensureHostPeerAlive();
    return;
  }

  const connClosed = !hostConn || !hostConn.open;
  const peerBroken = !peer || peer.destroyed || peer.disconnected;
  const staleHeartbeat = receivedFirstState && lastHostActivityMs > 0 && Date.now() - lastHostActivityMs > 20000;
  if (connClosed || peerBroken || staleHeartbeat) {
    showReconnectBar("Riconnessione alla stanza in corso...");
    joinRoom(roomCode, true);
  }
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") return;
  checkMobileReconnection();
});

window.addEventListener("pageshow", () => {
  checkMobileReconnection();
});

window.addEventListener("focus", () => {
  checkMobileReconnection();
});

window.addEventListener("online", () => {
  checkMobileReconnection();
});

window.addEventListener("beforeunload", (e) => {
  if (isHost && roomCode && hostState.phase !== "LOBBY") {
    e.preventDefault();
    e.returnValue = "";
  }
});

/* ======= CREAZIONE STANZA (HOST) ======= */
async function createRoom() {
  if (typeof Peer === "undefined") {
    showBanner("Libreria PeerJS non caricata. Controlla la connessione Internet e ricarica la pagina.", "error");
    return;
  }
  if (typeof RTCPeerConnection === "undefined") {
    showBanner("Questo browser non supporta WebRTC (succede nei browser interni di WhatsApp/Instagram/Facebook). Apri il link con Chrome o Safari.", "error");
    return;
  }

  SoundFX.ensureCtx();
  cleanupPeer();
  hideBanner();
  hideReconnectBar();
  isIntentionalLeave = false;

  isHost = true;
  hostState = createEmptyHostState();
  roomCode = generateCode();
  hostState.roomCode = roomCode;
  try {
    sessionStorage.setItem("quiz_paola_hosting_room", roomCode);
  } catch (_) {}
  localAnswer = { questionIndex: -1, optionIndex: null };
  lastPhaseSeq = -1;
  lastRenderedPhase = "";

  const createBtn = document.getElementById("createRoomBtn");
  const joinBtn = document.getElementById("joinRoomBtn");
  if (createBtn) {
    createBtn.disabled = true;
    createBtn.textContent = "Creazione stanza...";
  }
  if (joinBtn) {
    joinBtn.disabled = false;
    joinBtn.textContent = "Entra";
  }

  document.getElementById("connectStatus").textContent = "Caricamento domande e creazione stanza...";
  masterQuestions = await loadQuestions();
  requestWakeLock();

  const savedName = getSavedNickname().trim();
  const hostName = savedName || (hostState.settings.hostPlays ? "Host" : "Presentatore");

  hostState.players[myClientId] = {
    id: myClientId,
    name: hostName,
    isHost: true,
    isPresenter: !hostState.settings.hostPlays,
    ready: !hostState.settings.hostPlays,
    connected: true,
    waitingNextQuestion: false,
    score: 0,
    lastRoundPoints: 0,
    lastAnswerCorrect: null,
    streak: 0,
    bestStreak: 0,
    currentAnswer: null,
    answerTimeMs: null
  };

  bindHostPeer(false);
}

function bindHostPeer(isRebind = false) {
  const createBtn = document.getElementById("createRoomBtn");
  const myPeer = new Peer(PEER_PREFIX + roomCode, PEER_OPTIONS);
  peer = myPeer;

  if (hostOpenTimeout) clearTimeout(hostOpenTimeout);
  hostOpenTimeout = setTimeout(() => {
    hostOpenTimeout = null;
    if (peer !== myPeer) return;
    if (!isRebind) {
      if (createBtn) {
        createBtn.disabled = false;
        createBtn.textContent = "Crea Stanza";
      }
      const msg = "Il server PeerJS sta impiegando troppo tempo a rispondere. Riprova tra qualche secondo.";
      document.getElementById("connectStatus").textContent = msg;
      showBanner(msg, "error");
      cleanupPeer();
      roomCode = "";
    }
  }, 12000);

  myPeer.on("open", () => {
    if (peer !== myPeer) return;
    if (hostOpenTimeout) {
      clearTimeout(hostOpenTimeout);
      hostOpenTimeout = null;
    }
    if (createBtn) {
      createBtn.disabled = false;
      createBtn.textContent = "Crea Stanza";
    }
    const url = new URL(window.location.href);
    url.searchParams.delete("stanza");
    window.history.replaceState({}, "", url);

    hideBanner();
    document.getElementById("connectStatus").textContent = "";
    document.getElementById("roleBadge").textContent = "Sei l'Host — tieni aperta questa pagina quando inviti gli amici";
    startHostWatchdog();
    if (!isRebind) {
      showLobbyScreen();
    }
    broadcastState();
  });

  myPeer.on("disconnected", () => {
    if (peer !== myPeer) return;
    if (isHost && !myPeer.destroyed && !isIntentionalLeave) {
      ensureHostPeerAlive();
    }
  });

  myPeer.on("connection", (conn) => {
    if (peer !== myPeer) return;
    conn.on("open", () => {
      if (peer !== myPeer) return;
      try {
        conn.send({ type: "WELCOME" });
        if (peerToClient.has(conn.peer)) {
          conn.send({ type: "STATE", state: buildPublicState() });
        }
      } catch (_) {}
    });

    conn.on("data", (msg) => {
      if (peer !== myPeer) return;
      handleHostMessage(conn, msg);
    });

    conn.on("close", () => {
      if (peer !== myPeer) return;
      handleGuestDisconnect(conn);
    });

    conn.on("error", () => {
      if (peer !== myPeer) return;
      handleGuestDisconnect(conn);
    });
  });

  myPeer.on("error", (err) => {
    if (peer !== myPeer) return;
    if (hostOpenTimeout) {
      clearTimeout(hostOpenTimeout);
      hostOpenTimeout = null;
    }
    if (err.type === "unavailable-id") {
      if (isRebind) {
        // Il vecchio socket si sta ancora chiudendo sul server PeerJS: riprova lo stesso roomCode tra 2s
        setTimeout(() => {
          if (isHost && roomCode && !isIntentionalLeave && peer === myPeer) {
            try { myPeer.destroy(); } catch (_) {}
            peer = null;
            bindHostPeer(true);
          }
        }, 2000);
      } else {
        createRoom();
      }
    } else if (!isRebind) {
      if (createBtn) {
        createBtn.disabled = false;
        createBtn.textContent = "Crea Stanza";
      }
      const msg = "Errore di rete (" + err.type + "). Riprova tra qualche secondo.";
      showBanner(msg, "error");
      document.getElementById("connectStatus").textContent = msg;
    }
  });
}

/* ======= INGRESSO STANZA (GUEST) ======= */
function scheduleGuestAutoReconnect(reasonMsg, customDelayMs, maxLimit) {
  if (isHost || isIntentionalLeave || !roomCode) return;
  showReconnectBar(reasonMsg || "Connessione interrotta. Riconnessione automatica...");
  if (guestAutoReconnectTimer) return;
  const limit = maxLimit || MAX_JOIN_RETRIES;
  if (guestReconnectAttempt >= limit) {
    showReconnectBar("Connessione persa con l'Host. Tocca Riconnetti.");
    return;
  }

  const delays = [1500, 2500, 3500];
  const waitMs = customDelayMs || delays[guestReconnectAttempt] || 3000;
  guestReconnectAttempt += 1;

  guestAutoReconnectTimer = setTimeout(() => {
    guestAutoReconnectTimer = null;
    if (!isHost && !isIntentionalLeave && roomCode) {
      joinRoom(roomCode, true);
    }
  }, waitMs);
}

function startGuestHeartbeat() {
  if (guestHeartbeatInterval) clearInterval(guestHeartbeatInterval);
  guestHeartbeatInterval = setInterval(() => {
    if (isHost || isIntentionalLeave || !roomCode) return;
    if (hostConn && hostConn.open) {
      try {
        hostConn.send({ type: "PING", clientId: myClientId });
      } catch (_) {}
    }
    if (receivedFirstState && lastHostActivityMs > 0 && Date.now() - lastHostActivityMs > 22000) {
      scheduleGuestAutoReconnect("Connessione mobile silenziosa: riconnessione...");
    }
  }, 8000);
}

function joinRoom(codeRaw, isSilentReconnect = false) {
  if (typeof Peer === "undefined") {
    showBanner("Libreria PeerJS non caricata. Controlla la connessione Internet e ricarica la pagina.", "error");
    return;
  }
  if (typeof RTCPeerConnection === "undefined") {
    showBanner("Questo browser non supporta WebRTC (succede nei browser interni di WhatsApp/Instagram/Facebook). Apri il link con Chrome o Safari.", "error");
    return;
  }

  SoundFX.ensureCtx();
  const code = extractRoomCode(codeRaw);
  if (!code) {
    showBanner("Inserisci il codice della stanza.", "error");
    return;
  }
  const codeInputEl = document.getElementById("joinCodeInput");
  if (codeInputEl && document.activeElement !== codeInputEl) {
    codeInputEl.value = code;
  }

  cleanupPeer();
  try {
    if (sessionStorage.getItem("quiz_paola_hosting_room")) {
      sessionStorage.removeItem("quiz_paola_hosting_room");
      regenerateClientId();
    }
  } catch (_) {}
  if (!isSilentReconnect) {
    hideBanner();
    hideReconnectBar();
    guestReconnectAttempt = 0;
  }
  isIntentionalLeave = false;

  isHost = false;
  roomCode = code;
  receivedFirstState = false;
  lastHostActivityMs = Date.now();
  requestWakeLock();

  const statusEl = document.getElementById("connectStatus");
  const retryBtn = document.getElementById("retryJoinBtn");
  const joinBtn = document.getElementById("joinRoomBtn");
  const createBtn = document.getElementById("createRoomBtn");
  if (createBtn) {
    createBtn.disabled = false;
    createBtn.textContent = "Crea Stanza";
  }
  if (joinBtn) {
    joinBtn.disabled = true;
    joinBtn.textContent = "Connessione...";
  }
  statusEl.textContent = "Connessione alla stanza " + code + "...";
  retryBtn.classList.add("hidden");

  // Non distruggiamo la connessione al timeout: su rete mobile 4G il canale può aprirsi poco dopo.
  // Riabilitiamo però i pulsanti così l'utente può riprovare subito manualmente se vuole.
  joinTimeoutTimer = setTimeout(() => {
    joinTimeoutTimer = null;
    if (!receivedFirstState && peer === myPeer) {
      if (joinBtn) {
        joinBtn.disabled = false;
        joinBtn.textContent = "Entra";
      }
      retryBtn.classList.remove("hidden");
      const slowMsg = "Connessione lenta alla stanza " + code + ". Assicurati che l'Host abbia la pagina aperta in primo piano (non su WhatsApp), oppure premi Riprova.";
      statusEl.textContent = slowMsg;
      showBanner(slowMsg, "error");
      showReconnectBar("In attesa dell'Host (" + code + ")...");
      if (hostConn && hostConn.open) {
        sendJoinPacket();
      }
    }
  }, JOIN_ATTEMPT_TIMEOUT_MS);

  const myPeer = new Peer(undefined, PEER_OPTIONS);
  peer = myPeer;

  myPeer.on("open", () => {
    if (peer !== myPeer) return;
    const conn = myPeer.connect(PEER_PREFIX + roomCode, { reliable: true, serialization: "json" });
    hostConn = conn;

    conn.on("open", () => {
      if (hostConn !== conn) return;
      const url = new URL(window.location.href);
      url.searchParams.set("stanza", roomCode);
      window.history.replaceState({}, "", url);

      document.getElementById("roleBadge").textContent = "Connesso alla stanza";
      lastHostActivityMs = Date.now();
      sendJoinPacket();
      startGuestHeartbeat();

      joinRetryInterval = setInterval(() => {
        if (receivedFirstState || hostConn !== conn) {
          clearInterval(joinRetryInterval);
          joinRetryInterval = null;
          return;
        }
        if (conn && conn.open) {
          sendJoinPacket();
        }
      }, 1500);
    });

    conn.on("data", (msg) => {
      if (hostConn !== conn) return;
      if (!msg || typeof msg !== "object") return;
      lastHostActivityMs = Date.now();

      if (msg.type === "WELCOME") {
        if (!receivedFirstState) {
          sendJoinPacket();
        }
        return;
      }

      if (msg.type === "ASSIGN_ID" && msg.clientId) {
        myClientId = String(msg.clientId);
        try {
          sessionStorage.setItem("quiz_paola_client_id", myClientId);
        } catch (_) {}
        return;
      }

      if (msg.type === "PONG") {
        hideReconnectBar();
        return;
      }

      if (msg.type === "STATE") {
        if (!receivedFirstState) {
          receivedFirstState = true;
          guestReconnectAttempt = 0;
          if (joinRetryInterval) {
            clearInterval(joinRetryInterval);
            joinRetryInterval = null;
          }
          if (joinTimeoutTimer) {
            clearTimeout(joinTimeoutTimer);
            joinTimeoutTimer = null;
          }
          if (guestAutoReconnectTimer) {
            clearTimeout(guestAutoReconnectTimer);
            guestAutoReconnectTimer = null;
          }
          if (joinBtn) {
            joinBtn.disabled = false;
            joinBtn.textContent = "Entra";
          }
          statusEl.textContent = "";
          retryBtn.classList.add("hidden");
          hideBanner();
          hideReconnectBar();
        }
        applyPublicState(msg.state);
      } else if (msg.type === "YOUR_ANSWER") {
        localAnswer = {
          questionIndex: msg.questionIndex,
          optionIndex: msg.optionIndex
        };
        render();
      }
    });

    conn.on("close", () => {
      if (hostConn !== conn) return;
      if (joinRetryInterval) {
        clearInterval(joinRetryInterval);
        joinRetryInterval = null;
      }
      if (joinTimeoutTimer) {
        clearTimeout(joinTimeoutTimer);
        joinTimeoutTimer = null;
      }
      if (!isIntentionalLeave) {
        if (joinBtn) {
          joinBtn.disabled = false;
          joinBtn.textContent = "Entra";
        }
        retryBtn.classList.remove("hidden");
        scheduleGuestAutoReconnect("Connessione persa con l'Host. Riconnessione...");
      }
    });

    conn.on("error", () => {
      if (hostConn !== conn) return;
      if (!isIntentionalLeave) {
        if (joinBtn) {
          joinBtn.disabled = false;
          joinBtn.textContent = "Entra";
        }
        retryBtn.classList.remove("hidden");
        scheduleGuestAutoReconnect("Errore di rete con l'Host. Riconnessione...");
      }
    });
  });

  myPeer.on("disconnected", () => {
    if (peer !== myPeer) return;
    // Il collegamento al server di segnalazione è caduto (tipico su mobile): ritenta
    if (!isHost && !myPeer.destroyed && !isIntentionalLeave) {
      try { myPeer.reconnect(); } catch (_) {}
    }
  });

  myPeer.on("error", (err) => {
    if (peer !== myPeer) return;
    clearGuestTimers();
    if (joinBtn) {
      joinBtn.disabled = false;
      joinBtn.textContent = "Entra";
    }
    retryBtn.classList.remove("hidden");
    if (err.type === "peer-unavailable") {
      if (guestReconnectAttempt < MAX_UNAVAILABLE_RETRIES) {
        const waitTxt = "In attesa dell'Host della stanza " + roomCode + " (chiedi all'Host di tornare sulla pagina del quiz)... (" + (guestReconnectAttempt + 1) + "/" + MAX_UNAVAILABLE_RETRIES + ")";
        statusEl.textContent = waitTxt;
        scheduleGuestAutoReconnect("In attesa dell'Host (" + roomCode + ")...", 2000, MAX_UNAVAILABLE_RETRIES);
        return;
      }
      const msg = 'Stanza "' + roomCode + '" non trovata. Controlla il codice o chiedi all\'Host di tenere la pagina del quiz aperta in primo piano.';
      statusEl.textContent = msg;
      showBanner(msg, "error");
      showReconnectBar('Stanza "' + roomCode + '" non trovata.');
      return;
    }

    const retriable = ["network", "server-error", "socket-error", "socket-closed", "webrtc"].includes(err.type);
    if (retriable && guestReconnectAttempt < MAX_JOIN_RETRIES) {
      statusEl.textContent = "Problema di rete, nuovo tentativo (" + (guestReconnectAttempt + 1) + "/" + MAX_JOIN_RETRIES + ")...";
      scheduleGuestAutoReconnect("Nuovo tentativo di connessione alla stanza " + roomCode + "...");
      return;
    }
    const msg = "Errore di connessione (" + err.type + "). Riprova.";
    statusEl.textContent = msg;
    showBanner(msg, "error");
    showReconnectBar("Errore di rete (" + err.type + ").");
  });
}

function sendJoinPacket() {
  const saved = getSavedNickname().trim();
  sendToHost({
    type: "JOIN",
    clientId: myClientId,
    name: saved
  });
}

function sendToHost(msg) {
  const payload = { ...msg, clientId: myClientId };
  if (isHost) {
    handleHostMessage(null, payload);
  } else if (hostConn && hostConn.open) {
    try {
      hostConn.send(payload);
    } catch (_) {
      showReconnectBar("Connessione con l'Host momentaneamente assente.");
    }
  } else {
    showReconnectBar("Connessione con l'Host momentaneamente assente.");
  }
}

/* ======= LOGICA AUTOREVOLE HOST ======= */
function buildPublicState() {
  const s = hostState;
  const playersList = Object.values(s.players).map((p) => ({
    id: p.id,
    name: p.name,
    isHost: p.isHost,
    isPresenter: p.isPresenter,
    ready: p.ready,
    connected: p.connected,
    waitingNextQuestion: p.waitingNextQuestion,
    score: p.score,
    lastRoundPoints: p.lastRoundPoints,
    lastAnswerCorrect: p.lastAnswerCorrect,
    streak: p.streak,
    bestStreak: p.bestStreak,
    answered: p.currentAnswer !== null,
    chosenOption: s.phase === "RESULT" ? p.currentAnswer : null
  }));

  let currentQuestion = null;
  const q = activeDeck[s.questionIndex];
  if (q && (s.phase === "QUESTION" || s.phase === "RESULT")) {
    currentQuestion = {
      text: q.text,
      options: q.options,
      image: q.image,
      timerSec: q.timer || s.settings.defaultTimer
    };
    // Anti-cheat: correctIndices inviato SOLO nella fase RESULT
    if (s.phase === "RESULT") {
      currentQuestion.correctIndices = q.correctIndices;
    }
  }

  let transition = null;
  if (s.phase === "TRANSITION") {
    const photo = photoQueue[s.questionIndex % photoQueue.length] || null;
    transition = {
      photo,
      nextQuestionNumber: s.questionIndex + 2,
      totalQuestions: activeDeck.length
    };
  }

  let nextTransitionPhoto = null;
  if (
    s.settings.transitionSec > 0 &&
    photoQueue.length > 0 &&
    (s.phase === "QUESTION" || s.phase === "RESULT") &&
    s.questionIndex + 1 < activeDeck.length
  ) {
    nextTransitionPhoto = photoQueue[s.questionIndex % photoQueue.length];
  }

  const phaseRemainingMs = s.phaseEndMs > 0 ? Math.max(0, s.phaseEndMs - Date.now()) : 0;

  return {
    phase: s.phase,
    phaseSeq: s.phaseSeq,
    roomCode: s.roomCode,
    hostId: s.hostId,
    settings: { ...s.settings },
    countdownLeft: s.countdownLeft,
    questionIndex: s.questionIndex,
    totalQuestions: activeDeck.length,
    totalQuestionsLoaded: masterQuestions.length,
    phaseRemainingMs,
    phaseTotalMs: s.phaseTotalMs,
    currentQuestion,
    transition,
    nextTransitionPhoto,
    players: playersList
  };
}

function broadcastState() {
  if (!isHost) return;
  const snapshot = buildPublicState();
  for (const [cid, conn] of clientConns.entries()) {
    if (conn && conn.open) {
      try {
        conn.send({ type: "STATE", state: snapshot });
      } catch (_) {}
    } else if (!conn) {
      clientConns.delete(cid);
    }
  }
  applyPublicState(snapshot);
}

function handleGuestDisconnect(conn) {
  if (!isHost || !conn) return;
  const cid = peerToClient.get(conn.peer);
  if (!cid) return;
  peerToClient.delete(conn.peer);

  if (clientConns.get(cid) !== conn) return;
  clientConns.delete(cid);

  const player = hostState.players[cid];
  if (!player) return;

  if (hostState.phase === "LOBBY" || hostState.phase === "COUNTDOWN") {
    delete hostState.players[cid];
    cancelLobbyCountdown();
    checkReadyStatus();
  } else {
    player.connected = false;
    if (hostState.phase === "QUESTION") {
      checkEarlyFinish();
    }
  }
  broadcastState();
}

function handleHostMessage(conn, msg) {
  if (!isHost || !msg || typeof msg !== "object") return;

  if (conn && msg.type === "PING") {
    if (conn.open) {
      try { conn.send({ type: "PONG" }); } catch (_) {}
    }
    return;
  }

  let cid = conn
    ? (peerToClient.get(conn.peer) || (msg.type === "JOIN" ? String(msg.clientId || "") : ""))
    : myClientId;
  if (!cid) return;

  if (conn && msg.type === "JOIN") {
    const existingConn = clientConns.get(cid);
    const inLobbyPhase = hostState.phase === "LOBBY" || hostState.phase === "COUNTDOWN";
    const isCollisionWithOpenGuest = inLobbyPhase && existingConn && existingConn !== conn && existingConn.open;
    if (cid === myClientId || isCollisionWithOpenGuest) {
      cid = "p_dup_" + Math.random().toString(36).slice(2, 10);
      if (conn.open) {
        try { conn.send({ type: "ASSIGN_ID", clientId: cid }); } catch (_) {}
      }
    }
    const prevConn = clientConns.get(cid);
    if (prevConn && prevConn !== conn) {
      peerToClient.delete(prevConn.peer);
      try { prevConn.close(); } catch (_) {}
    }
    clientConns.set(cid, conn);
    peerToClient.set(conn.peer, cid);
  }

  switch (msg.type) {
    case "JOIN": {
      const existing = hostState.players[cid];
      const requestedName = String(msg.name || "").trim().slice(0, 20);
      if (existing) {
        existing.connected = true;
        if (requestedName && (hostState.phase === "LOBBY" || existing.waitingNextQuestion)) {
          existing.name = requestedName;
        }
      } else {
        const guestNumber = Object.values(hostState.players).filter((p) => !p.isHost).length + 1;
        const fallbackName = "Giocatore " + guestNumber;
        const inLobby = hostState.phase === "LOBBY" || hostState.phase === "COUNTDOWN";
        const isWaitingQuestion = hostState.phase === "QUESTION" || hostState.phase === "FINISHED";

        hostState.players[cid] = {
          id: cid,
          name: requestedName || fallbackName,
          isHost: false,
          isPresenter: false,
          ready: !inLobby,
          connected: true,
          waitingNextQuestion: isWaitingQuestion,
          score: 0,
          lastRoundPoints: 0,
          lastAnswerCorrect: null,
          streak: 0,
          bestStreak: 0,
          currentAnswer: null,
          answerTimeMs: null
        };

        if (hostState.phase === "COUNTDOWN") {
          cancelLobbyCountdown();
        }
      }

      broadcastState();

      // Se si è riconnesso durante una domanda a cui aveva già risposto, ripristina la scelta bloccata
      const p = hostState.players[cid];
      if (conn && conn.open && hostState.phase === "QUESTION" && p && p.currentAnswer !== null) {
        conn.send({
          type: "YOUR_ANSWER",
          questionIndex: hostState.questionIndex,
          optionIndex: p.currentAnswer
        });
      }
      break;
    }

    case "UPDATE_NAME": {
      const p = hostState.players[cid];
      if (!p) break;
      const canEdit =
        (hostState.phase === "LOBBY" && !p.ready) ||
        (p.waitingNextQuestion && hostState.phase !== "LOBBY") ||
        (hostState.phase === "RESULT" || hostState.phase === "TRANSITION");
      if (!canEdit) break;

      const clean = String(msg.name || "").trim().slice(0, 20);
      if (clean) {
        p.name = clean;
        broadcastState();
      }
      break;
    }

    case "TOGGLE_READY": {
      const p = hostState.players[cid];
      if (!p || p.isPresenter) break;
      if (hostState.phase !== "LOBBY" && hostState.phase !== "COUNTDOWN") break;

      p.ready = !p.ready;
      if (!p.ready && hostState.phase === "COUNTDOWN") {
        cancelLobbyCountdown();
      }
      checkReadyStatus();
      broadcastState();
      break;
    }

    case "UPDATE_SETTINGS": {
      if (cid !== myClientId) break;
      if (hostState.phase !== "LOBBY" && hostState.phase !== "COUNTDOWN") break;

      const next = msg.settings || {};
      hostState.settings = {
        title: String(next.title || "Quiz tra Amici").trim().slice(0, 40) || "Quiz tra Amici",
        hostPlays: Boolean(next.hostPlays),
        defaultTimer: Math.min(120, Math.max(5, parseInt(next.defaultTimer, 10) || 20)),
        countdownSec: Math.min(15, Math.max(0, parseInt(next.countdownSec, 10) || 0)),
        resultAdvanceSec: Math.min(30, Math.max(0, parseInt(next.resultAdvanceSec, 10) || 0)),
        transitionSec: Math.min(15, Math.max(0, parseInt(next.transitionSec, 10) || 0)),
        minPlayers: Math.min(20, Math.max(1, parseInt(next.minPlayers, 10) || 2)),
        shuffleQuestions: Boolean(next.shuffleQuestions),
        shuffleOptions: Boolean(next.shuffleOptions)
      };

      const hostPlayer = hostState.players[myClientId];
      if (hostPlayer) {
        hostPlayer.isPresenter = !hostState.settings.hostPlays;
        hostPlayer.ready = !hostState.settings.hostPlays;
      }

      cancelLobbyCountdown();
      checkReadyStatus();
      broadcastState();
      break;
    }

    case "FORCE_START": {
      if (cid !== myClientId) break;
      if (hostState.phase !== "LOBBY" && hostState.phase !== "COUNTDOWN") break;
      const activeCount = getEligiblePlayers().length;
      if (activeCount < 1) break;
      cancelLobbyCountdown();
      startNewMatch();
      break;
    }

    case "ANSWER": {
      if (hostState.phase !== "QUESTION") break;
      if (msg.questionIndex !== undefined && msg.questionIndex !== hostState.questionIndex) break;
      const p = hostState.players[cid];
      if (!p || p.isPresenter || p.waitingNextQuestion) break;
      if (p.currentAnswer !== null) break;

      const q = activeDeck[hostState.questionIndex];
      const optIdx = parseInt(msg.optionIndex, 10);
      if (!q || isNaN(optIdx) || optIdx < 0 || optIdx >= q.options.length) break;

      p.currentAnswer = optIdx;
      p.answerTimeMs = Math.max(0, Date.now() - hostState.questionStartMs);

      if (conn && conn.open) {
        conn.send({
          type: "YOUR_ANSWER",
          questionIndex: hostState.questionIndex,
          optionIndex: optIdx
        });
      } else if (cid === myClientId) {
        localAnswer = {
          questionIndex: hostState.questionIndex,
          optionIndex: optIdx
        };
      }

      checkEarlyFinish();
      broadcastState();
      break;
    }

    case "END_QUESTION_NOW": {
      if (cid !== myClientId || hostState.phase !== "QUESTION") break;
      finishQuestion();
      break;
    }

    case "NEXT_STEP": {
      if (cid !== myClientId) break;
      if (hostState.phase === "RESULT") {
        advanceAfterResult();
      } else if (hostState.phase === "TRANSITION") {
        startQuestion(hostState.questionIndex + 1);
      }
      break;
    }

    case "BACK_TO_LOBBY": {
      if (cid !== myClientId) break;
      resetToLobby();
      break;
    }

    case "PLAY_AGAIN_NOW": {
      if (cid !== myClientId) break;
      if (getEligiblePlayers().length >= 1) {
        startNewMatch();
      } else {
        resetToLobby();
      }
      break;
    }
  }
}

function getEligiblePlayers() {
  return Object.values(hostState.players).filter((p) => !p.isPresenter && p.connected);
}

function cancelLobbyCountdown() {
  if (hostCountdownTimer) {
    clearInterval(hostCountdownTimer);
    hostCountdownTimer = null;
  }
  if (hostState.phase === "COUNTDOWN") {
    hostState.phase = "LOBBY";
    hostState.countdownLeft = 0;
    hostState.phaseSeq += 1;
  }
}

function checkReadyStatus() {
  if (hostState.phase !== "LOBBY") return;
  const players = getEligiblePlayers();
  const minReq = hostState.settings.minPlayers;
  if (players.length < minReq) return;

  const allReady = players.every((p) => p.ready);
  if (!allReady) return;

  const cd = hostState.settings.countdownSec;
  if (cd <= 0) {
    startNewMatch();
    return;
  }

  hostState.phase = "COUNTDOWN";
  hostState.countdownLeft = cd;
  hostState.phaseSeq += 1;

  hostCountdownTimer = setInterval(() => {
    hostState.countdownLeft -= 1;
    if (hostState.countdownLeft <= 0) {
      clearInterval(hostCountdownTimer);
      hostCountdownTimer = null;
      startNewMatch();
    } else {
      broadcastState();
    }
  }, 1000);
}

function prepareDeck() {
  let base = masterQuestions.map((q) => ({
    text: q.text,
    options: [...q.options],
    correctIndices: [...q.correctIndices],
    timer: q.timer,
    image: q.image
  }));

  if (hostState.settings.shuffleQuestions) {
    base = shuffleArray(base);
  }

  if (hostState.settings.shuffleOptions) {
    base = base.map((q) => {
      const tagged = q.options.map((text, idx) => ({
        text,
        isCorrect: q.correctIndices.includes(idx)
      }));
      const shuffled = shuffleArray(tagged);
      return {
        ...q,
        options: shuffled.map((t) => t.text),
        correctIndices: shuffled
          .map((t, i) => (t.isCorrect ? i : -1))
          .filter((i) => i !== -1)
      };
    });
  }

  activeDeck = base;
  photoQueue = shuffleArray(TRANSITION_PHOTOS);
}

function startNewMatch() {
  clearHostTimers();
  prepareDeck();

  // Rimuovi eventuali disconnessi da partite precedenti
  for (const [id, p] of Object.entries(hostState.players)) {
    if (!p.connected && !p.isHost) {
      delete hostState.players[id];
      continue;
    }
    p.score = 0;
    p.lastRoundPoints = 0;
    p.lastAnswerCorrect = null;
    p.streak = 0;
    p.bestStreak = 0;
    p.waitingNextQuestion = false;
    p.currentAnswer = null;
    p.answerTimeMs = null;
  }

  hostState.countdownLeft = 0;
  startQuestion(0);
}

function startQuestion(index) {
  clearHostTimers();

  if (index >= activeDeck.length) {
    hostState.phase = "FINISHED";
    hostState.phaseSeq += 1;
    hostState.phaseEndMs = 0;
    hostState.phaseTotalMs = 0;
    broadcastState();
    return;
  }

  const q = activeDeck[index];
  const timerSec = q.timer || hostState.settings.defaultTimer;
  const durationMs = timerSec * 1000;

  for (const p of Object.values(hostState.players)) {
    p.waitingNextQuestion = false;
    p.currentAnswer = null;
    p.answerTimeMs = null;
    p.lastRoundPoints = 0;
    p.lastAnswerCorrect = null;
  }

  hostState.phase = "QUESTION";
  hostState.phaseSeq += 1;
  hostState.questionIndex = index;
  hostState.questionStartMs = Date.now();
  hostState.phaseTotalMs = durationMs;
  hostState.phaseEndMs = hostState.questionStartMs + durationMs;

  hostPhaseTimer = setTimeout(() => {
    finishQuestion();
  }, durationMs);

  broadcastState();
}

function checkEarlyFinish() {
  if (hostState.phase !== "QUESTION") return;
  const active = Object.values(hostState.players).filter(
    (p) => p.connected && !p.isPresenter && !p.waitingNextQuestion
  );
  if (active.length === 0) return;
  if (active.every((p) => p.currentAnswer !== null) && !hostEarlyFinishTimer) {
    hostEarlyFinishTimer = setTimeout(() => {
      hostEarlyFinishTimer = null;
      if (hostState.phase === "QUESTION") {
        finishQuestion();
      }
    }, 350);
  }
}

function finishQuestion() {
  if (hostState.phase !== "QUESTION") return;
  clearHostTimers();

  const q = activeDeck[hostState.questionIndex];
  const timerSec = q.timer || hostState.settings.defaultTimer;

  for (const p of Object.values(hostState.players)) {
    if (p.isPresenter || p.waitingNextQuestion) {
      p.lastRoundPoints = 0;
      p.lastAnswerCorrect = null;
      continue;
    }

    const isCorrect =
      p.currentAnswer !== null && q.correctIndices.includes(p.currentAnswer);

    if (isCorrect) {
      const respMs = p.answerTimeMs != null ? p.answerTimeMs : timerSec * 1000;
      const pts = calculatePoints(true, respMs, timerSec);
      p.score += pts;
      p.lastRoundPoints = pts;
      p.lastAnswerCorrect = true;
      p.streak += 1;
      p.bestStreak = Math.max(p.bestStreak, p.streak);
    } else {
      p.lastRoundPoints = 0;
      p.lastAnswerCorrect = false;
      p.streak = 0;
    }
  }

  hostState.phase = "RESULT";
  hostState.phaseSeq += 1;

  const advSec = hostState.settings.resultAdvanceSec;
  if (advSec > 0) {
    const ms = advSec * 1000;
    hostState.phaseTotalMs = ms;
    hostState.phaseEndMs = Date.now() + ms;
    hostPhaseTimer = setTimeout(() => {
      advanceAfterResult();
    }, ms);
  } else {
    hostState.phaseTotalMs = 0;
    hostState.phaseEndMs = 0;
  }

  broadcastState();
}

function advanceAfterResult() {
  clearHostTimers();
  const nextIndex = hostState.questionIndex + 1;

  if (nextIndex >= activeDeck.length) {
    hostState.phase = "FINISHED";
    hostState.phaseSeq += 1;
    hostState.phaseEndMs = 0;
    hostState.phaseTotalMs = 0;
    broadcastState();
    return;
  }

  const transSec = hostState.settings.transitionSec;
  if (transSec > 0 && photoQueue.length > 0) {
    const ms = transSec * 1000;
    hostState.phase = "TRANSITION";
    hostState.phaseSeq += 1;
    hostState.phaseTotalMs = ms;
    hostState.phaseEndMs = Date.now() + ms;
    hostPhaseTimer = setTimeout(() => {
      startQuestion(nextIndex);
    }, ms);
    broadcastState();
  } else {
    startQuestion(nextIndex);
  }
}

function resetToLobby() {
  clearHostTimers();
  hostState.phase = "LOBBY";
  hostState.phaseSeq += 1;
  hostState.countdownLeft = 0;
  hostState.questionIndex = 0;
  hostState.phaseEndMs = 0;
  hostState.phaseTotalMs = 0;

  for (const [id, p] of Object.entries(hostState.players)) {
    if (!p.connected && !p.isHost) {
      delete hostState.players[id];
      continue;
    }
    p.score = 0;
    p.lastRoundPoints = 0;
    p.lastAnswerCorrect = null;
    p.streak = 0;
    p.bestStreak = 0;
    p.waitingNextQuestion = false;
    p.currentAnswer = null;
    p.answerTimeMs = null;
    p.ready = p.isPresenter;
  }

  broadcastState();
}

/* ======= SINCRONIZZAZIONE E RENDERING CLIENT ======= */
function applyPublicState(state) {
  publicState = state;

  if (state.phaseSeq !== lastPhaseSeq) {
    lastPhaseSeq = state.phaseSeq;
    localPhaseTotalMs = state.phaseTotalMs || 0;
    localPhaseEndWallMs = state.phaseRemainingMs > 0 ? Date.now() + state.phaseRemainingMs : 0;

    if (state.phase === "QUESTION") {
      if (localAnswer.questionIndex !== state.questionIndex) {
        localAnswer = { questionIndex: state.questionIndex, optionIndex: null };
      }
      lastUrgentBeep = -1;
    } else if (state.phase === "LOBBY" || state.phase === "FINISHED") {
      localAnswer = { questionIndex: -1, optionIndex: null };
    }
  } else if (state.phaseRemainingMs > 0) {
    const currentLocalRem = Math.max(0, localPhaseEndWallMs - Date.now());
    if (Math.abs(currentLocalRem - state.phaseRemainingMs) > 650) {
      localPhaseEndWallMs = Date.now() + state.phaseRemainingMs;
    }
  }

  // Precarica prossima foto transizione per evitare attese su rete mobile
  if (state.nextTransitionPhoto && state.nextTransitionPhoto !== preloadedPhotoSrc) {
    preloadedPhotoSrc = state.nextTransitionPhoto;
    const preImg = new Image();
    preImg.src = encodeURI(state.nextTransitionPhoto);
  }

  // Suono tick countdown lobby
  if (state.phase === "COUNTDOWN" && state.countdownLeft !== lastCountdownBeep) {
    lastCountdownBeep = state.countdownLeft;
    SoundFX.tick();
  } else if (state.phase !== "COUNTDOWN") {
    lastCountdownBeep = -1;
  }

  // Suoni esito, transizione, podio (una sola volta per phaseSeq)
  if (state.phase === "RESULT" && lastOutcomePlayedSeq !== state.phaseSeq) {
    lastOutcomePlayedSeq = state.phaseSeq;
    const me = state.players.find((p) => p.id === myClientId);
    if (me && !me.isPresenter && !me.waitingNextQuestion) {
      if (me.lastAnswerCorrect) SoundFX.correct();
      else SoundFX.wrong();
    }
  }

  if (state.phase === "TRANSITION" && lastTransitionSoundSeq !== state.phaseSeq) {
    lastTransitionSoundSeq = state.phaseSeq;
    SoundFX.transition();
  }

  if (state.phase === "FINISHED" && lastPodiumSoundSeq !== state.phaseSeq) {
    lastPodiumSoundSeq = state.phaseSeq;
    SoundFX.podium();
  }

  if (state.phase !== "FINISHED") {
    const confetti = document.getElementById("confettiContainer");
    if (confetti && confetti.childElementCount > 0) {
      confetti.innerHTML = "";
    }
  }

  if (state.phase !== lastRenderedPhase) {
    lastRenderedPhase = state.phase;
    try {
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (_) {
      window.scrollTo(0, 0);
    }
  }

  ensureUiTimerLoop();
  render();
}

function ensureUiTimerLoop() {
  if (uiTickInterval) return;
  uiTickInterval = setInterval(() => {
    updateLiveTimers();
  }, 100);
}

function updateLiveTimers() {
  if (!publicState) return;

  if (publicState.phase === "QUESTION") {
    const remMs = localPhaseEndWallMs > 0 ? Math.max(0, localPhaseEndWallMs - Date.now()) : 0;
    const totalMs = Math.max(1000, localPhaseTotalMs || 20000);
    const pct = Math.max(0, Math.min(100, (remMs / totalMs) * 100));
    const secCeil = Math.ceil(remMs / 1000);

    const timerText = document.getElementById("timerText");
    const timerBar = document.getElementById("timerBarFill");
    timerText.textContent = secCeil + "s";
    timerBar.style.width = pct + "%";

    const isUrgent = secCeil <= 5 && secCeil > 0;
    timerText.classList.toggle("urgent", isUrgent);
    timerBar.classList.toggle("urgent", isUrgent);

    const me = publicState.players.find((p) => p.id === myClientId);
    const hasAnswered = me && (me.answered || (localAnswer.questionIndex === publicState.questionIndex && localAnswer.optionIndex !== null));
    if (isUrgent && secCeil !== lastUrgentBeep && !hasAnswered) {
      lastUrgentBeep = secCeil;
      SoundFX.urgentTick();
    }
  } else if (publicState.phase === "RESULT") {
    const advEl = document.getElementById("resultAdvanceText");
    if (publicState.settings.resultAdvanceSec <= 0) {
      advEl.textContent = isHost
        ? "Avanzamento manuale: premi Prossima quando vuoi."
        : "In attesa che l'Host passi alla prossima domanda...";
    } else {
      const remMs = localPhaseEndWallMs > 0 ? Math.max(0, localPhaseEndWallMs - Date.now()) : 0;
      const sec = Math.ceil(remMs / 1000);
      const isLast = publicState.questionIndex + 1 >= publicState.totalQuestions;
      advEl.textContent = (isLast ? "Podio finale tra " : "Prossima domanda tra ") + sec + "s...";
    }
  } else if (publicState.phase === "TRANSITION") {
    const remMs = localPhaseEndWallMs > 0 ? Math.max(0, localPhaseEndWallMs - Date.now()) : 0;
    const totalMs = Math.max(1000, localPhaseTotalMs || 3000);
    const pct = Math.max(0, Math.min(100, (remMs / totalMs) * 100));
    document.getElementById("transitionBarFill").style.width = pct + "%";
  }
}

function showStartScreen() {
  document.getElementById("startScreen").classList.remove("hidden");
  document.getElementById("lobbyScreen").classList.add("hidden");
  document.getElementById("gameScreen").classList.add("hidden");
}

function showLobbyScreen() {
  document.getElementById("startScreen").classList.add("hidden");
  document.getElementById("lobbyScreen").classList.remove("hidden");
  document.getElementById("gameScreen").classList.add("hidden");
}

function showGameScreen() {
  document.getElementById("startScreen").classList.add("hidden");
  document.getElementById("lobbyScreen").classList.add("hidden");
  document.getElementById("gameScreen").classList.remove("hidden");
}

function render() {
  if (!publicState) return;

  if (publicState.phase === "LOBBY" || publicState.phase === "COUNTDOWN") {
    showLobbyScreen();
    renderLobby();
  } else {
    showGameScreen();
    renderGame();
  }
}

function renderLobby() {
  const s = publicState;
  const me = s.players.find((p) => p.id === myClientId);

  document.getElementById("lobbyTitle").textContent = s.settings.title;
  document.getElementById("lobbyRoomCode").textContent = s.roomCode;
  document.getElementById("editSettingsBtn").classList.toggle("hidden", !isHost);
  document.getElementById("questionCountBadge").textContent = s.totalQuestionsLoaded + " domande";

  // Chips riassunto impostazioni
  const chips = [
    s.settings.hostPlays ? "🎮 Host gioca" : "🎤 Solo Presentatore",
    "⏱️ Default " + s.settings.defaultTimer + "s",
    s.settings.countdownSec > 0 ? "⏳ Avvio " + s.settings.countdownSec + "s" : "⚡ Avvio immediato",
    s.settings.resultAdvanceSec > 0 ? "⏭️ Risultati " + s.settings.resultAdvanceSec + "s" : "🖐️ Avanza Host",
    s.settings.transitionSec > 0 ? "📸 Foto " + s.settings.transitionSec + "s" : "🚫 No foto"
  ];
  if (s.settings.shuffleQuestions) chips.push("🔀 Domande casuali");
  if (s.settings.shuffleOptions) chips.push("🎲 Risposte casuali");
  document.getElementById("lobbySettingsChips").innerHTML = chips
    .map((c) => '<span class="chip">' + escapeHtml(c) + "</span>")
    .join("");

  // Banner countdown
  const cdBanner = document.getElementById("countdownBanner");
  if (s.phase === "COUNTDOWN") {
    cdBanner.textContent = "Tutti pronti! Il quiz inizia tra " + s.countdownLeft + "...";
    cdBanner.classList.remove("hidden");
  } else {
    cdBanner.classList.add("hidden");
  }

  // Pannello profilo personale
  const playerControls = document.getElementById("playerProfileControls");
  const presenterCard = document.getElementById("presenterProfileCard");
  const isPresenter = Boolean(me && me.isPresenter);

  playerControls.classList.toggle("hidden", isPresenter);
  presenterCard.classList.toggle("hidden", !isPresenter);

  const eligiblePlayers = s.players.filter((p) => !p.isPresenter && p.connected);

  if (isPresenter) {
    const forceBtn = document.getElementById("forceStartBtn");
    forceBtn.disabled = eligiblePlayers.length < 1;
  } else if (me) {
    const nickInput = document.getElementById("nicknameInput");
    if (document.activeElement !== nickInput && nickInput.value !== me.name) {
      nickInput.value = me.name;
    }
    nickInput.disabled = me.ready;

    const readyBtn = document.getElementById("readyBtn");
    readyBtn.textContent = me.ready ? "✓ Sei pronto — Clicca per annullare" : "Sono pronto";
    readyBtn.className = me.ready ? "btn btn-ghost btn-lg btn-block" : "btn btn-success btn-lg btn-block";
  }

  // Lista partecipanti
  const listEl = document.getElementById("playersList");
  document.getElementById("playerCount").textContent = s.players.length;
  listEl.innerHTML = s.players
    .map((p) => {
      const youTag = p.id === myClientId ? ' <span class="muted">(Tu)</span>' : "";
      const roleIcon = p.isPresenter ? "🎤 " : p.isHost ? "👑 " : "";
      const statusHtml = p.isPresenter
        ? '<span class="player-status status-presenter">Presentatore</span>'
        : p.ready
          ? '<span class="player-status status-ready">✓ Pronto</span>'
          : '<span class="player-status status-waiting">In attesa</span>';

      return (
        '<div class="player-row">' +
        '<div class="player-name">' + roleIcon + escapeHtml(p.name) + youTag + "</div>" +
        statusHtml +
        "</div>"
      );
    })
    .join("");

  const readyCount = eligiblePlayers.filter((p) => p.ready).length;
  document.getElementById("readyCounterText").textContent = "Pronti: " + readyCount + " / " + eligiblePlayers.length;

  const startHint = document.getElementById("startHint");
  const minP = s.settings.minPlayers;
  if (eligiblePlayers.length < minP) {
    startHint.textContent = "Servono almeno " + minP + " giocatori connessi.";
  } else if (readyCount < eligiblePlayers.length) {
    startHint.textContent = "Il quiz parte in automatico quando tutti premono Sono pronto.";
  } else {
    startHint.textContent = "Avvio in corso...";
  }
}

function renderGame() {
  const s = publicState;
  const me = s.players.find((p) => p.id === myClientId);

  document.getElementById("gameTitleText").textContent = s.settings.title;
  document.getElementById("gameRoomTag").textContent = "Stanza " + s.roomCode;
  document.getElementById("backToLobbyTopBtn").classList.toggle("hidden", !isHost);

  const progressPill = document.getElementById("gameProgressPill");
  if (s.phase === "FINISHED") {
    progressPill.textContent = "Fine Quiz";
  } else {
    progressPill.textContent = "Domanda " + (s.questionIndex + 1) + " / " + s.totalQuestions;
  }

  const scorePill = document.getElementById("myScorePill");
  if (me && me.isPresenter) {
    scorePill.textContent = "🎤 Presentatore";
  } else {
    scorePill.textContent = (me ? me.score : 0) + " pt";
  }

  const midBar = document.getElementById("midGameNameBar");
  const showMidName = Boolean(
    me &&
    me.waitingNextQuestion &&
    (s.phase === "QUESTION" || s.phase === "RESULT")
  );
  midBar.classList.toggle("hidden", !showMidName);
  if (showMidName) {
    const inp = document.getElementById("midGameNicknameInput");
    if (document.activeElement !== inp && !inp.value) {
      inp.value = me.name;
    }
  }

  if (s.phase !== "QUESTION") {
    renderedQuestionKey = "";
  }

  document.getElementById("questionView").classList.toggle("hidden", s.phase !== "QUESTION");
  document.getElementById("resultView").classList.toggle("hidden", s.phase !== "RESULT");
  document.getElementById("transitionView").classList.toggle("hidden", s.phase !== "TRANSITION");
  document.getElementById("podiumView").classList.toggle("hidden", s.phase !== "FINISHED");

  if (s.phase === "QUESTION") renderQuestionView();
  else if (s.phase === "RESULT") renderResultView();
  else if (s.phase === "TRANSITION") renderTransitionView();
  else if (s.phase === "FINISHED") renderPodiumView();

  updateLiveTimers();
}

function renderQuestionView() {
  const s = publicState;
  const q = s.currentQuestion;
  if (!q) return;

  const me = s.players.find((p) => p.id === myClientId);
  const activePlayers = s.players.filter((p) => p.connected && !p.isPresenter && !p.waitingNextQuestion);
  const answeredCount = activePlayers.filter((p) => p.answered).length;
  document.getElementById("answeredCounter").textContent = answeredCount + " / " + activePlayers.length + " hanno risposto";

  document.getElementById("questionText").textContent = q.text;

  const imgWrap = document.getElementById("questionImageWrap");
  const imgEl = document.getElementById("questionImage");
  if (q.image) {
    const safeSrc = encodeURI(q.image);
    if (imgEl.getAttribute("src") !== safeSrc) {
      imgEl.src = safeSrc;
    }
    imgEl.onerror = () => imgWrap.classList.add("hidden");
    imgWrap.classList.remove("hidden");
  } else {
    imgWrap.classList.add("hidden");
    imgEl.removeAttribute("src");
  }

  const chosenLocal = localAnswer.questionIndex === s.questionIndex ? localAnswer.optionIndex : null;
  const isLocked = Boolean(
    !me ||
    me.isPresenter ||
    me.waitingNextQuestion ||
    me.answered ||
    chosenLocal !== null
  );

  const statusNotice = document.getElementById("questionStatusBanner");
  if (me && me.isPresenter) {
    statusNotice.textContent = "🎤 Modalità Presentatore — osserva le risposte in diretta";
    statusNotice.classList.remove("hidden");
  } else if (me && me.waitingNextQuestion) {
    statusNotice.textContent = "⏳ Sei entrato a domanda iniziata: giocherai dalla prossima domanda!";
    statusNotice.classList.remove("hidden");
  } else if (chosenLocal !== null || (me && me.answered)) {
    statusNotice.textContent = "✓ Risposta registrata! In attesa degli altri giocatori...";
    statusNotice.classList.remove("hidden");
  } else {
    statusNotice.classList.add("hidden");
  }

  const grid = document.getElementById("optionsGrid");
  const qKey = s.phaseSeq + "-" + s.questionIndex;

  if (renderedQuestionKey !== qKey) {
    renderedQuestionKey = qKey;
    grid.innerHTML = "";
    q.options.forEach((optText, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const colorClass = "opt-" + (idx % 6);
      btn.className = "option-btn " + colorClass;
      btn.innerHTML =
        '<span class="option-shape">' + OPTION_SHAPES[idx % OPTION_SHAPES.length] + "</span>" +
        "<span>" + escapeHtml(optText) + "</span>";

      btn.addEventListener("click", () => {
        const curMe = publicState && publicState.players.find((p) => p.id === myClientId);
        const alreadyLocked = Boolean(
          !curMe ||
          curMe.isPresenter ||
          curMe.waitingNextQuestion ||
          curMe.answered ||
          (localAnswer.questionIndex === publicState.questionIndex && localAnswer.optionIndex !== null)
        );
        if (alreadyLocked) return;

        SoundFX.ensureCtx();
        SoundFX.lockIn();
        localAnswer = { questionIndex: publicState.questionIndex, optionIndex: idx };
        sendToHost({ type: "ANSWER", questionIndex: publicState.questionIndex, optionIndex: idx });
        renderQuestionView();
      });

      grid.appendChild(btn);
    });
  }

  const buttons = grid.querySelectorAll(".option-btn");
  buttons.forEach((btn, idx) => {
    const colorClass = "opt-" + (idx % 6);
    const isSelected = chosenLocal === idx;
    const isDimmed = isLocked && chosenLocal !== null && !isSelected;
    btn.className = "option-btn " + colorClass + (isSelected ? " selected" : "") + (isDimmed ? " dimmed" : "");
    btn.disabled = isLocked;
  });

  document.getElementById("hostQuestionControls").classList.toggle("hidden", !isHost);
}

function renderResultView() {
  const s = publicState;
  const q = s.currentQuestion;
  if (!q) return;

  const me = s.players.find((p) => p.id === myClientId);
  const banner = document.getElementById("resultOutcomeBanner");

  if (!me || me.isPresenter) {
    banner.className = "outcome-banner is-neutral";
    banner.innerHTML = "<span>Risultati della domanda " + (s.questionIndex + 1) + "</span>";
  } else if (me.waitingNextQuestion) {
    banner.className = "outcome-banner is-neutral";
    banner.innerHTML = "<span>Pronto! Dalla prossima domanda giochi anche tu.</span>";
  } else if (me.lastAnswerCorrect) {
    banner.className = "outcome-banner is-correct";
    const streakHtml =
      me.streak >= 2 ? '<span class="streak-badge">🔥 ' + me.streak + " di fila!</span>" : "";
    banner.innerHTML =
      "<span>🎉 Esatto! +" + me.lastRoundPoints + " punti</span>" + streakHtml;
  } else if (me.chosenOption === null) {
    banner.className = "outcome-banner is-wrong";
    banner.innerHTML = "<span>⏰ Tempo scaduto! (+0 punti)</span>";
  } else {
    banner.className = "outcome-banner is-wrong";
    banner.innerHTML = "<span>❌ Risposta sbagliata (+0 punti)</span>";
  }

  // Recap opzioni
  const recapEl = document.getElementById("resultOptionsRecap");
  recapEl.innerHTML = q.options
    .map((optText, idx) => {
      const isRight = q.correctIndices && q.correctIndices.includes(idx);
      const isMyWrongPick = me && me.chosenOption === idx && !isRight;
      const cls = isRight ? "recap-item correct" : isMyWrongPick ? "recap-item wrong-pick" : "recap-item";
      const mark = isRight ? "✓" : isMyWrongPick ? "✕" : "";
      return '<div class="' + cls + '"><span>' + escapeHtml(optText) + "</span><span>" + mark + "</span></div>";
    })
    .join("");

  renderLeaderboard("resultLeaderboard", s.players, true);

  const nextBtn = document.getElementById("nextQuestionBtn");
  const isLast = s.questionIndex + 1 >= s.totalQuestions;
  nextBtn.textContent = isLast ? "Vedi Podio Finale 🏆" : "Prossima domanda →";
  nextBtn.classList.toggle("hidden", !isHost);
}

function renderTransitionView() {
  const s = publicState;
  if (!s.transition) return;

  document.getElementById("transitionNextBadge").textContent =
    "Prossima: Domanda " + s.transition.nextQuestionNumber + " / " + s.transition.totalQuestions;

  const photoPath = s.transition.photo ? encodeURI(s.transition.photo) : "";
  const img = document.getElementById("transitionPhoto");
  const backdrop = document.getElementById("transitionBackdrop");
  const fallback = document.getElementById("transitionFallback");

  if (photoPath) {
    if (img.getAttribute("src") !== photoPath) {
      img.classList.remove("hidden");
      if (fallback) fallback.classList.add("hidden");
      img.onerror = () => {
        img.classList.add("hidden");
        backdrop.style.backgroundImage = "none";
        if (fallback) fallback.classList.remove("hidden");
      };
      img.src = photoPath;
      // Riavvia animazione zoom fluido
      img.style.animation = "none";
      void img.offsetWidth;
      img.style.animation = "";
    }
    backdrop.style.backgroundImage = 'url("' + photoPath + '")';
  } else {
    img.classList.add("hidden");
    if (fallback) fallback.classList.remove("hidden");
  }

  document.getElementById("skipTransitionBtn").classList.toggle("hidden", !isHost);
}

function renderPodiumView() {
  const s = publicState;
  const competitors = getSortedCompetitors(s.players);

  const stage = document.getElementById("podiumStage");
  if (competitors.length === 0) {
    stage.innerHTML = '<p class="muted">Nessun giocatore classificato.</p>';
  } else {
    // Ordine visivo podio: 2°, 1°, 3°
    const visualSlots = [];
    if (competitors[1]) visualSlots.push({ rank: 2, medal: "🥈", p: competitors[1] });
    if (competitors[0]) visualSlots.push({ rank: 1, medal: "🥇", p: competitors[0] });
    if (competitors[2]) visualSlots.push({ rank: 3, medal: "🥉", p: competitors[2] });

    stage.innerHTML = visualSlots
      .map(
        (slot) =>
          '<div class="podium-slot podium-' + slot.rank + '">' +
          '<div class="podium-player">' + escapeHtml(slot.p.name) + "</div>" +
          '<div class="podium-pts">' + slot.p.score + " pt</div>" +
          '<div class="podium-block">' + slot.medal + "</div>" +
          "</div>"
      )
      .join("");
  }

  renderConfetti();
  renderLeaderboard("finalLeaderboard", s.players, false);

  document.getElementById("podiumHostActions").classList.toggle("hidden", !isHost);
  document.getElementById("podiumGuestWait").classList.toggle("hidden", isHost);
}

function renderConfetti() {
  const container = document.getElementById("confettiContainer");
  if (container.childElementCount > 0) return;
  const colors = ["#f59e0b", "#4f46e5", "#22c55e", "#ec4899", "#38bdf8"];
  let html = "";
  for (let i = 0; i < 24; i++) {
    const left = Math.round((i / 24) * 100);
    const delay = ((i * 0.23) % 2.4).toFixed(2);
    const dur = (2.6 + (i % 5) * 0.45).toFixed(2);
    const color = colors[i % colors.length];
    html +=
      '<span class="confetti-piece" style="left:' + left + "%;background:" + color +
      ";animation-delay:" + delay + "s;animation-duration:" + dur + 's"></span>';
  }
  container.innerHTML = html;
}

function getSortedCompetitors(players) {
  return players
    .filter((p) => !p.isPresenter)
    .sort((a, b) => b.score - a.score || b.bestStreak - a.bestStreak || a.name.localeCompare(b.name));
}

function renderLeaderboard(containerId, players, showDelta) {
  const el = document.getElementById(containerId);
  const sorted = getSortedCompetitors(players);

  if (sorted.length === 0) {
    el.innerHTML = '<p class="muted">Nessun partecipante in classifica.</p>';
    return;
  }

  el.innerHTML = sorted
    .map((p, i) => {
      const isMe = p.id === myClientId;
      const offlineTag = !p.connected ? '<span class="offline-tag">offline</span>' : "";
      const streakBadge =
        p.streak >= 2 ? '<span class="streak-badge">🔥 ' + p.streak + "</span>" : "";
      const deltaHtml =
        showDelta && p.lastRoundPoints > 0
          ? '<span class="delta-pill">+' + p.lastRoundPoints + "</span>"
          : "";

      return (
        '<div class="lb-row' + (isMe ? " is-me" : "") + '">' +
        '<div class="lb-left">' +
        '<span class="lb-rank">' + (i + 1) + "</span>" +
        '<div class="lb-name-wrap">' + escapeHtml(p.name) + (isMe ? " (Tu)" : "") + streakBadge + offlineTag + "</div>" +
        "</div>" +
        '<div class="lb-right">' +
        deltaHtml +
        '<span class="lb-score">' + p.score + " pt</span>" +
        "</div>" +
        "</div>"
      );
    })
    .join("");
}

/* ======= EVENT LISTENERS ======= */
function bindEvents() {
  document.getElementById("muteBtn").addEventListener("click", () => {
    SoundFX.muted = !SoundFX.muted;
    try {
      localStorage.setItem("quiz_paola_muted", String(SoundFX.muted));
    } catch (_) {}
    updateMuteUI();
  });

  document.getElementById("createRoomBtn").addEventListener("click", createRoom);

  document.getElementById("joinRoomBtn").addEventListener("click", () => {
    joinRoom(document.getElementById("joinCodeInput").value);
  });

  document.getElementById("joinCodeInput").addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      joinRoom(e.target.value);
    }
  });

  document.getElementById("retryJoinBtn").addEventListener("click", () => {
    const code = document.getElementById("joinCodeInput").value || roomCode;
    guestReconnectAttempt = 0;
    joinRoom(code);
  });

  document.getElementById("globalReconnectBtn").addEventListener("click", () => {
    const code = roomCode || document.getElementById("joinCodeInput").value;
    if (!code) return;
    guestReconnectAttempt = 0;
    joinRoom(code, false);
  });

  document.getElementById("roomCodeCopyBtn").addEventListener("click", async () => {
    if (!roomCode) return;
    let copied = false;
    try {
      await navigator.clipboard.writeText(roomCode);
      copied = true;
    } catch (_) {
      copied = fallbackCopyText(roomCode);
    }
    if (copied) {
      const codeEl = document.getElementById("lobbyRoomCode");
      codeEl.textContent = "COPIATO!";
      setTimeout(() => {
        if (codeEl) codeEl.textContent = roomCode || "-----";
      }, 1400);
    }
  });

  document.getElementById("copyInviteBtn").addEventListener("click", async () => {
    const cleanBase = window.location.origin + window.location.pathname;
    const shareUrl = cleanBase + "?stanza=" + encodeURIComponent(roomCode);

    if (navigator.share) {
      try {
        await navigator.share({
          title: (publicState && publicState.settings.title) || "Quiz Party",
          text: "Entra nella stanza Quiz (Codice: " + roomCode + ")!",
          url: shareUrl
        });
        return;
      } catch (err) {
        if (err && err.name === "AbortError") return;
      }
    }

    let copied = false;
    try {
      await navigator.clipboard.writeText(shareUrl);
      copied = true;
    } catch (_) {
      copied = fallbackCopyText(shareUrl);
    }

    if (copied) {
      const btn = document.getElementById("copyInviteBtn");
      btn.textContent = "Link Copiato!";
      setTimeout(() => {
        btn.textContent = "Condividi Link";
      }, 1800);
    } else {
      window.prompt("Copia questo link e invialo agli amici:", shareUrl);
    }
  });

  document.getElementById("leaveRoomBtn").addEventListener("click", () => {
    if (isHost && !window.confirm("Se esci chiuderai la stanza per tutti. Continuare?")) {
      return;
    }
    isIntentionalLeave = true;
    cleanupPeer();
    releaseWakeLock();
    try { sessionStorage.removeItem("quiz_paola_hosting_room"); } catch (_) {}
    roomCode = "";
    publicState = null;
    isHost = false;
    const url = new URL(window.location.href);
    url.searchParams.delete("stanza");
    window.history.replaceState({}, "", url);
    const createBtn = document.getElementById("createRoomBtn");
    const joinBtn = document.getElementById("joinRoomBtn");
    if (createBtn) {
      createBtn.disabled = false;
      createBtn.textContent = "Crea Stanza";
    }
    if (joinBtn) {
      joinBtn.disabled = false;
      joinBtn.textContent = "Entra";
    }
    document.getElementById("connectStatus").textContent = "";
    document.getElementById("retryJoinBtn").classList.add("hidden");
    hideBanner();
    hideReconnectBar();
    showStartScreen();
  });

  document.getElementById("nicknameInput").addEventListener("input", (e) => {
    const val = e.target.value.slice(0, 20);
    saveNickname(val);
    sendToHost({ type: "UPDATE_NAME", name: val });
  });

  document.getElementById("nicknameInput").addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.target.blur();
    }
  });

  document.getElementById("midGameNicknameInput").addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      document.getElementById("midGameSaveNameBtn").click();
      e.target.blur();
    }
  });

  document.getElementById("readyBtn").addEventListener("click", () => {
    SoundFX.ensureCtx();
    const nickEl = document.getElementById("nicknameInput");
    const val = nickEl.value.trim();
    if (!val) {
      showBanner("Inserisci prima un nickname!", "error");
      nickEl.focus();
      return;
    }
    saveNickname(val);
    hideBanner();
    sendToHost({ type: "UPDATE_NAME", name: val });
    sendToHost({ type: "TOGGLE_READY" });
  });

  document.getElementById("forceStartBtn").addEventListener("click", () => {
    SoundFX.ensureCtx();
    sendToHost({ type: "FORCE_START" });
  });

  document.getElementById("midGameSaveNameBtn").addEventListener("click", () => {
    const val = document.getElementById("midGameNicknameInput").value.trim().slice(0, 20);
    if (!val) return;
    saveNickname(val);
    sendToHost({ type: "UPDATE_NAME", name: val });
  });

  document.getElementById("endQuestionNowBtn").addEventListener("click", () => {
    sendToHost({ type: "END_QUESTION_NOW" });
  });

  document.getElementById("nextQuestionBtn").addEventListener("click", () => {
    sendToHost({ type: "NEXT_STEP" });
  });

  document.getElementById("skipTransitionBtn").addEventListener("click", () => {
    sendToHost({ type: "NEXT_STEP" });
  });

  document.getElementById("backToLobbyTopBtn").addEventListener("click", () => {
    if (window.confirm("Interrompere il quiz attuale e tornare alla lobby?")) {
      sendToHost({ type: "BACK_TO_LOBBY" });
    }
  });

  document.getElementById("backToLobbyBtn").addEventListener("click", () => {
    sendToHost({ type: "BACK_TO_LOBBY" });
  });

  document.getElementById("playAgainNowBtn").addEventListener("click", () => {
    sendToHost({ type: "PLAY_AGAIN_NOW" });
  });

  // Modal Impostazioni
  document.getElementById("editSettingsBtn").addEventListener("click", () => {
    if (!publicState) return;
    const s = publicState.settings;
    document.getElementById("mTitle").value = s.title;
    document.getElementById("mHostPlays").value = String(s.hostPlays);
    document.getElementById("mDefaultTimer").value = String(s.defaultTimer);
    document.getElementById("mCountdown").value = String(s.countdownSec);
    document.getElementById("mResultAdvance").value = String(s.resultAdvanceSec);
    document.getElementById("mTransitionSec").value = String(s.transitionSec);
    document.getElementById("mMinPlayers").value = String(s.minPlayers);
    document.getElementById("mShuffleQuestions").checked = s.shuffleQuestions;
    document.getElementById("mShuffleOptions").checked = s.shuffleOptions;
    document.getElementById("settingsModal").classList.remove("hidden");
  });

  document.getElementById("cancelModalBtn").addEventListener("click", () => {
    document.getElementById("settingsModal").classList.add("hidden");
  });

  document.getElementById("settingsModal").addEventListener("click", (e) => {
    if (e.target && e.target.id === "settingsModal") {
      document.getElementById("settingsModal").classList.add("hidden");
    }
  });

  document.getElementById("saveModalBtn").addEventListener("click", () => {
    const nextSettings = {
      title: document.getElementById("mTitle").value.trim() || "Quiz tra Amici",
      hostPlays: document.getElementById("mHostPlays").value === "true",
      defaultTimer: parseInt(document.getElementById("mDefaultTimer").value, 10) || 20,
      countdownSec: parseInt(document.getElementById("mCountdown").value, 10),
      resultAdvanceSec: parseInt(document.getElementById("mResultAdvance").value, 10),
      transitionSec: parseInt(document.getElementById("mTransitionSec").value, 10),
      minPlayers: parseInt(document.getElementById("mMinPlayers").value, 10) || 2,
      shuffleQuestions: document.getElementById("mShuffleQuestions").checked,
      shuffleOptions: document.getElementById("mShuffleOptions").checked
    };
    document.getElementById("settingsModal").classList.add("hidden");
    sendToHost({ type: "UPDATE_SETTINGS", settings: nextSettings });
  });
}

/* ======= AVVIO ======= */
(function init() {
  updateMuteUI();
  bindEvents();

  const unlockAudioOnce = () => {
    SoundFX.unlock();
    document.removeEventListener("touchstart", unlockAudioOnce);
    document.removeEventListener("pointerdown", unlockAudioOnce);
    document.removeEventListener("keydown", unlockAudioOnce);
  };
  document.addEventListener("touchstart", unlockAudioOnce, { passive: true });
  document.addEventListener("pointerdown", unlockAudioOnce, { passive: true });
  document.addEventListener("keydown", unlockAudioOnce, { passive: true });

  const params = new URLSearchParams(window.location.search);
  const roomFromUrl = extractRoomCode(params.get("stanza") || "");
  if (roomFromUrl) {
    document.getElementById("joinCodeInput").value = roomFromUrl;
    joinRoom(roomFromUrl);
  }
})();
