// Film Pasaportu — uygulama kodu
(() => {
"use strict";

const CFG = window.FP_CONFIG || {};
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const today = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const hash = s => { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h); };
const fmtD = d => { if (!d) return ""; const [y, m, dd] = d.split("-"); return `${dd}.${m}.${y}`; };
const IMG = (p, w = "w342") => p ? `https://image.tmdb.org/t/p/${w}${p}` : "";

// ---------- ülkeler ----------
const regionName = (() => { try { const dn = new Intl.DisplayNames(["tr"], { type: "region" }); return k => { try { return dn.of(k) || k; } catch { return k; } }; } catch { return k => k; } })();
const SHORT = { US: "ABD", GB: "Birleşik Krallık", KR: "Güney Kore", SU: "Sovyetler Birliği", XC: "Çekoslovakya", YU: "Yugoslavya", DD: "Doğu Almanya", XG: "Doğu Almanya" };
const OLD_FLAG = { XC: "cz", YU: "rs", DD: "de", XG: "de" };
const SU_FLAG = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 40"><rect width="60" height="40" fill="#cc0000"/><path d="M13 4l1.2 3.6h3.8l-3.1 2.2 1.2 3.6-3.1-2.2-3.1 2.2 1.2-3.6-3.1-2.2h3.8z" fill="none" stroke="#ffd700" stroke-width=".8"/><path d="M8.5 17.5c1.6 4 6.2 5.6 10 3.6l1.4 1.4-1.3 1.3-1.2-1.1c-4.3 1.8-9.3-.3-10.9-4.6z M11.4 14.6l6.6 6.6-1 1-6.6-6.6z" fill="#ffd700"/></svg>');
const cname = k => SHORT[k] || (k ? regionName(k) : "?");
const flagImg = (k, cls = "") => /^[A-Z]{2}$/.test(k || "") ? `<img class="flagImg ${cls}" src="${k === "SU" ? SU_FLAG : "https://flagcdn.com/w80/" + (OLD_FLAG[k] || k).toLowerCase() + ".png"}" alt="${esc(cname(k))} bayrağı" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'flagTxt',textContent:'${k}'}))">` : "🎬";
const flag = k => /^[A-Z]{2}$/.test(k || "") ? String.fromCodePoint(...[...k].map(ch => 127397 + ch.charCodeAt(0))) : "🎬";
const CONT = {};
[["Asya", "KR JP CN HK TW IN IR TH ID PH IL LB GE KZ TR SA PS SY AF PK VN MY SG KH BD NP IQ JO AE QA AM AZ MN"],
 ["Avrupa", "GB FR DE IT ES PT IE NL BE LU DK SE NO FI IS PL CZ SK HU RO BG GR RU UA RS HR SI BA MK AL AT CH EE LV LT BY MD CY MT"],
 ["Amerika", "US CA MX BR AR CL CO CU PE VE UY BO EC PY GT CR PA DO PR JM"],
 ["Afrika", "EG MA TN DZ NG ZA SN KE ET GH CI CM ML BF TD SD LY"],
 ["Okyanusya", "AU NZ FJ PG"]].forEach(([c, s]) => s.split(" ").forEach(k => CONT[k] = c));
const FILM_COUNTRIES = "KR JP FR IT ES DE IR IN MX BR AR DK SE NO PL RO GR CN HK TW TH GB IE BE NL CZ HU RU GE EG MA ZA NZ AU CL CO IS FI AT IL LB SN NG CA TR".split(" ");

const INK = ["#1f47c8", "#b3123b", "#0b7a55", "#7a2fb8", "#c25a00", "#0a6f8f", "#a1143f", "#2e5c1a"];
const PC = ["#3b1d4a", "#12324a", "#4a1820", "#1d3b2a", "#47331a", "#2a2a46", "#40122f", "#163d3f"];

// ---------- ayar kontrolü ----------
const configured = CFG.TMDB_KEY && !/BURAYA/.test(CFG.TMDB_KEY + CFG.SUPABASE_URL + CFG.SUPABASE_ANON_KEY);
if (!configured || !window.supabase) { $("setup").hidden = false; if (!window.supabase) $("setup").querySelector("p").textContent = "Supabase kütüphanesi yüklenemedi. İnternet bağlantını kontrol et."; return; }

const sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY);

// ---------- TMDB ----------
async function tmdb(path, params = {}) {
  const u = new URL("https://api.themoviedb.org/3" + path);
  u.searchParams.set("api_key", CFG.TMDB_KEY);
  u.searchParams.set("language", "tr-TR");
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  const r = await fetch(u);
  if (!r.ok) throw new Error("TMDB " + r.status);
  return r.json();
}
async function details(id) {
  const d = await tmdb("/movie/" + id, { append_to_response: "credits" });
  let plot = d.overview;
  if (!plot) { try { plot = (await tmdb("/movie/" + id, { language: "en-US" })).overview; } catch {} }
  const country = (d.origin_country && d.origin_country[0]) || (d.production_countries && d.production_countries[0]?.iso_3166_1) || "";
  return {
    tmdb_id: d.id,
    title: d.title || d.original_title,
    original: d.original_title,
    year: d.release_date ? +d.release_date.slice(0, 4) : null,
    country,
    genres: (d.genres || []).map(g => g.name),
    director: (d.credits?.crew || []).filter(c => c.job === "Director").map(c => c.name).slice(0, 2).join(", "),
    runtime: d.runtime || null,
    plot: plot || "",
    poster: d.poster_path || null
  };
}

// ---------- durum ----------
let films = [], wl = [], rating = 0, draft = null, editId = null, lastNew = null;

// ---------- giriş ----------
let owner = false;
function setOwner(v) {
  owner = v; document.body.classList.toggle("owner", v);
  $("ekle").hidden = !v; $("bu-aksam").hidden = !v; $("kim").hidden = !v; if (!v) { kimSel = []; kimEditing = false; }
  $("authBtn").textContent = v ? "Çıkış yap" : "🔑 Giriş";
  $("heroSub").textContent = v ? "Filmin adını yaz, gerisi kendiliğinden gelsin. Her yabancı film, ülkesinin damgasıyla duvarına asılır." : "İzlediğim filmler, ülke ülke damgalanmış bir pasaportta. Göz at, ara, ilham al.";
}
async function boot() {
  const { data } = await sb.auth.getSession();
  setOwner(!!data.session);
  await loadAll();
}
$("authBtn").addEventListener("click", async () => {
  if (owner) { await sb.auth.signOut(); wl = []; setOwner(false); await loadAll(); return; }
  $("login").hidden = false; $("lEmail").focus();
});
$("loginClose").addEventListener("click", () => { $("login").hidden = true; });
$("login").addEventListener("click", e => { if (e.target.id === "login") $("login").hidden = true; });
$("loginForm").addEventListener("submit", async e => {
  e.preventDefault();
  $("lErr").textContent = "Kontrol ediliyor…";
  const { error } = await sb.auth.signInWithPassword({ email: $("lEmail").value.trim(), password: $("lPass").value });
  if (error) { $("lErr").textContent = "Giriş olmadı: e-posta veya şifre yanlış."; return; }
  $("lPass").value = ""; $("lErr").textContent = ""; $("login").hidden = true; setOwner(true); await loadAll();
});

async function loadAll() {
  $("foot").textContent = "Yükleniyor…";
  const a = await sb.from("films").select(owner ? "*" : "id,tmdb_id,title,original,year,country,genres,director,runtime,plot,poster,created_at").order("created_at", { ascending: false });
  if (a.error) { $("foot").textContent = "Veriler yüklenemedi: " + a.error.message; return; }
  films = a.data || [];
  if (owner) { const b = await sb.from("watchlist").select("*").order("created_at", { ascending: true }); wl = b.data || []; }
  $("foot").textContent = owner ? "Düzenleme modundasın. Değişiklikler anında kaydedilir." : "";
  loadRecs();
  render(); renderWl();
}

// ---------- arama ----------
let searchTimer = null;
$("sForm").addEventListener("submit", e => { e.preventDefault(); doSearch(); });
$("sInput").addEventListener("input", () => { clearTimeout(searchTimer); if ($("sInput").value.trim().length >= 3) searchTimer = setTimeout(doSearch, 450); });
let searchSeq = 0;
async function doSearch() {
  const q = $("sInput").value.trim(); if (!q) return;
  const seq = ++searchSeq;
  $("pickBox").hidden = true; $("status").textContent = "Aranıyor…";
  try {
    const r = await tmdb("/search/movie", { query: q, include_adult: "false" });
    if (seq !== searchSeq) return;
    const L = (r.results || []).slice(0, 12);
    if (!L.length) { $("status").textContent = "Bulamadım. Farklı yazmayı dene (orijinal adıyla da olur)."; $("results").innerHTML = ""; return; }
    $("status").textContent = "Hangisi? Afişe tıkla.";
    $("results").innerHTML = L.map(m => `<button type="button" class="res" data-id="${m.id}">
      <div class="pp">${m.poster_path ? `<img src="${IMG(m.poster_path, "w185")}" alt="" loading="lazy">` : `<div class="noimg">Afiş yok</div>`}</div>
      <b>${esc(m.title)}</b><small>${esc((m.release_date || "").slice(0, 4))}${m.original_title && m.original_title !== m.title ? " · " + esc(m.original_title) : ""}</small></button>`).join("");
  } catch (err) { $("status").textContent = "TMDB'ye ulaşılamadı. API anahtarını kontrol et."; }
}
$("results").addEventListener("click", async e => {
  const b = e.target.closest(".res"); if (!b) return;
  $("status").textContent = "Bilgiler geliyor…";
  try { const m = await details(+b.dataset.id); editId = null; openPick(m); }
  catch { $("status").textContent = "Film bilgileri alınamadı, tekrar dene."; }
});

// ---------- toplu ekleme ----------
$("bulkBtn")?.addEventListener("click", () => { $("bulkBox").hidden = !$("bulkBox").hidden; if (!$("bulkBox").hidden) $("bulkText").focus(); });
$("bulkGo")?.addEventListener("click", async () => {
  const lines = $("bulkText").value.split(/\n+/).map(s => s.trim()).filter(Boolean);
  if (!lines.length) return;
  $("bulkGo").disabled = true;
  const log = $("bulkLog"); log.innerHTML = "";
  let ok = 0, skip = 0, fail = 0;
  const have = new Set(films.map(f => f.tmdb_id).filter(Boolean));
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    $("bulkInfo").textContent = `${i + 1} / ${lines.length} işleniyor…`;
    const li = document.createElement("li"); log.prepend(li);
    const label = line.replace(/^\[([^\]]+)\].*$/, "$1").replace(/\(?https?:\/\/\S+\)?/g, "").trim();
    li.textContent = "⏳ " + (label || line);
    try {
      let id = null;
      const tt = (line.match(/tt\d{7,}/) || [])[0];
      if (tt) { const r = await tmdb("/find/" + tt, { external_source: "imdb_id" }); id = r.movie_results?.[0]?.id || null; }
      if (!id && label) { const r = await tmdb("/search/movie", { query: label, include_adult: "false" }); id = r.results?.[0]?.id || null; }
      if (!id) { li.textContent = "✗ Bulunamadı: " + (label || line); li.className = "bad"; fail++; continue; }
      if (have.has(id)) { li.textContent = "↺ Zaten duvarda: " + (label || line); li.className = "skip"; skip++; continue; }
      const m = await details(id);
      const row = { tmdb_id: m.tmdb_id, title: m.title, original: m.original || null, year: m.year || null, country: m.country || null, genres: m.genres || [], director: m.director || null, runtime: m.runtime || null, plot: m.plot || null, poster: m.poster || null, rating: 0, watched: null, note: null };
      const res = await sb.from("films").insert(row).select().single();
      if (res.error) throw res.error;
      films.push(res.data); have.add(id); ok++;
      li.textContent = `✓ ${flag(m.country)} ${m.title}${m.year ? " (" + m.year + ")" : ""}`; li.className = "good";
    } catch (err) { li.textContent = "✗ Eklenemedi: " + (label || line); li.className = "bad"; fail++; }
  }
  $("bulkInfo").textContent = `${ok} film eklendi${skip ? `, ${skip} zaten vardı` : ""}${fail ? `, ${fail} bulunamadı` : ""}. Puanları duvardaki yıldızlardan verebilirsin.`;
  $("bulkGo").disabled = false;
  if (ok) { $("bulkText").value = ""; render(); }
});

// ---------- seçim / düzenleme paneli ----------
function drawStars() { $("stars").innerHTML = [1, 2, 3, 4, 5].map(n => `<button type="button" role="radio" aria-checked="${n === rating}" aria-label="${n} yıldız" data-n="${n}" class="${n <= rating ? "on" : ""}">★</button>`).join(""); }
$("stars").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; const n = +b.dataset.n; rating = rating === n ? 0 : n; drawStars(); });

function openPick(m, existing) {
  draft = m;
  rating = existing?.rating || 0; drawStars();
  $("fNote").value = existing?.note || "";
  $("pPost").innerHTML = m.poster ? `<img src="${IMG(m.poster, "w500")}" alt="${esc(m.title)} afişi">` : "";
  $("pTitle").textContent = m.title;
  $("pSub").textContent = [m.original && m.original !== m.title ? m.original : "", m.year, m.director ? "Yön: " + m.director : "", m.runtime ? m.runtime + " dk" : ""].filter(Boolean).join(" · ");
  $("pChips").innerHTML = (m.country ? `<span class="chip">${flagImg(m.country, "chipFlag")} ${esc(cname(m.country))}</span>` : "") + (m.genres || []).map(g => `<span class="chip">${esc(g)}</span>`).join("");
  $("pPlot").textContent = m.plot || "";
  $("save").textContent = existing ? "Kaydet" : "Damgayı bas";
  $("results").innerHTML = ""; $("status").textContent = existing ? "Düzenliyorsun:" : "";
  $("pickBox").hidden = false;
  $("ekle").scrollIntoView({ behavior: "smooth", block: "start" });
}
function closePick() { draft = null; editId = null; $("pickBox").hidden = true; $("sInput").value = ""; }
$("cancel").addEventListener("click", () => { closePick(); $("status").textContent = ""; });

$("save").addEventListener("click", async () => {
  if (!draft) return;
  const row = {
    tmdb_id: draft.tmdb_id || null, title: draft.title, original: draft.original || null, year: draft.year || null,
    country: draft.country || null, genres: draft.genres || [], director: draft.director || null, runtime: draft.runtime || null,
    plot: draft.plot || null, poster: draft.poster || null,
    rating, watched: (editId && films.find(x => x.id === editId)?.watched) || null, note: $("fNote").value.trim() || null
  };
  const before = B.filter(b => b[3]()).length;
  $("save").disabled = true;
  try {
    let res;
    if (editId) res = await sb.from("films").update(row).eq("id", editId).select().single();
    else res = await sb.from("films").insert(row).select().single();
    if (res.error) throw res.error;
    const f = res.data;
    const i = films.findIndex(x => x.id === f.id);
    if (i >= 0) films[i] = f; else { films.push(f); lastNew = f.id; }
    // izlenecekler listesindeyse düşür
    const w = wl.find(x => (x.tmdb_id && x.tmdb_id === f.tmdb_id) || x.title.toLocaleLowerCase("tr") === f.title.toLocaleLowerCase("tr"));
    if (w && !editId) delWl(w.id);
    const wasEdit = !!editId;
    closePick(); render();
    const e = B.filter(b => b[3]());
    $("status").textContent = e.length > before ? `${flag(f.country)} Damga basıldı, yeni rozet: ${e[e.length - 1][1]} 🏅` : wasEdit ? "Güncellendi ✓" : `${flag(f.country)} ${cname(f.country)} damgası basıldı!`;
    $("pasaport").scrollIntoView({ behavior: "smooth" });
  } catch (err) { $("status").textContent = "Kaydedilemedi: " + (err.message || "bilinmeyen hata"); }
  finally { $("save").disabled = false; }
});

// ---------- fragman penceresi ----------
const vidCache = {};
async function trailerKey(id) {
  if (id in vidCache) return vidCache[id];
  const pick = L => { const y = (L || []).filter(v => v.site === "YouTube"); return (y.find(v => v.type === "Trailer" && v.official) || y.find(v => v.type === "Trailer") || y.find(v => v.type === "Teaser") || y[0])?.key || null; };
  let k = null;
  try { k = pick((await tmdb("/movie/" + id + "/videos")).results); } catch {}
  if (!k) try { k = pick((await tmdb("/movie/" + id + "/videos", { language: "en-US" })).results); } catch {}
  return (vidCache[id] = k);
}
async function openTrailer(m) {
  if (!m) return;
  $("tmTitle").innerHTML = esc(m.title) + (m.year ? ` <small>(${esc(m.year)})</small>` : "");
  $("tmMeta").innerHTML = [
    m.country ? flagImg(m.country, "chipFlag") + " " + esc(cname(m.country)) : "",
    m.director ? "🎬 " + esc(m.director) : "",
    m.runtime ? "⏱ " + Math.floor(m.runtime / 60) + " sa " + (m.runtime % 60) + " dk" : "",
    (m.genres || []).length ? "🎭 " + esc(m.genres.join(", ")) : ""
  ].filter(Boolean).map(x => `<span>${x}</span>`).join("");
  $("tmPlot").textContent = m.plot || "Bu film için konu özeti bulunamadı.";
  const v = $("tmVid");
  v.style.backgroundImage = m.poster ? `url(${IMG(m.poster, "w780")})` : "";
  v.innerHTML = `<span class="tmNo">Fragman yükleniyor…</span>`;
  $("tModal").hidden = false; document.body.style.overflow = "hidden";
  const k = m.tmdb_id ? await trailerKey(m.tmdb_id) : null;
  if ($("tModal").hidden) return;
  v.innerHTML = k ? `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(k)}?autoplay=1&rel=0&hl=tr" title="${esc(m.title)} fragmanı" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>` : `<span class="tmNo">Bu filmin fragmanı bulunamadı 😕</span>`;
}
function closeTrailer() { $("tModal").hidden = true; $("tmVid").innerHTML = ""; document.body.style.overflow = ""; }
$("tmClose").addEventListener("click", closeTrailer);
$("tModal").addEventListener("click", e => { if (e.target.id === "tModal") closeTrailer(); });
document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("tModal").hidden) closeTrailer(); });

// ---------- duvar ----------
$("wall").addEventListener("click", async e => {
  if (!e.target.closest("button") && e.target.closest(".post, h3")) { const card = e.target.closest(".film"); if (card) openTrailer(films.find(x => x.id === card.dataset.id)); return; }
  if (!owner) return;
  const rb = e.target.closest("button[data-r]");
  if (rb) {
    const fid = rb.closest(".film").dataset.id, fr = films.find(x => x.id === fid); if (!fr) return;
    const n = +rb.dataset.r, nr = fr.rating === n ? 0 : n;
    const { error } = await sb.from("films").update({ rating: nr }).eq("id", fid);
    if (error) return;
    fr.rating = nr;
    const st = rb.parentElement;
    st.querySelectorAll("button").forEach(x => x.classList.toggle("on", +x.dataset.r <= nr));
    st.querySelector(".rateHint")?.remove();
    renderTop(); renderTaste();
    return;
  }
  const b = e.target.closest("button[data-a]"); if (!b) return;
  const id = b.closest(".film").dataset.id; const f = films.find(x => x.id === id); if (!f) return;
  if (b.dataset.a === "del") {
    if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Emin misin?"; setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = "Sil"; } }, 3000); return; }
    const { error } = await sb.from("films").delete().eq("id", id);
    if (error) { alert("Silinemedi: " + error.message); return; }
    films = films.filter(x => x.id !== id); render();
  }
  if (b.dataset.a === "edit") { editId = id; openPick(f, f); }
});
["q", "fltC", "fltG", "sort"].forEach(i => $(i).addEventListener("input", renderWall));

// karışık sıra: her açılışta farklı, aynı seri/yönetmen yan yana gelmesin
const MIX_SEED = String(Math.random());
const seriesKey = f => (String(f.title || "").toLocaleLowerCase("tr").match(/[\p{L}\p{N}]+/u) || [""])[0];
function mixOrder(L) {
  const pool = [...L].sort((a, b) => hash(a.id + MIX_SEED) - hash(b.id + MIX_SEED)), out = [];
  const clash = (a, b) => !!a && !!b && (seriesKey(a) === seriesKey(b) || (!!a.director && a.director === b.director));
  while (pool.length) {
    const last = out[out.length - 1], prev = out[out.length - 2];
    let i = pool.findIndex(f => !clash(last, f) && !clash(prev, f));
    if (i < 0) i = pool.findIndex(f => !clash(last, f));
    if (i < 0) i = 0;
    out.push(pool.splice(i, 1)[0]);
  }
  return out;
}
function renderWall() {
  const q = $("q").value.trim().toLocaleLowerCase("tr"), fc = $("fltC").value, fg = $("fltG").value, s = $("sort").value;
  let L = films.filter(f => (!fc || f.country === fc) && (!fg || (f.genres || []).includes(fg)) && (!q || [f.title, f.original, f.director, f.note].join(" ").toLocaleLowerCase("tr").includes(q)));
  const by = {
    date: (a, b) => (b.created_at || "").localeCompare(a.created_at || ""),
    rate: (a, b) => (b.rating || 0) - (a.rating || 0),
    country: (a, b) => cname(a.country).localeCompare(cname(b.country), "tr"),
    year: (a, b) => (a.year || 9999) - (b.year || 9999)
  };
  if (s === "mix") L = mixOrder(L); else L.sort(by[s]);
  if (!films.length) { $("wall").innerHTML = `<div class="empty"><b>Duvarın bomboş</b>Yukarıya ilk filminin adını yaz, ilk afiş asılsın.</div>`; return; }
  if (!L.length) { $("wall").innerHTML = `<div class="empty">Bu aramaya uyan film yok.</div>`; return; }
  $("wall").innerHTML = L.map(f => {
    const h = hash(f.id), k = f.country, rot = -4 - (h % 10), r = [10, 30, 3, 18][h % 4];
    const poster = f.poster ? `<img src="${IMG(f.poster)}" alt="${esc(f.title)} afişi" loading="lazy">` : `<div class="fake"><b>${esc(f.title)}</b><small>${esc(f.year || "")}</small></div>`;
    return `<article class="film${f.id === lastNew ? " new" : ""}" data-id="${esc(f.id)}">
      <div class="postWrap"><div class="post" style="--pc:${PC[h % PC.length]}">${poster}</div>
      <div class="stamp" style="--c:${INK[hash(k) % INK.length]};--rot:${rot}deg;--r:${r}px"><span>${flagImg(k, "stampFlag")}</span>${esc(cname(k))}</div></div>
      <h3>${esc(f.title)}</h3>
      <div class="meta">${esc([f.year, (f.genres || []).slice(0, 2).join(", ")].filter(Boolean).join(" · "))}</div>
      ${owner ? "" : "<!--"}<div class="st" role="radiogroup" aria-label="Puan: ${f.rating || 0} yıldız">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-r="${n}" class="${n <= (f.rating || 0) ? "on" : ""}" aria-label="${n} yıldız">★</button>`).join("")}${f.rating ? "" : `<small class="rateHint">puanla</small>`}</div>${owner ? "" : "-->"}
      ${owner && f.note ? `<p class="note">“${esc(f.note)}”</p>` : ""}
      <div class="act"><button data-a="edit">Düzenle</button><button data-a="del">Sil</button></div></article>`;
  }).join("");
  lastNew = null;
  observeReveal();
}

// ---------- unvan & rozetler ----------
const LV = [[0, "Yolcu Adayı"], [1, "Turist"], [5, "Sırt Çantalı Sinefil"], [10, "Altyazı Avcısı"], [20, "Dünya Gezgini"], [35, "Festival Müdavimi"], [50, "Cannes Jürisi"], [100, "Sinema Büyükelçisi"]];
const countries = () => [...new Set(films.map(f => f.country).filter(Boolean))];
const conts = () => [...new Set(films.map(f => CONT[f.country]).filter(Boolean))];
const cnt = k => films.filter(f => f.country === k).length;
const gHas = (f, re) => (f.genres || []).some(g => re.test(g));
const mins = () => films.reduce((a, f) => a + (f.runtime || 0), 0);
const inWeek = () => { const ds = films.map(f => new Date(f.watched + "T12:00").getTime()).filter(Boolean).sort((a, b) => a - b); for (let i = 0; i + 2 < ds.length; i++) if (ds[i + 2] - ds[i] <= 6 * 864e5) return true; return false; };
const B = [
  ["1", "İlk Damga", "İlk filmini ekle", () => films.length >= 1],
  ["5", "Pasaport Isınıyor", "5 ülkeden film", () => countries().length >= 5],
  ["10", "Diplomat", "10 ülkeden film", () => countries().length >= 10],
  ["KR", "Kore Dalgası", "3 Güney Kore filmi", () => cnt("KR") >= 3],
  ["JP", "Samuray Yolu", "3 Japon filmi", () => cnt("JP") >= 3],
  ["FR", "Yeni Dalga", "3 Fransız filmi", () => cnt("FR") >= 3],
  ["4K", "Kıta Gezgini", "4 farklı kıtadan film", () => conts().length >= 4],
  ["80", "Eski Toprak", "1980 öncesi bir film", () => films.some(f => f.year && f.year < 1980)],
  ["KO", "Gece Uykusuz", "3 korku filmi", () => films.filter(f => gHas(f, /korku/i)).length >= 3],
  ["GZ", "Dedektif", "3 gizem veya suç filmi", () => films.filter(f => gHas(f, /gizem|suç/i)).length >= 3],
  ["AN", "Çizgi Ruhlu", "2 animasyon", () => films.filter(f => gHas(f, /animasyon/i)).length >= 2],
  ["50s", "Popcorn Kralı", "Toplam 50 saat film", () => mins() >= 3000],
  ["★5", "Başyapıt Avcısı", "3 filme 5 yıldız ver", () => films.filter(f => f.rating === 5).length >= 3],
  ["★1", "Acımasız Eleştirmen", "Bir filme 1 yıldız ver", () => films.some(f => f.rating === 1)],
  ["25", "Çeyrek Asır", "25 film izle", () => films.length >= 25]
];
let flagKey = "";
$("flags").addEventListener("click", e => {
  const b = e.target.closest(".flagBtn"); if (!b) return;
  $("fltC").value = b.dataset.c; renderWall();
  $("pasaport").scrollIntoView({ behavior: "smooth" });
});
function renderTop() {
  const n = films.length, cs = countries();
  countTo($("sFilm"), n); countTo($("sCountry"), cs.length); countTo($("sHours"), Math.round(mins() / 60));
  const rs = films.filter(f => f.rating);
  if (owner) { $("sAvg").textContent = rs.length ? (rs.reduce((a, f) => a + f.rating, 0) / rs.length).toFixed(1) : "–"; $("sAvgLbl").textContent = "ortalama puan"; }
  else { countTo($("sAvg"), new Set(films.flatMap(f => f.genres || [])).size); $("sAvgLbl").textContent = "farklı tür"; }
  const fk = cs.map(k => k + cnt(k)).join();
  if (fk !== flagKey) {
    flagKey = fk;
    $("flags").innerHTML = cs.slice().sort((x, y) => cnt(y) - cnt(x)).map((k, i) => `<button type="button" class="flagBtn" data-c="${esc(k)}" style="--i:${i}" title="${esc(cname(k))} · ${cnt(k)} film" aria-label="${esc(cname(k))}, ${cnt(k)} film">${flagImg(k)}<span class="fc">${cnt(k)}</span></button>`).join("");
  }
  let i = 0; while (i + 1 < LV.length && n >= LV[i + 1][0]) i++;
  $("lvlName").textContent = LV[i][1];
  if (i + 1 < LV.length) { const a = LV[i][0], b = LV[i + 1][0]; $("lvlBar").style.width = ((n - a) / (b - a) * 100) + "%"; $("lvlNext").textContent = `“${LV[i + 1][1]}” unvanına ${b - n} film kaldı`; }
  else { $("lvlBar").style.width = "100%"; $("lvlNext").textContent = "Zirvedesin. Sinema seninle gurur duyuyor."; }
  const fc = $("fltC").value, fg = $("fltG").value;
  $("fltC").innerHTML = '<option value="">Tüm ülkeler</option>' + cs.slice().sort((a, b) => cname(a).localeCompare(cname(b), "tr")).map(k => `<option value="${esc(k)}">${flag(k)} ${esc(cname(k))} (${cnt(k)})</option>`).join("");
  const G = [...new Set(films.flatMap(f => f.genres || []))].sort((a, b) => a.localeCompare(b, "tr"));
  $("fltG").innerHTML = '<option value="">Tüm türler</option>' + G.map(g => `<option value="${esc(g)}">${esc(g)}</option>`).join("");
  if (cs.includes(fc)) $("fltC").value = fc; if (G.includes(fg)) $("fltG").value = fg;
  $("pageInfo").textContent = n ? `${n} afiş, ${cs.length} ülke. Sıradaki durak neresi?` : "Damgalı afişler burada birikecek.";
  const BB = owner ? B : B.filter(b => !b[0].startsWith("★"));
  const e = BB.filter(b => b[3]()); $("badgeInfo").textContent = `${BB.length} rozetten ${e.length} tanesi ${owner ? "senin" : "kazanıldı"}.`;
  const earnedNow = new Set(e.map(b => b[1]));
  $("bgrid").innerHTML = BB.map(b => `<div class="badge${earnedNow.has(b[1]) ? " on" : ""}${earnedNow.has(b[1]) && prevEarned && !prevEarned.has(b[1]) ? " pop" : ""}"><div class="ic">${esc(b[0])}</div><b>${esc(b[1])}</b><small>${esc(b[2])}</small></div>`).join("");
  $("trophyN").textContent = `${e.length}/${BB.length}`;
  $("trophyBtn").querySelector("small").textContent = owner ? "rozet kazandın" : "rozet kazanıldı";
  if (prevEarned && [...earnedNow].some(x => !prevEarned.has(x))) { const t = $("trophyBtn"); t.classList.remove("won"); void t.offsetWidth; t.classList.add("won"); }
  prevEarned = earnedNow;
}
const openBadges = () => { $("rozetler").hidden = false; document.body.style.overflow = "hidden"; };
const closeBadges = () => { $("rozetler").hidden = true; document.body.style.overflow = ""; };
$("trophyBtn").addEventListener("click", openBadges);
$("bmClose").addEventListener("click", closeBadges);
$("rozetler").addEventListener("click", e => { if (e.target.id === "rozetler") closeBadges(); });
document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("rozetler").hidden) closeBadges(); });
function render() { renderTop(); renderTaste(); renderKim(); renderWall(); renderRecs(); observeReveal(); }

// ---------- sen nasıl birisin (sadece sahip) ----------
const HERO_RE = /örümcek|x-men|logan|wolverine|deadpool|yenilmezler|avengers|kara şövalye|batman|süpermen|superman|demir adam|iron man|kaptan amerika|thor|galaksinin koruyucuları|hulk|kara panter|doktor strange|karınca adam|venom|adalet birliği|wonder woman|aquaman|joker/i;
const KIM = [
  { id: "romantik", t: "Sen bir Duygusal Romantiksin", a: "İçinde bir de duygusal romantik saklı.", d: "Sana iyi bir hikâye yetmez, kalbine dokunması lazım. Film bitince jenerikte biraz daha oturur, bir süre o filmle yaşarsın. Gözlerin dolduysa film işini yapmıştır.", s: x => x.g(/romantik/) * 2 + x.g(/dram/) },
  { id: "adrenalin", t: "Sen bir Adrenalin Bağımlısısın", a: "Biraz da adrenalin bağımlılarına yakınsın.", d: "Kovalamaca, patlama, son saniyede kurtuluş... Yavaş başlayan filmlere sabrın yok, ilk 10 dakikada bir şeyler patlamalı. Koltukta otururken bile nabzın yükselir.", s: x => x.g(/aksiyon/) * 1.5 + x.g(/gerilim/) },
  { id: "kahraman", t: "Sen bir Kahraman Ruhlusun", a: "İçinde pelerinli bir kahraman da yaşıyor.", d: "Pelerin takmasan da içinde bir süper kahraman var. İyinin kazanmasını, haksızlığa birinin dur demesini seversin. Jenerik sonu sahnesini görmeden kalkmazsın.", s: x => x.hero * 2.5 },
  { id: "hayalperest", t: "Sen bir Hayalperestsin", a: "Biraz da hayalperestlere yakınsın.", d: "Gerçek dünya sana biraz dar geliyor. Büyülü okullar, konuşan hayvanlar, başka evrenler... Çocukluğunu hiç bırakmamışsın, iyi ki de bırakmamışsın.", s: x => x.g(/fantastik/) * 1.5 + x.g(/animasyon|aile/) * 1.5 },
  { id: "dusunur", t: "Sen bir Derin Düşünürsün", a: "Biraz da derin düşünürlere yakınsın.", d: "Film bittiğinde senin için asıl film başlar. \"Sonunda ne oldu şimdi?\" diye düşünür, teorileri okursun. Zaman, uzay, insan zihni... Kafanı yoran filmler sana iyi gelir.", s: x => x.g(/bilim/) * 1.5 + x.g(/gizem/) },
  { id: "dedektif", t: "Sen bir Dedektif Kafalısın", a: "İçinde bir de dedektif saklı.", d: "Katili filmin yarısında tahmin etmeye çalışırsın, çoğu zaman da tutturursun. Suç, sır, ters köşe... Ne kadar karanlıksa o kadar iyi.", s: x => x.g(/suç/) * 1.5 + x.g(/gizem|gerilim/) * 0.7 },
  { id: "komedi", t: "Sen bir Neşe Kaynağısın", a: "Gülmeyi de hiç ihmal etmiyorsun.", d: "Sinema senin için keyif demek. Gülmeden geçen bir akşamı boşa saymışsındır. Sevdiğin filmlerin repliklerini arkadaş ortamında hâlâ kullanıyorsun, itiraf et.", s: x => x.g(/komedi/) * 2 },
  { id: "cesur", t: "Sen bir Cesur Yüreksin", a: "Biraz da cesur yüreklere yakınsın.", d: "Tarihin büyük anları, cephede geçen hikâyeler, fedakârlık ve kardeşlik... Kahramanlığın pelerinli olanını değil, gerçeğini seversin.", s: x => x.g(/savaş|tarih/) * 2 },
  { id: "gece", t: "Sen bir Gece Kuşusun", a: "Karanlık filmlere de bayağı meraklısın.", d: "Işıkları kapatıp korku filmi açmak senin için rahatlama yöntemi. Herkes gözünü kapattığında sen ekrana daha çok yaklaşırsın.", s: x => x.g(/korku/) * 2.5 },
  { id: "macera", t: "Sen bir Maceraperestsin", a: "Biraz da maceraperestlere yakınsın.", d: "Haritası olmayan yerlere gitmek, yola çıkmak, bilinmeyeni keşfetmek... İzlediğin her film senin için ayrı bir yolculuk.", s: x => x.g(/macera/) * 1.3 },
  { id: "nostalji", t: "Sen bir Nostaljik Ruhsun", a: "İçinde bir de nostaljik ruh var.", d: "Eski filmlerin tadını hiçbir şey vermiyor sana. \"Eskiden film böyle çekilirdi\" cümlesi senin ağzından çıkmış olabilir.", s: x => x.old * 1.4 + (x.avgY && x.avgY < 2000 ? (2000 - x.avgY) / 5 : 0) },
  { id: "yerli", t: "Sen bir Memleket Sevdalısısın", a: "Yerli filmlerin de sende yeri ayrı.", d: "Dünyayı gezsen de kalbin burada. Tanıdık sokaklar, kendi dilinde espriler, Yeşilçam tadı... Yerli filmler sende başka bir yere dokunuyor.", s: x => x.tr * 1.6 },
  { id: "gezgin", t: "Sen bir Dünya Vatandaşısın", a: "Biraz da dünya vatandaşlarına yakınsın.", d: "Altyazı seni korkutmaz. Kore'den Fransa'ya, İran'dan İspanya'ya, iyi film nerede çekildiyse oraya gidersin.", s: x => x.nc > 3 ? (x.nc - 3) * 1.8 : 0 }
];
let kimSel = [], kimEditing = false;
function kimAnalyze(F) {
  const g = re => F.filter(f => (f.genres || []).some(x => re.test(String(x).toLocaleLowerCase("tr")))).length;
  const ys = F.map(f => f.year).filter(Boolean);
  const x = { g, hero: F.filter(f => HERO_RE.test((f.title || "") + " " + (f.original || ""))).length, tr: F.filter(f => f.country === "TR").length,
    nc: new Set(F.map(f => f.country).filter(Boolean)).size, old: F.filter(f => f.year && f.year < 1990).length, avgY: ys.length ? Math.round(ys.reduce((a, b) => a + b, 0) / ys.length) : 0 };
  const sc = KIM.map(k => ({ k, v: k.s(x) })).sort((a, b) => b.v - a.v);
  const gc = {}; F.forEach(f => (f.genres || []).forEach(n => gc[n] = (gc[n] || 0) + 1));
  const topG = Object.entries(gc).sort((a, b) => b[1] - a[1])[0];
  const rts = F.map(f => f.runtime).filter(Boolean), avgR = rts.length ? Math.round(rts.reduce((a, b) => a + b, 0) / rts.length) : 0;
  return { x, main: sc[0].k, also: sc[1].v > 0 && sc[1].v >= sc[0].v * 0.7 ? sc[1].k : null, topG, avgR };
}
function renderKim() {
  if (!owner) return;
  const favs = films.filter(f => f.favorite);
  const showOut = favs.length >= 10 && !kimEditing;
  $("kimPick").hidden = showOut; $("kimOut").hidden = !showOut;
  if (showOut) {
    const r = kimAnalyze(favs.slice(0, 10));
    $("kimTitle").textContent = r.main.t;
    $("kimAlso").textContent = r.also ? r.also.a : ""; $("kimAlso").hidden = !r.also;
    $("kimDesc").textContent = r.main.d;
    const fact = (ic, s, b) => `<div class="tFact"><span class="tIc">${ic}</span><div><small>${s}</small><b>${b}</b></div></div>`;
    $("kimFacts").innerHTML = [
      r.topG ? fact("🎭", "En sevdiğin tür", `${esc(r.topG[0])} <small style="display:inline">(10 filmde ${r.topG[1]})</small>`) : "",
      r.x.avgY ? fact("📅", "Ortalama yıl", r.x.avgY) : "",
      r.avgR ? fact("⏱", "Ortalama süre", `${Math.floor(r.avgR / 60)} sa ${r.avgR % 60} dk`) : "",
      fact("🌍", "Farklı ülke", r.x.nc)
    ].join("");
    $("kimPosters").innerHTML = favs.slice(0, 10).map((f, i) => `<button type="button" class="kimP" data-id="${esc(f.id)}" style="--d:${i * 60}ms" title="${esc(f.title)}">${f.poster ? `<img src="${IMG(f.poster, "w185")}" alt="${esc(f.title)}" loading="lazy">` : `<span>${esc(f.title)}</span>`}</button>`).join("");
    return;
  }
  $("kimCnt").textContent = `${kimSel.length}/10`;
  $("kimGo").disabled = kimSel.length !== 10;
  $("kimSel").innerHTML = kimSel.length ? kimSel.map(id => { const f = films.find(x => x.id === id); if (!f) return ""; return `<button type="button" class="kimChip" data-id="${esc(id)}" title="Çıkar">${f.poster ? `<img src="${IMG(f.poster, "w92")}" alt="">` : ""}<span>${esc(f.title)}</span><b>✕</b></button>`; }).join("") : `<p class="mut">Henüz film seçmedin. Yukarıdan ara ve ekle.</p>`;
  kimSearch();
}
function kimSearch() {
  const q = $("kimQ").value.trim().toLocaleLowerCase("tr");
  if (!q) { $("kimRes").innerHTML = ""; return; }
  const L = films.filter(f => !kimSel.includes(f.id) && [f.title, f.original].join(" ").toLocaleLowerCase("tr").includes(q)).slice(0, 8);
  $("kimRes").innerHTML = L.length ? L.map(f => `<button type="button" class="kimR" data-id="${esc(f.id)}">${f.poster ? `<img src="${IMG(f.poster, "w92")}" alt="">` : ""}<span>${esc(f.title)}<small>${esc(f.year || "")}</small></span></button>`).join("") : `<p class="mut">Duvarında böyle bir film yok.</p>`;
}
$("kimQ").addEventListener("input", kimSearch);
$("kimRes").addEventListener("click", e => {
  const b = e.target.closest(".kimR"); if (!b || kimSel.length >= 10) return;
  kimSel.push(b.dataset.id); $("kimQ").value = ""; renderKim(); $("kimQ").focus();
});
$("kimSel").addEventListener("click", e => { const b = e.target.closest(".kimChip"); if (!b) return; kimSel = kimSel.filter(id => id !== b.dataset.id); renderKim(); });
$("kimGo").addEventListener("click", async () => {
  if (kimSel.length !== 10) return;
  const btn = $("kimGo"); btn.disabled = true; btn.textContent = "Düşünüyorum…";
  const old = films.filter(f => f.favorite && !kimSel.includes(f.id)).map(f => f.id);
  let err = null;
  if (old.length) err = (await sb.from("films").update({ favorite: false }).in("id", old)).error;
  if (!err) err = (await sb.from("films").update({ favorite: true }).in("id", kimSel)).error;
  btn.textContent = "Beni anlat ✨";
  if (err) { btn.disabled = false; $("kimCnt").textContent = "Kaydedilemedi: " + err.message; return; }
  films.forEach(f => f.favorite = kimSel.includes(f.id));
  kimEditing = false; renderKim();
  const o = $("kimOut"); o.classList.remove("reveal"); void o.offsetWidth; o.classList.add("reveal");
  o.scrollIntoView({ behavior: "smooth", block: "start" });
});
$("kimEdit").addEventListener("click", () => { kimEditing = true; kimSel = films.filter(f => f.favorite).map(f => f.id).slice(0, 10); renderKim(); });
$("kimPosters").addEventListener("click", e => { const b = e.target.closest(".kimP"); if (b) openTrailer(films.find(f => f.id === b.dataset.id)); });

// ---------- arkadaş önerileri ----------
let recs = [], rPick = null, rTimer = null, rSeq = 0;
const lsGet = k => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const CLIENT = lsGet("fp-client") || (() => { const c = (crypto.randomUUID ? crypto.randomUUID() : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, c => (c ^ Math.random() * 16 >> c / 4).toString(16))); lsSet("fp-client", c); return c; })();
async function loadRecs() {
  const r = await sb.from("recommendations").select("id,name,tmdb_id,title,year,poster,country,added,created_at").order("created_at", { ascending: false });
  recs = r.data || []; renderRecs();
}
function renderRecs() {
  const seen = new Set(films.map(f => f.tmdb_id).filter(Boolean));
  $("recInfo").textContent = recs.length ? `${recs.length} film önerildi. ${owner ? "İzlediklerini tek tıkla duvarına ekleyebilirsin." : "Sen de aşağıdan bir film öner!"}` : (owner ? "Henüz öneri yok. Linki arkadaşlarına at, önersinler 🙂" : "Henüz öneri yok. İlk öneren sen ol!");
  $("recWall").innerHTML = recs.map(r => {
    const w = seen.has(r.tmdb_id);
    return `<article class="recCard${w ? " seen" : ""}" data-id="${esc(r.id)}" data-t="${esc(r.tmdb_id)}">
      <div class="post">${r.poster ? `<img src="${IMG(r.poster)}" alt="${esc(r.title)} afişi" loading="lazy">` : `<div class="fake"><b>${esc(r.title)}</b></div>`}${w ? `<span class="seenTag">✓ İzledi</span>` : ""}</div>
      <div class="recBy">💬 <b>${esc(r.name)}</b> öneriyor</div>
      <h3>${esc(r.title)}</h3>
      <div class="meta">${r.country ? flagImg(r.country, "chipFlag") + " " + esc(cname(r.country)) + " · " : ""}${esc(r.year || "")}</div>
      ${owner ? `<div class="act">${w ? "" : `<button type="button" class="gold" data-ra="add">İzledim, duvara ekle</button>`}<button type="button" data-ra="del">Kaldır</button></div>` : ""}
    </article>`;
  }).join("");
  const done = lsGet("fp-recommended");
  $("recForm").hidden = owner || !!done;
  $("recDone").hidden = owner || !done;
  if (done) $("recDone").innerHTML = `🎉 Önerin alındı: <b>${esc(done)}</b>. Teşekkürler! Herkes bir film önerebiliyor.`;
}
$("recWall").addEventListener("click", async e => {
  if (!e.target.closest("button") && e.target.closest(".post, h3")) {
    const card = e.target.closest(".recCard"); if (!card) return;
    const r = recs.find(x => x.id === card.dataset.id); if (!r) return;
    const own = films.find(f => f.tmdb_id === r.tmdb_id);
    if (own) return openTrailer(own);
    try { openTrailer(await details(+r.tmdb_id)); } catch { openTrailer({ title: r.title, year: r.year, poster: r.poster, country: r.country, tmdb_id: r.tmdb_id }); }
    return;
  }
  const b = e.target.closest("button[data-ra]"); if (!b || !owner) return;
  const card = b.closest(".recCard");
  if (b.dataset.ra === "del") {
    if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Emin misin?"; setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = "Kaldır"; } }, 3000); return; }
    const { error } = await sb.from("recommendations").delete().eq("id", card.dataset.id);
    if (!error) { recs = recs.filter(r => r.id !== card.dataset.id); renderRecs(); }
  }
  if (b.dataset.ra === "add") {
    b.disabled = true; b.textContent = "Açılıyor…";
    try { editId = null; openPick(await details(+card.dataset.t)); } catch { b.disabled = false; b.textContent = "İzledim, duvara ekle"; }
  }
});
const SEEN_MSG = "Bu filmi zaten izledim, önerin için teşekkür ederim 🙏 Aklında başka bir film varsa onu da önerebilirsin.";
const rCheck = () => { $("rSend").disabled = !(rPick && $("rName").value.trim().length >= 2); };
$("rName").addEventListener("input", rCheck);
$("rSearch").addEventListener("input", () => {
  clearTimeout(rTimer); const q = $("rSearch").value.trim();
  if (q.length < 2) { $("rResults").innerHTML = ""; return; }
  rTimer = setTimeout(async () => {
    const seq = ++rSeq;
    try {
      const r = await tmdb("/search/movie", { query: q, include_adult: "false" });
      if (seq !== rSeq) return;
      $("rResults").innerHTML = (r.results || []).slice(0, 6).map(m => `<button type="button" class="res" data-id="${m.id}"><div class="pp">${m.poster_path ? `<img src="${IMG(m.poster_path, "w185")}" alt="" loading="lazy">` : `<div class="noimg">Afiş yok</div>`}</div><b>${esc(m.title)}</b><small>${esc((m.release_date || "").slice(0, 4))}</small></button>`).join("") || `<p class="mut">Bulunamadı.</p>`;
    } catch { $("rResults").innerHTML = `<p class="mut">Arama şu an çalışmıyor.</p>`; }
  }, 400);
});
$("rResults").addEventListener("click", async e => {
  const b = e.target.closest(".res"); if (!b) return;
  const seen = films.find(f => f.tmdb_id === +b.dataset.id);
  if (seen) {
    rPick = null; $("rPicked").hidden = true; rCheck();
    $("rMsg").innerHTML = `<span class="seenMsg">🎬 <b>${esc(seen.title)}</b>: ${SEEN_MSG}</span>`;
    return;
  }
  $("rMsg").textContent = "";
  try {
    const m = await details(+b.dataset.id);
    rPick = { tmdb_id: m.tmdb_id, title: m.title, year: m.year, poster: m.poster, country: m.country || null };
    $("rResults").innerHTML = "";
    $("rPicked").hidden = false;
    $("rPicked").innerHTML = `${m.poster ? `<img src="${IMG(m.poster, "w185")}" alt="">` : ""}<div><b>${esc(m.title)}</b><span class="mut">${esc([m.year, m.country ? cname(m.country) : ""].filter(Boolean).join(" · "))}</span><button type="button" class="ghost small" id="rChange">Değiştir</button></div>`;
    $("rChange").onclick = () => { rPick = null; $("rPicked").hidden = true; $("rSearch").focus(); rCheck(); };
    rCheck();
  } catch { $("rMsg").textContent = "Film bilgisi alınamadı, tekrar dene."; }
});
$("rSend").addEventListener("click", async () => {
  const name = $("rName").value.trim();
  if (!rPick || name.length < 2) return;
  $("rSend").disabled = true; $("rMsg").textContent = "Gönderiliyor…";
  const { error } = await sb.from("recommendations").insert({ client_id: CLIENT, name, tmdb_id: rPick.tmdb_id, title: rPick.title, year: rPick.year || null, poster: rPick.poster || null, country: /^[A-Z]{2}$/.test(rPick.country || "") ? rPick.country : null });
  if (error) {
    const t = (error.message || "") + (error.details || "");
    if (/zaten_izlendi/.test(t)) { $("rMsg").innerHTML = `<span class="seenMsg">🎬 ${SEEN_MSG}</span>`; rPick = null; $("rPicked").hidden = true; rCheck(); return; }
    $("rMsg").textContent = /client_id/.test(t) ? "Bu cihazdan zaten bir film önerilmiş 🙂" : /name_uq|recommendations_name/.test(t) ? "Bu isimle zaten bir öneri var, başka bir isim yaz." : /cok_fazla|oneri_limiti/.test(t) ? "Şu an çok fazla öneri geldi, biraz sonra tekrar dene." : "Gönderilemedi, tekrar dene.";
    if (/client_id/.test(t)) { lsSet("fp-recommended", rPick.title); renderRecs(); }
    $("rSend").disabled = false; return;
  }
  lsSet("fp-recommended", rPick.title);
  $("rMsg").textContent = ""; await loadRecs();
});

// ---------- film zevki (ilk 50 film) ----------
const TASTE = [
  [/dram/i, "Duygu Avcısı", "Hikâyesi insanı içinden vuran filmler senin alanın."],
  [/gerilim/i, "Gerilim Bağımlısı", "Koltuğun ucunda oturmadan film izlemiş sayılmıyorsun."],
  [/komedi/i, "Kahkaha Kaşifi", "Film bitince yüzünde gülümseme kalsın istiyorsun."],
  [/bilim/i, "Gelecek Yolcusu", "Başka dünyalar, başka zamanlar… kafa yakan fikirler seni çekiyor."],
  [/korku/i, "Karanlık Sever", "Işıklar kapalıyken izlenen filmler tam sana göre."],
  [/suç/i, "Sokakların Dedektifi", "Soygunlar, çeteler, polisiye… suç dünyası seni büyülüyor."],
  [/gizem/i, "Bulmaca Çözücü", "Sonu tahmin edilemeyen filmlerin peşindesin."],
  [/animasyon/i, "Çizgi Ruhlu", "Çizimle anlatılan hikâyelerin büyüsüne kapılmışsın."],
  [/romantik/i, "Romantik Ruh", "Aşk hikâyeleri senin için her zaman bir bilet daha demek."],
  [/aksiyon/i, "Adrenalin Avcısı", "Kovalamaca, patlama, hız… nabız yükselsin istiyorsun."],
  [/macera/i, "Maceraperest", "Yola çıkan karakterler ve uzak diyarlar seni çağırıyor."],
  [/fantastik/i, "Hayalperest", "Gerçekliğin sınırlarını zorlayan dünyalarda yaşıyorsun."],
  [/savaş/i, "Cephe Muhabiri", "Savaşın insana dokunan hikâyeleri seni etkiliyor."],
  [/tarih/i, "Zaman Yolcusu", "Geçmişin hikâyelerini perdede yeniden yaşamayı seviyorsun."],
  [/belgesel/i, "Gerçek Peşinde", "Kurgudan çok gerçeğin kendisi seni ilgilendiriyor."],
  [/müzik/i, "Ritim Tutkunu", "Müziğin anlattığı hikâyeler sende ayrı bir yer tutuyor."],
  [/aile/i, "Sıcak Yuva Sinefili", "Herkesle birlikte izlenebilen sıcak filmleri seviyorsun."],
  [/batı|western/i, "Yalnız Kovboy", "Tozlu kasabalar ve düelloların havası sende başka."]
];
const TASTE_N = 50;
function renderTaste() {
  const base = films.slice().sort((x, y) => (x.created_at || "").localeCompare(y.created_at || "")).slice(0, TASTE_N);
  const n = base.length;
  $("tProgFill").style.width = Math.min(100, n / TASTE_N * 100) + "%";
  $("tProgTxt").textContent = n >= TASTE_N ? `İlk ${TASTE_N} filmine göre kesinleşti ✓` : `${n} / ${TASTE_N} film · 50'de kesinleşir`;
  if (!n) { $("tTitle").textContent = "Henüz keşfediliyor…"; $("tSub").textContent = "İlk filmlerini ekledikçe sinema kişiliğin ortaya çıkacak."; $("tBars").innerHTML = ""; $("tFacts").innerHTML = ""; return; }
  const cnt = {};
  base.forEach(f => (f.genres || []).forEach(g => cnt[g] = (cnt[g] || 0) + 1));
  const top = Object.entries(cnt).sort((x, y) => y[1] - x[1]).slice(0, 5);
  if (!top.length) { $("tTitle").textContent = "Tür bilgisi bekleniyor"; $("tSub").textContent = "Eklediğin filmlerde tür bilgisi yok."; $("tBars").innerHTML = ""; }
  else {
    const pick = g => TASTE.find(t => t[0].test(g));
    const t1 = pick(top[0][0]);
    const close = top[1] && top[1][1] >= top[0][1] * 0.85 && pick(top[1][0]);
    $("tTitle").textContent = t1 ? (close && close !== t1 ? `${t1[1]} × ${close[1]}` : t1[1]) : `${top[0][0]} Tutkunu`;
    $("tSub").textContent = (t1 ? t1[2] + " " : "") + `Filmlerinde ${top[0][0].toLocaleLowerCase("tr")} oranı %${Math.round(top[0][1] / n * 100)}.`;
    $("tBars").innerHTML = top.map(([g, c], i) => `<div class="tRow" style="--d:${i * 90}ms"><span class="tName">${esc(g)}</span><div class="tTrack"><i data-w="${Math.round(c / n * 100)}"></i></div><span class="tPct">%${Math.round(c / n * 100)}</span></div>`).join("");
    requestAnimationFrame(() => requestAnimationFrame(() => $("tBars").querySelectorAll("i").forEach(el => el.style.width = el.dataset.w + "%")));
  }
  const cc = {}; base.forEach(f => f.country && (cc[f.country] = (cc[f.country] || 0) + 1));
  const topC = Object.entries(cc).sort((x, y) => y[1] - x[1])[0];
  const rs = base.filter(f => f.rating); const avg = rs.length ? rs.reduce((s, f) => s + f.rating, 0) / rs.length : 0;
  const yrs = base.map(f => f.year).filter(Boolean); const dec = yrs.length ? Math.floor(yrs.reduce((s, y) => s + y, 0) / yrs.length / 10) * 10 : 0;
  const facts = [];
  if (topC) facts.push([{ img: topC[0] }, "En sevdiğin durak", cname(topC[0])]);
  if (avg) facts.push(["★", "Puan ortalaman", avg.toFixed(1) + (avg >= 4 ? " · cömert" : avg <= 2.5 ? " · zor beğenen" : " · dengeli")]);
  if (dec) facts.push(["🎞", "Favori dönemin", dec + "'" + ({0:"ler",10:"lar",20:"ler",30:"lar",40:"lar",50:"ler",60:"lar",70:"ler",80:"ler",90:"lar"}[dec % 100] || "ler")]);
  $("tFacts").innerHTML = facts.map(([i, k, v]) => `<div class="tFact"><span class="tIc">${typeof i === "object" ? flagImg(i.img, "tFlag") : esc(i)}</span><span><small>${esc(k)}</small><b>${esc(v)}</b></span></div>`).join("");
}

// ---------- animasyon yardımcıları ----------
let prevEarned = null;
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
function countTo(el, to) {
  const from = +el.dataset.v || 0; el.dataset.v = to;
  if (reduceMotion || from === to) { el.textContent = to; return; }
  const t0 = performance.now(), dur = 700;
  const step = t => { const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = Math.round(from + (to - from) * e); if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
const io = "IntersectionObserver" in window ? new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } }), { threshold: .12 }) : null;
function observeReveal() {
  document.querySelectorAll(".reveal:not(.in), .film:not(.in), .badge:not(.in)").forEach((el, i) => {
    el.style.setProperty("--i", i % 8);
    if (io && !reduceMotion) io.observe(el); else el.classList.add("in");
  });
}
// afişe 3B eğim
document.addEventListener("pointermove", e => {
  if (reduceMotion) return;
  const p = e.target.closest && e.target.closest(".post"); if (!p) return;
  const r = p.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
  p.style.transform = `perspective(700px) rotateY(${x * 10}deg) rotateX(${-y * 10}deg) translateY(-4px)`;
});
document.addEventListener("pointerout", e => { const p = e.target.closest && e.target.closest(".post"); if (p && !p.contains(e.relatedTarget)) p.style.transform = ""; });

// ---------- izlenecekler ----------
function renderWl() {
  $("wl").innerHTML = wl.length ? wl.map(w => `<li data-id="${esc(w.id)}">${w.poster ? `<img src="${IMG(w.poster, "w92")}" alt="">` : `<div class="ph"></div>`}<span>${esc(w.title)}${w.year ? ` <small style="opacity:.7">${esc(w.year)}</small>` : ""}</span><button type="button" data-a="x">Kaldır</button></li>`).join("")
    : `<li style="justify-content:center;color:#e8cfae;padding:12px">Liste boş. Öneri makinesinden ekleyebilirsin.</li>`;
}
async function addWl(m) {
  if (wl.some(w => w.tmdb_id && w.tmdb_id === m.tmdb_id)) return true;
  const { data, error } = await sb.from("watchlist").insert({ tmdb_id: m.tmdb_id || null, title: m.title, year: m.year || null, poster: m.poster || null }).select().single();
  if (error) return false;
  wl.push(data); renderWl(); return true;
}
async function delWl(id) { const { error } = await sb.from("watchlist").delete().eq("id", id); if (!error) { wl = wl.filter(w => w.id !== id); renderWl(); } }
$("wl").addEventListener("click", e => { const b = e.target.closest("button[data-a]"); if (b) delWl(b.closest("li").dataset.id); });

let picked = null;
$("spin").addEventListener("click", () => {
  if (!wl.length) { $("reelTxt").textContent = "Önce listeye birkaç film ekle"; return; }
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches; let k = 0; const steps = reduce ? 1 : 18; $("watchIt").hidden = true;
  const tick = () => { picked = wl[Math.floor(Math.random() * wl.length)]; $("reelTxt").textContent = picked.title; if (++k < steps) setTimeout(tick, 40 + k * k * 1.6); else { $("reelTxt").textContent = "🍿 " + picked.title; $("watchIt").hidden = false; } };
  tick();
});
$("watchIt").addEventListener("click", async () => {
  if (!picked) return;
  if (picked.tmdb_id) { try { editId = null; openPick(await details(picked.tmdb_id)); return; } catch {} }
  $("sInput").value = picked.title; $("ekle").scrollIntoView({ behavior: "smooth" }); doSearch();
});

// ---------- öneri makinesi (TMDB) ----------
const seenIds = () => new Set([...films, ...wl].map(f => f.tmdb_id).filter(Boolean));
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
$("recGo").addEventListener("click", async () => {
  const mode = $("recMode").value, out = $("recs"); out.innerHTML = `<p style="margin:0">Makine çalışıyor…</p>`; $("recGo").disabled = true;
  try {
    let list = [], lead = "";
    if (mode === "new") {
      const have = new Set(countries());
      const pool = FILM_COUNTRIES.filter(k => !have.has(k));
      const k = pool.length ? pool[Math.floor(Math.random() * pool.length)] : FILM_COUNTRIES[Math.floor(Math.random() * FILM_COUNTRIES.length)];
      const r = await tmdb("/discover/movie", { with_origin_country: k, sort_by: "vote_average.desc", "vote_count.gte": "300", page: String(1 + Math.floor(Math.random() * 2)) });
      list = r.results || []; lead = `${flag(k)} Sıradaki durak: ${cname(k)}`;
    } else if (mode === "like") {
      const fav = films.filter(f => f.tmdb_id && (f.rating || 0) >= 4);
      const base = fav.length ? fav[Math.floor(Math.random() * fav.length)] : films.find(f => f.tmdb_id);
      if (!base) { out.innerHTML = `<p style="margin:0">Önce birkaç film ekleyip puan ver, ona göre önereyim.</p>`; return; }
      const r = await tmdb(`/movie/${base.tmdb_id}/recommendations`);
      list = r.results || []; lead = `“${base.title}” sevdiysen:`;
    } else {
      const r = await tmdb("/discover/movie", { without_original_language: "en|tr", sort_by: "vote_average.desc", "vote_count.gte": "800", page: String(1 + Math.floor(Math.random() * 15)) });
      list = r.results || []; lead = "Bunlar seni şaşırtabilir:";
    }
    const seen = seenIds();
    list = shuffle(list.filter(m => !seen.has(m.id))).slice(0, 3);
    if (!list.length) { out.innerHTML = `<p style="margin:0">Bu sefer bir şey çıkmadı, bir daha bas.</p>`; return; }
    out.innerHTML = `<p style="margin:0;font-weight:700">${esc(lead)}</p>` + list.map((m, i) => `<div class="rec">
      ${m.poster_path ? `<img src="${IMG(m.poster_path, "w185")}" alt="">` : `<div class="ph"></div>`}
      <div><b>${esc(m.title)}</b><small style="opacity:.8">${esc((m.release_date || "").slice(0, 4))} · TMDB ${esc((m.vote_average || 0).toFixed(1))}</small>
      <p>${esc(m.overview || "")}</p>
      <button type="button" class="gold" data-i="${i}">İzleneceklere ekle</button></div></div>`).join("");
    out.querySelectorAll("button[data-i]").forEach(b => b.addEventListener("click", async () => {
      const m = list[+b.dataset.i]; b.disabled = true;
      const ok = await addWl({ tmdb_id: m.id, title: m.title, year: m.release_date ? +m.release_date.slice(0, 4) : null, poster: m.poster_path });
      b.textContent = ok ? "Eklendi ✓" : "Eklenemedi";
    }));
  } catch { out.innerHTML = `<p style="margin:0">TMDB'ye ulaşılamadı, birazdan tekrar dene.</p>`; }
  finally { $("recGo").disabled = false; }
});

// ---------- başlat ----------
drawStars(); render(); renderWl();
boot();
})();
