script.js


/* ---------- Fallback for Canvas roundRect ---------- */
if (!CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function(x, y, w, h, r) {
    if (typeof r === 'undefined') r = 0;
    if (typeof r === 'number') r = { tl: r, tr: r, br: r, bl: r };
    this.beginPath();
    this.moveTo(x + r.tl, y);
    this.lineTo(x + w - r.tr, y);
    this.quadraticCurveTo(x + w, y, x + w, y + r.tr);
    this.lineTo(x + w, y + h - r.br);
    this.quadraticCurveTo(x + w, y + h, x + w - r.br, y + h);
    this.lineTo(x + r.bl, y + h);
    this.quadraticCurveTo(x, y + h, x, y + h - r.bl);
    this.lineTo(x, y + r.tl);
    this.quadraticCurveTo(x, y, x + r.tl, y);
    this.closePath();
    return this;
  };
}




/* ---------- Web Audio synth ---------- */
class WebAudioSynth {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }




  init() {
    if (!this.ctx) {
      const A = window.AudioContext || window.webkitAudioContext;
      if (A) this.ctx = new A();
    }
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
  }




  playTone(f, type = "sine", d = 0.1, v = 0.2) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;




    try {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const t = this.ctx.currentTime;




      o.type = type;
      o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(v, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);




      o.connect(g);
      g.connect(this.ctx.destination);
      o.start();
      o.stop(t + d);
    } catch (e) {}
  }




  doorChime() {
    this.playTone(523.25, "sine", 0.15);
    setTimeout(() => this.playTone(659.25, "sine", 0.25), 100);
  }




  footstep() {
    this.playTone(160, "triangle", 0.04, 0.04);
  }




  itemAdd() {
    this.playTone(587.33, "triangle", 0.08, 0.18);
  }




  undoPop() {
    this.playTone(220, "sawtooth", 0.12, 0.15);
  }




  submitSuccess() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
      setTimeout(() => this.playTone(f, "triangle", 0.18), i * 60)
    );
  }




  mistakeBuzzer() {
    this.playTone(130, "sawtooth", 0.35, 0.3);
  }




  truckHorn() {
    this.playTone(180, "sawtooth", 0.35, 0.2);
    setTimeout(() => this.playTone(220, "sawtooth", 0.35, 0.2), 120);
  }




  delivery() {
    [392, 523.25, 659.25].forEach((f, i) =>
      setTimeout(() => this.playTone(f, "triangle", 0.15, 0.2), i * 80)
    );
  }
}




const audio = new WebAudioSynth();




function toggleAudio() {
  audio.muted = !audio.muted;
  document.getElementById("btn-audio").firstChild.textContent = audio.muted ? "🔇 " : "🔊 ";
  document.getElementById("audio-text").innerText = audio.muted ? "Audio OFF" : "Audio ON";
}




/* ---------- Models ---------- */
class MenuItem {
  constructor(name, pointValue, emoji, drawType) {
    this.name = name;
    this.pointValue = pointValue;
    this.emoji = emoji;
    this.drawType = drawType;
  }
}




class Order {
  constructor(items) {
    this.id = Math.floor(Math.random() * 1e6);
    this.items = [...items];
    this.totalPoints = items.reduce((s, i) => s + i.pointValue, 0);




    const pick = a => a[Math.floor(Math.random() * a.length)];
    this.skin = pick(["#f8d7da", "#f5d0a9", "#d4a373", "#8d5524", "#c68642"]);
    this.hairColor = pick(["#2c1609", "#e6be8a", "#8d021f", "#4a4a4a", "#111111"]);
    this.shirtColor = pick(["#ef4444", "#3b82f6", "#10b981", "#f59e0b", "#8b5cf6", "#ec4899"]);
    this.state = "WALKING_IN";
  }
}




const menuMap = new Map();
const menuList = [];




let orderQueue = [];
let currentTray = [];
let score = 0;
let mistakes = 0;
let timeLeft = 60;
let highScore = 0;
let gameTimer = null;




const stock = new Map();
const menuButtons = new Map();
const START_STOCK = 5;
const IMPORT_QTY = 4;




let gameActive = false;
let roundId = 0;
let lastFrame = performance.now();




const COUNTRIES = [
  { code: "USA", flag: "🇺🇸", color: "#2563eb", items: ["Burger", "Fries"] },
  { code: "Japan", flag: "🇯🇵", color: "#dc2626", items: ["Chicken", "Soda"] },
  { code: "Italy", flag: "🇮🇹", color: "#16a34a", items: ["Sundae", "Burger"] }
];




const truck = {
  state: "idle",
  x: -150,
  t: 0,
  country: null,
  note: "",
  noteT: 0
};




const importButtons = [];




/* ---------- Renderer ---------- */
let canvas;
let ctx;
let particles = [];
let doorOpenFactor = 0;
let activeCustomerActor = null;




let VW = 500;
let VH = 395;
let SC = 1;
let frameDt = 0;




class CustomerActor {
  constructor(order) {
    this.order = order;
    this.isoX = 1.0;
    this.isoY = 5.8;
    this.targetX = 4.0;
    this.targetY = 2.8;
    this.stepPhase = 0;
    this.isLeaving = false;
    this.mood = "neutral";
    this.maxPatience = 12 + 7 * order.items.length;
    this.patience = this.maxPatience;
  }




  update() {
    const speed = 0.038;
    const dx = this.targetX - this.isoX;
    const dy = this.targetY - this.isoY;
    const dist = Math.hypot(dx, dy);




    if (dist > 0.05) {
      this.isoX += (dx / dist) * speed;
      this.isoY += (dy / dist) * speed;




      const prevSin = Math.sin(this.stepPhase);
      this.stepPhase += 0.22;
      if (prevSin <= 0.85 && Math.sin(this.stepPhase) > 0.85) {
        audio.footstep();
      }
    } else {
      this.isoX = this.targetX;
      this.isoY = this.targetY;




      if (!this.isLeaving) {
        this.order.state = "AT_COUNTER";
        if (gameActive) {
          this.patience -= frameDt;
          if (this.patience <= 0) customerTimedOut();
        }
      }
    }




    doorOpenFactor = this.isoY > 4.8
      ? Math.min(1, doorOpenFactor + 0.1)
      : Math.max(0, doorOpenFactor - 0.05);
  }




  setLeaving(happy = true) {
    this.isLeaving = true;
    this.mood = happy ? "happy" : "angry";
    this.targetX = 7.2;
    this.targetY = 5.8;
    this.order.state = happy ? "WALKING_OUT_HAPPY" : "WALKING_OUT_ANGRY";
  }
}




function initCanvas() {
  canvas = document.getElementById("iso-canvas");
  ctx = canvas.getContext("2d");
  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);
}




function resizeCanvas() {
  const c = document.getElementById("game-canvas-container");
  if (!c || !canvas) return;
  if (c.clientWidth > 0 && (canvas.width !== c.clientWidth || canvas.height !== c.clientHeight)) {
    canvas.width = c.clientWidth;
    canvas.height = c.clientHeight;
  }
}




function isoToScreen(x, y) {
  return {
    x: VW * 0.5 + (x - y) * 30,
    y: 85 + (x + y) * 15
  };
}




function drawFoodOnCanvas(c, x, y, type) {
  c.save();
  c.translate(x, y);




  if (type === "burger") {
    c.fillStyle = "#d97706";
    c.beginPath();
    c.ellipse(0, 4, 14, 6, 0, 0, Math.PI * 2);
    c.fill();




    c.fillStyle = "#451a03";
    c.beginPath();
    c.ellipse(0, 0, 15, 6, 0, 0, Math.PI * 2);
    c.fill();




    c.fillStyle = "#fbbf24";
    c.fillRect(-12, -3, 24, 3);




    c.fillStyle = "#22c55e";
    c.fillRect(-13, -5, 26, 2);




    c.fillStyle = "#f59e0b";
    c.beginPath();
    c.ellipse(0, -9, 15, 8, 0, 0, Math.PI * 2);
    c.fill();




    c.fillStyle = "#fef3c7";
    c.fillRect(-5, -13, 2, 2);
    c.fillRect(3, -11, 2, 2);
  } else if (type === "fries") {
    c.fillStyle = "#ef4444";
    c.beginPath();
    c.moveTo(-10, 8);
    c.lineTo(10, 8);
    c.lineTo(12, -8);
    c.lineTo(-12, -8);
    c.fill();




    c.fillStyle = "#fbbf24";
    for (let i = -8; i <= 8; i += 4) c.fillRect(i, -18, 3, 12);
  } else if (type === "soda") {
    c.fillStyle = "#0284c7";
    c.beginPath();
    c.moveTo(-9, 10);
    c.lineTo(9, 10);
    c.lineTo(11, -12);
    c.lineTo(-11, -12);
    c.fill();




    c.strokeStyle = "#f43f5e";
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(0, -12);
    c.lineTo(6, -22);
    c.stroke();
  } else if (type === "chicken") {
    c.fillStyle = "#fde047";
    c.beginPath();
    c.arc(8, 6, 3, 0, Math.PI * 2);
    c.fill();




    c.fillStyle = "#b45309";
    c.beginPath();
    c.ellipse(-2, -2, 12, 8, -0.3, 0, Math.PI * 2);
    c.fill();
  } else if (type === "sundae") {
    c.fillStyle = "#e0f2fe";
    c.beginPath();
    c.moveTo(-8, 8);
    c.lineTo(8, 8);
    c.lineTo(10, -6);
    c.lineTo(-10, -6);
    c.fill();




    c.fillStyle = "#f8fafc";
    c.beginPath();
    c.arc(0, -8, 9, 0, Math.PI * 2);
    c.fill();




    c.fillStyle = "#dc2626";
    c.beginPath();
    c.arc(0, -16, 4, 0, Math.PI * 2);
    c.fill();
  }




  c.restore();
}




function updateSmokeParticles() {
  if (Math.random() < 0.35) {
    particles.push({
      x: 6.2 + (Math.random() * 0.3 - 0.15),
      y: 1.2 + (Math.random() * 0.3 - 0.15),
      z: 18,
      alpha: 0.7,
      size: 3 + Math.random() * 4
    });
  }




  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.z += 0.55;
    p.alpha -= 0.016;
    if (p.alpha <= 0) particles.splice(i, 1);
  }
}




const WALL_H = 128;
const TABLES = [[0.9, 2.3], [2.3, 0.9], [6.9, 3.1], [6.6, 1.0]];
const PLANTS = [[0.2, 0.6], [7.5, 4.4]];




function drawRoomShell(W, H) {
  let g = ctx.createLinearGradient(0, 0, 0, WALL_H);
  g.addColorStop(0, "#16403a");
  g.addColorStop(1, "#245a50");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, WALL_H);




  ctx.fillStyle = "rgba(255,255,255,0.045)";
  for (let x = 0; x < W; x += 26) ctx.fillRect(x, 0, 12, WALL_H);




  ctx.fillStyle = "#5b3622";
  ctx.fillRect(0, 92, W, WALL_H - 92);
  ctx.fillStyle = "#7a4a2e";
  ctx.fillRect(0, 90, W, 4);




  ctx.strokeStyle = "rgba(0,0,0,0.3)";
  ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 44) ctx.strokeRect(x + 6, 98, 32, 24);




  ctx.fillStyle = "#2e1a10";
  ctx.fillRect(0, WALL_H - 4, W, 4);




  g = ctx.createLinearGradient(0, WALL_H, 0, H);
  g.addColorStop(0, "#4d2f1b");
  g.addColorStop(1, "#2b180e");
  ctx.fillStyle = g;
  ctx.fillRect(0, WALL_H, W, H - WALL_H);




  ctx.strokeStyle = "rgba(0,0,0,0.28)";
  for (let y = WALL_H + 12; y < H; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
}




function drawFloorTiles() {
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 8; c++) {
      const p = isoToScreen(c, r);




      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + 30, p.y + 15);
      ctx.lineTo(p.x, p.y + 30);
      ctx.lineTo(p.x - 30, p.y + 15);
      ctx.closePath();




      ctx.fillStyle = (c + r) % 2 === 0
        ? "rgba(236,224,196,0.78)"
        : "rgba(120,28,36,0.78)";




      ctx.fill();
      ctx.strokeStyle = "rgba(0,0,0,0.25)";
      ctx.stroke();
    }
  }
}




function drawWindow(x, y) {
  const w = 74, h = 60;
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, "#1b2a5c");
  g.addColorStop(0.7, "#e0734f");
  g.addColorStop(1, "#f6b85f");




  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);




  ctx.fillStyle = "rgba(20,18,40,0.8)";
  [[4, 26, 12], [18, 18, 14], [34, 30, 10], [46, 14, 13], [61, 24, 11]]
    .forEach(([bx, bh, bw]) => ctx.fillRect(x + bx, y + h - bh, bw, bh));




  ctx.strokeStyle = "#e8dcc4";
  ctx.lineWidth = 4;
  ctx.strokeRect(x, y, w, h);




  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.moveTo(x, y + h / 2);
  ctx.lineTo(x + w, y + h / 2);
  ctx.stroke();




  ctx.fillStyle = "#b4232c";
  ctx.beginPath();
  ctx.moveTo(x - 6, y - 4);
  ctx.lineTo(x + 16, y - 4);
  ctx.quadraticCurveTo(x + 6, y + h / 2, x + 14, y + h + 2);
  ctx.lineTo(x - 6, y + h + 2);
  ctx.fill();




  ctx.beginPath();
  ctx.moveTo(x + w + 6, y - 4);
  ctx.lineTo(x + w - 16, y - 4);
  ctx.quadraticCurveTo(x + w - 6, y + h / 2, x + w - 14, y + h + 2);
  ctx.lineTo(x + w + 6, y + h + 2);
  ctx.fill();




  ctx.fillStyle = "#7a4a2e";
  ctx.fillRect(x - 10, y - 8, w + 20, 5);
}




function drawWallDecor(W) {
  drawWindow(W * 0.07, 22);
  drawWindow(W * 0.93 - 74, 22);




  const nx = W * 0.5;
  ctx.save();
  ctx.shadowColor = "#ff3d8b";
  ctx.shadowBlur = 14;
  ctx.strokeStyle = "#ff3d8b";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(nx - 46, 18, 92, 30, 8);
  ctx.stroke();




  ctx.fillStyle = "#ffd1e4";
  ctx.font = "700 18px Fredoka, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("DINER", nx, 40);
  ctx.restore();




  const cx = W * 0.3;
  ctx.fillStyle = "#7a4a2e";
  ctx.fillRect(cx - 34, 20, 68, 52);
  ctx.fillStyle = "#1d2a26";
  ctx.fillRect(cx - 30, 24, 60, 44);




  ctx.fillStyle = "#f1f5f9";
  ctx.font = "700 9px Fira Code, monospace";
  ctx.textAlign = "center";
  ctx.fillText("TODAY", cx, 36);




  ctx.font = "14px sans-serif";
  ctx.fillText("🍔🍟🥤", cx, 54);
  ctx.font = "11px sans-serif";
  ctx.fillText("🍗🍦", cx, 64);




  const kx = W * 0.7, ky = 44, d = new Date();
  ctx.fillStyle = "#f8fafc";
  ctx.beginPath();
  ctx.arc(kx, ky, 17, 0, Math.PI * 2);
  ctx.fill();




  ctx.lineWidth = 3;
  ctx.strokeStyle = "#b4232c";
  ctx.stroke();




  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 2;




  const hr = ((d.getHours() % 12) + d.getMinutes() / 60) * Math.PI / 6 - Math.PI / 2;
  const mn = d.getMinutes() * Math.PI / 30 - Math.PI / 2;




  ctx.beginPath();
  ctx.moveTo(kx, ky);
  ctx.lineTo(kx + Math.cos(hr) * 8, ky + Math.sin(hr) * 8);
  ctx.stroke();




  ctx.beginPath();
  ctx.moveTo(kx, ky);
  ctx.lineTo(kx + Math.cos(mn) * 12, ky + Math.sin(mn) * 12);
  ctx.stroke();
}




function drawPendantLamps(W) {
  [0.18, 0.4, 0.6, 0.82].forEach(f => {
    const x = W * f, y = 26 + (f * 10 % 7);




    ctx.strokeStyle = "#222";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, y);
    ctx.stroke();




    ctx.fillStyle = "#d4a017";
    ctx.beginPath();
    ctx.moveTo(x - 5, y);
    ctx.lineTo(x + 5, y);
    ctx.lineTo(x + 13, y + 12);
    ctx.lineTo(x - 13, y + 12);
    ctx.closePath();
    ctx.fill();




    const g = ctx.createRadialGradient(x, y + 14, 2, x, y + 14, 56);
    g.addColorStop(0, "rgba(255,214,120,0.35)");
    g.addColorStop(1, "rgba(255,214,120,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - 56, y - 40, 112, 150);




    ctx.fillStyle = "#fff3c4";
    ctx.beginPath();
    ctx.ellipse(x, y + 13, 8, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
  });
}




function drawTable(p, seed) {
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 16, 32, 10, 0, 0, Math.PI * 2);
  ctx.fill();




  [-1, 1].forEach(s => {
    const cx = p.x + s * 38, cy = p.y + 4;
    ctx.fillStyle = "#6b3d22";
    ctx.fillRect(cx - 6, cy - 20, 12, 18);




    ctx.fillStyle = "#9a5a34";
    ctx.beginPath();
    ctx.ellipse(cx, cy, 11, 5, 0, 0, Math.PI * 2);
    ctx.fill();




    ctx.fillStyle = "#4a2915";
    ctx.fillRect(cx - 8, cy, 3, 9);
    ctx.fillRect(cx + 5, cy, 3, 9);
  });




  ctx.fillStyle = "#2e1a10";
  ctx.fillRect(p.x - 3, p.y - 2, 6, 18);




  ctx.fillStyle = "#b4232c";
  ctx.beginPath();
  ctx.ellipse(p.x, p.y - 8, 28, 12, 0, 0, Math.PI * 2);
  ctx.fill();




  ctx.fillStyle = "#f3e9d2";
  ctx.beginPath();
  ctx.ellipse(p.x, p.y - 9, 22, 9, 0, 0, Math.PI * 2);
  ctx.fill();




  ctx.textAlign = "center";
  ctx.font = "13px sans-serif";
  ctx.fillText(seed % 2 ? "🍽️" : "🥗", p.x - 6, p.y - 4);
  ctx.font = "12px sans-serif";
  ctx.fillText("🕯️", p.x + 11, p.y - 9);
}




function drawPlant(p) {
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 14, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();




  ctx.textAlign = "center";
  ctx.font = "34px sans-serif";
  ctx.fillText("🪴", p.x, p.y + 12);
}




function drawCounterAndKitchen() {
  const a = isoToScreen(3.5, 2);
  const b = isoToScreen(5.5, 2);




  ctx.fillStyle = "#6b3d22";
  ctx.fillRect(a.x - 32, a.y + 6, b.x - a.x + 64, 26);
  ctx.strokeStyle = "#4a2915";
  ctx.strokeRect(a.x - 32, a.y + 6, b.x - a.x + 64, 26);




  ctx.beginPath();
  ctx.moveTo(a.x - 32, a.y);
  ctx.lineTo(b.x + 32, b.y);
  ctx.lineTo(b.x + 32, b.y + 8);
  ctx.lineTo(a.x - 32, a.y + 8);
  ctx.closePath();
  ctx.fillStyle = "#d9a066";
  ctx.fill();
  ctx.strokeStyle = "#b4783f";
  ctx.stroke();




  const r = isoToScreen(4.5, 2);
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(r.x - 10, r.y - 20, 20, 14);
  ctx.fillStyle = "#38bdf8";
  ctx.fillRect(r.x - 8, r.y - 18, 16, 9);




  const t = isoToScreen(5.2, 2);
  ctx.fillStyle = "#94a3b8";
  ctx.fillRect(t.x - 18, t.y - 8, 36, 14);
  ctx.strokeStyle = "#e2e8f0";
  ctx.strokeRect(t.x - 18, t.y - 8, 36, 14);




  currentTray.forEach((it, i) =>
    drawFoodOnCanvas(ctx, t.x, t.y - 12 - i * 12, it.drawType)
  );




  const k = isoToScreen(6.2, 1.2);
  ctx.fillStyle = "#334155";
  ctx.fillRect(k.x - 22, k.y - 26, 44, 22);
  ctx.fillStyle = "#ef4444";
  ctx.fillRect(k.x - 18, k.y - 24, 18, 16);
  ctx.fillStyle = "#eab308";
  ctx.fillRect(k.x + 2, k.y - 24, 16, 16);




  updateSmokeParticles();




  particles.forEach(p => {
    const q = isoToScreen(p.x, p.y);
    ctx.fillStyle = `rgba(241,245,249,${p.alpha})`;
    ctx.beginPath();
    ctx.arc(q.x, q.y - p.z, p.size, 0, Math.PI * 2);
    ctx.fill();
  });
}




function drawCustomerBody(cu) {
  const pos = isoToScreen(cu.isoX, cu.isoY);
  const o = cu.order;




  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath();
  ctx.ellipse(pos.x, pos.y + 10, 15, 6, 0, 0, Math.PI * 2);
  ctx.fill();




  const leg = Math.sin(cu.stepPhase) * 5;
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(pos.x - 5, pos.y);
  ctx.lineTo(pos.x - 5 + leg, pos.y + 12);
  ctx.moveTo(pos.x + 5, pos.y);
  ctx.lineTo(pos.x + 5 - leg, pos.y + 12);
  ctx.stroke();




  ctx.fillStyle = o.shirtColor;
  ctx.beginPath();
  ctx.roundRect(pos.x - 10, pos.y - 18, 20, 18, 4);
  ctx.fill();




  ctx.fillStyle = o.skin;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y - 25, 10, 0, Math.PI * 2);
  ctx.fill();




  ctx.fillStyle = o.hairColor;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y - 28, 10, Math.PI, Math.PI * 2);
  ctx.fill();
}




function drawCustomerBubble(cu) {
  const pos = isoToScreen(cu.isoX, cu.isoY);
  ctx.textAlign = "center";




  if (cu.order.state === "AT_COUNTER" && !cu.isLeaving) {
    const bx = pos.x + 28, by = pos.y - 50;




    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.roundRect(bx - 40, by - 24, 84, 46, 10);
    ctx.fill();




    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 2;
    ctx.stroke();




    ctx.beginPath();
    ctx.moveTo(bx - 18, by + 22);
    ctx.lineTo(bx - 28, by + 30);
    ctx.lineTo(bx - 8, by + 22);
    ctx.fillStyle = "#fff";
    ctx.fill();




    ctx.font = "15px sans-serif";
    ctx.fillStyle = "#0f172a";
    ctx.fillText(cu.order.items.map(i => i.emoji).join(""), bx + 2, by - 4);




    const pr = Math.max(0, cu.patience / cu.maxPatience);
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(bx - 34, by + 6, 54, 7);




    ctx.fillStyle = pr > 0.5 ? "#22c55e" : pr > 0.25 ? "#f59e0b" : "#ef4444";
    ctx.fillRect(bx - 34, by + 6, 54 * pr, 7);




    ctx.font = "bold 9px Fira Code, monospace";
    ctx.fillStyle = "#0f172a";
    ctx.textAlign = "left";
    ctx.fillText(Math.ceil(Math.max(0, cu.patience)) + "s", bx + 24, by + 13);
    ctx.textAlign = "center";
  } else if (cu.isLeaving) {
    ctx.font = "22px sans-serif";
    ctx.fillText(cu.mood === "happy" ? "🥰" : "😡", pos.x, pos.y - 42);
  }
}




function drawDoors() {
  const slide = doorOpenFactor * 14;
  const e = isoToScreen(1, 6);




  ctx.fillStyle = "rgba(6,182,212,0.3)";
  ctx.fillRect(e.x - 28 - slide, e.y - 48, 12, 42);
  ctx.strokeStyle = "#06b6d4";
  ctx.lineWidth = 1;
  ctx.strokeRect(e.x - 28 - slide, e.y - 48, 12, 42);




  ctx.fillStyle = "#e0f2fe";
  ctx.font = "bold 9px Fira Code, monospace";
  ctx.textAlign = "left";
  ctx.fillText("ENTRANCE", e.x - 36, e.y - 52);




  const x = isoToScreen(7, 6);
  ctx.fillStyle = "rgba(255,0,85,0.3)";
  ctx.fillRect(x.x + 12 + slide, x.y - 48, 12, 42);
  ctx.strokeStyle = "#ff0055";
  ctx.lineWidth = 1;
  ctx.strokeRect(x.x + 12 + slide, x.y - 48, 12, 42);




  ctx.fillStyle = "#ffe4ec";
  ctx.fillText("EXIT", x.x + 10, x.y - 52);
}




function drawStreet() {
  const y = VH - 64;




  ctx.fillStyle = "#8b8f98";
  ctx.fillRect(0, y - 10, VW, 10);
  ctx.fillStyle = "#4b5563";
  ctx.fillRect(0, y - 12, VW, 2);
  ctx.fillStyle = "#2b2f3a";
  ctx.fillRect(0, y, VW, 64);




  ctx.fillStyle = "#e5e7eb";
  for (let x = 10; x < VW; x += 48) ctx.fillRect(x, y + 34, 26, 3);
}




function drawTruck() {
  if (truck.state === "idle" || !truck.country) return;




  const c = truck.country, x = truck.x, y = VH - 38;




  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath();
  ctx.ellipse(x + 62, y + 32, 70, 6, 0, 0, Math.PI * 2);
  ctx.fill();




  ctx.fillStyle = "#374151";
  ctx.fillRect(x, y + 18, 128, 6);




  ctx.fillStyle = c.color;
  ctx.fillRect(x + 2, y - 28, 92, 44);




  ctx.strokeStyle = "rgba(0,0,0,0.25)";
  ctx.lineWidth = 1;




  for (let i = 10; i < 92; i += 8) {
    ctx.beginPath();
    ctx.moveTo(x + 2 + i, y - 28);
    ctx.lineTo(x + 2 + i, y + 16);
    ctx.stroke();
  }




  ctx.textAlign = "center";
  ctx.fillStyle = "#fff";
  ctx.font = "bold 10px Fira Code, monospace";
  ctx.fillText(c.code.toUpperCase() + " CARGO", x + 50, y - 12);




  ctx.font = "16px sans-serif";
  ctx.fillText(c.flag, x + 50, y + 8);




  if (truck.state === "unloading") {
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.fillRect(x + 2, y - 28, 7, 44);
    ctx.font = "16px sans-serif";




    c.items.forEach((n, i) => {
      ctx.fillText(
        menuMap.get(n).emoji,
        x - 14 - i * 20,
        y + 14 - Math.abs(Math.sin(truck.t * 7 + i)) * 10
      );
    });
  }




  ctx.fillStyle = "#f59e0b";
  ctx.fillRect(x + 96, y - 14, 30, 38);
  ctx.fillStyle = "#bae6fd";
  ctx.fillRect(x + 110, y - 8, 14, 12);
  ctx.fillStyle = "#fef08a";
  ctx.fillRect(x + 124, y + 14, 4, 5);




  [20, 78, 110].forEach(wx => {
    ctx.fillStyle = "#111827";
    ctx.beginPath();
    ctx.arc(x + wx, y + 26, 8, 0, Math.PI * 2);
    ctx.fill();




    ctx.fillStyle = "#9ca3af";
    ctx.beginPath();
    ctx.arc(x + wx, y + 26, 3, 0, Math.PI * 2);
    ctx.fill();
  });




  if (truck.noteT > 0) {
    ctx.font = "bold 13px sans-serif";
    const w = ctx.measureText(truck.note).width + 16;




    ctx.fillStyle = "rgba(15,23,42,0.92)";
    ctx.beginPath();
    ctx.roundRect(x + 62 - w / 2, y - 62, w, 22, 8);
    ctx.fill();




    ctx.fillStyle = "#fde047";
    ctx.fillText(truck.note, x + 62, y - 46);
  }
}




function renderCanvasScene() {
  if (!ctx) return;




  resizeCanvas();




  const nowT = performance.now();
  frameDt = Math.min(0.1, (nowT - lastFrame) / 1000);
  lastFrame = nowT;




  const W = canvas.width || 500;
  const H = canvas.height || 395;
  SC = Math.max(0.6, Math.min(W / 500, H / 395, 1.3));
  VW = W / SC;
  VH = H / SC;




  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.setTransform(SC, 0, 0, SC, 0, 0);




  drawRoomShell(VW, VH);
  drawWallDecor(VW);
  drawFloorTiles();
  drawStreet();
  drawPendantLamps(VW);




  if (activeCustomerActor) activeCustomerActor.update();
  updateTruck();




  const items = [{ d: 6, fn: drawCounterAndKitchen }];




  TABLES.forEach(([x, y], i) =>
    items.push({ d: x + y, fn: () => drawTable(isoToScreen(x, y), i) })
  );




  PLANTS.forEach(([x, y]) =>
    items.push({ d: x + y, fn: () => drawPlant(isoToScreen(x, y)) })
  );




  if (activeCustomerActor) {
    items.push({
      d: activeCustomerActor.isoX + activeCustomerActor.isoY,
      fn: () => drawCustomerBody(activeCustomerActor)
    });
  }




  items.sort((a, b) => a.d - b.d).forEach(o => o.fn());




  drawTruck();
  drawDoors();




  if (activeCustomerActor) drawCustomerBubble(activeCustomerActor);




  requestAnimationFrame(renderCanvasScene);
}




/* ---------- Init & Menu (HashMap) ---------- */
function addMenuItem(name, points, emoji, drawType) {
  const item = new MenuItem(name, points, emoji, drawType);
  menuMap.set(name, item);
  menuList.push(item);
}




function initGameEngine() {
  addMenuItem("Burger", 150, "🍔", "burger");
  addMenuItem("Fries", 80, "🍟", "fries");
  addMenuItem("Soda", 50, "🥤", "soda");
  addMenuItem("Chicken", 200, "🍗", "chicken");
  addMenuItem("Sundae", 90, "🍦", "sundae");




  const panel = document.getElementById("menu-button-panel");
  panel.innerHTML = "";




  menuMap.forEach((item, name) => {
    const b = document.createElement("button");
    b.className = "px-3 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 font-bold text-xs sm:text-sm rounded-xl transition active:scale-95 flex items-center gap-1.5";
    b.innerHTML = `<span class="text-base">${item.emoji}</span><span>${name}</span><span class="stock-badge mono text-[10px] px-1.5 py-0.5 rounded-full border bg-slate-950 border-slate-600">x${START_STOCK}</span>`;
    b.onclick = () => addItemToTray(name);
    panel.appendChild(b);
    menuButtons.set(name, b);
    stock.set(name, START_STOCK);
  });




  const ip = document.getElementById("import-panel");
  ip.innerHTML = "";
  importButtons.length = 0;




  COUNTRIES.forEach((c, i) => {
    const b = document.createElement("button");
    b.className = "px-2.5 py-1.5 bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 border border-sky-500/40 font-bold text-xs rounded-xl transition active:scale-95 flex items-center gap-1";
    b.innerHTML = `${c.flag} ${c.code}<span class="mono text-[10px]">${c.items.map(n => menuMap.get(n).emoji).join("")}</span>`;
    b.onclick = () => startImport(i);
    ip.appendChild(b);
    importButtons.push(b);
  });




  refreshImportButtons();




  try {
    const s = localStorage.getItem("overclocked_highscore");
    if (s) highScore = parseInt(s, 10);
  } catch (e) {}




  document.getElementById("lbl-hud-highscore").innerText = highScore;




  initCanvas();
  renderCanvasScene();
}




/* ---------- Street, Import Truck & Patience ---------- */
function setTruckStatus(m) {
  const e = document.getElementById("truck-status");
  if (e) e.textContent = m;
}




function refreshImportButtons() {
  importButtons.forEach(b => {
    b.disabled = !gameActive || truck.state !== "idle";
    b.classList.toggle("opacity-50", b.disabled);
  });
}




function startImport(i) {
  if (!gameActive || truck.state !== "idle") return;




  const c = COUNTRIES[i];
  truck.country = c;
  truck.state = "arriving";
  truck.x = -150;
  truck.t = 0;




  audio.truckHorn();
  setTruckStatus(`${c.flag} ${c.code} truck is on the way...`);
  refreshImportButtons();
}




function deliverImport() {
  const c = truck.country;
  c.items.forEach(n => stock.set(n, (stock.get(n) || 0) + IMPORT_QTY));




  truck.note = c.items.map(n => "+" + IMPORT_QTY + " " + menuMap.get(n).emoji).join("  ");
  truck.noteT = 3;




  audio.delivery();
  setTruckStatus(`Delivered from ${c.code}!`);
  updateDisplay();
}




function updateTruck() {
  if (truck.noteT > 0) truck.noteT -= frameDt;




  const stop = (VW - 130) / 2;




  if (truck.state === "arriving") {
    truck.x += (stop - truck.x) * 0.045 + 1.2;




    if (truck.x >= stop - 1.5) {
      truck.x = stop;
      truck.state = "unloading";
      truck.t = 0;
      setTruckStatus("Unloading container...");
    }
  } else if (truck.state === "unloading") {
    truck.t += frameDt;




    if (truck.t >= 2) {
      deliverImport();
      truck.state = "leaving";
    }
  } else if (truck.state === "leaving") {
    truck.x += Math.max(2, (truck.x - stop) * 0.05 + 2);




    if (truck.x > VW + 20) {
      truck.state = "idle";
      setTruckStatus("Truck ready");
      refreshImportButtons();
    }
  }
}




function customerTimedOut() {
  if (!gameActive || !activeCustomerActor || activeCustomerActor.isLeaving) return;




  audio.mistakeBuzzer();
  mistakes++;
  activeCustomerActor.setLeaving(false);




  const rid = roundId;
  setTimeout(() => {
    if (!gameActive || rid !== roundId || !orderQueue.length) return;
    orderQueue.shift();
    generateNewOrder();
    activeCustomerActor = null;
    updateDisplay();
  }, 1000);
}




/* ---------- Fisher-Yates Shuffle ---------- */
function fisherYatesShuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
}




function generateNewOrder() {
  fisherYatesShuffle(menuList);
  const n = 1 + Math.floor(Math.random() * 3);
  orderQueue.push(new Order(menuList.slice(0, n)));
}




/* ---------- Controller ---------- */
function startGameRound() {
  score = 0;
  mistakes = 0;
  timeLeft = 60;
  orderQueue = [];
  currentTray = [];
  activeCustomerActor = null;




  roundId++;
  gameActive = true;
  menuList.forEach(m => stock.set(m.name, START_STOCK));




  truck.state = "idle";
  truck.x = -150;
  truck.noteT = 0;
  setTruckStatus("Truck ready");
  refreshImportButtons();




  for (let i = 0; i < 3; i++) generateNewOrder();




  showScreen("screen-gameplay");
  updateDisplay();




  document.getElementById("btn-quit").classList.remove("hidden");




  clearInterval(gameTimer);
  gameTimer = setInterval(() => {
    timeLeft--;
    updateDisplay();
    if (timeLeft <= 0) endGameRound();
  }, 1000);
}




function quitToMainMenu() {
  gameActive = false;
  clearInterval(gameTimer);
  document.getElementById("btn-quit").classList.add("hidden");
  showScreen("screen-main-menu");
}




function endGameRound() {
  gameActive = false;
  clearInterval(gameTimer);
  document.getElementById("btn-quit").classList.add("hidden");




  if (score > highScore) {
    highScore = score;
    try {
      localStorage.setItem("overclocked_highscore", highScore);
    } catch (e) {}
    document.getElementById("lbl-hud-highscore").innerText = highScore;
    alert(`🎉 NEW HIGH SCORE!\nFinal Score: ${score} pts`);
  } else {
    alert(`⏰ TIME'S UP!\nFinal Score: ${score} pts`);
  }




  showScreen("screen-main-menu");
}




function addItemToTray(name) {
  if (gameActive && menuMap.has(name) && stock.get(name) > 0) {
    stock.set(name, stock.get(name) - 1);
    currentTray.push(menuMap.get(name));
    audio.itemAdd();
    updateDisplay();
  } else if (stock.get(name) === 0) {
    audio.mistakeBuzzer();
  }
}




function undoLastItem() {
  if (currentTray.length > 0) {
    audio.undoPop();
    const it = currentTray.pop();
    stock.set(it.name, stock.get(it.name) + 1);
    updateDisplay();
  }
}




function submitOrder() {
  if (
    !gameActive ||
    orderQueue.length === 0 ||
    !activeCustomerActor ||
    activeCustomerActor.isLeaving
  ) return;




  const target = orderQueue[0];
  const rid = roundId;




  if (compareTrayWithOrder(currentTray, target.items)) {
    audio.submitSuccess();
    score += target.totalPoints;
    activeCustomerActor.setLeaving(true);
  } else {
    audio.mistakeBuzzer();
    mistakes++;
    activeCustomerActor.setLeaving(false);




    const card = document.getElementById("tray-card");
    card.classList.add("animate-pulse");
    setTimeout(() => card.classList.remove("animate-pulse"), 400);
  }




  setTimeout(() => {
    if (!gameActive || rid !== roundId || !orderQueue.length) return;
    orderQueue.shift();
    generateNewOrder();
    currentTray = [];
    activeCustomerActor = null;
    updateDisplay();
  }, 1000);
}




function compareTrayWithOrder(tray, req) {
  if (tray.length !== req.length) return false;
  const a = tray.map(i => i.name).sort();
  const b = req.map(i => i.name).sort();
  return a.every((n, i) => n === b[i]);
}




/* ---------- UI Controller ---------- */
function showScreen(id) {
  [
    "screen-main-menu",
    "screen-gameplay",
    "screen-high-scores",
    "screen-instructions"
  ].forEach(s => {
    const el = document.getElementById(s);
    el.classList.toggle("hidden", s !== id);
    el.classList.toggle("flex", s === id);
  });




  if (id === "screen-high-scores") {
    document.getElementById("lbl-high-score-val").innerText = `${highScore} pts`;
  }




  if (id === "screen-gameplay") {
    setTimeout(resizeCanvas, 50);
  }
}




function updateDisplay() {
  ["lbl-time", "lbl-time-mobile"].forEach(i => {
    const el = document.getElementById(i);
    if (el) el.innerText = `${timeLeft}s`;
  });




  ["lbl-score", "lbl-score-mobile"].forEach(i => {
    const el = document.getElementById(i);
    if (el) el.innerText = score;
  });




  ["lbl-mistakes", "lbl-mistakes-mobile"].forEach(i => {
    const el = document.getElementById(i);
    if (el) el.innerText = mistakes;
  });




  const bar = document.getElementById("game-progress-bar");
  if (bar) bar.style.width = `${(timeLeft / 60) * 100}%`;




  menuButtons.forEach((b, name) => {
    const n = stock.get(name) || 0;
    const bd = b.querySelector(".stock-badge");




    bd.textContent = n === 0 ? "OUT" : "x" + n;
    bd.className =
      "stock-badge mono text-[10px] px-1.5 py-0.5 rounded-full border " +
      (n === 0
        ? "bg-rose-900 border-rose-500 text-rose-200"
        : n <= 2
          ? "bg-amber-900 border-amber-500 text-amber-200"
          : "bg-slate-950 border-slate-600");




    b.disabled = n === 0;
    b.classList.toggle("opacity-50", n === 0);
  });




  if (orderQueue.length > 0) {
    const cur = orderQueue[0];
    if (!activeCustomerActor || activeCustomerActor.order.id !== cur.id) {
      audio.doorChime();
      activeCustomerActor = new CustomerActor(cur);
    }
  }




  const q = document.getElementById("queue-display");
  document.getElementById("lbl-queue-count").innerText = `${orderQueue.length} Waiting`;
  q.innerHTML = "";




  orderQueue.forEach((o, idx) => {
    const next = idx === 0;
    const card = document.createElement("div");




    card.className =
      `p-2 rounded-xl border flex items-center justify-between text-xs ${
        next
          ? "bg-cyan-950/60 border-cyan-500/80 text-cyan-200"
          : "bg-slate-900 border-slate-800 text-slate-400"
      }`;




    card.innerHTML =
      `<div class="flex items-center gap-2">
        <span class="w-3 h-3 rounded-full inline-block" style="background-color:${o.shirtColor}"></span>
        <div class="flex flex-col">
          <span class="mono font-bold">${next ? "FRONT REGISTER" : `Queue #${idx + 1}`}</span>
          <span>${o.items.map(i => i.emoji).join(" ")}</span>
        </div>
      </div>
      <span class="mono font-bold text-amber-400">+${o.totalPoints}pts</span>`;




    q.appendChild(card);
  });




  const t = document.getElementById("tray-display");
  document.getElementById("lbl-stack-count").innerText = `${currentTray.length} Items`;
  t.innerHTML = "";




  if (!currentTray.length) {
    t.innerHTML =
      `<div class="text-center py-4 text-xs mono text-slate-500 italic">
        Tray empty. Tap a food button below.
      </div>`;
  } else {
    currentTray.forEach((it, idx) => {
      const top = idx === currentTray.length - 1;
      const el = document.createElement("div");




      el.className =
        `p-1.5 rounded-lg mono text-xs flex justify-between items-center ${
          top
            ? "bg-emerald-950 border border-emerald-500 text-emerald-300 font-bold"
            : "bg-slate-800 border border-slate-700 text-slate-300"
        }`;




      el.innerHTML =
        `<span class="flex items-center gap-1.5">
          <span>${it.emoji}</span><span>${it.name}</span>
        </span>
        <span class="text-[9px] px-1.5 py-0.5 rounded ${
          top ? "bg-emerald-500/20 text-emerald-300" : "text-slate-500"
        }">${top ? "TOP (POP)" : `#${idx + 1}`}</span>`;




      t.appendChild(el);
    });
  }
}

const CACHE_NAME = "tycoon-3d-v1";
const ASSETS = ["./", "./index.html", "./manifest.json", "./icon.svg"];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (e) => {
  e.respondWith(
    fetch(e.request).catch(() => caches.match(e.request))
  );
});


window.onload = initGameEngine;






