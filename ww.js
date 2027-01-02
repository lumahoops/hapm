// With / without engine for the board (index.html) and the player page's Teammates tab. Reads the public stint slices:
// data/stints/t/<season>/<TEAM>.bin (rows, then 10 shot / ball-control counts per row), <TEAM>.op.bin (int16 x2 per row, x100: opponents +
// context part of the expected margin for the offense five and the defense five), data/stints/op.json (their league means per season).
// Par of one player = his published held-out expectation. Par of a group of n: base + the members' held-out teammate parts -
// (n - 1) x (all five's sum / 4), so nobody in the group is credited in the expectation.
// Luck: opponents' makes from three and at the line set to the league rate (Par, when switched on); aWOWY also from mid-range (rim kept).
window.WWE = (() => {
  const ROOT = document.body.dataset.root || "", J = (u) => fetch(ROOT + u).then((x) => (x.ok ? x.json() : null)).catch(() => null), once = {}, jo = (u) => (once[u] ||= J(u));
  const TY = { u1: Uint8Array, u2: Uint16Array, i2: Int16Array, f4: Float32Array }, OLD = { OKC: ["SEA"], BKN: ["NJN"], MEM: ["VAN"], CHA: ["CHH"], NOP: ["NOH", "NOK"] }, FR = {}; for (const k in OLD) OLD[k].forEach((o) => FR[o] = k);
  const NAME = { ATL: "Hawks", BKN: "Nets", BOS: "Celtics", CHA: "Hornets", CHI: "Bulls", CLE: "Cavaliers", DAL: "Mavericks", DEN: "Nuggets", DET: "Pistons", GSW: "Warriors", HOU: "Rockets", IND: "Pacers", LAC: "Clippers", LAL: "Lakers", MEM: "Grizzlies", MIA: "Heat", MIL: "Bucks", MIN: "Timberwolves", NOP: "Pelicans", NYK: "Knicks", OKC: "Thunder", ORL: "Magic", PHI: "76ers", PHX: "Suns", POR: "Trail Blazers", SAC: "Kings", SAS: "Spurs", TOR: "Raptors", UTA: "Jazz", WAS: "Wizards" };
  const RV = [0, 0, 4.4, 3.5, 2.3, 1.1], KL = 0.58, KA = 0.42, KAP = {}, LG = {}, MEMO = {}, KM = {}; let PL, PIX, META, OP;   // KL / KA: share of the defense noise left once the luck is out (2013-26)
  async function init() { const [m, p, o] = await Promise.all([jo("data/stints/meta.json"), jo("data/stints/players.json"), jo("data/stints/op.json")]); META = m; PL = p; OP = o || {}; PIX = new Map(p.map((x, i) => [x, i])); return !!(m && p); }
  const index = (s) => jo(`data/stints/t/${s}/index.json`), fr = (t) => FR[t] || t;
  function season(s, T) {                     // one season of one franchise
    return MEMO[s + T] ||= (async () => {
      const I = await index(s); if (!I) return null; const code = [T, ...(OLD[T] || [])].filter((t) => I.teams.includes(t) && !(T === "CHA" && t === "CHH" && I.teams.includes("CHA"))); if (!code.length) return null;
      const r0 = (LG[s] = I.lg.r), ppa = (i) => r0[i + 1] / r0[i], om = OP[s] || [0, 0], o = { s, T, rows: 0, side: [], gi: [], sec: [], P: [], y: [], pl: [], ex: [], bs: [], B: [], l3: [], lr: [], lg: I.lg, om, in: new Map(), moved: new Set() };
      for (const t of code) {
        const [x, z] = await Promise.all([fetch(`${ROOT}data/stints/t/${s}/${t}.bin`), fetch(`${ROOT}data/stints/t/${s}/${t}.op.bin`)]); if (!x.ok) continue; const buf = await x.arrayBuffer(), op = z.ok ? new Int16Array(await z.arrayBuffer()) : null, k = new DataView(buf).getUint32(0, true), A = {}; let pos = 4 + 4 * k;
        for (const [n, dt, w] of META.row_layout) { pos += (4 - (pos % 4)) % 4; A[n] = new TY[dt](buf, pos, k * w); pos += k * w * TY[dt].BYTES_PER_ELEMENT; }
        const BX = new Uint8Array(buf, pos, k * 10), ti = I.teams.indexOf(t), good = op && op.length === 2 * k;
        for (let r = 0; r < k; r++) { const sd = A.to[r] === ti ? 0 : A.td[r] === ti ? 1 : -1; if (sd < 0) continue; const b = r * 10 + sd * 5, g = A.gi[r], q = r * 10, P = A.P[r], lk = (i) => (BX[q + i + 1] - BX[q + i] * ppa(i)) * 100 / P;
          o.rows++; o.side.push(sd); o.gi.push(g); o.sec.push(A.secs[r]); o.P.push(P); o.y.push(A.y[r]); o.bs.push(good ? op[2 * r + sd] / 100 : NaN); for (let j = 0; j < 10; j++) o.B.push(BX[q + j]); if (sd) { const a = lk(4) + lk(6); o.l3.push(a); o.lr.push(a + lk(2)); } else { o.l3.push(0); o.lr.push(0); }
          for (let j = 0; j < 5; j++) { const p = A.pl[b + j]; o.pl.push(p); o.ex.push(A.ex[b + j]); let e = o.in.get(p); if (!e) o.in.set(p, (e = { lo: g, hi: g, g: new Set(), P: 0 })); if (g < e.lo) e.lo = g; if (g > e.hi) e.hi = g; e.g.add(g); e.P += P / 2; } }
      }
      for (const p of o.in.keys()) if ((I.roster[PL[p]] || []).length > 1) o.moved.add(p);
      return o;
    })().catch((e) => { console.error(e); return null; });
  }
  const kOf = (p) => KM[p] ||= Promise.all([J(`data/games/${p}.json`), J(`data/games/live/${p}.json`)]).then(([a, b]) => ({ ...(a && a.seasons), ...(b && b.seasons) }));
  async function kappa(D) { for (const s of new Set(D.map((Y) => Y.s))) if (!KAP[s]) { const L = D.filter((Y) => Y.s === s).flatMap((Y) => [...Y.in]).sort((a, b) => b[1].P - a[1].P).slice(0, 4); for (const [p] of L) { const k = (await kOf(PL[p]))[s]; if (k && k.k && k.k[0] > 0) { KAP[s] = k.k[0]; break; } } } }
  const slot = (Y, r, p) => { for (let j = 0, b = r * 5; j < 5; j++) if (Y.pl[b + j] === p) return j; return -1; };
  function expect(Y, r, at) {                 // expected offense-side margin with the players in slots `at` neutral
    const b = r * 5, n = at.length; if (!n) return null; let s = 0; for (const j of at) { const e = Y.ex[b + j]; if (Number.isNaN(e)) return null; s += e; } if (n === 1) return s;
    const q = Y.bs[r]; if (Number.isNaN(q)) return null; let m = 0, v = 0; for (let j = 0; j < 5; j++) { const e = Y.ex[b + j]; if (!Number.isNaN(e)) { m += e - q; v++; } } return q + (s - n * q) - (n - 1) * m / (v - 1);
  }
  const miss = (B, b) => B[b] + B[b + 2] + B[b + 4] - B[b + 1] / 2 - B[b + 3] / 2 - B[b + 5] / 3;
  // Net rating in points by source: the ten channels PHAPM is built from (chan_from_tallies v2), on season totals, against that season's league.
  // sel = shot mix (rim, mid, three, line), make = shooting, reb = own misses rebounded above the league rate, tov = turnovers. They add up to the side's rating.
  function points(c, sd) {
    const o = new Float64Array(10); let T = 0; for (const [s, L] of c.s[sd]) { const r = LG[s], P = L[10], a = (x) => [x[0], x[2], x[4], .44 * x[6]], p = (x) => [x[1], x[3], x[5], x[7]], mz = (x) => [x[0] - x[1] / 2, x[2] - x[3] / 2, x[4] - x[5] / 3, 0], add = (x) => x.reduce((q, v) => q + v, 0);
      const la = a(r), lp = p(r), lm = mz(r), K = add(lp) / add(la), rho = r[9] / add(lm), A = a(L), Q = p(L), M = mz(L), tA = add(A), tl = add(la); T += P;
      for (let z = 0; z < 4; z++) { const v = lp[z] / la[z], mu = lm[z] / la[z], base = la[z] * (v - K) + K * (rho * mu * la[z] - r[9] * la[z] / tl); o[z] += A[z] * (v - K) + K * (rho * mu * A[z] - r[9] * P * A[z] / tA) - base * P; o[4 + z] += Q[z] - A[z] * v + K * rho * (M[z] - mu * A[z]); }
      o[8] += K * (L[9] - rho * add(M)); o[9] -= K * (L[8] - r[8] * P); }
    return T > 0 ? o.map((v) => (sd ? -100 : 100) * v / T) : null;
  }
  const cell = () => ({ s: [new Map(), new Map()], m: new Map(), sec: 0, b: [new Float64Array(10), new Float64Array(10)], e: [new Float64Array(10), new Float64Array(10)] });
  function put(c, Y, r, e) {                  // a = [W, R, actual, P, R without luck, aWOWY] x offense, defense
    let a = c.m.get(Y.s); if (!a) c.m.set(Y.s, (a = new Float64Array(12))); const sd = Y.side[r], o = sd ? 6 : 0, P = Y.P[r], v = sd ? -P : P, y = Y.y[r], q = Y.bs[r];
    a[o + 3] += P; a[o + 2] += v * y; a[o + 5] += v * (y - Y.lr[r] - (Number.isNaN(q) ? 0 : q - Y.om[sd])); if (e != null) { a[o] += P; a[o + 1] += v * (y - e); a[o + 4] += v * (y - Y.l3[r] - e); } if (!sd) c.sec += Y.sec[r];
    const B = c.b[sd], E = c.e[sd], b = r * 10; let L = c.s[sd].get(Y.s); if (!L) c.s[sd].set(Y.s, (L = new Float64Array(11))); L[10] += P; for (let j = 0; j < 10; j++) { B[j] += Y.B[b + j]; L[j] += Y.B[b + j]; } for (let j = 0; j < 9; j++) E[j] += Y.lg.r[j] * P; E[9] += Y.lg.orb * miss(Y.B, b);
  }
  function rates(B, E, po, pf) {              // shot mix, misses, makes: value and league value over the same seasons
    const ta = (x) => x[0] + x[2] + x[4] + .44 * x[6], f = (x, ms, P) => { const A = x[0] + x[2] + x[4], g = (a, b) => (b > 0 ? 100 * a / b : null); return { rimf: g(x[0], A), midf: g(x[2], A), thrf: g(x[4], A), rimp: g(x[1] / 2, x[0]), midp: g(x[3] / 2, x[2]), thrp: g(x[5] / 3, x[4]), fta: g(x[6], P), ts: g((x[1] + x[3] + x[5] + x[7]) / 2, ta(x)), tov: g(x[8], P), orb: g(x[9], ms) }; };
    const ms = miss(B, 0), v = f(B, ms, po), l = f(E, ms, po), o = {}; for (const k in v) { o[pf + k] = v[k]; o[pf + k + "_lg"] = l[k]; } return o;
  }
  function sum(c, n, K, luck) {               // K = his own noise constants by season (one player); else the season's constant and RV[n]
    const t = new Float64Array(12); for (const a of c.m.values()) for (let i = 0; i < 12; i++) t[i] += a[i]; const [Wo, Ro, Ao, Po, Lo, Xo, Wd, Rd, Ad, Pd, Ld, Xd] = t, q = { poss: (Po + Pd) / 2, min: c.sec / 60 };
    if (Po > 0 && Pd > 0) { q.ro = Ao / Po; q.rd = Ad / Pd; q.net = q.ro + q.rd; q.ao = Xo / Po; q.ad = Xd / Pd; q.aw = q.ao + q.ad; let v = 0, w = 0; for (const [s, a] of c.m) { const k = KAP[s] || 13500; v += k * (a[3] / (Po * Po) + a[9] / (Pd * Pd)); w += k * (a[3] / (Po * Po) + KA * a[9] / (Pd * Pd)); } q.net_se = Math.sqrt(v); q.aw_se = Math.sqrt(w); }
    Object.assign(q, rates(c.b[0], c.e[0], Po, "o_"), rates(c.b[1], c.e[1], Pd, "d_")); if (q.d_orb != null) { q.o_drb = 100 - q.d_orb; q.o_drb_lg = 100 - q.d_orb_lg; }
    for (const [sd, k] of [[0, "o"], [1, "d"]]) { const p = points(c, sd); if (!p) continue; ["rim", "mid", "thr", "ft"].forEach((z, i) => { q[`${k}s_${z}`] = p[i]; q[`${k}m_${z}`] = p[4 + i]; }); q[k + "s"] = p[0] + p[1] + p[2] + p[3]; q[k + "m"] = p[4] + p[5] + p[6] + p[7]; q[k + "r"] = p[8]; q[k + "t"] = p[9]; }
    if (!(Wo > 0) || !(Wd > 0)) return q; q.po = (luck ? Lo : Ro) / Wo; q.pd = (luck ? Ld : Rd) / Wd; q.par = q.po + q.pd; let v = 0, w = 0, ok = true; q.sh = new Map();
    for (const [s, a] of c.m) { if (!(a[0] + a[6] > 0)) continue; const k = K ? K[s] && K[s].k : KAP[s] ? [KAP[s], KAP[s], RV[n]] : null; if (!k) { ok = false; continue; } const x = (a[0] + a[6]) / (Wo + Wd); v += k[0] * a[0] / (Wo * Wo) + k[1] * (luck ? KL : 1) * a[6] / (Wd * Wd); w += k[2] * x * x; q.sh.set(s, [x, k[2]]); }
    q.v = v; if (ok) q.par_se = Math.sqrt(v + w); return q;
  }
  function minus(a, b) { if (!a || !b || a.par == null || b.par == null) return null; let c = 0; for (const s of new Set([...a.sh.keys(), ...b.sh.keys()])) { const x = a.sh.get(s), y = b.sh.get(s); c += (x || y)[1] * ((x ? x[0] : 0) - (y ? y[0] : 0)) ** 2; } return { d: a.par - b.par, se: a.par_se != null && b.par_se != null ? Math.sqrt(a.v + b.v + c) : null }; }
  const elig = (Y, ps, w) => { const q = ps.map((p) => Y.in.get(p)); if (w === "all") return () => true; if (q.some((x) => !x)) return null; return w === "gm" ? (g) => q.every((x) => x.g.has(g)) : (g) => q.every((x, i) => !Y.moved.has(ps[i]) || (g >= x.lo && g <= x.hi)); };
  function combos(D, C, ON, OF, w) {          // mask (bit i = C[i] on the floor) -> {team cell, one cell per player}
    const ix = (L) => L.map((p) => PIX.get(p)), c = ix(C), on = ix(ON), of = ix(OF), R = new Map();
    for (const Y of D) { const E = elig(Y, [...c, ...on, ...of], w); if (!E) continue;
      for (let r = 0; r < Y.rows; r++) { if (!E(Y.gi[r]) || of.some((p) => slot(Y, r, p) >= 0) || on.some((p) => slot(Y, r, p) < 0)) continue; let m = 0; const at = []; c.forEach((p, i) => { const j = slot(Y, r, p); if (j >= 0) { m |= 1 << i; at.push([i, j]); } });
        let o = R.get(m); if (!o) R.set(m, (o = { t: cell(), p: c.map(cell) })); put(o.t, Y, r, expect(Y, r, at.map((x) => x[1]))); for (const [i, j] of at) put(o.p[i], Y, r, expect(Y, r, [j])); } }
    return R;
  }
  function mates(D, pid, w) {                 // his own Par with and without every teammate
    const F = PIX.get(pid), M = new Map(); if (F == null) return M;
    for (const Y of D) { if (!Y.in.has(F)) continue; const L = [...Y.in.keys()].filter((p) => p !== F).map((p) => [p, elig(Y, [F, p], w)]).filter((x) => x[1]); for (let r = 0; r < Y.rows; r++) { const j = slot(Y, r, F); if (j < 0) continue; const e = expect(Y, r, [j]); for (const [p, f] of L) if (f(Y.gi[r])) { let o = M.get(PL[p]); if (!o) M.set(PL[p], (o = [cell(), cell()])); put(o[slot(Y, r, p) >= 0 ? 0 : 1], Y, r, e); } } }
    return M;
  }
  const roster = (D) => { const m = new Map(); for (const Y of D) for (const [p, q] of Y.in) m.set(PL[p], (m.get(PL[p]) || 0) + q.P); return m; };
  return { init, index, season, kOf, kappa, sum, minus, combos, mates, roster, fr, NAME };
})();
