// ── CUSTOM CURSOR ── //
(function () {
    const dot  = document.querySelector('.cursor-dot');
    const ring = document.querySelector('.cursor-ring');
    const hand = document.querySelector('.cursor-hand');
    if (!dot || !ring || !matchMedia('(hover:hover) and (pointer:fine)').matches) return;

    let mx = -100, my = -100, rx = -100, ry = -100;

    document.addEventListener('mousemove', e => {
        mx = e.clientX;
        my = e.clientY;
        // Hand tip aligns to pointer — offset so finger tip is at cursor hotspot
        if (hand) hand.style.transform = `translate(${mx - 4}px, ${my - 2}px)`;
    });
    document.addEventListener('mouseleave', () => document.body.classList.add('cursor-hidden'));
    document.addEventListener('mouseenter', () => document.body.classList.remove('cursor-hidden'));

    // Hover detection on interactive elements
    const interactiveSelector = 'a, button, [role="button"], input, textarea, select, .group';
    document.addEventListener('mouseover', e => { if (e.target.closest(interactiveSelector)) document.body.classList.add('cursor-active'); });
    document.addEventListener('mouseout',  e => { if (e.target.closest(interactiveSelector)) document.body.classList.remove('cursor-active'); });

    (function loop() {
        // Dot follows instantly
        dot.style.transform  = `translate(${mx}px, ${my}px)`;

        // Ring follows with lerp (smooth chase)
        rx += (mx - rx) * 0.15;
        ry += (my - ry) * 0.15;
        ring.style.transform = `translate(${rx}px, ${ry}px)`;

        requestAnimationFrame(loop);
    })();
})();

// Inicializa o AOS (Animate On Scroll)
AOS.init({
    duration: 1000,
    easing: 'ease-out-cubic',
    once: true,
    offset: 50
});

// --- MINIJOGO "DATA HUNTER" --- //
const startGameBtn = document.getElementById('startGameBtn');
const closeGameBtn = document.getElementById('closeGameBtn');
const restartGameBtn = document.getElementById('restartGameBtn');
const closeGameOverBtn = document.getElementById('closeGameOverBtn');
const gameCanvas = document.getElementById('gameCanvas');
const gameHUD = document.getElementById('gameHUD');
const scoreDisplay = document.getElementById('scoreDisplay');
const gameOverPanel = document.getElementById('gameOverPanel');
const finalScore = document.getElementById('finalScore');
const gameOverMessage = document.getElementById('gameOverMessage');
const ctx = gameCanvas.getContext('2d');

let gameAnimationId;
let isPlaying = false;
let score = 0;
let mouseX = window.innerWidth / 2;

// Arrays para guardar os elementos
let items = [];
let particles = [];

// Redimensionar Canvas
function resizeCanvas() {
    gameCanvas.width = window.innerWidth;
    gameCanvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// Image Asset para o Jogador (Avatar)
const playerImg = new Image();
playerImg.src = 'https://github.com/leoserpa.png';

// Classe Jogador
const player = {
    x: gameCanvas.width / 2,
    y: gameCanvas.height - 80,
    radius: 35,
    draw: function () {
        this.y = gameCanvas.height - 80; // Mantém no fundo mesmo ao redimensionar
        ctx.save();
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip(); // Corta em círculo
        ctx.drawImage(playerImg, this.x - this.radius, this.y - this.radius, this.radius * 2, this.radius * 2);
        ctx.restore();

        // Borda do avatar
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#38bdf8'; // Accent color
        ctx.stroke();
    }
}

// Classe de Itens (Insights vs Outliers)
class Item {
    constructor() {
        this.radius = 15 + Math.random() * 10;
        this.x = Math.random() * (gameCanvas.width - this.radius * 2) + this.radius;
        this.y = -50;
        this.speedVert = 3 + Math.random() * 4;
        this.isInsight = Math.random() > 0.3; // 70% de chance de ser Insight
        this.emoji = this.isInsight ? (Math.random() > 0.5 ? '📈' : '💡') : '⚠️';
        this.color = this.isInsight ? '#10b981' : '#e11d48'; // Emerald vs Rose
        this.value = this.isInsight ? 150 : -50;
    }

    update() {
        this.y += this.speedVert;
    }

    draw() {
        ctx.fillStyle = this.color + '40'; // com opacidade
        ctx.strokeStyle = this.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.font = `${this.radius}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.emoji, this.x, this.y);
    }
}

// Classe Partículas (Feedback Visual)
class Particle {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.vx = (Math.random() - 0.5) * 10;
        this.vy = (Math.random() - 0.5) * 10;
        this.life = 1.0;
        this.color = color;
    }
    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.life -= 0.05;
    }
    draw() {
        ctx.fillStyle = this.color;
        ctx.globalAlpha = Math.max(0, this.life);
        ctx.beginPath();
        ctx.arc(this.x, this.y, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1.0;
    }
}

// Rastrear mouse
window.addEventListener('mousemove', (e) => {
    if (!isPlaying) return;
    mouseX = e.clientX;
});
// Rastrear touch no mobile
window.addEventListener('touchmove', (e) => {
    if (!isPlaying) return;
    e.preventDefault();
    mouseX = e.touches[0].clientX;
}, { passive: false });

// Loop principal do Jogo
let frameCount = 0;
let timeRemaining = 30 * 60; // aprox 30 segundos a 60fps
let lastFrameTime = 0;

function animate() {
    if (!isPlaying) return;

    // Solicita o próximo frame para garantir o loop ativo
    gameAnimationId = requestAnimationFrame(animate);

    let now = Date.now();
    let elapsed = now - lastFrameTime;

    // Throttle: Limita o jogo a ~60FPS. 
    // Telas mobile de 120Hz aceleram o requestAnimationFrame em touchmove. Isso fixa a velocidade.
    if (elapsed < 16) return;

    lastFrameTime = now - (elapsed % 16);

    // Limpar tela
    ctx.clearRect(0, 0, gameCanvas.width, gameCanvas.height);

    // Suavizar movimento do jogador (aumentado o fator de 0.15 para 0.35 para ficar mais responsivo a 60fps)
    player.x += (mouseX - player.x) * 0.35;

    // Restringir nas bordas
    if (player.x < player.radius) player.x = player.radius;
    if (player.x > gameCanvas.width - player.radius) player.x = gameCanvas.width - player.radius;

    player.draw();

    // Spawner de itens
    if (frameCount % 40 === 0) {
        items.push(new Item());
    }

    // Atualizar Items e testar Colisões
    for (let i = items.length - 1; i >= 0; i--) {
        let item = items[i];
        item.update();
        item.draw();

        // Colisão com jogador (Círculos)
        let dx = player.x - item.x;
        let dy = player.y - item.y;
        let distance = Math.sqrt(dx * dx + dy * dy);

        if (distance < player.radius + item.radius) {
            // Pegou!
            score += item.value;

            let formatVal = score * 1000;
            scoreDisplay.textContent = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(formatVal);

            if (score < 0) {
                scoreDisplay.classList.remove('text-emerald-400');
                scoreDisplay.classList.add('text-red-500');
            } else {
                scoreDisplay.classList.remove('text-red-500');
                scoreDisplay.classList.add('text-emerald-400');
            }

            // Criar partículas
            for (let p = 0; p < 8; p++) particles.push(new Particle(item.x, item.y, item.color));

            items.splice(i, 1);
            continue;
        }

        // Saiu da tela
        if (item.y - item.radius > gameCanvas.height) {
            items.splice(i, 1);
        }
    }

    // Atualizar Partículas
    for (let i = particles.length - 1; i >= 0; i--) {
        particles[i].update();
        particles[i].draw();
        if (particles[i].life <= 0) particles.splice(i, 1);
    }

    // Timer text no fundo
    let secLeft = Math.ceil(timeRemaining / 60);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.font = 'bold 200px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(secLeft, gameCanvas.width / 2, gameCanvas.height / 2);

    frameCount++;
    timeRemaining--;

    // Fim do jogo?
    if (timeRemaining <= 0) {
        endGame();
    }
}

function startGame() {
    isPlaying = true;
    score = 0;
    frameCount = 0;
    timeRemaining = 30 * 60; // 30segs
    lastFrameTime = Date.now();
    items = [];
    particles = [];
    scoreDisplay.textContent = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(0);
    scoreDisplay.classList.remove('text-red-500');
    scoreDisplay.classList.add('text-emerald-400');

    // Ocultar overlay/scroll e mostrar game
    document.body.style.overflow = 'hidden';
    startGameBtn.classList.add('hidden');
    gameOverPanel.classList.add('hidden');
    gameOverPanel.children[0].classList.replace('scale-100', 'scale-95');
    gameOverPanel.children[0].classList.replace('opacity-100', 'opacity-0');

    gameCanvas.classList.remove('hidden');
    gameHUD.classList.remove('hidden');

    resizeCanvas();
    animate();
}

function endGame() {
    isPlaying = false;
    cancelAnimationFrame(gameAnimationId);

    // Mostrar Painel Final
    gameHUD.classList.add('hidden');
    gameCanvas.classList.add('hidden');

    let formatVal = score * 1000;
    finalScore.textContent = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(formatVal);

    if (score < 0) {
        finalScore.className = "text-3xl font-bold font-mono text-red-500";
        gameOverMessage.innerHTML = 'Você estourou o budget! Parecia um autêntico <span class="text-red-500 font-bold">Analista Júnior</span>.';
    } else {
        finalScore.className = "text-3xl font-bold font-mono text-emerald-400";
        gameOverMessage.innerHTML = 'Você operou como um autêntico <span class="text-brand font-bold">Cientista Sênior</span>.';
    }

    gameOverPanel.classList.remove('hidden');
    setTimeout(() => {
        gameOverPanel.children[0].classList.replace('scale-95', 'scale-100');
        gameOverPanel.children[0].classList.replace('opacity-0', 'opacity-100');
    }, 50);
}

function quitGame() {
    isPlaying = false;
    cancelAnimationFrame(gameAnimationId);
    document.body.style.overflow = 'auto';
    gameCanvas.classList.add('hidden');
    gameHUD.classList.add('hidden');
    gameOverPanel.classList.add('hidden');
    startGameBtn.classList.remove('hidden');
}

// Listeners
startGameBtn.addEventListener('click', startGame);
restartGameBtn.addEventListener('click', startGame);
closeGameBtn.addEventListener('click', quitGame);
closeGameOverBtn.addEventListener('click', quitGame);
