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
const BIOMES = {
  forest: { name: "Forest", icon: "🌲", rewardSkin: "moss_ranger" },
  desert: { name: "Desert", icon: "🏜️", rewardSkin: "sand_falcon" }, 
  ocean: { name: "Ocean", icon: "🌊", rewardSkin: "coral_diver" },  
  lava: { name: "Lava", icon: "🌋", rewardSkin: "magma_phoenix" }
};    

const SKINS = [
  { id: "classic", name: "Classic Hopper", rarity: "starter", cost: 0, body: "#ffd166", wing: "#f28f16", beak: "#ff7b00" },   
  { id: "cloud_puff", name: "Cloud Puff", rarity: "common", cost: 50, body: "#f8fafc", wing: "#7dd3fc", beak: "#fb923c" },  
  { id: "berry_chirp", name: "Berry Chirp", rarity: "common", cost: 50, body: "#f472b6", wing: "#db2777", beak: "#fde047" },  
  { id: "cyber_mint", name: "Cyber Mint", rarity: "rare", cost: 100, body: "#2dd4bf", wing: "#0f766e", beak: "#facc15", visor: "#1e293b" },  
  { id: "royal_plum", name: "Royal Plum", rarity: "rare", cost: 100, body: "#9333ea", wing: "#facc15", beak: "#fb923c" }, 
  { id: "arctic_frost", name: "Arctic Frost", rarity: "rare", cost: 100, body: "#bae6fd", wing: "#ffffff", beak: "#38bdf8" },
  { id: "shadow_ninja", name: "Shadow Ninja", rarity: "epic", cost: 175, body: "#334155", wing: "#94a3b8", beak: "#ef4444", band: "#ef4444" },  
  { id: "golden_idol", name: "Golden Idol", rarity: "epic", cost: 175, body: "#facc15", wing: "#fef08a", beak: "#ea580c" },  
  { id: "toxic_slime", name: "Toxic Slime", rarity: "epic", cost: 175, body: "#84cc16", wing: "#a855f7", beak: "#facc15" },  
  { id: "mecha_bot", name: "Mecha Bot", rarity: "epic", cost: 175, body: "#cbd5e1", wing: "#ea580c", beak: "#64748b", visor: "#ef4444" },  
  { id: "crimson_knight", name: "Crimson Knight", rarity: "epic", cost: 175, body: "#dc2626", wing: "#e2e8f0", beak: "#facc15", band: "#cbd5e1" }, 
  { id: "cosmic_galaxy", name: "Cosmic Galaxy", rarity: "legendary", cost: 300, body: "#312e81", wing: "#22d3ee", beak: "#f472b6", stars: true },
  { id: "moss_ranger", name: "Moss Ranger", rarity: "legendary", biomeLock: "Clear Level 5 (Forest)", body: "#22c55e", wing: "#eab308", beak: "#f97316", band: "#15803d" },
  { id: "sand_falcon", name: "Sand Dune Falcon", rarity: "legendary", biomeLock: "Clear Level 10 (Desert)", body: "#eab308", wing: "#b45309", beak: "#78350f", band: "#dc2626" },
  { id: "coral_diver", name: "Coral Diver", rarity: "legendary", biomeLock: "Clear Level 15 (Ocean)", body: "#06b6d4", wing: "#1d4ed8", beak: "#fb923c", visor: "#ffffff" },
  { id: "magma_phoenix", name: "Magma Phoenix", rarity: "legendary", biomeLock: "Clear Level 20 (Lava)", body: "#1e1b18", wing: "#ef4444", beak: "#facc15", band: "#f97316" }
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

const LEVELS = Array.from({ length: 20 }, (_, i) => {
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
