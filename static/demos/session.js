// Demo: what a session ID does, and what happens when somebody steals it.
// The server and the cookies are pretend and live only in the variables below.
(() => {
  const root = document.getElementById("session-demo");
  if (!root) return;

  const $ = (selector) => root.querySelector(selector);
  const log = $("[data-log]");
  const MAX_ENTRIES = 40;
  $("[data-body]").hidden = false;

  let sessions; // the server's list: session ID -> user
  let aliceCookie; // the ID saved in Alice's browser, or null
  let stolenCookie; // the attacker's copy, or null
  let started = false; // false while the log only shows its placeholder

  const newId = () =>
    Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
  const short = (id) => `${id.slice(0, 6)}...`;

  function line(text, className) {
    const div = document.createElement("div");
    div.textContent = text;
    if (className) div.className = className;
    return div;
  }

  // wires: the messages sent. note: what they mean. kind: "good", "bad" or nothing.
  function record(wires, note, kind) {
    const entry = document.createElement("div");
    entry.className = "demo-entry";
    entry.append(...wires.map((text) => line(text, "demo-wire")), line(note, kind));
    if (!started) log.replaceChildren();
    started = true;
    log.append(entry);
    while (log.children.length > MAX_ENTRIES) log.firstChild.remove();
    log.scrollTop = log.scrollHeight;
  }

  function render() {
    $("[data-alice]").textContent = aliceCookie ? `Cookie: session=${short(aliceCookie)}` : "No cookie";
    $("[data-attacker]").textContent = stolenCookie ? `Cookie: session=${short(stolenCookie)}` : "No cookie";
    const list = [...sessions].map(([id, user]) => line(`${short(id)} = ${user}`));
    $("[data-server]").replaceChildren(...(list.length ? list : [line("No sessions")]));
  }

  const cookieText = (id) => (id ? `Cookie: session=${short(id)}` : "no cookie");

  function openPhotos(who, id) {
    const user = id && sessions.get(id);
    const wires = [`${who} ──► GET /photos, ${cookieText(id)}`];
    if (user) {
      wires.push(`${who} ◄── 200 OK, alice's photos`);
      if (who === "Alice") record(wires, "The server found the ID on its list, so it knows this is Alice.", "good");
      else record(wires, "The server found the ID on its list, so it thinks this is Alice.", "bad");
      return;
    }
    wires.push(`${who} ◄── 401, please log in`);
    if (!id) record(wires, "There's no ID in the request, so the server has no idea who this is.");
    else record(wires, "That ID isn't on the server's list anymore, so it's worthless.", who === "Alice" ? "" : "good");
  }

  const actions = {
    login() {
      if (aliceCookie && sessions.has(aliceCookie)) {
        record([], "Alice is already logged in.");
        return;
      }
      aliceCookie = newId();
      sessions.set(aliceCookie, "alice");
      record(
        ["Alice ──► POST /login, email + password", `Alice ◄── Set-Cookie: session=${short(aliceCookie)}`],
        "The password was correct. The server added a new ID to its list and gave it to Alice's browser."
      );
    },
    photos() {
      openPhotos("Alice", aliceCookie);
    },
    delete() {
      if (!aliceCookie) {
        record([], "There's no cookie to delete. Log in first.");
        return;
      }
      const stillListed = sessions.has(aliceCookie);
      aliceCookie = null;
      record(
        [],
        stillListed
          ? "The cookie is gone from Alice's browser. Nobody told the server, so the ID is still on its list."
          : "The cookie is gone from Alice's browser."
      );
    },
    logout() {
      if (!aliceCookie) {
        record([], "Alice's browser has no cookie, so it can't tell the server which session to end. Log in first.");
        return;
      }
      const id = aliceCookie;
      sessions.delete(id);
      aliceCookie = null;
      record(
        [`Alice ──► POST /logout, ${cookieText(id)}`, "Alice ◄── 200 OK, delete your cookie"],
        "The server crossed this ID off its list. Any copy of it stopped working too."
      );
    },
    logoutAll() {
      if (!aliceCookie || !sessions.has(aliceCookie)) {
        record([], "Alice has to be logged in to do this. Log in first.");
        return;
      }
      const id = aliceCookie;
      const count = sessions.size;
      sessions.clear();
      aliceCookie = null;
      record(
        [`Alice ──► POST /logout-everywhere, ${cookieText(id)}`, "Alice ◄── 200 OK, delete your cookie"],
        `The server crossed off every session that belongs to Alice (${count} in total).`
      );
    },
    steal() {
      if (!aliceCookie) {
        record([], "There's no cookie in Alice's browser to steal. Log in first.");
        return;
      }
      stolenCookie = aliceCookie;
      record([], "The attacker now has a copy of the ID. They never saw the password.", "bad");
    },
    attack() {
      openPhotos("Attacker", stolenCookie);
    },
    reset() {
      sessions = new Map();
      aliceCookie = null;
      stolenCookie = null;
      started = false;
      log.replaceChildren(line("Nothing yet. Start by logging in as Alice.", "demo-entry"));
    },
  };

  root.addEventListener("click", (event) => {
    const button = event.target.closest("[data-do]");
    if (!button) return;
    actions[button.dataset.do]();
    render();
  });

  actions.reset();
  render();
})();
