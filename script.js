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
