// dotpath — hash-routed, no framework. Three views:
//   #/            landing: claim a handle + directory of walked paths
//   #/<handle>    a public path page (anyone, no wallet)
//   #/me          your paths: mint new, edit what you own (wallet = login)
import { markSvg, WARM, GREEN } from "./dots.js";
import {
  HANDLE_RE, handleAvailable, fetchDirectory, fetchProfile, fetchOwned,
  tzktContractUrl, shortAddr, CONTRACT, NETWORK,
} from "./api.js";

const app = document.getElementById("app");
const state = { address: null, wallet: null };
const ROW_COLORS = ["#d98a2b", "#7d8c3f", "#c65f1e", "#a9b872", "#eab648", "#55702c", "#a4441a"];

const esc = (s = "") => s.replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const safeUrl = (u = "") => (/^https?:\/\//i.test(u.trim()) ? u.trim() : null);

async function loadWallet() {
  if (!state.wallet) state.wallet = await import("./wallet.js");
  return state.wallet;
}

// resume a Beacon session without paying the bundle cost otherwise
async function tryResume() {
  if (!Object.keys(localStorage).some((k) => k.startsWith("beacon:"))) return;
  try {
    const w = await loadWallet();
    const acc = await w.getActiveAccount();
    if (acc) state.address = acc.address;
  } catch { /* stale session; connect button still works */ }
}

async function doConnect() {
  const w = await loadWallet();
  state.address = await w.connect();
  render();
}

// ---------- shared chrome ----------

const logoSvg = `<svg width="30" height="30" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#2e2210"/><circle cx="32" cy="32" r="5" fill="#c65f1e"/><g fill="#eab648"><circle cx="32" cy="18" r="3.4"/><circle cx="42" cy="22" r="3.4"/><circle cx="46" cy="32" r="3.4"/><circle cx="42" cy="42" r="3.4"/><circle cx="32" cy="46" r="3.4"/><circle cx="22" cy="42" r="3.4"/><circle cx="18" cy="32" r="3.4"/><circle cx="22" cy="22" r="3.4"/></g><g fill="#7d8c3f"><circle cx="32" cy="7" r="2.6"/><circle cx="49.7" cy="14.3" r="2.6"/><circle cx="57" cy="32" r="2.6"/><circle cx="49.7" cy="49.7" r="2.6"/><circle cx="32" cy="57" r="2.6"/><circle cx="14.3" cy="49.7" r="2.6"/><circle cx="7" cy="32" r="2.6"/><circle cx="14.3" cy="14.3" r="2.6"/></g></svg>`;

function headerHtml() {
  const who = state.address
    ? `<a class="addr-chip" href="#/me" title="your paths">${shortAddr(state.address)}</a>`
    : `<button class="btn btn-ghost btn-small" data-act="connect">connect wallet</button>`;
  return `<header class="wrap">
    <a class="logo" href="#/">${logoSvg} dotpath</a>
    <nav>
      <a href="#/">directory</a>
      <a href="#/me">my paths</a>
      ${who}
    </nav>
  </header>`;
}

function footerHtml() {
  return `<footer class="wrap">
    <div>every page is a painting; every painting is a token.</div>
    <div class="row">a <a href="https://pointcast.xyz" target="_blank" rel="noopener">PointCast</a> product
      · on the shelf at <a href="https://pointcast.xyz/dotpath" target="_blank" rel="noopener">/dotpath</a>
      · <strong>CC0</strong> · El Segundo</div>
    <div class="row mono">
      <a href="${tzktContractUrl()}" target="_blank" rel="noopener">${CONTRACT}</a>
      · ${NETWORK}${NETWORK !== "mainnet"
        ? ` · <a href="https://faucet.shadownet.teztnets.com" target="_blank" rel="noopener">free testnet tez</a>` : ""}
      · <a href="https://github.com/mhoydich/dotpath" target="_blank" rel="noopener">repo</a>
    </div>
  </footer>`;
}

function wireHeader() {
  app.querySelector('[data-act="connect"]')?.addEventListener("click", doConnect);
}

// ---------- home ----------

async function renderHome() {
  app.innerHTML = `${headerHtml()}
  <main class="wrap">
    <section class="hero">
      <div>
        <h1>your links,<br/><span class="warm">minted.</span></h1>
        <p class="lede">dotpath is a link-in-bio page that lives on Tezos. Claim a handle,
        get a one-of-one dot mark painted from it, and own the page itself —
        an NFT you can update forever, carry between wallets, or pass on.</p>
        <div class="claim">
          <div class="handlefield"><span class="at">@</span><input id="claim-handle"
            placeholder="your-handle" maxlength="24" autocomplete="off" spellcheck="false"/></div>
          <button class="btn btn-primary" id="claim-go" disabled>claim it</button>
          <div class="claim-status" id="claim-status">lowercase letters, numbers, dashes — up to 24</div>
        </div>
      </div>
      <div class="hero-mark"><div id="hero-mark">${markSvg("dotpath")}</div>
        <div class="cap" id="hero-cap">the mark of @dotpath — type a handle to paint yours</div>
      </div>
    </section>

    <div class="path-divider"></div>

    <section>
      <h2 class="sect-title">how the path works</h2>
      <div class="cards3">
        <div class="how" style="--c:#d98a2b"><span class="num">1</span>
          <h3>claim</h3><p>Your wallet is your login — no email, no password.
          Pick a handle; if nobody holds it, it's yours.</p></div>
        <div class="how" style="--c:#7d8c3f"><span class="num">2</span>
          <h3>paint</h3><p>The handle itself seeds your dot mark — a sun of
          painted rings, minted on-chain with the page. Same handle, same mark, forever.</p></div>
        <div class="how" style="--c:#c65f1e"><span class="num">3</span>
          <h3>own</h3><p>The page is an FA2 token in your wallet. Edit your
          links any time, or transfer the whole page like property.</p></div>
      </div>
    </section>

    <div class="path-divider"></div>

    <section>
      <h2 class="sect-title">paths already walked</h2>
      <div class="dirgrid" id="dir"><div class="dir-empty">reading the chain…</div></div>
    </section>
  </main>
  ${footerHtml()}`;
  wireHeader();

  // live mark preview + availability check
  const input = app.querySelector("#claim-handle");
  const status = app.querySelector("#claim-status");
  const go = app.querySelector("#claim-go");
  const mark = app.querySelector("#hero-mark");
  const cap = app.querySelector("#hero-cap");
  let timer, lastCheck = "";
  input.addEventListener("input", () => {
    const h = input.value.trim().toLowerCase();
    input.value = h;
    mark.innerHTML = markSvg(h || "dotpath");
    cap.textContent = h ? `the mark of @${h}` : "the mark of @dotpath — type a handle to paint yours";
    go.disabled = true;
    clearTimeout(timer);
    if (!h) { status.textContent = "lowercase letters, numbers, dashes — up to 24"; status.className = "claim-status"; return; }
    if (!HANDLE_RE.test(h)) { status.textContent = "handles are lowercase letters, numbers and dashes"; status.className = "claim-status bad"; return; }
    status.textContent = "checking the registry…"; status.className = "claim-status";
    timer = setTimeout(async () => {
      lastCheck = h;
      const free = await handleAvailable(h).catch(() => null);
      if (input.value !== lastCheck) return;
      if (free === null) { status.textContent = "indexer unreachable — try again"; status.className = "claim-status bad"; }
      else if (free) { status.textContent = `@${h} is unclaimed — walk it`; status.className = "claim-status ok"; go.disabled = false; }
      else { status.innerHTML = `@${esc(h)} is taken — <a href="#/${esc(h)}">see the page</a>`; status.className = "claim-status bad"; }
    }, 350);
  });
  go.addEventListener("click", () => {
    sessionStorage.setItem("dotpath:pending", input.value.trim());
    location.hash = "#/me";
  });

  // directory
  const dir = app.querySelector("#dir");
  try {
    const rows = await fetchDirectory(24);
    dir.innerHTML = rows.length
      ? rows.map((p) => `<a class="dircard" href="#/${esc(p.handle)}">${markSvg(p.handle)}
          <div class="meta"><div class="h">@${esc(p.handle)}</div>
          <div class="n">${esc(p.name || "")}</div></div></a>`).join("")
      : `<div class="dir-empty">no paths walked yet — be the first.</div>`;
  } catch {
    dir.innerHTML = `<div class="dir-empty">couldn't reach the indexer.</div>`;
  }
}

// ---------- public profile ----------

async function renderProfile(handle) {
  app.innerHTML = `${headerHtml()}<main class="wrap"><div class="profile"><p class="pbio">reading the chain…</p></div></main>${footerHtml()}`;
  wireHeader();
  const box = app.querySelector(".profile");

  let p = null;
  try { p = await fetchProfile(handle); } catch { /* fall through to unclaimed */ }
  if (!p) {
    box.innerHTML = `<div class="mark">${markSvg(handle)}</div>
      <h1>@${esc(handle)}</h1>
      <p class="pbio">This path is unclaimed. The mark above is waiting for whoever walks it first.</p>
      <div style="margin-top:28px"><a class="btn btn-primary" href="#/me" id="claim-this">claim @${esc(handle)}</a></div>`;
    box.querySelector("#claim-this").addEventListener("click", () =>
      sessionStorage.setItem("dotpath:pending", handle));
    return;
  }

  const links = p.links.map(([label, url], i) => {
    const u = safeUrl(url);
    if (!u) return "";
    return `<a class="linkpill" style="--c:${ROW_COLORS[i % ROW_COLORS.length]}" href="${esc(u)}"
      target="_blank" rel="noopener"><span class="dot"></span>${esc(label || u)}<span class="arrow">→</span></a>`;
  }).join("");

  box.innerHTML = `<div class="mark">${markSvg(p.handle)}</div>
    <h1>@${esc(p.handle)}</h1>
    ${p.name ? `<div class="pname">${esc(p.name)}</div>` : ""}
    ${p.bio ? `<p class="pbio">${esc(p.bio)}</p>` : ""}
    <div class="linkstack">${links || `<p class="pbio">no links yet — just the mark.</p>`}</div>
    <div class="pmeta">
      <span>token #${p.tokenId}</span>·
      ${p.owner ? `<span>walked by <a href="https://shadownet.tzkt.io/${p.owner}" target="_blank" rel="noopener">${shortAddr(p.owner)}</a></span>·` : ""}
      <button class="btn btn-ghost btn-small" id="share">copy link</button>
    </div>
    <div style="margin-top:36px"><a class="btn btn-ghost" href="#/">walk your own path</a></div>`;

  box.querySelector("#share").addEventListener("click", (e) => {
    navigator.clipboard.writeText(location.href);
    e.target.textContent = "copied";
    setTimeout(() => (e.target.textContent = "copy link"), 1500);
  });
}

// ---------- manage ----------

const linksToText = (links) => links.map(([l, u]) => `${l} | ${u}`).join("\n");
function textToLinks(text) {
  return text.split("\n").map((line) => {
    const i = line.indexOf("|");
    if (i < 0) return null;
    const label = line.slice(0, i).trim(), url = line.slice(i + 1).trim();
    return label && safeUrl(url) ? [label, url] : null;
  }).filter(Boolean);
}

function editPanel(p) {
  return `<div class="panel" data-token="${p.tokenId}">
    <div class="editgrid">
      <div class="thumb">${markSvg(p.handle)}<div class="h">@${esc(p.handle)}</div></div>
      <div>
        <div class="field"><label>name</label><input data-f="name" value="${esc(p.name)}" maxlength="60"/></div>
        <div class="field"><label>bio</label><textarea data-f="bio" rows="2" maxlength="280">${esc(p.bio)}</textarea></div>
        <div class="field"><label>links — one per line</label>
          <textarea data-f="links" rows="4" spellcheck="false">${esc(linksToText(p.links))}</textarea>
          <div class="hint">label | https://url — lines without a valid https url are dropped</div></div>
        <div class="formfoot">
          <button class="btn btn-primary btn-small" data-act="save">save changes</button>
          <a class="btn btn-ghost btn-small" href="#/${esc(p.handle)}">view page</a>
          <span class="status"></span>
        </div>
      </div>
    </div>
  </div>`;
}

async function renderMe() {
  if (!state.address) {
    app.innerHTML = `${headerHtml()}<main class="wrap"><div class="panel connect-card">
      <h2>your wallet is your login</h2>
      <p>Connect to mint a new path or edit the pages you own.<br/>No account, no password — the chain remembers.</p>
      <button class="btn btn-primary" data-act="connect2">connect wallet</button>
    </div></main>${footerHtml()}`;
    wireHeader();
    app.querySelector('[data-act="connect2"]').addEventListener("click", doConnect);
    return;
  }

  const pending = sessionStorage.getItem("dotpath:pending") || "";
  app.innerHTML = `${headerHtml()}
  <main class="wrap">
    <section class="panel">
      <h2>mint a new path</h2>
      <div class="sub">pick a handle — the mark paints itself from it, and both mint together as your page.</div>
      <div class="editgrid">
        <div class="thumb"><div id="mint-mark">${markSvg(pending || "dotpath")}</div>
          <div class="h" id="mint-cap">@${esc(pending || "…")}</div></div>
        <div>
          <div class="field"><label>handle</label><input id="m-handle" value="${esc(pending)}"
            placeholder="your-handle" maxlength="24" autocomplete="off" spellcheck="false"/>
            <div class="hint" id="m-avail">lowercase letters, numbers, dashes</div></div>
          <div class="field"><label>name</label><input id="m-name" maxlength="60" placeholder="how the page introduces you"/></div>
          <div class="field"><label>bio</label><textarea id="m-bio" rows="2" maxlength="280" placeholder="a line about you"></textarea></div>
          <div class="field"><label>links — one per line</label>
            <textarea id="m-links" rows="4" spellcheck="false" placeholder="my site | https://example.com"></textarea>
            <div class="hint">label | https://url</div></div>
          <div class="formfoot">
            <button class="btn btn-primary" id="m-go">mint my path</button>
            <span class="status" id="m-status"></span>
          </div>
        </div>
      </div>
    </section>

    <h2 class="sect-title">paths you hold</h2>
    <div id="owned"><div class="dir-empty">reading your wallet…</div></div>

    <div style="margin:26px 0 40px"><button class="btn btn-ghost btn-small" data-act="disconnect">disconnect</button></div>
  </main>
  ${footerHtml()}`;
  wireHeader();
  sessionStorage.removeItem("dotpath:pending");

  app.querySelector('[data-act="disconnect"]').addEventListener("click", async () => {
    const w = await loadWallet();
    await w.disconnect();
    state.address = null;
    location.hash = "#/";
  });

  // --- mint form ---
  const mh = app.querySelector("#m-handle");
  const avail = app.querySelector("#m-avail");
  const mmark = app.querySelector("#mint-mark");
  const mcap = app.querySelector("#mint-cap");
  const mstatus = app.querySelector("#m-status");
  const mgo = app.querySelector("#m-go");
  let timer;
  const checkHandle = () => {
    const h = mh.value.trim().toLowerCase();
    mh.value = h;
    mmark.innerHTML = markSvg(h || "dotpath");
    mcap.textContent = `@${h || "…"}`;
    clearTimeout(timer);
    if (!h || !HANDLE_RE.test(h)) { avail.textContent = "lowercase letters, numbers, dashes"; return; }
    timer = setTimeout(async () => {
      const free = await handleAvailable(h).catch(() => null);
      avail.textContent = free === null ? "indexer unreachable"
        : free ? `@${h} is unclaimed` : `@${h} is already walked`;
    }, 350);
  };
  mh.addEventListener("input", checkHandle);
  if (pending) checkHandle();

  mgo.addEventListener("click", async () => {
    const handle = mh.value.trim().toLowerCase();
    if (!HANDLE_RE.test(handle)) { mstatus.textContent = "pick a valid handle first"; mstatus.className = "status bad"; return; }
    if (!(await handleAvailable(handle).catch(() => false))) { mstatus.textContent = `@${handle} is taken`; mstatus.className = "status bad"; return; }
    mgo.disabled = true;
    mstatus.className = "status";
    try {
      const w = await loadWallet();
      await w.mintProfile({
        handle,
        name: app.querySelector("#m-name").value.trim(),
        bio: app.querySelector("#m-bio").value.trim(),
        links: textToLinks(app.querySelector("#m-links").value),
      }, (t) => (mstatus.textContent = t));
      mstatus.textContent = "minted — waiting for the indexer…";
      mstatus.className = "status ok";
      for (let i = 0; i < 15; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        if (await fetchProfile(handle).catch(() => null)) break;
      }
      location.hash = `#/${handle}`;
    } catch (e) {
      mstatus.textContent = String(e?.message || e).slice(0, 120);
      mstatus.className = "status bad";
      mgo.disabled = false;
    }
  });

  // --- owned paths ---
  const ownedBox = app.querySelector("#owned");
  try {
    const owned = await fetchOwned(state.address);
    ownedBox.innerHTML = owned.length
      ? owned.map(editPanel).join("")
      : `<div class="dir-empty">none yet — mint your first above.</div>`;
    ownedBox.querySelectorAll('[data-act="save"]').forEach((btn) =>
      btn.addEventListener("click", async () => {
        const panel = btn.closest(".panel");
        const status = panel.querySelector(".status");
        btn.disabled = true;
        status.className = "status";
        try {
          const w = await loadWallet();
          await w.updateProfile({
            tokenId: Number(panel.dataset.token),
            name: panel.querySelector('[data-f="name"]').value.trim(),
            bio: panel.querySelector('[data-f="bio"]').value.trim(),
            links: textToLinks(panel.querySelector('[data-f="links"]').value),
          }, (t) => (status.textContent = t));
          status.textContent = "saved on-chain ✓";
          status.className = "status ok";
        } catch (e) {
          status.textContent = String(e?.message || e).slice(0, 120);
          status.className = "status bad";
        }
        btn.disabled = false;
      }));
  } catch {
    ownedBox.innerHTML = `<div class="dir-empty">couldn't reach the indexer.</div>`;
  }
}

// ---------- router ----------

function render() {
  const h = location.hash.replace(/^#\/?/, "");
  window.scrollTo(0, 0);
  if (!h) return renderHome();
  if (h === "me") return renderMe();
  return renderProfile(decodeURIComponent(h).toLowerCase());
}

window.addEventListener("hashchange", render);
render();
tryResume().then(() => { if (state.address) render(); });
