const canvas = document.getElementById("juego");
const ctx = canvas.getContext("2d");

const T = 40;
const GRAVEDAD = 0.6;
const VELOCIDAD = 4.5;
const SALTO = -13;
const ANCHO_NIVEL = 100 * T;

const teclas = { izq: false, der: false, salto: false };
let jugador, bloques, monedas, enemigos, camara, puntos, vidas, estado;
const meta = { x: 95 * T, y: 4 * T, w: 10, h: 6 * T };

let audio;
function activarAudio() {
  audio = audio || new AudioContext();
  if (audio.state === "suspended") audio.resume();
}
addEventListener("keydown", activarAudio);
addEventListener("pointerdown", activarAudio);

function sonar(notas, duracion = 0.08, onda = "square") {
  if (!audio) return;
  notas.forEach((frecuencia, i) => {
    const t = audio.currentTime + i * duracion;
    const osc = audio.createOscillator();
    const vol = audio.createGain();
    osc.type = onda;
    osc.frequency.value = frecuencia;
    vol.gain.setValueAtTime(0.08, t);
    vol.gain.exponentialRampToValueAtTime(0.001, t + duracion);
    osc.connect(vol).connect(audio.destination);
    osc.start(t);
    osc.stop(t + duracion);
  });
}

function crearNivel() {
  bloques = [];
  monedas = [];
  const huecos = [18, 19, 36, 37, 38, 58, 59, 76, 77, 78];
  for (let c = 0; c < 100; c++) {
    if (!huecos.includes(c)) bloques.push({ x: c * T, y: 10 * T, w: T, h: 2 * T });
  }
  [[8,7,4], [23,7,3], [28,5,3], [44,7,5], [52,5,3], [64,7,4], [70,5,3]].forEach(([c, f, n]) => {
    for (let i = 0; i < n; i++) {
      bloques.push({ x: (c + i) * T, y: f * T, w: T, h: T, ladrillo: true });
      monedas.push({ x: (c + i) * T + T / 2, y: f * T - 22 });
    }
  });
  for (let e = 1; e <= 4; e++) {
    bloques.push({ x: (84 + e) * T, y: (10 - e) * T, w: T, h: e * T, ladrillo: true });
  }
  enemigos = [[13,10,17], [30,21,35], [48,40,57], [66,61,75], [82,80,84]].map(([c, a, b]) => ({
    x: c * T, y: 10 * T - 30, w: 32, h: 30, vx: -1.5, min: a * T, max: (b + 1) * T
  }));
}

function reaparecer() {
  jugador = { x: 80, y: 300, w: 30, h: 36, vx: 0, vy: 0, enSuelo: false, mira: 1 };
  camara = 0;
}

function reiniciar() {
  puntos = 0;
  vidas = 3;
  estado = "jugando";
  crearNivel();
  reaparecer();
  actualizarMarcador();
}

function actualizarMarcador() {
  document.getElementById("monedas").textContent = puntos;
  document.getElementById("vidas").textContent = vidas;
}

function chocan(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function perderVida() {
  vidas--;
  sonar([300, 220, 150], 0.15, "sawtooth");
  actualizarMarcador();
  if (vidas <= 0) estado = "perdiste";
  else reaparecer();
}

function actualizar() {
  if (estado !== "jugando") return;
  const j = jugador;

  j.vx = (teclas.der - teclas.izq) * VELOCIDAD;
  if (j.vx) j.mira = Math.sign(j.vx);
  if (teclas.salto && j.enSuelo) { j.vy = SALTO; sonar([330, 500]); }
  j.vy = Math.min(j.vy + GRAVEDAD, 14);

  j.x = Math.max(0, Math.min(j.x + j.vx, ANCHO_NIVEL - j.w));
  for (const b of bloques) {
    if (chocan(j, b)) j.x = j.vx > 0 ? b.x - j.w : b.x + b.w;
  }
  j.y += j.vy;
  j.enSuelo = false;
  for (const b of bloques) {
    if (!chocan(j, b)) continue;
    if (j.vy > 0) { j.y = b.y - j.h; j.enSuelo = true; }
    else j.y = b.y + b.h;
    j.vy = 0;
  }

  if (j.y > canvas.height) return perderVida();

  monedas = monedas.filter(m => {
    const tomada = chocan(j, { x: m.x - 10, y: m.y - 10, w: 20, h: 20 });
    if (tomada) { puntos++; actualizarMarcador(); sonar([988, 1319]); }
    return !tomada;
  });

  for (let i = enemigos.length - 1; i >= 0; i--) {
    const e = enemigos[i];
    e.x += e.vx;
    if (e.x < e.min || e.x + e.w > e.max) e.vx *= -1;
    if (!chocan(j, e)) continue;
    if (j.vy > 0 && j.y + j.h - e.y < 18) {
      enemigos.splice(i, 1);
      j.vy = -9;
      sonar([200, 100], 0.07, "triangle");
    } else return perderVida();
  }

  if (chocan(j, meta)) { estado = "ganaste"; sonar([523, 659, 784, 1047], 0.15); }
  camara = Math.max(0, Math.min(j.x - canvas.width / 2, ANCHO_NIVEL - canvas.width));
}

function rect(color, x, y, w, h) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function circulo(color, x, y, r) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function dibujar() {
  rect("#8fd3f4", 0, 0, canvas.width, canvas.height);
  for (let i = 0; i < 9; i++) circulo("#6fbf8f", i * 280 - camara * 0.3, 440, 130);

  ctx.save();
  ctx.translate(-Math.round(camara), 0);

  for (const b of bloques) {
    if (b.ladrillo) {
      rect("#c8643c", b.x, b.y, b.w, b.h);
      ctx.strokeStyle = "#7d3820";
      ctx.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2);
    } else {
      rect("#8a5a3b", b.x, b.y, b.w, b.h);
      rect("#3f9b4f", b.x, b.y, b.w, 10);
    }
  }

  for (const m of monedas) {
    circulo("#ffc43d", m.x, m.y, 10);
    rect("#b57f00", m.x - 2, m.y - 6, 4, 12);
  }

  for (const e of enemigos) {
    circulo("#7b4bb7", e.x + 16, e.y + 16, 16);
    circulo("#fff", e.x + 10, e.y + 12, 5);
    circulo("#fff", e.x + 22, e.y + 12, 5);
    circulo("#000", e.x + 10, e.y + 13, 2);
    circulo("#000", e.x + 22, e.y + 13, 2);
  }

  rect("#fdf6e3", meta.x, meta.y, 6, meta.h);
  rect("#e63946", meta.x + 6, meta.y, 50, 32);

  const j = jugador;
  ctx.save();
  ctx.translate(j.x + j.w / 2, j.y);
  ctx.scale(j.mira, 1);
  rect("#f47b20", -15, 8, 30, 28);
  ctx.fillStyle = "#f47b20";
  ctx.beginPath();
  ctx.moveTo(-15, 10); ctx.lineTo(-10, -4); ctx.lineTo(-2, 10);
  ctx.moveTo(2, 10); ctx.lineTo(10, -4); ctx.lineTo(15, 10);
  ctx.fill();
  rect("#fdf6e3", 0, 22, 15, 10);
  circulo("#000", 7, 16, 3);
  circulo("#000", 14, 23, 3);
  ctx.restore();
  ctx.restore();

  if (estado !== "jugando") {
    rect("rgba(20,28,50,0.8)", 0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#fdf6e3";
    ctx.textAlign = "center";
    ctx.font = "bold 40px Trebuchet MS";
    ctx.fillText(estado === "ganaste" ? "¡Ganaste!" : "Fin del juego", 400, 220);
    ctx.font = "20px Trebuchet MS";
    ctx.fillText("Presiona R o el botón Reiniciar", 400, 265);
  }
}

const mapa = { ArrowLeft: "izq", KeyA: "izq", ArrowRight: "der", KeyD: "der",
               ArrowUp: "salto", KeyW: "salto", Space: "salto" };

addEventListener("keydown", ev => {
  if (mapa[ev.code]) { teclas[mapa[ev.code]] = true; ev.preventDefault(); }
  if (ev.code === "KeyR") reiniciar();
});
addEventListener("keyup", ev => {
  if (mapa[ev.code]) teclas[mapa[ev.code]] = false;
});
addEventListener("blur", () => Object.keys(teclas).forEach(k => teclas[k] = false));

document.querySelectorAll("[data-tecla]").forEach(boton => {
  const poner = valor => () => teclas[boton.dataset.tecla] = valor;
  boton.addEventListener("pointerdown", poner(true));
  ["pointerup", "pointerleave", "pointercancel"].forEach(t => boton.addEventListener(t, poner(false)));
});
document.getElementById("reiniciar").addEventListener("click", ev => {
  reiniciar();
  ev.target.blur();
});

let anterior = 0, acumulado = 0;
function bucle(ahora) {
  acumulado += Math.min(ahora - anterior, 100);
  anterior = ahora;
  while (acumulado >= 1000 / 60) { actualizar(); acumulado -= 1000 / 60; }
  dibujar();
  requestAnimationFrame(bucle);
}

reiniciar();
requestAnimationFrame(bucle);
