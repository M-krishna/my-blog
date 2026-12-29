// Demo: how a server can save passwords, and what a stolen table gives away.
// The hashing is real (Web Crypto). Nothing is stored or sent anywhere.
(() => {
  const root = document.getElementById("password-demo");
  if (!root) return;

  const $ = (selector) => root.querySelector(selector);
  const USERS = ["alice", "bob"];
  const ITERATIONS = 600000;
  const TYPING_DELAY_MS = 250;
  // A real attacker's list has millions of entries. Twenty is enough to see the idea.
  const COMMON = [
    "123456", "password", "123456789", "qwerty", "12345678",
    "111111", "abc123", "password1", "iloveyou", "admin",
    "welcome", "monkey", "dragon", "letmein", "football",
    "sunshine", "princess", "sunshine123", "baseball", "trustno1",
  ];

  const body = $("[data-body]");
  const head = $("[data-head]");
  const rows = $("[data-rows]");
  const status = $("[data-status]");
  const result = $("[data-result]");
  const attackButton = $("[data-attack]");
  body.hidden = false;

  if (!window.crypto || !crypto.subtle) {
    body.textContent = "This demo needs a browser with Web Crypto, on a page loaded over HTTPS.";
    return;
  }

  const encoder = new TextEncoder();
  const hex = (bytes) =>
    Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
  const sha256 = async (text) => hex(await crypto.subtle.digest("SHA-256", encoder.encode(text)));
  const slowHash = async (text, salt) => {
    const key = await crypto.subtle.importKey("raw", encoder.encode(text), "PBKDF2", false, ["deriveBits"]);
    const params = { name: "PBKDF2", hash: "SHA-256", salt, iterations: ITERATIONS };
    return hex(await crypto.subtle.deriveBits(params, key, 256));
  };

  let table = null; // what the "server" has saved right now, or null while hashing
  let version = 0; // goes up on every change, so older async work knows to stop
  let attacking = false;
  let timer;

  const mode = () => $('input[name="pw-mode"]:checked').value;
  const passwordOf = (user) => $(`[data-pw="${user}"]`).value;

  function tableRow(cellTag, cells) {
    const tr = document.createElement("tr");
    for (const text of cells) {
      const cell = document.createElement(cellTag);
      if (cellTag === "th") cell.scope = "col";
      cell.textContent = text;
      tr.append(cell);
    }
    return tr;
  }

  function showResult(...lines) {
    result.replaceChildren(
      ...lines.map((line) => {
        const p = document.createElement("p");
        if (typeof line === "string") {
          p.textContent = line;
        } else {
          p.textContent = line.text;
          p.className = line.kind;
        }
        return p;
      })
    );
  }

  function stopAttack() {
    attacking = false;
    result.removeAttribute("aria-busy");
    attackButton.textContent = "Steal the database";
  }

  function describe(kind) {
    if (kind === "plain") return "Anyone who sees this table can read every password.";
    const same = passwordOf("alice") === passwordOf("bob");
    if (kind === "hash") {
      return same
        ? "Same password, same hash. Anyone can see that they match."
        : "Different passwords, different hashes. Make them the same and look again.";
    }
    return same
      ? "Same password, but the hashes don't match anymore."
      : "Different salts and different hashes. Make the passwords the same and look again.";
  }

  async function save() {
    const mine = ++version;
    const kind = mode();
    table = null;
    stopAttack();
    result.replaceChildren();
    if (kind === "salted") status.textContent = "Hashing slowly...";

    const next = await Promise.all(
      USERS.map(async (user) => {
        const password = passwordOf(user);
        if (kind === "plain") return { user, value: password };
        if (kind === "hash") return { user, value: await sha256(password) };
        const salt = crypto.getRandomValues(new Uint8Array(16));
        return { user, salt, value: await slowHash(password, salt) };
      })
    );
    if (mine !== version) return;

    table = { kind, rows: next };
    const short = (text, length) => `${text.slice(0, length)}...`;
    if (kind === "plain") {
      head.replaceChildren(tableRow("th", ["user", "password"]));
      rows.replaceChildren(...next.map((r) => tableRow("td", [r.user, r.value || "(empty)"])));
    } else if (kind === "hash") {
      head.replaceChildren(tableRow("th", ["user", "hash"]));
      rows.replaceChildren(...next.map((r) => tableRow("td", [r.user, short(r.value, 16)])));
    } else {
      head.replaceChildren(tableRow("th", ["user", "salt", "hash"]));
      rows.replaceChildren(
        ...next.map((r) => tableRow("td", [r.user, short(hex(r.salt), 8), short(r.value, 16)]))
      );
    }
    status.textContent = describe(kind);
  }

  const duration = (ms) => {
    if (ms < 1) return "less than a millisecond";
    return ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} seconds`;
  };
  const outcome = (user, found) =>
    found === undefined
      ? { text: `${user}: not cracked, the password isn't on the list`, kind: "good" }
      : { text: `${user}: cracked, it's "${found}"`, kind: "bad" };

  async function attack() {
    if (!table) return;
    const mine = version;
    const { kind, rows: stolen } = table;
    const stopped = () => mine !== version || !attacking;
    attacking = true;

    if (kind === "plain") {
      showResult("No guessing needed. The passwords are right there in the table.");
      stopAttack();
      return;
    }

    attackButton.textContent = "Stop";
    const start = performance.now();

    if (kind === "hash") {
      const guesses = new Map();
      for (const guess of COMMON) guesses.set(await sha256(guess), guess);
      const took = performance.now() - start;
      if (stopped()) return;
      showResult(
        ...stolen.map((r) => outcome(r.user, guesses.get(r.value))),
        `Hashing all ${COMMON.length} common passwords took ${duration(took)}. The attacker did it once and used the results on everyone.`
      );
      stopAttack();
      return;
    }

    result.setAttribute("aria-busy", "true"); // don't read every guess out loud
    let tried = 0;
    const done = [];
    for (const r of stolen) {
      let found;
      for (const [i, guess] of COMMON.entries()) {
        showResult(...done, `Trying guess ${i + 1} of ${COMMON.length} on ${r.user}...`);
        const value = await slowHash(guess, r.salt);
        if (stopped()) return;
        tried++;
        if (value === r.value) {
          found = guess;
          break;
        }
      }
      done.push(outcome(r.user, found));
    }
    const took = performance.now() - start;
    const days = ((took / tried) * 1e7) / 86400000;
    const pace = days < 1 ? "less than a day" : `about ${Math.round(days)} ${Math.round(days) === 1 ? "day" : "days"}`;
    showResult(
      ...done,
      `That took ${duration(took)} for only ${tried} guesses, and the attacker had to start over for each person. At this speed, ten million guesses would take ${pace} per user.`
    );
    stopAttack();
  }

  for (const input of root.querySelectorAll("[data-pw]")) {
    input.addEventListener("input", () => {
      version++;
      table = null;
      stopAttack();
      result.replaceChildren();
      clearTimeout(timer);
      timer = setTimeout(save, TYPING_DELAY_MS);
    });
  }
  for (const input of root.querySelectorAll('input[name="pw-mode"]')) {
    input.addEventListener("change", () => {
      clearTimeout(timer);
      save();
    });
  }
  attackButton.addEventListener("click", () => {
    if (attacking) {
      stopAttack();
      showResult("Stopped.");
    } else {
      attack();
    }
  });

  save();
})();
