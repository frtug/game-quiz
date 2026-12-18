import { GAMES, GAME_TYPES, DIFFICULTIES, QUIZ_DEFAULTS } from "./config.js";
import { isCloud, listQuestions, saveQuestion, deleteQuestion } from "./store.js";
import { escapeHtml, toast, setupAccount, onAccountChange, openAuthDialog, getCurrentUser } from "./common.js";

// ---------- Resolve game ----------
const gameId = new URLSearchParams(location.search).get("game");
const game = GAMES.find((g) => g.id === gameId && g.status === "live");
if (!game) location.replace("index.html");

const types = GAME_TYPES[game.id] ?? [];
const $ = (id) => document.getElementById(id);
const typeLabel = (id) => types.find((t) => t.id === id)?.label ?? id;
const typePrompt = (id) => types.find((t) => t.id === id)?.prompt ?? "Answer the question";
const diffLabel = (id) => DIFFICULTIES.find((d) => d.id === id)?.label ?? id;

document.title = `${game.name} · Game Quiz`;
$("crumbGame").textContent = game.name;
$("pageTitle").textContent = game.name;
$("pageSub").textContent = "Run a live quiz on stream, or manage the questions it uses.";
setupAccount($("accountBtn"));

// ---------- Settings (persisted per game) ----------
const SETTINGS_KEY = `gamequiz:settings:${game.id}`;
const DEFAULT_SETTINGS = {
  ...QUIZ_DEFAULTS,
  types: types.map((t) => t.id),
  difficulties: DIFFICULTIES.map((d) => d.id),
};
let settings = { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}") };
const saveSettings = () => localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));

// ---------- Tabs ----------
document.querySelectorAll(".tab").forEach((tab) =>
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((t) => {
      const on = t === tab;
      t.classList.toggle("is-active", on);
      t.setAttribute("aria-selected", String(on));
    });
    $("tab-play").hidden = tab.dataset.tab !== "play";
    $("tab-manage").hidden = tab.dataset.tab !== "manage";
  })
);

// ---------- Question bank ----------
let bank = [];
let user = getCurrentUser();
const isGated = () => isCloud && !user;

async function loadBank() {
  if (isGated()) {
    bank = [];
  } else {
    try {
      bank = await listQuestions(game.id);
    } catch (err) {
      toast(err.message, "error");
      bank = [];
    }
  }
  renderRows();
  renderGate();
  if (state.status === "idle") renderIdle();
}

function renderGate() {
  const notice = $("playNotice");
  if (isGated()) {
    notice.hidden = false;
    notice.innerHTML = `Sign in with your Realm Explorer account to load and manage your ${escapeHtml(game.name)} questions. <button class="btn btn-sm" type="button" id="noticeSignIn">Sign in</button>`;
    $("noticeSignIn").addEventListener("click", openAuthDialog);
  } else {
    notice.hidden = true;
  }
  $("startBtn").disabled = isGated();
  $("newBtn").disabled = false; // clicking opens the sign-in dialog when gated
}

onAccountChange((u) => {
  const changed = (u?.id ?? null) !== (user?.id ?? null);
  user = u;
  if (changed) loadBank();
});

// ---------- Quiz engine ----------
// Only one question is ever on screen. Statuses: idle | running | revealed | done
const state = { status: "idle", queue: [], index: 0, hintsShown: 0, endAt: 0, timerId: null };

function filteredQuestions() {
  return bank.filter(
    (q) => settings.types.includes(q.type) && settings.difficulties.includes(q.difficulty)
  );
}

function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

function startQuiz() {
  if (isGated()) return openAuthDialog();
  const list = filteredQuestions();
  if (!list.length) {
    toast("No questions match your filters. Add questions or widen the filters.", "warn");
    return;
  }
  state.queue = settings.shuffle ? shuffle([...list]) : list;
  state.index = 0;
  showQuestion();
}

function showQuestion() {
  const q = state.queue[state.index];
  state.status = "running";
  state.hintsShown = 0;
  $("answer").hidden = true;
  $("answer").innerHTML = "";
  $("qType").hidden = false;
  $("qType").textContent = typeLabel(q.type);
  $("qDiff").hidden = false;
  $("qDiff").textContent = diffLabel(q.difficulty);
  $("qBody").innerHTML = renderBody(q);
  renderHints(q);
  $("progress").textContent = `Question ${state.index + 1} of ${state.queue.length}`;
  $("timer").hidden = false;
  startTimer();
  updateControls();
}

function renderBody(q) {
  const parts = [`<p class="q-prompt">${escapeHtml(typePrompt(q.type))}</p>`];
  if (q.type === "icon") {
    parts.push(
      q.imageUrl
        ? `<div class="q-media"><img src="${escapeHtml(q.imageUrl)}" alt="Icon to identify"></div>`
        : `<div class="q-media q-media-empty">No icon image set for this question</div>`
    );
  }
  if (q.description) {
    parts.push(`<blockquote class="q-desc">${escapeHtml(q.description)}</blockquote>`);
  }
  return parts.join("");
}

function renderHints(q) {
  const hints = q.hints ?? [];
  const list = $("hints");
  list.hidden = state.hintsShown === 0;
  list.innerHTML = hints
    .slice(0, state.hintsShown)
    .map((h, i) => `<li><span class="hint-label">Hint ${i + 1}</span>${escapeHtml(h)}</li>`)
    .join("");
}

function reveal(auto = false) {
  if (state.status !== "running") return;
  stopTimer();
  state.status = "revealed";
  const q = state.queue[state.index];
  $("answer").hidden = false;
  $("answer").innerHTML = `<span class="label">${auto ? "Time's up · Answer" : "Answer"}</span><strong>${escapeHtml(q.answer)}</strong>`;
  $("timerText").textContent = "0s";
  updateControls();
}

function nextQuestion() {
  if (state.index + 1 >= state.queue.length) return finishQuiz();
  state.index++;
  showQuestion();
}

function finishQuiz() {
  stopTimer();
  state.status = "done";
  $("progress").textContent = "Quiz complete";
  $("qType").hidden = true;
  $("qDiff").hidden = true;
  $("timer").hidden = true;
  $("hints").hidden = true;
  $("answer").hidden = true;
  $("qBody").innerHTML = `<p class="q-prompt">All ${state.queue.length} questions done.</p><p class="muted">Press Start to play again with the same filters.</p>`;
  updateControls();
}

function stopQuiz() {
  stopTimer();
  state.status = "idle";
  state.queue = [];
  renderIdle();
  updateControls();
}

function renderIdle() {
  stopTimer();
  $("progress").textContent = isGated() ? "Sign in to play" : "Ready when you are";
  $("qType").hidden = true;
  $("qDiff").hidden = true;
  $("timer").hidden = true;
  $("hints").hidden = true;
  $("answer").hidden = true;
  const count = filteredQuestions().length;
  $("qBody").innerHTML = `
    <p class="q-prompt">One question at a time</p>
    <p class="muted">${count ? `${count} question${count === 1 ? "" : "s"} match your filters.` : "No questions match your filters yet."} Press Start to begin.</p>`;
}

function updateControls() {
  const s = state.status;
  const q = state.queue[state.index];
  const hints = q?.hints?.length ?? 0;
  const isRunning = s === "running";
  const isRevealed = s === "revealed";

  $("startBtn").hidden = isRunning || isRevealed;
  $("startBtn").textContent = s === "done" ? "Play again" : "Start quiz";
  $("hintBtn").hidden = !isRunning || hints === 0;
  $("hintBtn").disabled = state.hintsShown >= hints;
  $("hintBtn").textContent = `Show hint (${state.hintsShown}/${hints})`;
  $("revealBtn").hidden = !isRunning;
  $("nextBtn").hidden = !isRevealed;
  $("nextBtn").textContent = state.index + 1 >= state.queue.length ? "Finish quiz" : "Next question";
  $("stopBtn").hidden = !(isRunning || isRevealed);
  if (isRunning || isRevealed) $("startBtn").hidden = true;
}

function showHint() {
  const q = state.queue[state.index];
  if (state.status !== "running" || state.hintsShown >= (q.hints?.length ?? 0)) return;
  state.hintsShown++;
  renderHints(q);
  updateControls();
}

// ---------- Timer ----------
function startTimer() {
  stopTimer();
  state.endAt = Date.now() + settings.seconds * 1000;
  tickTimer();
  state.timerId = setInterval(tickTimer, 200);
}

function stopTimer() {
  clearInterval(state.timerId);
  state.timerId = null;
}

function tickTimer() {
  const left = Math.max(0, (state.endAt - Date.now()) / 1000);
  const timer = $("timer");
  $("timerText").textContent = `${Math.ceil(left)}s`;
  timer.style.setProperty("--p", (left / settings.seconds).toFixed(4));
  timer.classList.toggle("is-low", left <= 10);
  if (left <= 0) reveal(true);
}

// ---------- Play controls ----------
$("startBtn").addEventListener("click", startQuiz);
$("hintBtn").addEventListener("click", showHint);
$("revealBtn").addEventListener("click", () => reveal(false));
$("nextBtn").addEventListener("click", nextQuestion);
$("stopBtn").addEventListener("click", stopQuiz);

// Keyboard shortcuts for the streamer, ignored while typing or in a dialog.
document.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target.closest("input, textarea, select") || document.querySelector("dialog[open]")) return;
  if ($("tab-play").hidden) return;
  const key = e.key.toLowerCase();
  if (key === "s" && !$("startBtn").hidden) startQuiz();
  else if (key === "h" && !$("hintBtn").hidden) showHint();
  else if (key === "r" && !$("revealBtn").hidden) reveal(false);
  else if (e.key === " " && !$("nextBtn").hidden) {
    e.preventDefault();
    nextQuestion();
  }
});

// ---------- Filters & settings drawer ----------
const drawer = $("drawer");

function renderFilters() {
  $("typeFilters").innerHTML = types
    .map((t) => checkbox("type", t.id, t.label, settings.types.includes(t.id)))
    .join("");
  $("diffFilters").innerHTML = DIFFICULTIES
    .map((d) => checkbox("difficulty", d.id, d.label, settings.difficulties.includes(d.id)))
    .join("");
  $("seconds").value = settings.seconds;
  $("shuffle").checked = settings.shuffle;
}

const checkbox = (name, value, label, checked) =>
  `<label class="check"><input type="checkbox" name="${name}" value="${escapeHtml(value)}" ${checked ? "checked" : ""}><span>${escapeHtml(label)}</span></label>`;

function openDrawer() {
  renderFilters();
  drawer.hidden = false;
}
function closeDrawer() {
  drawer.hidden = true;
}

$("openFilters").addEventListener("click", openDrawer);
drawer.querySelectorAll("[data-close]").forEach((el) => el.addEventListener("click", closeDrawer));
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !drawer.hidden) closeDrawer();
});

drawer.addEventListener("change", (e) => {
  const t = e.target;
  if (t.name === "type" || t.name === "difficulty") {
    const key = t.name === "type" ? "types" : "difficulties";
    const set = new Set(settings[key]);
    t.checked ? set.add(t.value) : set.delete(t.value);
    settings[key] = [...set];
  } else if (t.id === "shuffle") {
    settings.shuffle = t.checked;
  } else if (t.id === "seconds") {
    settings.seconds = Math.min(600, Math.max(10, Number(t.value) || QUIZ_DEFAULTS.seconds));
    t.value = settings.seconds;
  }
  saveSettings();
  if (state.status === "idle") renderIdle();
});

$("resetSettings").addEventListener("click", () => {
  settings = { ...DEFAULT_SETTINGS };
  saveSettings();
  renderFilters();
  if (state.status === "idle") renderIdle();
  toast("Filters reset to defaults");
});

// ---------- Question management ----------
$("qfType").innerHTML = types.map((t) => `<option value="${t.id}">${escapeHtml(t.label)}</option>`).join("");
$("qfDifficulty").innerHTML = DIFFICULTIES.map((d) => `<option value="${d.id}">${d.label}</option>`).join("");

function renderRows() {
  const term = $("search").value.trim().toLowerCase();
  const list = bank.filter(
    (q) => !term || q.answer.toLowerCase().includes(term) || (q.description ?? "").toLowerCase().includes(term)
  );
  const body = $("rows");
  if (!list.length) {
    body.innerHTML = `<tr><td colspan="5" class="empty">${
      isGated() ? "Sign in to see your questions." : bank.length ? "No matches." : "No questions yet. Click New question to add one."
    }</td></tr>`;
    return;
  }
  body.innerHTML = list
    .map(
      (q) => `
      <tr>
        <td><span class="badge">${escapeHtml(typeLabel(q.type))}</span></td>
        <td>
          <strong>${escapeHtml(q.answer)}</strong>
          ${q.description ? `<div class="muted small clamp">${escapeHtml(q.description)}</div>` : ""}
        </td>
        <td>${escapeHtml(diffLabel(q.difficulty))}</td>
        <td>${(q.hints ?? []).length}</td>
        <td class="actions">
          <button class="btn btn-sm" type="button" data-edit="${q.id}">Edit</button>
          <button class="btn btn-sm btn-danger" type="button" data-delete="${q.id}">Delete</button>
        </td>
      </tr>`
    )
    .join("");
}

$("search").addEventListener("input", renderRows);

$("rows").addEventListener("click", async (e) => {
  const editId = e.target.dataset.edit;
  const deleteId = e.target.dataset.delete;
  if (editId) openForm(bank.find((q) => q.id === editId));
  if (deleteId && confirm("Delete this question? This cannot be undone.")) {
    try {
      await deleteQuestion(deleteId);
      toast("Question deleted");
      await loadBank();
    } catch (err) {
      toast(err.message, "error");
    }
  }
});

const qDialog = $("qDialog");
const qForm = $("qForm");
let editingId = null;

function openForm(question = null) {
  if (isGated()) return openAuthDialog();
  editingId = question?.id ?? null;
  $("qFormTitle").textContent = question ? "Edit question" : "New question";
  qForm.reset();
  $("qError").hidden = true;
  const q = question ?? { type: types[0]?.id, difficulty: "medium", hints: [] };
  qForm.elements.type.value = q.type;
  qForm.elements.difficulty.value = q.difficulty;
  qForm.elements.answer.value = question?.answer ?? "";
  qForm.elements.description.value = question?.description ?? "";
  qForm.elements.imageUrl.value = question?.imageUrl ?? "";
  [0, 1, 2].forEach((i) => (qForm.elements[`hint${i}`].value = q.hints?.[i] ?? ""));
  syncTypeFields();
  qDialog.showModal();
}

// Show only the fields that matter for the selected question type.
function syncTypeFields() {
  const type = qForm.elements.type.value;
  qForm.querySelectorAll("[data-for]").forEach((el) => {
    el.hidden = el.dataset.for !== type;
  });
}
qForm.elements.type.addEventListener("change", syncTypeFields);

$("newBtn").addEventListener("click", () => openForm());
$("qCancel").addEventListener("click", () => qDialog.close());

qForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const fd = new FormData(qForm);
  const type = fd.get("type");
  const answer = String(fd.get("answer") || "").trim();
  const description = String(fd.get("description") || "").trim();
  const imageUrl = String(fd.get("imageUrl") || "").trim();
  const error = $("qError");

  let problem = "";
  if (!answer) problem = "Answer is required.";
  else if (type === "explain" && !description) problem = "Add the explanation players will read.";
  else if (type === "icon" && !imageUrl) problem = "Add an icon image URL.";
  else if (imageUrl && !/^https?:\/\//i.test(imageUrl)) problem = "Image URL must start with http:// or https://.";
  if (problem) {
    error.textContent = problem;
    error.hidden = false;
    return;
  }

  const question = {
    id: editingId ?? undefined,
    game: game.id,
    type,
    answer,
    description,
    imageUrl,
    hints: [0, 1, 2].map((i) => String(fd.get(`hint${i}`) || "").trim()).filter(Boolean),
    difficulty: fd.get("difficulty"),
  };

  try {
    await saveQuestion(question);
    qDialog.close();
    toast(editingId ? "Question updated" : "Question added", "success");
    await loadBank();
  } catch (err) {
    error.textContent = err.message;
    error.hidden = false;
  }
});

// ---------- Init ----------
loadBank();
renderIdle();
renderFilters();
