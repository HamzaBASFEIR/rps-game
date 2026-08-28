const MOVES = {
  rock:     { emoji: "✊", beats: "scissors" },
  paper:    { emoji: "✋", beats: "rock" },
  scissors: { emoji: "✌️", beats: "paper" },
};
const KEYS = Object.keys(MOVES);
const NAMES = { rock: "Rock", paper: "Paper", scissors: "Scissors" };

const state = {
  mode: null,        // "robot" | "multi"
  player: 0, cpu: 0, round: 1,
  busy: false,
  // multiplayer
  peer: null, conn: null, isHost: false,
  myMove: null, oppMove: null, revealed: false,
};

const el = {
  playerScore: document.getElementById("playerScore"),
  cpuScore:    document.getElementById("cpuScore"),
  round:       document.getElementById("roundCount"),
  playerHand:  document.getElementById("playerHand"),
  cpuHand:     document.getElementById("cpuHand"),
  verdict:     document.getElementById("verdict"),
  status:      document.getElementById("status"),
  playerCard:  document.querySelector(".score-card.you"),
  cpuCard:     document.querySelector(".score-card.cpu"),
  cpuLabel:    document.getElementById("cpuLabel"),
  cpuTag:      document.getElementById("cpuTag"),
  modeBadge:   document.getElementById("modeBadge"),
  menu:        document.getElementById("menu"),
  lobby:       document.getElementById("lobby"),
  lobbyTitle:  document.getElementById("lobbyTitle"),
  lobbyStatus: document.getElementById("lobbyStatus"),
  lobbySpinner:document.getElementById("lobbySpinner"),
  shareBox:    document.getElementById("shareBox"),
  shareLink:   document.getElementById("shareLink"),
  shareHint:   document.getElementById("shareHint"),
  copyBtn:     document.getElementById("copyBtn"),
};

/* ---------- helpers ---------- */
function setHand(shell, move) { shell.querySelector(".hand-emoji").textContent = MOVES[move].emoji; }
function decide(a, b) { return a === b ? "draw" : (MOVES[a].beats === b ? "win" : "lose"); }

function clearFx() {
  [el.playerHand, el.cpuHand].forEach(h => h.classList.remove("shake", "win", "dim"));
  el.verdict.className = "verdict";
  el.status.className = "status";
  el.playerCard.classList.remove("bump");
  el.cpuCard.classList.remove("bump");
  document.querySelectorAll(".choice").forEach(c => c.classList.remove("selected"));
}

function setChoicesEnabled(on) {
  document.querySelectorAll(".choice").forEach(c => (c.disabled = !on));
}

/* ---------- screen switching ---------- */
function show(screen) {
  el.menu.hidden = screen !== "menu";
  el.lobby.hidden = screen !== "lobby";
}

/* ---------- game core (shared by both modes) ---------- */
function resolveRound(myMove, theirMove) {
  const oppName = state.mode === "multi" ? "Opponent" : "CPU";
  const result = decide(myMove, theirMove);

  if (result === "win") {
    state.player++;
    el.verdict.textContent = "YOU WIN";
    el.verdict.classList.add("win");
    el.status.textContent = `${NAMES[myMove]} beats ${NAMES[theirMove]}. Point to you!`;
    el.status.classList.add("win");
    el.playerHand.classList.add("win");
    el.cpuHand.classList.add("dim");
    el.playerCard.classList.add("bump");
    confetti();
  } else if (result === "lose") {
    state.cpu++;
    el.verdict.textContent = state.mode === "multi" ? "YOU LOSE" : "CPU WINS";
    el.verdict.classList.add("lose");
    el.status.textContent = `${NAMES[theirMove]} beats ${NAMES[myMove]}. ${oppName} takes it.`;
    el.status.classList.add("lose");
    el.cpuHand.classList.add("win");
    el.playerHand.classList.add("dim");
    el.cpuCard.classList.add("bump");
  } else {
    el.verdict.textContent = "DRAW";
    el.verdict.classList.add("draw");
    el.status.textContent = `Both chose ${NAMES[myMove]}. Stalemate!`;
    el.status.classList.add("draw");
  }

  state.round++;
  el.playerScore.textContent = state.player;
  el.cpuScore.textContent = state.cpu;
  el.round.textContent = state.round;
}

// Suspense flicker, then reveal both hands and score the round.
function revealDuel(myMove, theirMove, done) {
  clearFx();
  el.verdict.textContent = "…";
  el.status.textContent = "Rock… Paper… Scissors…";
  el.playerHand.classList.add("shake");
  el.cpuHand.classList.add("shake");

  let ticks = 0;
  const flicker = setInterval(() => {
    setHand(el.playerHand, KEYS[ticks % 3]);
    setHand(el.cpuHand, KEYS[(ticks + 1) % 3]);
    ticks++;
  }, 90);

  setTimeout(() => {
    clearInterval(flicker);
    setHand(el.playerHand, myMove);
    setHand(el.cpuHand, theirMove);
    el.playerHand.classList.remove("shake");
    el.cpuHand.classList.remove("shake");
    resolveRound(myMove, theirMove);
    if (done) done();
  }, 820);
}

/* ---------- input ---------- */
function play(move) {
  if (state.busy) return;

  if (state.mode === "robot") {
    state.busy = true;
    markSelected(move);
    setChoicesEnabled(false);
    const cpuMove = KEYS[Math.floor(Math.random() * 3)];
    revealDuel(move, cpuMove, () => { setChoicesEnabled(true); state.busy = false; });
    return;
  }

  if (state.mode === "multi") {
    if (state.myMove) return;            // already locked this round
    state.myMove = move;
    markSelected(move);
    setChoicesEnabled(false);
    send({ type: "move", move });
    if (state.oppMove) {
      doMultiReveal();
    } else {
      el.status.className = "status";
      el.status.textContent = "Locked in. Waiting for opponent…";
    }
  }
}

function markSelected(move) {
  document.querySelectorAll(".choice").forEach(c => c.classList.remove("selected"));
  const btn = document.querySelector(`.choice[data-move="${move}"]`);
  if (btn) btn.classList.add("selected");
}

function doMultiReveal() {
  if (state.revealed) return;
  state.revealed = true;
  state.busy = true;
  const my = state.myMove, their = state.oppMove;
  revealDuel(my, their, () => {
    state.myMove = null;
    state.oppMove = null;
    state.revealed = false;
    state.busy = false;
    setChoicesEnabled(true);
  });
}

function reset(broadcast = true) {
  Object.assign(state, { player: 0, cpu: 0, round: 1, busy: false, myMove: null, oppMove: null, revealed: false });
  clearFx();
  el.playerScore.textContent = "0";
  el.cpuScore.textContent = "0";
  el.round.textContent = "1";
  setHand(el.playerHand, "rock");
  setHand(el.cpuHand, "rock");
  el.verdict.textContent = "CHOOSE";
  el.status.textContent = state.mode === "multi"
    ? "New match! Pick your weapon."
    : "Pick your weapon to begin the duel.";
  setChoicesEnabled(true);
  if (broadcast && state.mode === "multi") send({ type: "reset" });
}

/* ---------- mode setup ---------- */
function startRobot() {
  state.mode = "robot";
  el.cpuLabel.textContent = "CPU";
  el.cpuTag.textContent = "CPU";
  el.modeBadge.textContent = "🤖 VS ROBOT";
  el.modeBadge.hidden = false;
  show(null);
  reset(false);
}

function enterGameMulti() {
  state.mode = "multi";
  el.cpuLabel.textContent = "RIVAL";
  el.cpuTag.textContent = "OPPONENT";
  el.modeBadge.textContent = "👥 MULTIPLAYER";
  el.modeBadge.hidden = false;
  show(null);
  reset(false);
}

/* ---------- multiplayer (PeerJS / WebRTC) ---------- */
function send(msg) {
  if (state.conn && state.conn.open) state.conn.send(msg);
}

function bindConn(conn) {
  state.conn = conn;
  conn.on("data", data => {
    if (!data || !data.type) return;
    if (data.type === "move") {
      state.oppMove = data.move;
      if (state.myMove) {
        doMultiReveal();
      } else if (state.mode === "multi") {
        el.status.className = "status";
        el.status.textContent = "Opponent locked in. Your move!";
      }
    } else if (data.type === "reset") {
      reset(false);
    } else if (data.type === "hello") {
      // guest announced itself to host
      enterGameMulti();
    }
  });
  conn.on("close", handleDisconnect);
  conn.on("error", handleDisconnect);
}

function handleDisconnect() {
  if (state.mode !== "multi") return;
  setChoicesEnabled(false);
  el.status.className = "status lose";
  el.status.textContent = "Opponent disconnected. Head back to the menu to start again.";
}

function hostMultiplayer() {
  show("lobby");
  el.lobbyTitle.textContent = "Multiplayer — Host";
  el.lobbyStatus.textContent = "Creating your room…";
  el.shareBox.hidden = true;
  el.shareHint.hidden = true;
  el.lobbySpinner.hidden = false;

  state.isHost = true;
  state.peer = new Peer();

  state.peer.on("open", id => {
    const link = `${location.origin}${location.pathname}?room=${id}`;
    el.shareLink.value = link;
    el.shareBox.hidden = false;
    el.shareHint.hidden = false;
    el.lobbyStatus.textContent = "Room ready! Share this link:";
  });

  state.peer.on("connection", conn => {
    bindConn(conn);
    conn.on("open", () => {
      el.lobbyStatus.textContent = "Opponent connected! Starting…";
      setTimeout(enterGameMulti, 500);
    });
  });

  state.peer.on("error", err => {
    el.lobbySpinner.hidden = true;
    el.lobbyStatus.textContent = "Connection error: " + err.type + ". Try Back and retry.";
  });
}

function joinMultiplayer(hostId) {
  show("lobby");
  el.lobbyTitle.textContent = "Multiplayer — Join";
  el.lobbyStatus.textContent = "Connecting to host…";
  el.shareBox.hidden = true;
  el.shareHint.hidden = true;
  el.lobbySpinner.hidden = false;

  state.isHost = false;
  state.peer = new Peer();

  state.peer.on("open", () => {
    const conn = state.peer.connect(hostId, { reliable: true });
    bindConn(conn);
    conn.on("open", () => {
      send({ type: "hello" });
      el.lobbyStatus.textContent = "Connected! Starting…";
      setTimeout(enterGameMulti, 500);
    });
  });

  state.peer.on("error", err => {
    el.lobbySpinner.hidden = true;
    el.lobbyStatus.textContent = "Couldn't reach the room (" + err.type + "). The link may be stale.";
  });
}

function backToMenu() {
  if (state.conn) { try { state.conn.close(); } catch (e) {} }
  if (state.peer) { try { state.peer.destroy(); } catch (e) {} }
  state.conn = null; state.peer = null; state.mode = null;
  el.modeBadge.hidden = true;
  // strip ?room from URL so refreshing goes to the menu
  if (location.search) history.replaceState(null, "", location.pathname);
  show("menu");
}

/* ---------- theme (dark / light) ---------- */
const themeToggle = document.getElementById("themeToggle");
const themeIcon = themeToggle.querySelector(".theme-icon");

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  themeIcon.textContent = theme === "light" ? "☀️" : "🌙";
  themeToggle.title = theme === "light" ? "Switch to dark mode" : "Switch to light mode";
}
const savedTheme = localStorage.getItem("rps-theme");
const prefersLight = window.matchMedia("(prefers-color-scheme: light)").matches;
applyTheme(savedTheme || (prefersLight ? "light" : "dark"));

themeToggle.addEventListener("click", () => {
  const next = document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light";
  applyTheme(next);
  localStorage.setItem("rps-theme", next);
});

/* ---------- wiring ---------- */
document.querySelectorAll(".choice").forEach(btn =>
  btn.addEventListener("click", () => play(btn.dataset.move))
);
document.getElementById("resetBtn").addEventListener("click", () => reset(true));
document.getElementById("menuBtn").addEventListener("click", backToMenu);
document.getElementById("modeRobot").addEventListener("click", startRobot);
document.getElementById("modeMulti").addEventListener("click", hostMultiplayer);
document.getElementById("lobbyBack").addEventListener("click", backToMenu);

el.copyBtn.addEventListener("click", () => {
  el.shareLink.select();
  navigator.clipboard.writeText(el.shareLink.value).catch(() => document.execCommand("copy"));
  el.copyBtn.textContent = "Copied!";
  el.copyBtn.classList.add("copied");
  setTimeout(() => { el.copyBtn.textContent = "Copy"; el.copyBtn.classList.remove("copied"); }, 1600);
});

document.addEventListener("keydown", e => {
  const map = { r: "rock", p: "paper", s: "scissors" };
  const move = map[e.key.toLowerCase()];
  if (move && state.mode) play(move);
});

/* ---------- boot: auto-join if opened via a shared ?room= link ---------- */
const roomId = new URLSearchParams(location.search).get("room");
if (roomId) {
  joinMultiplayer(roomId);
} else {
  show("menu");
}
