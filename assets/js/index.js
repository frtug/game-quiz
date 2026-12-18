import { GAMES } from "./config.js";
import { escapeHtml, setupAccount } from "./common.js";

const grid = document.getElementById("gameGrid");

grid.innerHTML = GAMES.map((game) => {
  const live = game.status === "live";
  const action = live
    ? `<a class="btn btn-primary btn-sm" href="game.html?game=${encodeURIComponent(game.id)}">Open</a>`
    : `<span class="badge">Coming soon</span>`;
  return `
    <article class="game-card${live ? "" : " is-disabled"}" style="--accent:${escapeHtml(game.accent)}">
      <div class="game-art"><span>${escapeHtml(game.short)}</span></div>
      <div class="game-body">
        <h2>${escapeHtml(game.name)}</h2>
        <p class="muted">${escapeHtml(game.desc)}</p>
      </div>
      <footer class="game-foot">${action}</footer>
    </article>`;
}).join("");

setupAccount(document.getElementById("accountBtn"));
