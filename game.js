
"use strict";

// POOL CHAMPIONS — Build 01
// Offline 7v7 water polo prototype

const $ = id => document.getElementById(id);

let gameRunning = false;
let animationId = null;
let matchInterval = null;
let timeLeft = 120;
let blueScore = 0;
let redScore = 0;
let difficulty = "medium";
let players = [];
let ball = { x: 0, y: 0, vx: 0, vy: 0, owner: null };
let controlledPlayer = null;
let lastTime = 0;

const canvas = $("gameCanvas");
const ctx = canvas.getContext("2d");

function showOffline() {
  $("menu").classList.add("hidden");
  $("online").classList.add("hidden");
  $("offline").classList.remove("hidden");
}

function showOnline() {
  $("menu").classList.add("hidden");
  $("offline").classList.add("hidden");
  $("online").classList.remove("hidden");
}

function backMenu() {
  stopGame();
  $("offline").classList.add("hidden");
  $("online").classList.add("hidden");
  $("game").classList.add("hidden");
  $("menu").classList.remove("hidden");
}

function createRoom() {
  $("onlineStatus").textContent =
    "Room creation will be available when the multiplayer server is connected. Your online server is not connected yet.";
}

function joinRoom() {
  const code = $("roomCode").value.trim();

  if (!/^\d{6}$/.test(code)) {
    $("onlineStatus").textContent = "Please enter a valid 6-digit room number.";
    return;
  }

  $("onlineStatus").textContent =
    "Room connection is not active yet. The multiplayer server still needs to be configured.";
}

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

window.addEventListener("resize", resizeCanvas);

function makePlayer(team, number, x, y, goalkeeper = false) {
  return {
    team,
    number,
    x,
    y,
    homeX: x,
    homeY: y,
    goalkeeper,
    speed: goalkeeper ? 1.1 : 1.8,
    radius: goalkeeper ? 13 : 11
  };
}

function createTeams() {
  players = [];

  // Blue team: six field players and one goalkeeper.
  for (let i = 0; i < 6; i++) {
    players.push(makePlayer(
      "blue",
      i + 1,
      100 + (i % 3) * 55,
      95 + Math.floor(i / 3) * 105
    ));
  }

  players.push(makePlayer("blue", 7, 42, 150, true));

  // Red team: six field players and one goalkeeper.
  for (let i = 0; i < 6; i++) {
    players.push(makePlayer(
      "red",
      i + 1,
      440 + (i % 3) * 55,
      95 + Math.floor(i / 3) * 105
    ));
  }

  players.push(makePlayer("red", 7, 590, 150, true));

  controlledPlayer = players[1];
  ball = {
    x: controlledPlayer.x,
    y: controlledPlayer.y,
    vx: 0,
    vy: 0,
    owner: controlledPlayer
  };
}

function startGame() {
  difficulty = $("difficulty").value;
  blueScore = 0;
  redScore = 0;
  timeLeft = 120;

  $("blueScore").textContent = blueScore;
  $("redScore").textContent = redScore;
  $("offline").classList.add("hidden");
  $("game").classList.remove("hidden");

  resizeCanvas();
  createTeams();

  gameRunning = true;
  lastTime = performance.now();

  if (animationId) cancelAnimationFrame(animationId);
  animationId = requestAnimationFrame(gameLoop);

  clearInterval(matchInterval);
  matchInterval = setInterval(() => {
    if (!gameRunning) return;

    timeLeft--;

    const minutes = Math.floor(timeLeft / 60);
    const seconds = timeLeft % 60;

    $("clock").textContent =
      String(minutes).padStart(2, "0") + ":" +
      String(seconds).padStart(2, "0");

    if (timeLeft <= 0) {
      stopGame();
      alert("FULL TIME! Blue " + blueScore + " - " + redScore + " Red");
    }
  }, 1000);
}

function stopGame() {
  gameRunning = false;
  clearInterval(matchInterval);

  if (animationId) {
    cancelAnimationFrame(animationId);
    animationId = null;
  }
}

function exitGame() {
  stopGame();
  $("game").classList.add("hidden");
  $("offline").classList.remove("hidden");
}

function move(dx, dy) {
  if (!gameRunning || !controlledPlayer) return;

  const p = controlledPlayer;

  p.x += dx * 19;
  p.y += dy * 19;

  keepInsidePool(p);

  if (ball.owner === p) {
    ball.x = p.x + 13;
    ball.y = p.y;
  }
}

function passBall() {
  if (!gameRunning || !controlledPlayer) return;

  if (ball.owner !== controlledPlayer) {
    if (distance(ball, controlledPlayer) < 30) {
      ball.owner = controlledPlayer;
    } else {
      return;
    }
  }

  const teammates = players.filter(p =>
    p.team === controlledPlayer.team && p !== controlledPlayer && !p.goalkeeper
  );

  teammates.sort((a, b) =>
    distance(a, controlledPlayer) - distance(b, controlledPlayer)
  );

  const target = teammates.find(p =>
    controlledPlayer.team === "blue" ? p.x > controlledPlayer.x : p.x < controlledPlayer.x
  ) || teammates[0];

  if (!target) return;

  ball.owner = null;
  ball.vx = (target.x - ball.x) * 0.12;
  ball.vy = (target.y - ball.y) * 0.12;
}

function shootBall() {
  if (!gameRunning || !controlledPlayer) return;

  if (ball.owner !== controlledPlayer) {
    if (distance(ball, controlledPlayer) < 30) {
      ball.owner = controlledPlayer;
    } else {
      return;
    }
  }

  ball.owner = null;
  ball.vx = controlledPlayer.team === "blue" ? 9 : -9;
  ball.vy = (150 - ball.y) * 0.025;
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function keepInsidePool(p) {
  p.x = Math.max(30, Math.min(600, p.x));
  p.y = Math.max(45, Math.min(255, p.y));
}

function updateAI(delta) {
  const difficultySpeed = {
    easy: 0.018,
    medium: 0.027,
    hard: 0.04
  }[difficulty];

  players.forEach(p => {
    if (p === controlledPlayer) return;

    let targetX = p.homeX;
    let targetY = p.homeY;

    if (p.goalkeeper) {
      targetX = p.team === "blue" ? 42 : 590;
      targetY = Math.max(100, Math.min(200, ball.y));
    } else if (ball.owner === p) {
      targetX = p.team === "blue" ? 510 : 120;
      targetY = 150;
    } else if (ball.owner && ball.owner.team !== p.team) {
      targetX = ball.owner.x + (p.team === "blue" ? 35 : -35);
      targetY = ball.owner.y;
    } else if (!ball.owner) {
      targetX = ball.x;
      targetY = ball.y;
    } else {
      targetX += p.team === "blue" ? 25 : -25;
    }

    const factor = difficultySpeed * delta;

    p.x += (targetX - p.x) * factor;
    p.y += (targetY - p.y) * factor;

    keepInsidePool(p);
  });
}

function updateBall() {
  if (ball.owner) {
    ball.x = ball.owner.x + (ball.owner.team === "blue" ? 13 : -13);
    ball.y = ball.owner.y;
    return;
  }

  ball.x += ball.vx;
  ball.y += ball.vy;

  ball.vx *= 0.985;
  ball.vy *= 0.985;

  if (ball.y < 45 || ball.y > 255) {
    ball.vy *= -0.8;
    ball.y = Math.max(45, Math.min(255, ball.y));
  }

  // Goal detection.
  if (ball.x > 610 && ball.y > 105 && ball.y < 195) {
    blueScore++;
    resetAfterGoal();
  } else if (ball.x < 20 && ball.y > 105 && ball.y < 195) {
    redScore++;
    resetAfterGoal();
  }

  // Pick up the ball.
  if (!ball.owner) {
    for (const p of players) {
      if (distance(ball, p) < 16) {
        ball.owner = p;
        ball.vx = 0;
        ball.vy = 0;
        break;
      }
    }
  }
}

function resetAfterGoal() {
  $("blueScore").textContent = blueScore;
  $("redScore").textContent = redScore;

  players.forEach(p => {
    p.x = p.homeX;
    p.y = p.homeY;
  });

  controlledPlayer = players[1];

  ball = {
    x: 320,
    y: 150,
    vx: 0,
    vy: 0,
    owner: controlledPlayer
  };
}

function drawPool() {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;

  ctx.clearRect(0, 0, w, h);

  // Water.
  const gradient = ctx.createLinearGradient(0, 0, 0, h);
  gradient.addColorStop(0, "#0784a8");
  gradient.addColorStop(1, "#034c78");

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);

  // Pool boundaries.
  ctx.strokeStyle = "white";
  ctx.lineWidth = 4;
  ctx.strokeRect(12, 18, w - 24, h - 36);

  // Centre line.
  ctx.strokeStyle = "rgba(255,255,255,.55)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(w / 2, 18);
  ctx.lineTo(w / 2, h - 18);
  ctx.stroke();

  // Goal areas.
  ctx.strokeStyle = "#ffdf6e";
  ctx.lineWidth = 4;

  ctx.strokeRect(5, h * 0.34, 20, h * 0.32);
  ctx.strokeRect(w - 25, h * 0.34, 20, h * 0.32);

  // Water lane lines.
  ctx.strokeStyle = "rgba(255,255,255,.15)";
  ctx.lineWidth = 1;

  for (let i = 1; i < 5; i++) {
    const y = 18 + (h - 36) * i / 5;
    ctx.beginPath();
    ctx.moveTo(12, y);
    ctx.lineTo(w - 12, y);
    ctx.stroke();
  }

  ctx.fillStyle = "rgba(255,255,255,.8)";
  ctx.font = "bold 11px Arial";
  ctx.fillText("BLUE GOAL", 28, 15);
  ctx.fillText("RED GOAL", w - 95, 15);
}

function drawPlayer(p) {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;

  const x = 12 + (p.x / 640) * (w - 24);
  const y = 18 + (p.y / 300) * (h - 36);

  ctx.beginPath();
  ctx.fillStyle = p.team === "blue" ? "#1769ff" : "#e63838";
  ctx.arc(x, y, p.radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = p === controlledPlayer ? 4 : 1.5;
  ctx.strokeStyle = p === controlledPlayer ? "#ffe66d" : "white";
  ctx.stroke();

  ctx.fillStyle = "white";
  ctx.font = "bold 10px Arial";
  ctx.textAlign = "center";
  ctx.fillText(p.goalkeeper ? "GK" : String(p.number), x, y + 3);
}

function drawBall() {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;

  const x = 12 + (ball.x / 640) * (w - 24);
  const y = 18 + (ball.y / 300) * (h - 36);

  ctx.beginPath();
  ctx.fillStyle = "#ff9d22";
  ctx.arc(x, y, 7, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "white";
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawGame() {
  drawPool();
  players.forEach(drawPlayer);
  drawBall();
}

function gameLoop(now) {
  if (!gameRunning) return;

  const delta = Math.min((now - lastTime) / 16.67, 2);
  lastTime = now;

  updateAI(delta);
  updateBall();
  drawGame();

  animationId = requestAnimationFrame(gameLoop);
}

// Allow simple keyboard controls on computers too.
window.addEventListener("keydown", event => {
  if (!gameRunning) return;

  if (event.key === "ArrowUp" || event.key.toLowerCase() === "w") move(0, -1);
  if (event.key === "ArrowDown" || event.key.toLowerCase() === "s") move(0, 1);
  if (event.key === "ArrowLeft" || event.key.toLowerCase() === "a") move(-1, 0);
  if (event.key === "ArrowRight" || event.key.toLowerCase() === "d") move(1, 0);

  if (event.key === " ") {
    event.preventDefault();
    shootBall();
  }
});
