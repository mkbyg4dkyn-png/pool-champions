
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

"use strict";

// POOL CHAMPIONS — BUILD 03
// Automatic team control + improved 3D water polo

const $ = id => document.getElementById(id);

const canvas = $("gameCanvas");

let scene, camera, renderer, clock;
let players = [];
let ball, ballVelocity, water;
let controlledPlayer = null;
let controlTeam = "blue";
let gameRunning = false;
let animationId = null;
let matchInterval = null;
let timeLeft = 120;
let blueScore = 0;
let redScore = 0;
let difficulty = "medium";
let moveDirection = new THREE.Vector3();
let lastShotTime = 0;

const POOL_LENGTH = 24;
const POOL_WIDTH = 10;
const HALF_LENGTH = POOL_LENGTH / 2;
const HALF_WIDTH = POOL_WIDTH / 2;

const materials = {
  water: new THREE.MeshStandardMaterial({
    color: 0x087fa8,
    roughness: 0.22,
    metalness: 0.18,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide
  }),
  floor: new THREE.MeshStandardMaterial({
    color: 0x075477,
    roughness: 0.65
  }),
  blue: new THREE.MeshStandardMaterial({
    color: 0x1675ff,
    roughness: 0.35
  }),
  red: new THREE.MeshStandardMaterial({
    color: 0xe83b45,
    roughness: 0.35
  }),
  white: new THREE.MeshStandardMaterial({
    color: 0xffffff
  }),
  orange: new THREE.MeshStandardMaterial({
    color: 0xff9c24,
    roughness: 0.5
  }),
  yellow: new THREE.MeshStandardMaterial({
    color: 0xffdf65
  })
};

// -------------------------
// SCREEN NAVIGATION
// -------------------------

function showScreen(screenId) {
  [
    "homeScreen",
    "offlineScreen",
    "onlineScreen",
    "lobbyScreen",
    "gameScreen"
  ].forEach(id => $(id).classList.add("hidden"));

  $(screenId).classList.remove("hidden");
}

$("offlineButton").addEventListener("click", () => {
  showScreen("offlineScreen");
});

$("onlineButton").addEventListener("click", () => {
  showScreen("onlineScreen");
});

$("backFromOffline").addEventListener("click", () => {
  showScreen("homeScreen");
});

$("backFromOnline").addEventListener("click", () => {
  showScreen("homeScreen");
});

// Online server connection is a separate upgrade.
$("createRoom").addEventListener("click", () => {
  $("onlineMessage").textContent =
    "Online rooms are coming in the multiplayer server upgrade. No room has been created yet.";
});

$("joinRoom").addEventListener("click", () => {
  const code = $("roomInput").value.trim();

  $("onlineMessage").textContent =
    /^\d{6}$/.test(code)
      ? "The room server is not connected yet. Your code has not been submitted."
      : "Please enter a valid 6-digit room number.";
});

$("startOnline").addEventListener("click", () => {
  $("lobbyStatus").textContent =
    "Online matchmaking is not connected yet.";
});

$("copyRoom").addEventListener("click", () => {
  $("lobbyStatus").textContent =
    "No online room has been created yet.";
});

$("leaveRoom").addEventListener("click", () => {
  showScreen("onlineScreen");
});

// -------------------------
// 3D WORLD
// -------------------------

function initializeWorld() {
  if (renderer) {
    renderer.dispose();
    renderer = null;
  }

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x061629);
  scene.fog = new THREE.Fog(0x061629, 35, 75);

  camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  camera.position.set(0, 14, 25);
  camera.lookAt(0, 0, 0);

  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false
  });

  renderer.setPixelRatio(
    Math.min(window.devicePixelRatio || 1, 1.5)
  );

  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;

  clock = new THREE.Clock();

  const ambient = new THREE.HemisphereLight(
    0xc7f3ff,
    0x15354d,
    2
  );
  scene.add(ambient);

  const sun = new THREE.DirectionalLight(0xffffff, 2.4);
  sun.position.set(-5, 15, 10);
  sun.castShadow = true;
  scene.add(sun);

  createPool();
  createGoals();
  createTeams();
  createBall();

  resizeRenderer();
}

function createPool() {
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(
      POOL_LENGTH + 1,
      0.5,
      POOL_WIDTH + 1
    ),
    materials.floor
  );

  floor.position.y = -0.35;
  floor.receiveShadow = true;
  scene.add(floor);

  water = new THREE.Mesh(
    new THREE.PlaneGeometry(
      POOL_LENGTH,
      POOL_WIDTH,
      80,
      40
    ),
    materials.water
  );

  water.rotation.x = -Math.PI / 2;
  water.position.y = 0;
  water.receiveShadow = true;
  scene.add(water);

  addLine(
    -HALF_LENGTH, 0.04, -HALF_WIDTH,
    HALF_LENGTH, 0.04, -HALF_WIDTH,
    0xffffff
  );

  addLine(
    -HALF_LENGTH, 0.04, HALF_WIDTH,
    HALF_LENGTH, 0.04, HALF_WIDTH,
    0xffffff
  );

  addLine(
    -HALF_LENGTH, 0.04, -HALF_WIDTH,
    -HALF_LENGTH, 0.04, HALF_WIDTH,
    0xffffff
  );

  addLine(
    HALF_LENGTH, 0.04, -HALF_WIDTH,
    HALF_LENGTH, 0.04, HALF_WIDTH,
    0xffffff
  );

  addLine(
    0, 0.05, -HALF_WIDTH,
    0, 0.05, HALF_WIDTH,
    0xffffff
  );

  addLine(-8, 0.06, -HALF_WIDTH, -8, 0.06, HALF_WIDTH, 0xffdf65);
  addLine(8, 0.06, -HALF_WIDTH, 8, 0.06, HALF_WIDTH, 0xffdf65);

  for (let z = -4; z <= 4; z += 2) {
    const marker = new THREE.Mesh(
      new THREE.BoxGeometry(0.25, 0.035, 0.25),
      materials.white
    );

    marker.position.set(0, 0.06, z);
    scene.add(marker);
  }
}

function addLine(x1, y1, z1, x2, y2, z2, color) {
  const points = [
    new THREE.Vector3(x1, y1, z1),
    new THREE.Vector3(x2, y2, z2)
  ];

  const geometry = new THREE.BufferGeometry().setFromPoints(points);

  const line = new THREE.Line(
    geometry,
    new THREE.LineBasicMaterial({ color })
  );

  scene.add(line);
}

function createGoals() {
  [-1, 1].forEach(side => {
    const x = side * 12;

    const goalMaterial = new THREE.MeshStandardMaterial({
      color: side === -1 ? 0x318aff : 0xff5050,
      roughness: 0.45
    });

    const postGeometry = new THREE.CylinderGeometry(
      0.09, 0.09, 2.1, 12
    );

    [-1.7, 1.7].forEach(z => {
      const post = new THREE.Mesh(postGeometry, goalMaterial);
      post.position.set(x, 1.05, z);
      post.castShadow = true;
      scene.add(post);
    });

    const crossbar = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.15, 3.5),
      goalMaterial
    );

    crossbar.position.set(x, 2.1, 0);
    scene.add(crossbar);

    const net = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 2, 3.3),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        wireframe: true,
        transparent: true,
        opacity: 0.5
      })
    );

    net.position.set(x + side * 0.35, 1, 0);
    scene.add(net);
  });
}

// -------------------------
// PLAYERS
// -------------------------

function createPlayer(team, number, x, z, goalkeeper = false) {
  const group = new THREE.Group();

  const teamMaterial = team === "blue"
    ? materials.blue
    : materials.red;

  const body = new THREE.Mesh(
    new THREE.SphereGeometry(0.48, 20, 14),
    teamMaterial
  );

  body.scale.set(1.35, 0.55, 0.85);
  body.position.y = 0.55;
  body.castShadow = true;
  group.add(body);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.29, 18, 14),
    new THREE.MeshStandardMaterial({
      color: 0xf1c49a,
      roughness: 0.8
    })
  );

  head.position.set(0.42, 0.78, 0);
  head.castShadow = true;
  group.add(head);

  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.3, 18, 12),
    teamMaterial
  );

  cap.scale.set(1.05, 0.65, 1);
  cap.position.set(0.42, 0.96, 0);
  group.add(cap);

  const marker = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 10, 8),
    materials.white
  );

  marker.position.set(0, 0.95, 0.28);
  group.add(marker);

  if (goalkeeper) {
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.5, 0.055, 8, 24),
      materials.yellow
    );

    band.rotation.x = Math.PI / 2;
    band.position.y = 0.58;
    group.add(band);
  }

  group.position.set(x, 0, z);
  scene.add(group);

  const player = {
    team,
    number,
    goalkeeper,
    group,
    x,
    z,
    homeX: x,
    homeZ: z,
    speed: goalkeeper ? 2.1 : 3.2
  };

  players.push(player);
  return player;
}

function createTeams() {
  players = [];

  const bluePositions = [
    [-5.5, -3],
    [-4.5, 0],
    [-5.5, 3],
    [-2.5, -2],
    [-2.5, 2],
    [-1.5, 0]
  ];

  bluePositions.forEach((position, index) => {
    createPlayer("blue", index + 1, position[0], position[1]);
  });

  createPlayer("blue", 7, -10.8, 0, true);

  const redPositions = [
    [5.5, -3],
    [4.5, 0],
    [5.5, 3],
    [2.5, -2],
    [2.5, 2],
    [1.5, 0]
  ];

  redPositions.forEach((position, index) => {
    createPlayer("red", index + 1, position[0], position[1]);
  });

  createPlayer("red", 7, 10.8, 0, true);

  controlledPlayer = players.find(
    player => player.team === controlTeam && player.number === 2
  );
}

// -------------------------
// BALL AND POSSESSION
// -------------------------

function createBall() {
  ball = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 24, 18),
    materials.orange
  );

  ball.position.set(-4.5, 0.75, 0);
  ball.castShadow = true;
  scene.add(ball);

  ballVelocity = new THREE.Vector3();
  ball.userData.owner = null;
}

function attachBallToPlayer(player) {
  if (!player) return;

  ball.userData.owner = player;
  ballVelocity.set(0, 0, 0);

  ball.position.set(
    player.x + (player.team === "blue" ? 0.65 : -0.65),
    0.75,
    player.z
  );

  updateControlledPlayer();
}

function updateControlledPlayer() {
  const owner = ball.userData.owner;

  // If our team has the ball, control the player holding it.
  if (owner && owner.team === controlTeam) {
    controlledPlayer = owner;
    return;
  }

  // If the other team has the ball, control our nearest defender.
  const targetPosition = owner
    ? new THREE.Vector3(owner.x, 0, owner.z)
    : ball.position;

  const defenders = players.filter(player =>
    player.team === controlTeam && !player.goalkeeper
  );

  defenders.sort((a, b) =>
    distanceBetween(a, targetPosition) -
    distanceBetween(b, targetPosition)
  );

  if (defenders.length > 0) {
    controlledPlayer = defenders[0];
  }
}

function resetBall() {
  players.forEach(player => {
    player.x = player.homeX;
    player.z = player.homeZ;
    player.group.position.set(player.x, 0, player.z);
  });

  const startingPlayer = players.find(
    player => player.team === controlTeam && player.number === 2
  );

  attachBallToPlayer(startingPlayer);
}

// -------------------------
// MATCH SETUP
// -------------------------

function startOfflineMatch() {
  difficulty = $("difficulty").value;

  blueScore = 0;
  redScore = 0;
  timeLeft = 120;
  controlTeam = "blue";

  $("blueScore").textContent = "0";
  $("redScore").textContent = "0";
  $("clock").textContent = "02:00";

  showScreen("gameScreen");

  try {
    initializeWorld();
  } catch (error) {
    console.error(error);
    alert(
      "Your browser could not start the 3D game. Please try reloading the page."
    );
    showScreen("offlineScreen");
    return;
  }

  attachBallToPlayer(controlledPlayer);

  gameRunning = true;
  clock.start();

  if (animationId) {
    cancelAnimationFrame(animationId);
  }

  animationId = requestAnimationFrame(gameLoop);

  clearInterval(matchInterval);

  matchInterval = setInterval(() => {
    if (!gameRunning) return;

    timeLeft--;

    const minutes = Math.floor(timeLeft / 60);
    const seconds = timeLeft % 60;

    $("clock").textContent =
      String(minutes).padStart(2, "0") +
      ":" +
      String(seconds).padStart(2, "0");

    if (timeLeft <= 0) {
      endMatch();
    }
  }, 1000);
}

$("startOffline").addEventListener("click", startOfflineMatch);

// -------------------------
// TOUCH AND KEYBOARD
// -------------------------

function setMove(direction) {
  moveDirection.set(0, 0, 0);

  if (direction === "up") moveDirection.z = -1;
  if (direction === "down") moveDirection.z = 1;
  if (direction === "left") moveDirection.x = -1;
  if (direction === "right") moveDirection.x = 1;
}

document.querySelectorAll("[data-move]").forEach(button => {
  const direction = button.dataset.move;

  button.addEventListener("pointerdown", event => {
    event.preventDefault();
    setMove(direction);
  });

  button.addEventListener("pointerup", event => {
    event.preventDefault();
    setMove("stop");
  });

  button.addEventListener("pointerleave", () => setMove("stop"));
  button.addEventListener("pointercancel", () => setMove("stop"));
});

window.addEventListener("keydown", event => {
  if (!gameRunning) return;

  const key = event.key.toLowerCase();

  if (key === "w" || key === "arrowup") setMove("up");
  if (key === "s" || key === "arrowdown") setMove("down");
  if (key === "a" || key === "arrowleft") setMove("left");
  if (key === "d" || key === "arrowright") setMove("right");

  if (key === " ") {
    event.preventDefault();
    shootBall();
  }

  if (key === "e") passBall();
});

window.addEventListener("keyup", () => setMove("stop"));

// -------------------------
// PLAYER MOVEMENT
// -------------------------

function clampPlayer(player) {
  player.x = THREE.MathUtils.clamp(player.x, -11.3, 11.3);
  player.z = THREE.MathUtils.clamp(player.z, -4.4, 4.4);

  player.group.position.set(player.x, 0, player.z);
}

function moveControlledPlayer(delta) {
  if (!controlledPlayer) return;

  if (moveDirection.lengthSq() > 0) {
    const direction = moveDirection.clone().normalize();

    controlledPlayer.x += direction.x * controlledPlayer.speed * delta;
    controlledPlayer.z += direction.z * controlledPlayer.speed * delta;

    clampPlayer(controlledPlayer);

    controlledPlayer.group.rotation.y =
      Math.atan2(direction.x, direction.z);
  }

  if (ball.userData.owner === controlledPlayer) {
    ball.position.set(
      controlledPlayer.x + (controlledPlayer.team === "blue" ? 0.65 : -0.65),
      0.75,
      controlledPlayer.z
    );
  }
}

// -------------------------
// AI
// -------------------------

function updateAI(delta) {
  const speedFactor = {
    easy: 0.75,
    medium: 1,
    hard: 1.25
  }[difficulty];

  const owner = ball.userData.owner;

  players.forEach(player => {
    if (player === controlledPlayer) return;

    let targetX = player.homeX;
    let targetZ = player.homeZ;

    if (player.goalkeeper) {
      targetX = player.team === "blue" ? -10.8 : 10.8;
      targetZ = THREE.MathUtils.clamp(ball.position.z, -2.3, 2.3);
    } else if (owner && owner.team !== player.team) {
      targetX = ball.position.x + (player.team === "blue" ? -1.1 : 1.1);
      targetZ = ball.position.z;
    } else if (!owner) {
      targetX = ball.position.x;
      targetZ = ball.position.z;
    } else {
      targetX = player.homeX + (player.team === "blue" ? 1.1 : -1.1);
    }

    const dx = targetX - player.x;
    const dz = targetZ - player.z;
    const distance = Math.hypot(dx, dz);

    if (distance > 0.12) {
      const step = Math.min(player.speed * speedFactor * delta, distance);
      player.x += (dx / distance) * step;
      player.z += (dz / distance) * step;
    }

    clampPlayer(player);

    if (distance > 0.1) {
      player.group.rotation.y = Math.atan2(dx, dz);
    }

    // AI collects a nearby loose ball.
    if (
      !ball.userData.owner &&
      distanceBetween(player, ball.position) < 0.75
    ) {
      attachBallToPlayer(player);
    }

    // AI shoots when close to the opponent's goal.
    if (ball.userData.owner === player && !player.goalkeeper) {
      const attackingGoal = player.team === "blue" ? 11.5 : -11.5;
      const closeToGoal = Math.abs(attackingGoal - player.x) < 5;

      if (closeToGoal && Math.random() < 0.006 * speedFactor) {
        aiShoot(player);
      }
    }
  });

  updateControlledPlayer();
}

function distanceBetween(player, position) {
  return Math.hypot(
    player.x - position.x,
    player.z - position.z
  );
}

function aiShoot(player) {
  if (ball.userData.owner !== player) return;

  const direction = player.team === "blue" ? 1 : -1;

  ball.userData.owner = null;

  ballVelocity.set(
    direction * 10,
    0,
    (Math.random() - 0.5) * 3
  );

  updateControlledPlayer();
}

// -------------------------
// PASSING AND SHOOTING
// -------------------------

function passBall() {
  if (!gameRunning || !controlledPlayer) return;

  if (ball.userData.owner !== controlledPlayer) {
    if (distanceBetween(controlledPlayer, ball.position) < 1) {
      attachBallToPlayer(controlledPlayer);
    } else {
      return;
    }
  }

  const teammates = players.filter(player =>
    player.team === controlTeam &&
    player !== controlledPlayer &&
    !player.goalkeeper
  );

  const target = teammates
    .filter(player =>
      controlTeam === "blue"
        ? player.x > controlledPlayer.x
        : player.x < controlledPlayer.x
    )
    .sort((a, b) =>
      Math.abs(a.x - controlledPlayer.x) -
      Math.abs(b.x - controlledPlayer.x)
    )[0];

  if (!target) return;

  ball.userData.owner = null;

  const direction = new THREE.Vector3(
    target.x - ball.position.x,
    0,
    target.z - ball.position.z
  ).normalize();

  ballVelocity.copy(direction.multiplyScalar(10));
}

function shootBall() {
  if (!gameRunning || !controlledPlayer) return;

  const now = performance.now();

  if (now - lastShotTime < 400) return;
  lastShotTime = now;

  if (ball.userData.owner !== controlledPlayer) {
    if (distanceBetween(controlledPlayer, ball.position) < 1) {
      attachBallToPlayer(controlledPlayer);
    } else {
      return;
    }
  }

  ball.userData.owner = null;

  const goalDirection = controlTeam === "blue" ? 1 : -1;

  ballVelocity.set(
    goalDirection * 14,
    0,
    (Math.random() - 0.5) * 2.5
  );

  updateControlledPlayer();
}

$("passButton").addEventListener("click", passBall);
$("shootButton").addEventListener("click", shootBall);

// -------------------------
// BALL PHYSICS AND GOALS
// -------------------------

function updateBall(delta) {
  const owner = ball.userData.owner;

  if (owner) {
    ball.position.set(
      owner.x + (owner.team === "blue" ? 0.65 : -0.65),
      0.75,
      owner.z
    );

    return;
  }

  ball.position.x += ballVelocity.x * delta;
  ball.position.z += ballVelocity.z * delta;

  ballVelocity.multiplyScalar(Math.pow(0.985, delta * 60));

  if (ball.position.z > 4.6 || ball.position.z < -4.6) {
    ballVelocity.z *= -0.75;
    ball.position.z = THREE.MathUtils.clamp(
      ball.position.z,
      -4.6,
      4.6
    );
  }

  if (
    ball.position.x > 12.2 &&
    Math.abs(ball.position.z) < 1.65
  ) {
    blueScore++;
    updateScore();
    resetBall();
    return;
  }

  if (
    ball.position.x < -12.2 &&
    Math.abs(ball.position.z) < 1.65
  ) {
    redScore++;
    updateScore();
    resetBall();
    return;
  }

  if (ballVelocity.length() < 0.15) {
    ballVelocity.set(0, 0, 0);
  }

  // Players collect a slow loose ball.
  if (ballVelocity.length() < 5) {
    for (const player of players) {
      if (distanceBetween(player, ball.position) < 0.65) {
        attachBallToPlayer(player);
        break;
      }
    }
  }

  updateControlledPlayer();
}

function updateScore() {
  $("blueScore").textContent = blueScore;
  $("redScore").textContent = redScore;
}

function endMatch() {
  gameRunning = false;
  clearInterval(matchInterval);

  if (animationId) {
    cancelAnimationFrame(animationId);
    animationId = null;
  }

  alert(
    "FULL TIME!\nBLUE " +
    blueScore +
    " - " +
    redScore +
    " RED"
  );

  showScreen("offlineScreen");
}

function stopMatch() {
  gameRunning = false;
  clearInterval(matchInterval);

  if (animationId) {
    cancelAnimationFrame(animationId);
    animationId = null;
  }
}

$("exitMatch").addEventListener("click", () => {
  stopMatch();
  showScreen("offlineScreen");
});

// -------------------------
// CAMERA AND RENDERING
// -------------------------

function resizeRenderer() {
  if (!renderer || !camera) return;

  const width = canvas.clientWidth;
  const height = canvas.clientHeight;

  if (!width || !height) return;

  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

window.addEventListener("resize", resizeRenderer);

function animatePlayers(time) {
  players.forEach(player => {
    player.group.position.y =
      Math.sin(time * 5 + player.number) * 0.045;

    player.group.rotation.z =
      Math.sin(time * 3 + player.number) * 0.035;
  });

  if (ball) {
    ball.rotation.z += 0.025;
  }
}

function animateWater(elapsed) {
  if (!water || !water.geometry) return;

  const positions = water.geometry.attributes.position;

  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const y = positions.getY(i);

    const wave =
      Math.sin(x * 0.7 + elapsed * 1.8) * 0.045 +
      Math.cos(y * 1.1 + elapsed * 1.3) * 0.035;

    positions.setZ(i, wave);
  }

  positions.needsUpdate = true;
  water.geometry.computeVertexNormals();
}

function gameLoop() {
  if (!gameRunning) return;

  animationId = requestAnimationFrame(gameLoop);

  const delta = Math.min(clock.getDelta(), 0.04);
  const elapsed = clock.elapsedTime;

  moveControlledPlayer(delta);
  updateAI(delta);
  updateBall(delta);
  animatePlayers(elapsed);
  animateWater(elapsed);

  renderer.render(scene, camera);
}
