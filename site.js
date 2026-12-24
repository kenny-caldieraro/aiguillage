// PIECES : id -> [nom, largeur, hauteur, longueur entre tampons, débord avant, images de roue, tête ?, son]
const calme = matchMedia("(prefers-reduced-motion:reduce)").matches, $ = s => document.querySelector(s);
const JEU = 3.5, SOUS = 30.8, TOUR = 12.44; // espace entre véhicules, marge sous les rails, avance par image de roue
const url = id => `url(media/pieces/${id}.webp)`;

// --- vidéos : chargées et lancées seulement quand on les voit
const tel = matchMedia("(max-width:700px)");
const films = new IntersectionObserver(l => l.forEach(({ target: v, isIntersecting: vu }) => {
  if (!vu) return v.pause();
  if (v.dataset.grand && !v.src) v.src = tel.matches ? v.dataset.tel : v.dataset.grand;
  v.play().catch(() => {});
}), { threshold: 0.15 });
if (!calme) document.querySelectorAll("[data-film]").forEach(v => films.observe(v));

// --- sons du jeu, seulement quand on touche
let son;
function joue(nom) {
  if (!nom) return;
  son?.pause(); son = new Audio(`media/sons/${nom}.mp3`); son.volume = 0.7; son.play().catch(() => {});
}

// --- un train : têtes et wagons posés bout à bout, le nez à droite
class Train {
  constructor(el, liste, { min = 0.5, max = 1 } = {}) { Object.assign(this, { el, liste, min, max, glisse: 0, but: 0, avance: 0, fumee: 0, pause: 0 }); this.dessine(); }
  dessine(neuf = -1) {
    this.el.textContent = ""; this.boites = [];
    let x = 0;
    this.liste.forEach((id, i) => {
      const [nom, w, h, l, av, n, tete, bruit] = PIECES[id], b = document.createElement("button"), im = document.createElement("i");
      b.type = "button"; b.className = "piece" + (i === neuf ? " arrive" : ""); b.setAttribute("aria-label", (tete ? "Faire sonner : " : "Toucher : ") + nom);
      if (this.el.ariaHidden === "true") b.tabIndex = -1;
      im.style.backgroundImage = url(id); im.style.backgroundSize = `100% ${n * 100}%`; b.append(im); this.el.append(b);
      b.onclick = () => { b.classList.remove("saute", "arrive"); void b.offsetWidth; b.classList.add("saute"); joue(bruit || "whistle"); };
      this.boites.push({ b, im, x: x - w + av, w, h, n, i }); x -= l + JEU;
    });
    this.long = -x; this.place();
  }
  place() {
    const W = this.el.parentElement.clientWidth, bord = W < 700 ? 14 : 60;
    this.k = Math.max(this.min, Math.min(this.max, (W - 2 * bord) / this.long));
    const L = this.long * this.k, centre = this.el.id === "train2" ? 0 : W / 2;
    this.reste = Math.max(0, L - (W - 2 * bord));
    this.nez = centre + (this.reste ? (W - 2 * bord) / 2 : L / 2);
    for (const o of this.boites) Object.assign(o.b.style, { width: o.w * this.k + "px", height: o.h * this.k + "px", left: this.nez + o.x * this.k + "px", bottom: -SOUS * this.k + "px" });
    this.but = Math.min(this.but, this.reste);
  }
  queue() { this.but = this.reste; this.pause = 2.6; }
  bouge(dt, t) {
    // trop long pour l'écran : il se promène d'un bout à l'autre
    if (this.reste) { this.pause -= dt; if (this.pause < 0 && Math.abs(this.but - this.glisse) < 2) { this.but = this.but > 1 ? 0 : this.reste; this.pause = 2.2; } }
    this.glisse += (this.but - this.glisse) * Math.min(1, dt * 1.6);
    this.avance += dt * 150;
    const im = Math.floor(this.avance / (TOUR * this.k)) % 12;
    for (const o of this.boites) {
      o.b.style.transform = `translate(${this.glisse}px,${Math.sin(t * 9 + o.i * 1.7) * 0.8}px)`;
      if (o.n > 1) o.im.style.backgroundPosition = `0 ${im / 11 * 100}%`;
    }
    this.fumee -= dt;
    const c = { vapeur: 0.885, western: 0.845 }[this.liste[0]];
    if (c && this.fumee < 0) {
      this.fumee = 0.17;
      const o = this.boites[0], f = document.createElement("span"); f.className = "bouffee";
      f.style.left = this.nez + this.glisse + (o.x + o.w * c) * this.k - 13 + "px"; f.style.bottom = (o.h - SOUS) * this.k - 12 + "px";
      f.onanimationend = () => f.remove(); this.el.append(f);
    }
  }
}

const MAX = 8, wagons = Object.keys(PIECES).filter(k => !PIECES[k][6]), tetes = Object.keys(PIECES).filter(k => PIECES[k][6]);
const t1 = new Train($("#train"), ["vapeur", "w_vache", "w_glace", "w_fusee"]);
const t2 = new Train($("#train2"), ["t_dragon", "w_chateau", "w_licorne", "w_cadeaux", "w_ballons"], { min: 0.42 });
const dit = t => { $("#annonce").textContent = t; };

function choix(ou, ids, faire) {
  for (const id of ids) {
    const [nom, w, h, , , n] = PIECES[id], b = document.createElement("button"), im = document.createElement("i");
    b.type = "button"; b.dataset.id = id;
    const k = Math.min(96 / w, 58 / h) * (tel.matches ? 0.72 : 1);
    Object.assign(im.style, { width: w * k + "px", height: h * k + "px", backgroundImage: url(id), backgroundSize: `100% ${n * 100}%` });
    b.append(im, nom); b.onclick = () => faire(id); $(ou).append(b);
  }
}
const marque = () => document.querySelectorAll("#tetes button").forEach(b => b.setAttribute("aria-pressed", b.dataset.id === t1.liste[0]));
choix("#tetes", tetes, id => { t1.liste[0] = id; t1.dessine(0); t1.but = 0; marque(); dit(PIECES[id][0] + " en tête"); });
choix("#wagons", wagons, id => {
  if (t1.liste.length > MAX) t1.liste.splice(1, 1); // plein : le premier wagon laisse sa place
  t1.liste.push(id); t1.dessine(t1.liste.length - 1); t1.queue(); dit(PIECES[id][0] + " accroché");
});
marque();
const pris = a => a[Math.floor(Math.random() * a.length)];
$("#siffle").onclick = () => t1.boites[0].b.click();
$("#surprise").onclick = () => { t1.liste = [pris(tetes), ...Array.from({ length: 4 }, () => pris(wagons))]; t1.dessine(); t1.boites.forEach(({ b }, i) => { b.firstChild.style.animationDelay = i * 0.07 + "s"; b.firstChild.style.animationFillMode = "backwards"; b.classList.add("arrive"); }); t1.but = 0; marque(); dit("Nouveau train : " + t1.liste.map(i => PIECES[i][0]).join(", ")); };
$("#decroche").onclick = () => { if (t1.liste.length > 1) { dit(PIECES[t1.liste.pop()][0] + " décroché"); t1.dessine(); t1.but = Math.min(t1.but, t1.reste); } };
addEventListener("resize", () => { t1.place(); t2.place(); });

// --- le paysage défile, seulement à l'écran
const scenes = [[$(".quai"), t1], [$(".depart"), t2]].map(([el, t]) => ({ el, t, vu: false, x: 0, d: [...el.querySelectorAll(".loin,.pres,.voie")].map(e => [e, e.matches(".loin") ? 0.12 : e.matches(".pres") ? 0.32 : 1]) }));
const oeil = new IntersectionObserver(l => l.forEach(e => { scenes.find(s => s.el === e.target).vu = e.isIntersecting; }));
if (!calme) {
  scenes.forEach(s => oeil.observe(s.el));
  let avant = performance.now();
  (function tourne(t) {
    const dt = Math.min(0.05, (t - avant) / 1000 || 0); avant = t;
    for (const s of scenes) if (s.vu) { s.x -= dt * 150; for (const [e, v] of s.d) e.style.backgroundPositionX = s.x * v + "px"; s.t.bouge(dt, t / 1000); }
    requestAnimationFrame(tourne);
  })(avant);
}

// --- jour, saisons, nuit
document.querySelectorAll(".vues button").forEach(b => b.onclick = () => {
  $(".saisons").dataset.vue = b.dataset.v;
  document.querySelectorAll(".vues button").forEach(o => o.setAttribute("aria-pressed", o === b));
  document.querySelectorAll(".fenetre picture").forEach(p => p.classList.toggle("vue", p.dataset.v === b.dataset.v));
});
