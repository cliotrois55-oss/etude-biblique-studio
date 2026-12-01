// Petite couche « à la Cairo » au-dessus du canvas 2D, pour que le moteur Reel JavaScript
// reste une transcription ligne à ligne du moteur Python (reel/*.py).
// Différences gérées ici : en Cairo, fill() et stroke() consomment le chemin ; le canvas non.

const FAMILLES = { "DejaVu Serif": "EB DejaVu Serif", "DejaVu Sans": "EB DejaVu Sans" };

function css(r, g, b, a = 1) {
  return `rgba(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)},${a})`;
}

export class Cairo {
  constructor(canvas) {
    this.W = canvas.width;
    this.H = canvas.height;
    this.pile = [canvas.getContext("2d")];
    this.reserve = [];       // canvas de groupe réutilisables
    this.source = null;      // canvas posé par pop_group_to_source
    this.nouveauSousChemin = false;
    this.pointCourant = false;
  }

  get c() { return this.pile[this.pile.length - 1]; }

  // ---------- état ----------
  save() { this.c.save(); }
  restore() { this.c.restore(); }
  translate(x, y) { this.c.translate(x, y); }
  scale(x, y) { this.c.scale(x, y); }
  rotate(a) { this.c.rotate(a); }
  set_line_width(w) { this.c.lineWidth = w; }
  set_line_cap(cap) { this.c.lineCap = cap; }
  set_source_rgb(r, g, b) { this.set_source_rgba(r, g, b, 1); }
  set_source_rgba(r, g, b, a = 1) {
    const s = css(r, g, b, a);
    this.c.fillStyle = s;
    this.c.strokeStyle = s;
    this.source = null;
  }
  set_source(gradient) {
    this.c.fillStyle = gradient;
    this.c.strokeStyle = gradient;
    this.source = null;
  }
  linear_gradient(x0, y0, x1, y1, arrets) {
    const g = this.c.createLinearGradient(x0, y0, x1, y1);
    for (const [pos, r, gg, b, a] of arrets) g.addColorStop(pos, css(r, gg, b, a));
    return g;
  }
  // Cairo : clip() consomme le chemin
  clip() { this.c.clip(); this.new_path(); }
  radial_gradient(x0, y0, r0, x1, y1, r1, arrets) {
    const g = this.c.createRadialGradient(x0, y0, r0, x1, y1, r1);
    for (const [pos, r, gg, b, a] of arrets) g.addColorStop(pos, css(r, gg, b, a));
    return g;
  }

  // ---------- chemins ----------
  new_path() { this.c.beginPath(); this.pointCourant = false; }
  move_to(x, y) { this.c.moveTo(x, y); this.pointCourant = true; this.nouveauSousChemin = false; }
  line_to(x, y) { this.c.lineTo(x, y); this.pointCourant = true; }
  curve_to(a, b, c, d, e, f) { this.c.bezierCurveTo(a, b, c, d, e, f); this.pointCourant = true; }
  close_path() { this.c.closePath(); }
  new_sub_path() { this.nouveauSousChemin = true; }
  arc(x, y, r, a0, a1) {
    if (this.nouveauSousChemin) {
      this.c.moveTo(x + r * Math.cos(a0), y + r * Math.sin(a0));
      this.nouveauSousChemin = false;
    }
    this.c.arc(x, y, r, a0, a1, false);
    this.pointCourant = true;
  }
  rectangle(x, y, w, h) { this.c.rect(x, y, w, h); this.pointCourant = false; }

  fill() { this.fill_preserve(); this.new_path(); }
  fill_preserve() { this.c.fill(); }
  stroke() { this.stroke_preserve(); this.new_path(); }
  stroke_preserve() { this.c.stroke(); }

  paint() {
    const c = this.c;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.fillRect(0, 0, this.W, this.H); c.restore();
  }

  // ---------- groupes (push_group / pop_group_to_source / paint_with_alpha) ----------
  push_group() {
    const cv = this.reserve.pop() || Object.assign(document.createElement("canvas"), { width: this.W, height: this.H });
    const g = cv.getContext("2d");
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.W, this.H);
    const p = this.c;
    g.setTransform(p.getTransform());
    g.lineWidth = p.lineWidth; g.lineCap = p.lineCap;
    g.fillStyle = p.fillStyle; g.strokeStyle = p.strokeStyle;
    g.font = p.font;
    g.beginPath();
    this.pile.push(g);
  }
  pop_group_to_source() {
    const g = this.pile.pop();
    this.source = g.canvas;
  }
  paint_with_alpha(a) {
    const c = this.c;
    if (this.source && a > 0) {
      c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = Math.max(0, Math.min(1, a));
      c.drawImage(this.source, 0, 0); c.restore();
    }
    if (this.source) { this.reserve.push(this.source); this.source = null; }
  }

  // ---------- texte (« toy API » de Cairo) ----------
  select_font_face(fam, italic = false, bold = false) {
    this._fam = FAMILLES[fam] || fam; this._italic = italic; this._bold = bold; this._police();
  }
  set_font_size(s) { this._taille = s; this._police(); }
  _police() {
    if (!this._taille) return;
    this.c.font = `${this._italic ? "italic " : ""}${this._bold ? "bold " : ""}${this._taille}px "${this._fam}"`;
  }
  text_extents(t) {
    const m = this.c.measureText(t);
    return { x_advance: m.width, height: m.actualBoundingBoxAscent + m.actualBoundingBoxDescent };
  }
  show_text_at(t, x, y) { this.c.fillText(t, x, y); }
}
