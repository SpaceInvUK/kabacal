// Gelecos em 3D: motor WebGL mínimo, sem bibliotecas.
// As medidas são as mesmas do desenho em SVG (caixa de 100 x 114, pés em y = 104).
const INK = [0.165, 0.11, 0.29], WHITE = [1, 1, 1];
const SKIN = [
  [[0.13, 0.66, 0.33], [0.55, 0.93, 0.55]],
  [[1, 0.42, 0.71], [1, 0.76, 0.88]],
  [[0.1, 0.58, 0.93], [0.52, 0.88, 1]],
  [[0.9, 0.14, 0.22], [1, 0.5, 0.45]],
  [[0.98, 0.5, 0.03], [1, 0.82, 0.36]],
];
const H = 82, R = 37.5, DEPTH = 0.86; // corpo: altura, raio e achatamento
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const radiusAt = (y) => R * Math.max(0, 1 - Math.max(0, y / H) ** 2.5) ** 0.36;
const frontAt = (x, y) => DEPTH * Math.sqrt(Math.max(0, radiusAt(y) ** 2 - x * x));

// kind: 0 fixo, 1 olho (pisca), 2 pupila (pisca e olha em volta), 3 corpo (recebe o número nas costas)
class Mesh {
  constructor() { this.v = []; this.i = []; this.n = 0; }
  /** Superfície fechada em anéis: point(anel, segmento) devolve [x, y, z]. */
  rings(rows, cols, point, color, { kind = 0, gloss = 0, eyeY = 0 } = {}) {
    const p = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) p.push(point(r / (rows - 1), (c / cols) * Math.PI * 2));
    const nor = p.map(() => [0, 0, 0]), at = (r, c) => r * cols + (c % cols), tris = [];
    for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols; c++) tris.push([at(r, c), at(r, c + 1), at(r + 1, c)], [at(r + 1, c), at(r, c + 1), at(r + 1, c + 1)]);
    for (const [a, b, c] of tris) {
      const u = p[b].map((k, i) => k - p[a][i]), w = p[c].map((k, i) => k - p[a][i]);
      const f = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      for (const k of [a, b, c]) for (let i = 0; i < 3; i++) nor[k][i] += f[i];
    }
    // Os polos têm vértices repetidos: todos usam a mesma normal.
    for (const r of [0, rows - 1]) {
      const sum = [0, 0, 0];
      for (let c = 0; c < cols; c++) for (let i = 0; i < 3; i++) sum[i] += nor[at(r, c)][i];
      const first = p[at(r, 0)], last = p[at(r, cols >> 1)];
      if (Math.hypot(...first.map((k, i) => k - last[i])) < 0.01) for (let c = 0; c < cols; c++) nor[at(r, c)] = sum;
    }
    p.forEach((q, k) => {
      const l = Math.hypot(...nor[k]) || 1, col = typeof color === "function" ? color(q) : color;
      this.v.push(...q, nor[k][0] / l, nor[k][1] / l, nor[k][2] / l, ...col, kind, gloss, eyeY);
    });
    for (const t of tris) this.i.push(...t.map((k) => k + this.n));
    this.n += p.length;
  }
  ball([x, y, z], [rx, ry, rz], color, opts = {}) {
    const a = opts.turn ?? 0, ca = Math.cos(a), sa = Math.sin(a), d = opts.detail ?? 12;
    this.rings(d, d + 4, (t, s) => {
      const f = Math.PI * (1 - t), px = Math.sin(f) * Math.sin(s) * rx, py = Math.cos(f) * ry, pz = Math.sin(f) * Math.cos(s) * rz;
      return [x + px * ca - py * sa, y + px * sa + py * ca, z + pz];
    }, color, opts);
  }
  /** Cone macio: raio r na base, comprimento len, inclinação e curvatura. */
  horn([x, y, z], r, len, lean, curl, color, sharp = 1) {
    this.rings(12, 14, (t, s) => {
      const k = r * (1 - t ** 1.6) ** sharp, h = t * len, a = lean + curl * t, bx = Math.sin(lean + (curl * t) / 2) * h, by = Math.cos(lean + (curl * t) / 2) * h;
      return [x + bx + Math.cos(a) * Math.sin(s) * k, y + by - Math.sin(a) * Math.sin(s) * k, z + Math.cos(s) * k * 0.8];
    }, color);
  }
  /** Traço arredondado que passa pelos pontos (bocas, cílios, sobrancelhas). */
  line(points, r, color) {
    const last = points.length - 1, dir = points.map((_, i) => {
      const a = points[Math.max(0, i - 1)], b = points[Math.min(last, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    });
    const rows = last + 7;
    this.rings(rows, 10, (t, s) => {
      const k = Math.round(t * (rows - 1)), i = Math.min(last, Math.max(0, k - 3)), cap = k < 3 ? (3 - k) / 3 : k > last + 3 ? (k - last - 3) / 3 : 0;
      const [dx, dy] = dir[i], q = points[i], w = r * Math.sqrt(1 - cap * cap), out = cap * r * (k < 3 ? -1 : 1);
      return [q[0] + dx * out + dy * Math.sin(s) * w, q[1] + dy * out - dx * Math.sin(s) * w, q[2] + Math.cos(s) * w];
    }, color);
  }
}

function build(c, face) {
  const m = new Mesh(), [top, low] = SKIN[c];
  const skin = ([, y]) => mix(low, top, Math.min(1, Math.max(0, y / 70)));
  m.rings(34, 44, (t, s) => {
    const wave = Math.sin(s * 7);
    if (t < 0.16) { // barra ondulada, virada para dentro
      const k = t / 0.16;
      return [Math.sin(s) * R * (0.5 + 0.5 * k ** 0.5), 5.5 - 5 * k ** 0.35 + 2.2 * wave * k - 2 * (1 - k), Math.cos(s) * R * DEPTH * (0.5 + 0.5 * k ** 0.5)];
    }
    const a = ((t - 0.16) / 0.84) * (Math.PI / 2), h = Math.sin(a) ** 0.8, fade = Math.exp(-h * 9), r = R * Math.cos(a) ** 0.72 * (1 + 0.035 * wave * fade + 0.03 * Math.sin(h * Math.PI));
    return [Math.sin(s) * r, 0.5 + H * h + 2.2 * wave * fade * (1 - h), Math.cos(s) * r * DEPTH];
  }, skin, { kind: 3 });

  if (c === 0) {
    m.line([82, 85, 88, 91].map((y) => [0, y, 0]), 2.4, top);
    for (const k of [-1, 1]) m.ball([k * 8.5, 96, 0], [10.5, 5, 4], ([, y]) => mix(top, low, (y - 90) / 12), { turn: k * 0.62 });
  } else if (c === 1) {
    for (const k of [-1, 1]) { m.ball([k * 25, 79, -2], [12.5, 12.5, 9], skin); m.ball([k * 25.5, 79.5, 5], [7, 7, 3.6], [1, 0.8, 0.9]); }
  } else if (c === 2) m.horn([0, 63, 0], 27.5, 41, 0, 0.14, top, 1.75);
  else if (c === 3) for (const k of [-1, 1]) m.horn([k * 23, 70, 0], 9.5, 28, k * 0.62, -k * 0.75, ([, y]) => mix(top, [1, 0.86, 0.72], Math.max(0, (y - 82) / 14)));
  else for (const [x, l, a] of [[-15, 20, -0.5], [-8, 25, -0.22], [0, 28, 0], [8, 25, 0.22], [15, 20, 0.5]]) m.horn([x, 75 - Math.abs(x) * 0.3, 0], 7.5, l, a, a * 0.4, ([, y]) => mix(top, [1, 0.88, 0.35], Math.max(0, (y - 82) / 16)));
  if (!face) return m;

  const eye = (x, y, r, { pupil = 0.55, ry = r } = {}) => {
    const z = frontAt(x, y) - r * 0.12, o = { kind: 1, gloss: 1, eyeY: y };
    m.ball([x, y, z], [r, ry, r * 0.62], WHITE, { ...o, detail: 16 });
    m.ball([x, y - r * 0.05, z + r * 0.46], [r * pupil, r * pupil, r * 0.26], INK, { ...o, kind: 2, detail: 14 });
    m.ball([x + r * 0.2, y + r * 0.22, z + r * 0.74], [r * 0.17, r * 0.17, r * 0.06], WHITE, { ...o, kind: 2, detail: 8 });
  };
  const on = (x, y, out = 0) => [x, y, frontAt(x, y) + out];
  if (c === 0) eye(0, 51, 16, { pupil: 0.5 });
  else if (c === 1) {
    for (const k of [-1, 1]) {
      eye(k * 14.5, 49, 10.5, { ry: 12.5, pupil: 0.66 });
      for (const [dx, dy] of [[7, 11], [10.5, 8], [12.5, 4]]) m.line([0, 0.5, 1].map((t) => on(k * (14.5 + dx + t * 2.6), 49 + dy + t * 2.6, 1)), 1.05, INK);
    }
  } else if (c === 2) { eye(-13.5, 51, 13.5, { pupil: 0.42 }); eye(16, 47, 8, { pupil: 0.6 }); }
  else if (c === 3) {
    for (const k of [-1, 1]) {
      eye(k * 14.5, 47, 10);
      m.line(Array.from({ length: 9 }, (_, i) => i / 8).map((t) => on(k * (3.5 + t * 23), 53 + t * 9, 4.2 - t * 1.4)), 2.7, [0.55, 0.05, 0.12]);
    }
  } else for (const [x, y, r] of [[-20, 48, 7.6], [0, 53, 9.4], [20, 48, 7.6]]) eye(x, y, r, { pupil: 0.58 });

  const curve = (f, n = 13) => Array.from({ length: n }, (_, i) => f(i / (n - 1) * 2 - 1)).map(([x, y]) => on(x, y, 0.2));
  if (c === 0) m.line(curve((t) => [t * 10, 26 + t * t * 5]), 1.7, INK);
  else if (c === 1) m.ball(on(0, 27, -1), [6.5, 5, 2.5], INK);
  else if (c === 2) m.ball(on(3, 26, -1), [4.6, 5.4, 2.4], INK);
  else if (c === 3) { m.line(curve((t) => [t * 10, 27 - t * t * 3.5]), 1.7, INK); m.ball(on(5.5, 23.6, 1), [2, 3, 1.4], WHITE, { detail: 8 }); }
  else { m.ball(on(0, 28, -1.4), [12, 7.5, 2.8], INK); m.ball(on(0, 24, 0.2), [6.5, 3.2, 2], [1, 0.42, 0.5]); }
  for (const k of [-1, 1]) m.ball(on(k * 25, 33, -1.5), [5.4, 3.4, 2.4], mix(SKIN[c][0], [1, 0.3, 0.5], 0.55));
  return m;
}

const VS = `attribute vec3 p,n,col;attribute vec3 k;uniform vec4 box;uniform vec2 rot;uniform vec4 body;uniform vec3 eyes;varying vec3 N,C,P;varying vec2 K;
void main(){vec3 q=p;
if(k.x>.5&&k.x<2.5){q.y=k.z+(q.y-k.z)*eyes.x;if(k.x>1.5)q.xy+=eyes.yz;}
P=q;float h=q.y/82.;
q.xz*=body.y;q.y*=body.x;
q.x+=body.z*h*h*14.+sin(h*4.+body.w)*1.1*h;
q.x*=1.+.012*sin(body.w*1.7-h*5.);
vec3 r=vec3(q.x*rot.x+q.z*rot.y,q.y,-q.x*rot.y+q.z*rot.x);
N=vec3(n.x*rot.x+n.z*rot.y,n.y,-n.x*rot.y+n.z*rot.x);C=col;K=k.xy;
float w=1.-r.z/620.;
gl_Position=vec4(box.x+r.x*box.z/w,box.y+(r.y-41.)*box.w/w+41.*box.w,-r.z/200.,1.);}`;
const FS = `precision mediump float;varying vec3 N,C,P;varying vec2 K;uniform sampler2D num;uniform vec2 fade;
void main(){vec3 n=normalize(N),l=normalize(vec3(-.45,.75,.62)),v=vec3(0.,0.,1.);
float d=dot(n,l),f=1.-max(n.z,0.);vec3 h=normalize(l+v);float s=max(dot(n,h),0.);vec3 c;
if(K.y>.5){c=C*(.8+.25*d)+pow(s,70.)*.9;}
else{c=C*(.66+.42*(.5+.5*d));
c+=C*C*.30*pow(max(0.,-d*.6+.45),1.5);
c=mix(c,mix(C,vec3(1.),.55),pow(f,2.6)*.62);
c+=vec3(1.)*(pow(s,46.)*.62+pow(s,9.)*.10);
c+=C*.16*smoothstep(40.,0.,P.y);}
if(K.x>2.5&&P.z<0.){vec2 u=vec2(.5-P.x/60.,1.-(P.y-4.)/60.);
if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){vec4 t=texture2D(num,u);c=mix(c,t.rgb/max(t.a,.001),t.a*fade.y);}}
gl_FragColor=vec4(c,1.)*fade.x;}`;

/** Número e pontinhos desenhados nas costas. */
function label(n, dots) {
  const cv = document.createElement("canvas"), g = cv.getContext("2d");
  cv.width = cv.height = 256;
  g.textAlign = "center"; g.lineJoin = "round"; g.strokeStyle = "#2a1c4a"; g.fillStyle = "#fff";
  g.font = '800 158px "Baloo 2", sans-serif'; g.lineWidth = 26;
  g.strokeText(n, 128, 158); g.fillText(n, 128, 158);
  g.lineWidth = 9;
  for (let i = 0; i < dots; i++) { g.beginPath(); g.arc(128 + (i - (dots - 1) / 2) * 58, 214, 18, 0, 7); g.fill(); g.stroke(); }
  return cv;
}

/** Devolve null se o aparelho não tiver WebGL: a tela usa então os desenhos 2D. */
export function createStage(canvas, { face = true, keep = false } = {}) {
  const gl = canvas.getContext("webgl", { antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: keep });
  if (!gl) return null;
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn("3D indisponível:", gl.getProgramInfoLog(prog)); return null; }
  gl.useProgram(prog);
  const U = Object.fromEntries(["box", "rot", "body", "eyes", "fade"].map((n) => [n, gl.getUniformLocation(prog, n)]));
  const A = [["p", 3, 0], ["n", 3, 12], ["col", 3, 24], ["k", 3, 36]].map(([n, size, off]) => [gl.getAttribLocation(prog, n), size, off]);
  const models = SKIN.map((_, c) => {
    const m = build(c, face), vb = gl.createBuffer(), ib = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.v), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(m.i), gl.STATIC_DRAW);
    return { vb, ib, count: m.i.length };
  });
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  return {
    get lost() { return gl.isContextLost(); },
    triangles: models.reduce((s, m) => s + m.count / 3, 0),
    setNumber(n, dots) {
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, label(n, dots));
    },
    resize() {
      const dpr = Math.min(devicePixelRatio || 1, 2), w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h);
    },
    clear() { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); },
    /** Desenha um geleco na caixa CSS (x, y, w), que equivale à caixa 100 x 114 do SVG. */
    draw({ c, x, y, w, turn = 0, tall = 1, wide = 1, lean = 0, phase = 0, blink = 1, look = [0, 0], alpha = 1, number = 0 }) {
      const W = canvas.clientWidth, HH = canvas.clientHeight, s = w / 100, m = models[c];
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.uniform4f(U.box, ((x + 50 * s) / W) * 2 - 1, 1 - ((y + 104 * s) / HH) * 2, (2 * s) / W, (2 * s) / HH);
      gl.uniform2f(U.rot, Math.cos(turn), Math.sin(turn));
      gl.uniform4f(U.body, tall, wide, lean, phase);
      gl.uniform3f(U.eyes, blink, look[0], look[1]);
      gl.uniform2f(U.fade, alpha, number);
      gl.bindBuffer(gl.ARRAY_BUFFER, m.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib);
      for (const [loc, size, off] of A) if (loc >= 0) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 48, off); }
      gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
    },
  };
}
