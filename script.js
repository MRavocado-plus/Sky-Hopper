const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const scoreText = document.getElementById("score");
const goalText = document.getElementById("goalText");
const coinsText = document.getElementById("coins");
const levelLabel = document.getElementById("levelLabel");
const biomeTag = document.getElementById("biomeTag");
const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlayTitle");
const overlayText = document.getElementById("overlayText");
const playButton = document.getElementById("playButton");
const powerupStatus = document.getElementById("powerupStatus");
const soundButton = document.getElementById("soundButton");
const levelsButton = document.getElementById("levelsButton");
const shopButton = document.getElementById("shopButton");
const modalOverlay = document.getElementById("modalOverlay");
const modalTitle = document.getElementById("modalTitle");
const modalGrid = document.getElementById("modalGrid");
const closeModalButton = document.getElementById("closeModalButton");

// Custom biome images from the local assets folder.
const biomeImages = {
  forest: new Image(),
  lava: new Image(),
  desert: new Image(),
  ocean: new Image()
};

biomeImages.forest.src = "assets/biomes/forest.png";
biomeImages.lava.src = "assets/biomes/lava.png";
biomeImages.desert.src = "assets/biomes/desert.jpg";
biomeImages.ocean.src = "assets/biomes/ocean.jpg";

const SKIN_ART = {
  classic: ["classic", "classic2"],
  arctic_frost: ["arctic", "arctic2"],
  coral_diver: ["coral", "coral2"],
  golden_idol: ["golden", "golden2"],
  mecha_bot: ["mecha", "mecha2"],
  sand_falcon: ["sand1", "sand2"],
  shadow_ninja: ["shadow", "shadow2"],
  toxic_slime: ["toxic", "toxic2"]
};

const skinImages = {};
Object.entries(SKIN_ART).forEach(([skinId, [upName, downName]]) => {
  skinImages[skinId] = {
    up: new Image(),
    down: new Image()
  };
  skinImages[skinId].up.src = `assets/skins/${upName}.png`;
  skinImages[skinId].down.src = `assets/skins/${downName}.png`;
});

const WIDTH = canvas.width;
const HEIGHT = canvas.height;
const GROUND_HEIGHT = 90;  

let gameState = "ready";
let score = Number(localStorage.getItem("skyHopperTotalScore") || 0);
let levelStartScore = score;
let runPipes = 0;
let coins = Number(localStorage.getItem("skyHopperCoins") || 0);
let currentLevel = Number(localStorage.getItem("skyHopperCurrentLevel") || 1);
let unlockedLevel = Number(localStorage.getItem("skyHopperUnlockedLevel") || 1);
let unlockedSkins = JSON.parse(localStorage.getItem("skyHopperSkins") || '["classic"]');
let selectedSkin = localStorage.getItem("skyHopperSelectedSkin") || "classic";
let soundEnabled = true;
let audioContext;

let bird;
let pipes;
let powerups;
let spawnTimer;
let powerupTimer;
let gameSpeed;
let groundOffset;
let activePowerup;
let gapModifier = 0;
let pipeEffectTime = 0;
let unstableTime = 0;
let wingDownFrames = 0;
let level30Completions = Number(localStorage.getItem("skyHopperLevel30Completions") || 0);
let level30Clicks = Number(localStorage.getItem("skyHopperLevel30Clicks") || 0);

const BIOMES = {
  forest: { name: "Forest", rewardSkin: "classic" },
  desert: { name: "Desert", rewardSkin: "sand_falcon" }, 
  ocean: { name: "Ocean", rewardSkin: "coral_diver" },  
  lava: { name: "Lava", rewardSkin: "shadow_ninja" }
};    

const SKINS = [
  { id: "classic", name: "Classic Hopper", rarity: "starter", cost: 0, body: "#ffd166", wing: "#f28f16", beak: "#ff7b00" },   
  { id: "arctic_frost", name: "Arctic Frost", rarity: "rare", cost: 100, body: "#bae6fd", wing: "#ffffff", beak: "#38bdf8" },
  { id: "shadow_ninja", name: "Shadow Ninja", rarity: "legendary", cost: 175, body: "#334155", wing: "#94a3b8", beak: "#ef4444", band: "#ef4444" },  
  { id: "golden_idol", name: "Golden Idol", rarity: "epic", cost: 175, body: "#facc15", wing: "#fef08a", beak: "#ea580c" },  
  { id: "toxic_slime", name: "Toxic Slime", rarity: "epic", cost: 175, body: "#84cc16", wing: "#a855f7", beak: "#facc15" },  
  { id: "mecha_bot", name: "Mecha Bot", rarity: "epic", cost: 175, body: "#cbd5e1", wing: "#ea580c", beak: "#64748b", visor: "#ef4444" },  
  { id: "sand_falcon", name: "Sand Dune Falcon", rarity: "legendary", biomeLock: "Clear Level 10 (Desert)", body: "#eab308", wing: "#b45309", beak: "#78350f", band: "#dc2626" },
  { id: "coral_diver", name: "Coral Diver", rarity: "legendary", biomeLock: "Clear Level 15 (Ocean)", body: "#06b6d4", wing: "#1d4ed8", beak: "#fb923c", visor: "#ffffff" },
]; 

function getLevelPipes(lvl) {
  if (lvl <= 10) return lvl * 10;        
  if (lvl <= 15) return 100 + (lvl - 10) * 15;        
  return 175 + (lvl - 15) * 20;       
}   

function getBiomeKey(lvl) {
  if (lvl <= 5) return "forest";  
  if (lvl <= 10) return "desert"; 
  if (lvl <= 15) return "ocean";    
  return "lava"; 
}  

const LEVELS = Array.from({ length: 30 }, (_, i) => {
  const level = i + 1; 
  return { 
    level, 
    biome: getBiomeKey(level), 
    pipesNeeded: getLevelPipes(level), 
    speed: 2.8 + Math.min(1.4, i * 0.07), 
    movingPipes: level >= 9   
  };  
});  

function setupAudio() { 
  if (!audioContext) { 
    audioContext = new (window.AudioContext || window.webkitAudioContext)(); 
  }
  if (audioContext.state === "suspended") { 
    audioContext.resume();
  }
}

function playSound(type) {
  if (!soundEnabled) return;
  setupAudio();  

  const sounds = {
    flap: [330, 520, 0.09],
    score: [540, 760, 0.13],  
    powerup: [420, 920, 0.28],
    hit: [180, 70, 0.22]
  };

  const [startFrequency, endFrequency, duration] = sounds[type]; 
  const oscillator = audioContext.createOscillator();      
  const gain = audioContext.createGain(); 

  oscillator.type = type === "hit" ? "sawtooth" : "triangle"; 
  oscillator.frequency.setValueAtTime(startFrequency, audioContext.currentTime);
  oscillator.frequency.exponentialRampToValueAtTime(
    endFrequency,
    audioContext.currentTime + duration 
  );

  gain.gain.setValueAtTime(0.1, audioContext.currentTime);
  gain.gain.exponentialRampToValueAtTime(
    0.001,
    audioContext.currentTime + duration
  ); 

  oscillator.connect(gain);
  gain.connect(audioContext.destination);

  oscillator.start();
  oscillator.stop(audioContext.currentTime + duration);
}

function updateHUD() {
  const lvlData = LEVELS[currentLevel - 1];
  const biomeInfo = BIOMES[lvlData.biome];
  const levelGoal = levelStartScore + lvlData.pipesNeeded;

  scoreText.textContent = score;
  goalText.textContent = levelGoal;
  coinsText.textContent = ` ${coins}`;
  levelLabel.textContent = `Lvl ${currentLevel}`;
  biomeTag.textContent = `Biome: ${biomeInfo.name}`;
}

function resetGame() {
  const lvlData = LEVELS[currentLevel - 1]; 
  const isOcean = lvlData.biome === "ocean"; 

  bird = {
    x: 120,
    y: HEIGHT / 2,
    width: 36,
    height: 28,
    velocity: 0,
    gravity: isOcean ? 0.28 : 0.42,
    flapStrength: isOcean ? -5.8 : -7.2,
    rotation: 0
  };

  pipes = [];
  powerups = []; 
  runPipes = 0;  
  spawnTimer = 0;    
  powerupTimer = 250;
  gameSpeed = lvlData.speed;   
  groundOffset = 0;
  activePowerup = null;
  gapModifier = 0;
  pipeEffectTime = 0;
  unstableTime = 0;

  updateHUD();
  powerupStatus.classList.remove("visible");
}

function startGame() {
  setupAudio();
  levelStartScore = score;
  resetGame();
  gameState = "playing";
  overlay.style.display = "none";
  flap();
}

function endGame() {
  gameState = "gameover";
  playSound("hit");

  const earnedCoins = Math.floor(runPipes / 2);
  coins += earnedCoins;
  localStorage.setItem("skyHopperCoins", coins);
  localStorage.setItem("skyHopperTotalScore", score);

  updateHUD();

  const lvlData = LEVELS[currentLevel - 1];
  overlayTitle.textContent = "Flight Over";
  overlayText.innerHTML = `
    Passed <strong>${runPipes} / ${lvlData.pipesNeeded}</strong> pipes this run.<br>
    Total Score: <strong>${score}</strong> | Earned <strong>+${earnedCoins} coins</strong>
  `;

  playButton.textContent = `Retry Level ${currentLevel}`;
  overlay.style.display = "grid";
}

function completeLevel() {
  gameState = "levelclear";
  playSound("powerup");

  const lvlData = LEVELS[currentLevel - 1];
  const isBiomeBoss = currentLevel % 5 === 0;
  const clearBonus = isBiomeBoss ? 15 : 5;
  const earnedCoins = Math.floor(runPipes / 2) + clearBonus;

  coins += earnedCoins;
  localStorage.setItem("skyHopperCoins", coins);
  localStorage.setItem("skyHopperTotalScore", score);

  let unlockMsg = "";

  if (currentLevel === 30) {
    level30Completions++;
    localStorage.setItem("skyHopperLevel30Completions", level30Completions);

    if (level30Completions >= 50) {
      unlockedLevel = LEVELS.length;
      unlockedSkins = SKINS.map(skin => skin.id);
      localStorage.setItem("skyHopperUnlockedLevel", unlockedLevel);
      localStorage.setItem("skyHopperSkins", JSON.stringify(unlockedSkins));
      unlockMsg = `<br><strong>All levels and skins unlocked!</strong>`;
    } else {
      unlockMsg = `<br>Level 30 completions: <strong>${level30Completions}/50</strong>`;
    }
  }

  if (isBiomeBoss) {
    const rewardId = BIOMES[lvlData.biome].rewardSkin;
    if (!unlockedSkins.includes(rewardId)) {
      unlockedSkins.push(rewardId);
      localStorage.setItem("skyHopperSkins", JSON.stringify(unlockedSkins));
      unlockMsg = `<br><strong>New Legendary Biome Skin Unlocked!</strong>`;
    }
  }

  if (currentLevel < LEVELS.length && currentLevel >= unlockedLevel) {
    unlockedLevel = currentLevel + 1;
    localStorage.setItem("skyHopperUnlockedLevel", unlockedLevel);
  }

  const clearedLevel = currentLevel;
  if (currentLevel < LEVELS.length) {
    currentLevel++;
    localStorage.setItem("skyHopperCurrentLevel", currentLevel);
  }

  updateHUD();

  overlayTitle.textContent = clearedLevel === LEVELS.length ? "Campaign Complete!" : `Level ${clearedLevel} Clear!`;
  overlayText.innerHTML = `
    Cumulative Score: <strong>${score}</strong><br>
    Earned <strong>+${earnedCoins} </strong> (+${clearBonus} clear bonus)${unlockMsg}
  `;

  playButton.textContent = clearedLevel === LEVELS.length ? "Play Level 30 Again" : `Next Go → Level ${currentLevel}`;
  overlay.style.display = "grid";
}

function flap() {    
  if (gameState !== "playing") return;  

  wingDownFrames = 10;

  if (superFlapIsActive()) {    
    bird.velocity = -10;      
  } else {
    bird.velocity = bird.flapStrength;   
  }

  playSound("flap");     
}
function spawnPipe() {   
  const lvlData = LEVELS[currentLevel - 1]; 
  const normalGap = Math.max(150, 190 - runPipes * 1.2);  
  const gap = Math.max(105, Math.min(270, normalGap + gapModifier));  

  const topMinimum = 80;
  const topMaximum = HEIGHT - GROUND_HEIGHT - gap - 80;
  const top = topMinimum + Math.random() * (topMaximum - topMinimum);

  pipes.push({
    x: WIDTH + 30,
    width: 72,
    top,
    gap,
    passed: false,
    moveDir: lvlData.movingPipes && Math.random() > 0.45 ? (Math.random() > 0.5 ? 1 : -1) : 0,
    moveSpeed: 0.7 + Math.min(0.8, (currentLevel - 8) * 0.06)
  });
}

function spawnPowerup() { 
  const powerupTypes = [
    "shield", 
    "slow",   
    "heavy", 
    "unstable", 
    "wideGap", 
    "tightGap",
    "superFlap",
    "star"
  ];

  const type = powerupTypes[Math.floor(Math.random() * powerupTypes.length)];
  const spawnX = WIDTH + 30;
  let spawnY = 140 + Math.random() * (HEIGHT - GROUND_HEIGHT - 280);

  const nearbyPipe = pipes.find(
    pipe => spawnX + 40 > pipe.x - 30 && spawnX - 40 < pipe.x + pipe.width + 30
  );

  if (nearbyPipe) {
    spawnY = nearbyPipe.top + nearbyPipe.gap / 2;
  } else if (pipes.length > 0) {
    const lastPipe = pipes[pipes.length - 1];
    const lastGapCenter = lastPipe.top + lastPipe.gap / 2;
    const minY = Math.max(110, lastGapCenter - 140);
    const maxY = Math.min(HEIGHT - GROUND_HEIGHT - 110, lastGapCenter + 140);
    spawnY = minY + Math.random() * (maxY - minY);
  }

  powerups.push({
    x: spawnX,
    y: spawnY,
    radius: 18,
    type,
    pulse: 0,
    collected: false
  });
}

function activatePowerup(type) {
  activePowerup = {
    type,
    timeLeft: 480
  };

  if (type === "shield") {
    activePowerup.timeLeft = 480;
    powerupStatus.textContent = " SHIELD: ONE HIT PROTECTED";
  }

  if (type === "slow") {
    activePowerup.timeLeft = 360;
    powerupStatus.textContent = " SLOW TIME ACTIVE";
  }

  if (type === "heavy") {
    activePowerup.timeLeft = 300;
    powerupStatus.textContent = " HEAVY GRAVITY: FALLING FAST";
  }

  if (type === "unstable") {
    activePowerup.timeLeft = 360;
    unstableTime = 360;
    powerupStatus.textContent = " UNSTABLE: BIRD IS WOBBLING";
  }

  if (type === "wideGap") {
    activePowerup.timeLeft = 600;
    gapModifier = 75;
    pipeEffectTime = 600;
    powerupStatus.textContent = " WIDE GAPS: MUCH EASIER";
  }

  if (type === "tightGap") {
    activePowerup.timeLeft = 600;
    gapModifier = -55;
    pipeEffectTime = 600;
    powerupStatus.textContent = " TIGHT GAPS: GOOD LUCK";
  }

  if (type === "superFlap") {
    activePowerup.timeLeft = 300;
    powerupStatus.textContent = " SUPER FLAP ACTIVE";
  }

  if (type === "star") {
    score += 5;
    runPipes += 5;
    scoreText.textContent = score;
    activePowerup.timeLeft = 90;
    powerupStatus.textContent = "BONUS: +5 SCORE";

    const levelGoal = levelStartScore + LEVELS[currentLevel - 1].pipesNeeded;
    if (score >= levelGoal) {
      completeLevel();
      return;
    }
  }

  powerupStatus.classList.add("visible");
  playSound("powerup");
}

function shieldIsActive() {
  return activePowerup?.type === "shield";
}

function slowMotionIsActive() {
  return activePowerup?.type === "slow";
}

function heavyGravityIsActive() {
  return activePowerup?.type === "heavy";
}

function superFlapIsActive() {
  return activePowerup?.type === "superFlap";
}

function unstableIsActive() {
  return activePowerup?.type === "unstable";
}

function updatePowerup() {
  if (!activePowerup) return;

  activePowerup.timeLeft--;

  if (activePowerup.timeLeft <= 0) {
    activePowerup = null;
    powerupStatus.classList.remove("visible");

    if (gapModifier !== 0) {
      gapModifier = 0;
      pipeEffectTime = 0;
    }
  }
}

function update() {
  if (gameState !== "playing") return;

  if (wingDownFrames > 0) {
    wingDownFrames--;
  }

  const timeScale = slowMotionIsActive() ? 0.45 : 1;
  const currentSpeed = gameSpeed * timeScale;

  let gravity = bird.gravity;

  if (heavyGravityIsActive()) {
    gravity = 0.82;
  }

  bird.velocity += gravity * timeScale;
  bird.y += bird.velocity * timeScale;

  if (unstableIsActive()) {
    unstableTime--;
    bird.y += Math.sin(unstableTime * 0.18) * 2.5;

    if (unstableTime <= 0) {
      activePowerup = null;
      powerupStatus.classList.remove("visible");
    }
  }

  if (pipeEffectTime > 0) {
    pipeEffectTime--;

    if (pipeEffectTime <= 0) {
      gapModifier = 0;
    }
  }

  bird.rotation = Math.min(Math.PI / 2, bird.velocity / 10);

  spawnTimer -= timeScale;
  powerupTimer -= timeScale;

  if (spawnTimer <= 0) {
    spawnPipe();
    spawnTimer = 105;
  }

  if (powerupTimer <= 0) {
    spawnPowerup();
    powerupTimer = 350 + Math.random() * 150;
  }

  pipes.forEach(pipe => {
    pipe.x -= currentSpeed;

    if (pipe.moveDir !== 0) {
      pipe.top += pipe.moveDir * pipe.moveSpeed * timeScale;
      const minTop = 75;
      const maxTop = HEIGHT - GROUND_HEIGHT - pipe.gap - 75;
      if (pipe.top <= minTop || pipe.top >= maxTop) {
        pipe.moveDir *= -1;
      }
    }

    if (!pipe.passed && pipe.x + pipe.width < bird.x) {
      pipe.passed = true;

      score++;
      runPipes++;
      scoreText.textContent = score;

      gameSpeed = Math.min(5.0, LEVELS[currentLevel - 1].speed + runPipes * 0.012);
      playSound("score");

      const levelGoal = levelStartScore + LEVELS[currentLevel - 1].pipesNeeded;
      if (score >= levelGoal) {
        completeLevel();
        return;
      }
    }
  });

  pipes = pipes.filter(pipe => pipe.x + pipe.width > -20);

  powerups.forEach(powerup => {
    powerup.x -= currentSpeed;
    powerup.pulse += 0.08;
  });

  powerups = powerups.filter(powerup => powerup.x > -60);

  updatePowerup();

  groundOffset = (groundOffset + currentSpeed) % 48;

  checkCollisions();
}

function checkCollisions() {
  if (gameState !== "playing") return;

  const birdBox = {
    x: bird.x - bird.width / 2 + 5,
    y: bird.y - bird.height / 2 + 4,
    width: bird.width - 10,
    height: bird.height - 7
  };

  const outsideScreen =
    birdBox.y < 0 ||
    birdBox.y + birdBox.height > HEIGHT - GROUND_HEIGHT;

  if (outsideScreen) {
    if (shieldIsActive()) {
      activePowerup = null;
      powerupStatus.classList.remove("visible");
      bird.velocity = -5;
    } else {
      endGame();
      return;
    }
  }

  for (const pipe of pipes) {
    const collision =
      birdBox.x < pipe.x + pipe.width &&
      birdBox.x + birdBox.width > pipe.x &&
      (birdBox.y < pipe.top ||
        birdBox.y + birdBox.height > pipe.top + pipe.gap);

    if (collision) {
      if (shieldIsActive()) {
        activePowerup = null;
        powerupStatus.classList.remove("visible");
        bird.velocity = -5;
        pipe.x = -200;
      } else {
        endGame();
        return;
      }
    }
  }

  for (const powerup of powerups) {
    const distance = Math.hypot(bird.x - powerup.x, bird.y - powerup.y);

    if (distance < powerup.radius + 20 && !powerup.collected) {
      powerup.collected = true;
      activatePowerup(powerup.type);
    }
  }
}
function drawBackground() {
  const biome = LEVELS[currentLevel - 1].biome;
  const biomeImage = biomeImages[biome];

  // All four biomes use custom local image files.
  if (
    biomeImage &&
    biomeImage.complete &&
    biomeImage.naturalWidth > 0
  ) {
    ctx.drawImage(biomeImage, 0, 0, WIDTH, HEIGHT);
    return;
  }

  // Use a fallback gradient while an image is loading.
  const gradient = ctx.createLinearGradient(0, 0, 0, HEIGHT);

  if (biome === "desert") {
    gradient.addColorStop(0, "#f97316");
    gradient.addColorStop(0.55, "#fbbf24");
    gradient.addColorStop(1, "#fef3c7");
  } else if (biome === "ocean") {
    gradient.addColorStop(0, "#0284c7");
    gradient.addColorStop(0.6, "#0ea5e9");
    gradient.addColorStop(1, "#bae6fd");
  } else {
    gradient.addColorStop(0, "#74d9ff");
    gradient.addColorStop(0.65, "#b9f0ff");
    gradient.addColorStop(1, "#fef0b5");
  }

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  if (biome === "forest" || biome === "desert") {
    ctx.fillStyle =
      biome === "desert"
        ? "rgba(255, 255, 255, 0.85)"
        : "rgba(255, 244, 166, 0.7)";
    ctx.beginPath();
    ctx.arc(405, 90, biome === "desert" ? 55 : 45, 0, Math.PI * 2);
    ctx.fill();

    drawCloud(65, 110, 1);
    drawCloud(315, 190, 0.7);
  }
}

function drawCloud(x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.fillStyle = "rgba(255, 255, 255, 0.65)";

  ctx.beginPath();
  ctx.arc(0, 15, 18, 0, Math.PI * 2);
  ctx.arc(24, 4, 24, 0, Math.PI * 2);
  ctx.arc(52, 15, 17, 0, Math.PI * 2);
  ctx.roundRect(-18, 15, 88, 24, 12);
  ctx.fill();

  ctx.restore();
}

function drawPipe(pipe) {
  drawPipePart(pipe.x, 0, pipe.width, pipe.top, true);

  drawPipePart(
    pipe.x,
    pipe.top + pipe.gap,
    pipe.width,
    HEIGHT - pipe.top - pipe.gap,
    false
  );
}

function drawPipePart(x, y, width, height, isTop) {
  const biome = LEVELS[currentLevel - 1].biome;
  const palettes = {
    forest: { main: "#65b52e", dark: "#438323", light: "#a7e65f" },
    desert: { main: "#d97706", dark: "#92400e", light: "#fcd34d" },
    ocean: { main: "#0d9488", dark: "#115e59", light: "#5eead4" },
    lava: { main: "#dc2626", dark: "#7f1d1d", light: "#f97316" }
  };

  const colors = palettes[biome];
  const capHeight = 24;
  const capY = isTop ? y + height - capHeight : y;

  ctx.fillStyle = colors.main;
  ctx.fillRect(x + 7, y, width - 14, height);

  ctx.fillStyle = colors.dark;
  ctx.fillRect(x + width - 13, y, 6, height);

  ctx.fillStyle = colors.light;
  ctx.fillRect(x + 13, y, 7, height);

  ctx.fillStyle = colors.main;
  ctx.fillRect(x, capY, width, capHeight);

  ctx.fillStyle = colors.dark;
  ctx.fillRect(x + width - 9, capY, 5, capHeight);

  ctx.fillStyle = colors.light;
  ctx.fillRect(x + 9, capY + 4, 6, capHeight - 8);
}

function drawPowerup(powerup) {
  if (powerup.collected) return;

  const y = powerup.y + Math.sin(powerup.pulse) * 4;

  const powerupData = {
    shield: { color: "#6267f5", symbol: "◆" },
    slow: { color: "#a855f7", symbol: "◷" },
    heavy: { color: "#ef4444", symbol: "↓" },
    unstable: { color: "#f97316", symbol: "〰" },
    wideGap: { color: "#22c55e", symbol: "↔" },
    tightGap: { color: "#dc2626", symbol: "↕" },
    superFlap: { color: "#eab308", symbol: "!" }, 
    star: { color: "#facc15", symbol: "★" }
  };

  const data = powerupData[powerup.type];

  ctx.save();
  ctx.translate(powerup.x, y);

  ctx.globalAlpha = 0.25;
  ctx.fillStyle = data.color; 
  ctx.beginPath();
  ctx.arc(0, 0, 30, 0, Math.PI * 2);           
  ctx.fill(); 

  ctx.globalAlpha = 1;               
  ctx.fillStyle = data.color;                         
  ctx.beginPath(); 
  ctx.arc(0, 0, powerup.radius, 0, Math.PI * 2); 
  ctx.fill(); 

  ctx.strokeStyle = "white"; 
  ctx.lineWidth = 3;  
  ctx.stroke();

  ctx.fillStyle = "white";
  ctx.font = "bold 19px Arial";  
  ctx.textAlign = "center";    
  ctx.textBaseline = "middle";   
  ctx.fillText(data.symbol, 0, 1); 

  ctx.restore();  
}

function drawBird() {
  const skin = SKINS.find(s => s.id === selectedSkin) || SKINS[0];

  ctx.save();
  ctx.translate(bird.x, bird.y);
  ctx.rotate(bird.rotation);

  if (shieldIsActive()) {
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = "#6c63ff";
    ctx.beginPath();
    ctx.arc(0, 0, 32, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 1;
    ctx.strokeStyle = "#6c63ff";
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  const art = skinImages[skin.id];
  const image = art && wingDownFrames > 0 ? art.down : art?.up;

  if (image && image.complete && image.naturalWidth > 0) {
    ctx.imageSmoothingEnabled = false;
    const drawHeight = 60;
    const drawWidth = image.naturalWidth / image.naturalHeight * drawHeight;
    ctx.drawImage(image, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
  } else {

  ctx.fillStyle = skin.wing;
  ctx.beginPath();
  ctx.ellipse(-5, 8, 15, 9, -0.25, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = skin.body;
  ctx.beginPath();
  ctx.ellipse(0, 0, 20, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#10233e";
  ctx.lineWidth = 3;
  ctx.stroke();

  if (skin.stars) {
    ctx.fillStyle = "#fef08a";
    ctx.fillRect(-8, -6, 3, 3);
    ctx.fillRect(-2, 4, 2.5, 2.5);
  }

  if (skin.band) {
    ctx.fillStyle = skin.band;
    ctx.fillRect(-16, -11, 32, 4);
  }

  ctx.fillStyle = skin.visor || "white";
  ctx.beginPath();
  ctx.arc(9, -6, 6, 0, Math.PI * 2);
  ctx.fill();

  if (!skin.visor) {
    ctx.fillStyle = "#10233e";
    ctx.beginPath();
    ctx.arc(11, -6, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = skin.beak;
  ctx.beginPath();
  ctx.moveTo(17, 0);
  ctx.lineTo(33, 5);
  ctx.lineTo(17, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  }

  ctx.restore();
}

function drawGround() {
  const biome = LEVELS[currentLevel - 1].biome;
  const palettes = {
    forest: { top: "#8bd646", dirt: "#d7a34d", speck: "#b87932" },
    desert: { top: "#fde047", dirt: "#eab308", speck: "#ca8a04" },
    ocean: { top: "#38bdf8", dirt: "#fef08a", speck: "#eab308" },
    lava: { top: "#f97316", dirt: "#292524", speck: "#dc2626" }
  };

  const colors = palettes[biome];

  ctx.fillStyle = colors.top;
  ctx.fillRect(0, HEIGHT - GROUND_HEIGHT, WIDTH, 12);

  ctx.fillStyle = colors.dirt;
  ctx.fillRect(0, HEIGHT - GROUND_HEIGHT + 12, WIDTH, GROUND_HEIGHT - 12);

  ctx.fillStyle = colors.speck;

  for (let x = -groundOffset; x < WIDTH + 48; x += 48) {
    ctx.fillRect(x, HEIGHT - GROUND_HEIGHT + 20, 24, 5);
    ctx.fillRect(x + 30, HEIGHT - GROUND_HEIGHT + 46, 14, 5);
    ctx.fillRect(x + 8, HEIGHT - GROUND_HEIGHT + 70, 26, 5);
  }
}

function draw() {
  drawBackground();

  pipes.forEach(drawPipe);
  powerups.forEach(drawPowerup);
  drawBird();
}

function gameLoop() {
  update();
  draw();
  requestAnimationFrame(gameLoop);
}

function openLevelsModal() {
  modalTitle.textContent = "Select Level (1–30)";
  modalGrid.className = "modal-grid";
  modalGrid.innerHTML = "";

  LEVELS.forEach(lvl => {
    const btn = document.createElement("button");
    const isUnlocked = lvl.level <= unlockedLevel;
    btn.className = `level-btn ${isUnlocked ? "" : "locked"} ${lvl.level === currentLevel ? "active" : ""}`;
    btn.textContent = `${lvl.level}`;

    if (isUnlocked) {
      btn.addEventListener("click", () => {
        currentLevel = lvl.level;
        localStorage.setItem("skyHopperCurrentLevel", currentLevel);
        resetGame();
        playButton.textContent = `Start Level ${currentLevel}`;
        modalOverlay.style.display = "none";
      });
    } else if (lvl.level === 30) {
      btn.addEventListener("click", () => {
        level30Clicks++;
        localStorage.setItem("skyHopperLevel30Clicks", level30Clicks);

        if (level30Clicks >= 50) {
          unlockedLevel = LEVELS.length;
          unlockedSkins = SKINS.map(skin => skin.id);
          localStorage.setItem("skyHopperUnlockedLevel", unlockedLevel);
          localStorage.setItem("skyHopperSkins", JSON.stringify(unlockedSkins));
          modalTitle.textContent = "All levels and skins unlocked!";
          openLevelsModal();
        } else {
          modalTitle.textContent = `Level 30 locked — ${level30Clicks}/50 clicks`;
          btn.textContent = `30 (${level30Clicks}/50)`;
        }
      });
    }

    modalGrid.appendChild(btn);
  });

  modalOverlay.style.display = "grid";
}

function openShopModal() {
  modalTitle.textContent = `Skins Shop ( ${coins})`;
  modalGrid.className = "modal-grid skin-grid";
  modalGrid.innerHTML = "";

  SKINS.forEach(skin => {
    const isUnlocked = unlockedSkins.includes(skin.id);
    const isEquipped = selectedSkin === skin.id;
    const card = document.createElement("button");

    card.className = `skin-card ${!isUnlocked && skin.biomeLock ? "locked" : ""} ${isEquipped ? "equipped" : ""}`;

    let statusText = "";
    if (isEquipped) {
      statusText = " equipped";
    } else if (isUnlocked) {
      statusText = "Equip";
    } else if (skin.biomeLock) {
      statusText = ` ${skin.biomeLock}`;
    } else {
      statusText = `Buy ${skin.cost} coins`;
    }

    card.innerHTML = `
      <div>
        <span class="rarity-badge rarity-${skin.rarity}">${skin.rarity}</span>
        <strong>${skin.name}</strong>
      </div>
      <span>${statusText}</span>
    `;

    card.addEventListener("click", () => {
      if (isUnlocked) {
        selectedSkin = skin.id;
        localStorage.setItem("skyHopperSelectedSkin", selectedSkin);
        openShopModal();
      } else if (!skin.biomeLock && coins >= skin.cost) {
        coins -= skin.cost;
        unlockedSkins.push(skin.id);
        selectedSkin = skin.id;
        localStorage.setItem("skyHopperCoins", coins);
        localStorage.setItem("skyHopperSkins", JSON.stringify(unlockedSkins));
        localStorage.setItem("skyHopperSelectedSkin", selectedSkin);
        updateHUD();
        openShopModal();
      }
    });

    modalGrid.appendChild(card);
  });

  modalOverlay.style.display = "grid";
}

function handleInput(event) {
  if (
    event.type === "keydown" &&
    event.code !== "Space" &&
    event.code !== "ArrowUp"
  ) {
    return;
  }

  event.preventDefault();

  if (gameState === "playing") {
    flap();
  } else if (modalOverlay.style.display === "none") {
    startGame();
  }
}
function preloadAssets() {
  const images = [
    ...Object.values(biomeImages),
    ...Object.values(skinImages).flatMap(skin => [
      skin.up,
      skin.down
    ])
  ];

  return Promise.all(
    images.map(image => {
      return new Promise(resolve => {
        if (image.complete && image.naturalWidth > 0) {
          resolve();
          return;
        }

        image.addEventListener("load", resolve, { once: true });
        image.addEventListener("error", resolve, { once: true });
      });
    })
  ); 
}
playButton.addEventListener("click", startGame);
levelsButton.addEventListener("click", openLevelsModal);
shopButton.addEventListener("click", openShopModal);
closeModalButton.addEventListener("click", () => {
  modalOverlay.style.display = "none";
});
canvas.addEventListener("pointerdown", handleInput);
window.addEventListener("keydown", handleInput);
soundButton.addEventListener("click", () => {
soundEnabled = !soundEnabled;
soundButton.textContent = soundEnabled ? "Sound" : "Muted";
if (soundEnabled) {
setupAudio();
playSound("powerup");
}
});
resetGame();
playButton.textContent = `Start Level ${currentLevel}`;

preloadAssets().then(() => {
  gameLoop();
});          
