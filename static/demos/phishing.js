// Demo: a fake website against a password, an app code and a passkey.
// The people and websites are pretend. The TOTP codes (RFC 6238) and the
// signatures (ECDSA P-256) are real and are made with Web Crypto.
(() => {
  const root = document.getElementById("phishing-demo");
  if (!root) return;

  const REAL = "bank.example";
  const FAKE = "bamk.example";
  const PASSWORD = "sunshine123";
  const CODE_LIFETIME_S = 30;
  const HOUR_S = 3600;
  const MAX_ENTRIES = 40;
  const SIGNING = { name: "ECDSA", hash: "SHA-256" };

  const $ = (selector) => root.querySelector(selector);
  const body = $("[data-body]");
  const log = $("[data-log]");
  body.hidden = false;

  if (!window.crypto || !crypto.subtle) {
    body.textContent = "This demo needs a browser with Web Crypto, on a page loaded over HTTPS.";
    return;
  }

  let state;
  let started = false; // false while the log only shows its placeholder
  let queue = Promise.resolve(); // runs clicks one at a time

  const mode = () => $('input[name="phish-mode"]:checked').value;
  const hex = (bytes) =>
    Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
  const short = (text) => `${text.slice(0, 8)}...`;
  const randomBytes = (length) => crypto.getRandomValues(new Uint8Array(length));
  const nowSeconds = () => Math.floor(Date.now() / 1000);

  async function totp(secret, seconds) {
    const key = await crypto.subtle.importKey("raw", secret, { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
    const counter = new DataView(new ArrayBuffer(8));
    counter.setBigUint64(0, BigInt(Math.floor(seconds / CODE_LIFETIME_S)));
    const mac = new DataView(await crypto.subtle.sign("HMAC", key, counter.buffer));
    const offset = mac.getUint8(19) & 15;
    const number = mac.getUint32(offset) & 0x7fffffff;
    return String(number % 1000000).padStart(6, "0");
  }

  // Like many real servers, also accept the previous code in case it was typed slowly.
  async function codeIsValid(code, seconds) {
    const accepted = await Promise.all([
      totp(state.secret, seconds),
      totp(state.secret, seconds - CODE_LIFETIME_S),
    ]);
    return accepted.includes(code);
  }

  // What Alice's browser does: find a passkey for this address, or refuse.
  async function signWithPasskey(challenge, site) {
    if (site !== state.passkey.site) return null;
    const message = new TextEncoder().encode(
      JSON.stringify({ type: "webauthn.get", challenge, origin: `https://${site}` })
    );
    return { message, signature: await crypto.subtle.sign(SIGNING, state.passkey.keys.privateKey, message) };
  }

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
    const kind = mode();
    const show = (name, lines) => $(`[data-${name}]`).replaceChildren(...lines.map((text) => line(text)));

    show("alice", {
      password: [`password: ${PASSWORD}`],
      code: [`password: ${PASSWORD}`, "authenticator app"],
      passkey: [`passkey for ${REAL}`],
    }[kind]);

    const { loot } = state;
    const collected = [];
    if (loot) collected.push(`password: ${loot.password}`);
    if (loot && loot.code) collected.push(`code: ${loot.code}`);
    show("you", collected.length ? collected : ["Nothing collected"]);

    const saved = {
      password: ["password hash"],
      code: ["password hash", "app secret"],
      passkey: [`public key ${short(state.publicKey)}`],
    }[kind];
    const sessions = state.sessions.map((who) => `session: ${who}`);
    show("bank", [...saved, ...(sessions.length ? sessions : ["no sessions"])]);
  }

  const openSession = (who) => {
    if (!state.sessions.includes(who)) state.sessions.push(who);
  };

  const actions = {
    async real() {
      const kind = mode();
      if (kind === "passkey") {
        const challenge = hex(randomBytes(16));
        const signed = await signWithPasskey(challenge, REAL);
        const valid = await crypto.subtle.verify(
          SIGNING, state.passkey.keys.publicKey, signed.signature, signed.message
        );
        if (!valid) throw new Error("the signature should have been valid");
        openSession("Alice");
        record(
          [
            `Alice ◄── ${REAL}: challenge ${short(challenge)}`,
            `Alice ──► ${REAL}: signature ${short(hex(signed.signature))}`,
            `Alice ◄── ${REAL}: session`,
          ],
          "The bank checked the signature with Alice's public key. She's in, and she never typed a secret.",
          "good"
        );
        return;
      }
      const code = kind === "code" ? await totp(state.secret, nowSeconds()) : null;
      openSession("Alice");
      record(
        [`Alice ──► ${REAL}: password${code ? ` + code ${code}` : ""}`, `Alice ◄── ${REAL}: session`],
        "Alice is on the real website, so all is well.",
        "good"
      );
    },

    async fake() {
      const kind = mode();
      if (kind === "passkey") {
        const challenge = hex(randomBytes(16));
        const signed = await signWithPasskey(challenge, FAKE);
        if (signed) throw new Error("the browser should have refused");
        record(
          [
            `You ◄── ${REAL}: challenge ${short(challenge)}`,
            `Alice ◄── ${FAKE}: the same challenge`,
            `Alice ──► ${FAKE}: nothing`,
          ],
          `Alice was fooled, but her browser wasn't. It has no passkey for ${FAKE}, so it signed nothing.`,
          "good"
        );
        return;
      }
      const code = kind === "code" ? await totp(state.secret, nowSeconds()) : null;
      state.loot = { password: PASSWORD, code };
      openSession("you (as Alice)");
      const sent = `password${code ? ` + code ${code}` : ""}`;
      record(
        [`Alice ──► ${FAKE}: ${sent}`, `You ──► ${REAL}: ${sent}`, `You ◄── ${REAL}: session`],
        code
          ? "You passed the code along while it was still good. You're logged in as Alice."
          : "You passed the password along. You're logged in as Alice.",
        "bad"
      );
    },

    async later() {
      const kind = mode();
      if (kind === "passkey") {
        record([], "You have nothing to try. There was never a password or a code to collect.", "good");
        return;
      }
      const { loot } = state;
      if (!loot) {
        record([], `You haven't collected anything yet. Get Alice to log in at ${FAKE} first.`);
        return;
      }
      if (kind === "password") {
        openSession("you (as Alice)");
        record(
          [`You ──► ${REAL}: password`, `You ◄── ${REAL}: session`],
          "It still works, and it will keep working until Alice changes her password.",
          "bad"
        );
        return;
      }
      if (await codeIsValid(loot.code, nowSeconds() + HOUR_S)) {
        // Two in a million: the old code happens to match a new one.
        record([], "By pure luck, the old code matches the new one. Start over and try again.");
        return;
      }
      record(
        [`You ──► ${REAL}: password + code ${loot.code}`, `You ◄── ${REAL}: wrong code`],
        "The password is right, but the code went stale long ago. You can't start a new session with what you collected.",
        "good"
      );
    },

    async reset() {
      const keys = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, ["sign", "verify"]);
      // The first byte of a raw P-256 public key is always 04, so skip it.
      const publicKey = hex(await crypto.subtle.exportKey("raw", keys.publicKey)).slice(2);
      state = { secret: randomBytes(20), passkey: { site: REAL, keys }, publicKey, loot: null, sessions: [] };
      started = false;
      log.replaceChildren(line(`Nothing yet. Send Alice to ${FAKE}.`, "demo-entry"));
    },
  };

  function run(name) {
    queue = queue
      .then(() => actions[name]())
      .then(render)
      .catch((error) => {
        console.error(error);
        record([], "Something went wrong in the demo. Press Start over.");
      });
  }

  root.addEventListener("click", (event) => {
    const button = event.target.closest("[data-do]");
    if (button) run(button.dataset.do);
  });
  for (const input of root.querySelectorAll('input[name="phish-mode"]')) {
    input.addEventListener("change", () => run("reset"));
  }
  run("reset");
})();
