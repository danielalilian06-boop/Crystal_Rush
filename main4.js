// main4.js - Crystal Rush (HDR + VR + WASD + enemies chasing + crystals)
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { VRButton } from 'three/addons/webxr/VRButton.js';

// ======= NUEVO: evitar que el juego corra antes de iniciar =======
let gameStarted = false;

// Si tienes un botón start:
const startButton = document.getElementById("startBtn"); // opcional
if (startButton) {
  startButton.addEventListener("click", () => {
    gameStarted = true;
    startButton.style.display = "none";

    // 👉 REPRODUCIR AUDIO CUANDO EMPIECE EL JUEGO
    if (backgroundMusic) {
      backgroundMusic.play();
    }
  });
}

// --------- DOM ELEMENTS ----------
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(window.devicePixelRatio || 1);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.xr.enabled = true;
document.body.appendChild(VRButton.createButton(renderer));

// ========= SCENE & CAMERA =========
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);

const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 2000);
camera.position.set(0, 1.6, 3);

// ========= LIGHTS =========
const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.8);
hemi.position.set(0, 50, 0);
scene.add(hemi);

const dir = new THREE.DirectionalLight(0xffffff, 0.6);
dir.position.set(10, 20, 10);
scene.add(dir);

// ========= HDR =========
const pmremGenerator = new THREE.PMREMGenerator(renderer);
pmremGenerator.compileEquirectangularShader();

new RGBELoader()
  .load('assets/hdr/table_mountain_2_puresky_8k.hdr', (hdrTexture) => {
    const envMap = pmremGenerator.fromEquirectangular(hdrTexture).texture;
    scene.environment = envMap;
    scene.background = hdrTexture;
    hdrTexture.dispose();
    pmremGenerator.dispose();
  });

// ========= FLOOR =========
const loaderTex = new THREE.TextureLoader();
let groundMat;
try {
  const groundColor = loaderTex.load('assets/textures/ground/ground_color.jpg');
  groundColor.wrapS = groundColor.wrapT = THREE.RepeatWrapping;
  groundColor.repeat.set(20, 20);
  groundMat = new THREE.MeshStandardMaterial({ map: groundColor });
} catch {
  groundMat = new THREE.MeshStandardMaterial({ color: 0x111111 });
}

const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), groundMat);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

// ========= PLAYER =========
const player = new THREE.Object3D();
player.position.set(0, 0, 0);
scene.add(player);
player.add(camera);

// ========= HUD =========
const scoreEl = document.getElementById('score');
const livesEl = document.getElementById('lives');
const timeEl = document.getElementById('time');

let score = 0;
let lives = 3;
let timeLeft = 60;
let gameOver = false;

const endScreen = document.getElementById('endScreen');
const endMessage = document.getElementById('endMessage');
const restartBtn = document.getElementById('restartBtn');

function endGame(message) {
  if (gameOver || !gameStarted) return;
  gameOver = true;
  endMessage.textContent = message;
  if (endScreen) endScreen.style.display = 'block';
}

if (restartBtn) {
  restartBtn.addEventListener('click', () => location.reload());
}

// ========= INPUT (WASD) =========
const keys = { w: false, a: false, s: false, d: false };
document.addEventListener('keydown', e => keys[e.key.toLowerCase()] = true);
document.addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);

// ========= MOUSE LOOK =========
let yaw = 0, pitch = 0;
let pointerLocked = false;

canvas.addEventListener('click', () => canvas.requestPointerLock?.());
document.addEventListener('pointerlockchange', () => pointerLocked = (document.pointerLockElement === canvas));
document.addEventListener('mousemove', (e) => {
  if (!pointerLocked) return;
  const sens = 0.0025;
  yaw -= e.movementX * sens;
  pitch -= e.movementY * sens;
  pitch = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, pitch));
});

// ========= 🎵 AUDIO =========
let backgroundMusic;
{
  const listener = new THREE.AudioListener();
  camera.add(listener);

  backgroundMusic = new THREE.Audio(listener);

  const audioLoader = new THREE.AudioLoader();
  audioLoader.load(
    'assets/audio/thriller-action-music-videogame-indie-26421.mp3',
    (buffer) => {
      backgroundMusic.setBuffer(buffer);
      backgroundMusic.setLoop(true);
      backgroundMusic.setVolume(0.7);
    }
  );
}

// ========= ENTITIES =========
function createCrystal() {
  const geo = new THREE.OctahedronGeometry(0.3);
  const mat = new THREE.MeshStandardMaterial({
    color: 0x00e4ff,
    emissive: 0x004466,
    metalness: 0.2,
    roughness: 0.1
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.set((Math.random() * 20) - 10, 1, (Math.random() * 20) - 10);
  m.userData = { type: 'crystal' };
  return m;
}

function createEnemy() {
  const geo = new THREE.SphereGeometry(0.4);
  const mat = new THREE.MeshStandardMaterial({ color: 0xff4444 });
  const e = new THREE.Mesh(geo, mat);
  e.position.set((Math.random() * 16) - 8, 1, (Math.random() * 16) - 8);
  e.userData = { speed: 0.8 + Math.random() * 0.8, type: 'enemy' };
  return e;
}

let crystals = [];
let enemies = [];
const INITIAL_CRYSTALS = 10;
const INITIAL_ENEMIES = 4;

for (let i = 0; i < INITIAL_CRYSTALS; i++) {
  const c = createCrystal();
  scene.add(c);
  crystals.push(c);
}

for (let i = 0; i < INITIAL_ENEMIES; i++) {
  const e = createEnemy();
  scene.add(e);
  enemies.push(e);
}

// ========= TIMER =========
const timerInterval = setInterval(() => {
  if (gameOver || !gameStarted) return;
  timeLeft--;
  if (timeEl) timeEl.textContent = timeLeft;
  if (timeLeft <= 0) endGame("⛔ ¡Tiempo agotado!");
}, 1000);

function dist2D(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

// ========= GAME LOOP =========
const clock = new THREE.Clock();

function animate() {
  renderer.setAnimationLoop(update);
}

function update() {
  if (gameOver || !gameStarted) {
    renderer.render(scene, camera);
    return;
  }

  const dt = clock.getDelta();

  camera.rotation.order = "YXZ";
  camera.rotation.y = yaw;
  camera.rotation.x = pitch;

  const speed = 3.5 * dt;
  let mx = 0, mz = 0;

  // VR CONTROLLER MOVEMENT (YA ESTABA EN TU CÓDIGO)
  for (let i = 0; i < 2; i++) {
    const controller = renderer.xr.getController(i);

    if (controller && controller.userData.gamepad) {
      const gamepad = controller.userData.gamepad;
      const xAxis = gamepad.axes[0];
      const yAxis = gamepad.axes[1];

      if (Math.hypot(xAxis, yAxis) > 0.1) {
        mx += xAxis;
        mz += yAxis;
        break;
      }
    }
  }

  if (!renderer.xr.isPresenting) {
    if (keys.w) mz -= 1;
    if (keys.s) mz += 1;
    if (keys.a) mx -= 1;
    if (keys.d) mx += 1;
  }

  if (mx !== 0 || mz !== 0) {
    const len = Math.hypot(mx, mz);
    mx /= len; mz /= len;

    const effectiveYaw = renderer.xr.isPresenting ? camera.rotation.y : yaw;

    const cos = Math.cos(effectiveYaw);
    const sin = Math.sin(effectiveYaw);

    camera.position.x += (mx * cos - mz * sin) * speed;
    camera.position.z += (mx * sin + mz * cos) * speed;
  }

  crystals.forEach(c => c.rotation.y += 0.03);

  crystals = crystals.filter(c => {
    if (dist2D(camera.position, c.position) < 1) {
      scene.remove(c);
      score++;
      if (scoreEl) scoreEl.textContent = score;
      if (score >= INITIAL_CRYSTALS) endGame("🏆 ¡Ganaste!");
      return false;
    }
    return true;
  });

  enemies.forEach(e => {
    const dir = new THREE.Vector3().subVectors(camera.position, e.position).setY(0);
    const dist = dir.length();
    if (dist > 0.001) {
      dir.normalize();
      e.position.addScaledVector(dir, e.userData.speed * dt);
    }

    if (dist < 1.0) {
      const now = performance.now();
      if (!e.userData.lastHit || now - e.userData.lastHit > 800) {
        e.userData.lastHit = now;
        lives--;
        if (livesEl) livesEl.textContent = lives;
        if (lives <= 0) endGame("💀 ¡Te quedaste sin vidas!");
      }
    }
  });

  renderer.render(scene, camera);
}

//
// ========= VR CONTROLLERS MOVEMENT — FIXED & FAST MOVEMENT =========
// Permite movimiento con la palanquita izquierda del control VR

renderer.xr.addEventListener('sessionstart', () => {
  const session = renderer.xr.getSession();
  if (!session) return;

  session.addEventListener('inputsourceschange', () => {
    
    for (let i = 0; i < session.inputSources.length; i++) {
      const inputSource = session.inputSources[i];
      const controller = renderer.xr.getController(i);

      if (!controller || !inputSource || !inputSource.gamepad) continue;

      // Guardamos el gamepad
      controller.userData.gamepad = inputSource.gamepad;

      // MOVIMIENTO CON LA PALANQUITA IZQUIERDA
      controller.userData.move = function(player, speed = 0.12) {  
        const gp = this.gamepad;
        if (!gp || gp.axes.length < 2) return;

        // Ejes del joystick
        const x = gp.axes[2] || gp.axes[0]; // horizontal (izq - der)
        const y = gp.axes[3] || gp.axes[1]; // adelante / atrás

        // Si la palanca no se mueve, no caminar
        if (Math.abs(x) < 0.1 && Math.abs(y) < 0.1) return;

        // Dirección en VR
        const direction = new THREE.Vector3();
        player.getWorldDirection(direction);
        direction.y = 0; 
        direction.normalize();

        // Vector perpendicular para moverse a los lados
        const side = new THREE.Vector3();
        side.crossVectors(direction, player.up).normalize();

        // Movimiento adelante/atrás
        player.position.addScaledVector(direction, -y * speed);

        // Movimiento lateral
        player.position.addScaledVector(side, -x * speed);
      };
    }
  });
});

//

animate();

// ========= RESIZE =========
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
