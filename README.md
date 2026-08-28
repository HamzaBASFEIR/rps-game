# 🪨 📄 ✂️ RPS Arena

A modern, animated **Rock · Paper · Scissors** game with:

- 🤖 **VS Robot** — instant duels against the CPU
- 👥 **Multiplayer** — share a link and play a friend, peer-to-peer (WebRTC via PeerJS)
- 🌙 **Dark / Light** themes (remembers your choice)
- ✨ Suspense reveal animation, confetti, keyboard shortcuts (`R` / `P` / `S`)

## Play

Just open `index.html`, or visit the deployed GitHub Pages URL.

For multiplayer, pick **Multiplayer**, copy the generated link, and send it to a friend.
The duel starts as soon as they join.

## Tech

Pure HTML/CSS/JS — no build step, no backend. Multiplayer uses the free public
PeerJS signaling broker to establish a direct peer-to-peer connection between players.
