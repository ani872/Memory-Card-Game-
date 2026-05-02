const Audio = (() => {
  let ctx = null;

  function getCtx() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    return ctx;
  }

  function beep({ freq = 440, type = 'sine', duration = 0.15, volume = 0.4, delay = 0, ramp = true } = {}) {
    try {
      const ac  = getCtx();
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.connect(gain);
      gain.connect(ac.destination);

      osc.type      = type;
      osc.frequency.setValueAtTime(freq, ac.currentTime + delay);
      gain.gain.setValueAtTime(volume, ac.currentTime + delay);
      if (ramp) gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + delay + duration);

      osc.start(ac.currentTime + delay);
      osc.stop(ac.currentTime + delay + duration + 0.05);
    } catch (e) { /* silently ignore if audio blocked */ }
  }

  return {
    flip() {
      beep({ freq: 660, type: 'sine', duration: 0.08, volume: 0.25 });
    },

    match() {
      // Rising two-note chord
      beep({ freq: 523, type: 'sine', duration: 0.18, volume: 0.3 });
      beep({ freq: 784, type: 'sine', duration: 0.22, volume: 0.28, delay: 0.08 });
    },

    error() {
      beep({ freq: 220, type: 'sawtooth', duration: 0.15, volume: 0.2 });
    },

    win() {
      // Fanfare sequence
      const notes = [523, 659, 784, 1047];
      notes.forEach((f, i) => beep({ freq: f, type: 'sine', duration: 0.2, volume: 0.3, delay: i * 0.12 }));
    },

    restart() {
      beep({ freq: 392, type: 'triangle', duration: 0.12, volume: 0.22 });
      beep({ freq: 294, type: 'triangle', duration: 0.12, volume: 0.18, delay: 0.1 });
    }
  };
})();



const EMOJI_POOL = [
  '🦋','🌸','🍭','🎸','🦄','🌈','🍕','🎮',
  '🐉','🚀','🎩','🌙','🦊','🎯','🍜','⚡',
  '🐙','🎻','🌺','🦁','🎪','💎','🧁','🏆'
];



const DIFFICULTY = {
  easy:   { pairs: 8,  label: '8 cards' },
  medium: { pairs: 8, label: '16 cards' },  
  hard:   { pairs: 12, label: '24 cards' }
};
DIFFICULTY.medium.pairs = 8;


let state = {
  cards:         [],    
  flippedCards:  [],    
  matchedCards:  new Set(), 
  moves:         0,
  seconds:       0,
  timerID:       null,
  timerStarted:  false,
  isLocked:      false, // prevents clicks during delay
  gameOver:      false,
  difficulty:    'easy'
};

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function buildDeck(difficulty) {
  const { pairs } = DIFFICULTY[difficulty];
  const emojis    = EMOJI_POOL.slice(0, pairs);
  const doubled   = [...emojis, ...emojis]; // each emoji twice
  return shuffle(doubled).map((emoji, index) => ({ id: index, emoji }));
}

function startTimer() {
  if (state.timerStarted) return;
  state.timerStarted = true;
  state.timerID = setInterval(() => {
    state.seconds++;
    renderTime();
  }, 1000);
}

function stopTimer() {
  clearInterval(state.timerID);
  state.timerID = null;
}

function formatTime(s) {
  const m = Math.floor(s / 60);
  const sec = String(s % 60).padStart(2, '0');
  return `${m}:${sec}`;
}

function renderTime() {
  document.getElementById('timeVal').textContent = formatTime(state.seconds);
}

function calcRating(moves, pairs) {
  const ratio = moves / pairs;
  if (ratio <= 1.5) return '⭐⭐⭐ Perfect!';
  if (ratio <= 2.2) return '⭐⭐ Great!';
  if (ratio <= 3.5) return '⭐ Good!';
  return '🎯 Keep Practicing!';
}



function renderStats() {
  const pairs = DIFFICULTY[state.difficulty].pairs;
  document.getElementById('movesVal').textContent = state.moves;
  document.getElementById('matchVal').textContent =
    `${state.matchedCards.size / 2 | 0}/${pairs}`;
}

function createCardEl(cardData, index) {
  const card = document.createElement('div');
  card.className = 'card';
  card.dataset.index = index;

  card.style.animationDelay = `${index * 35}ms`;

  card.innerHTML = `
    <div class="card-inner">
      <div class="card-back"></div>
      <div class="card-front">${cardData.emoji}</div>
    </div>`;

  card.addEventListener('click', () => handleCardClick(index));
  return card;
}
function renderBoard() {
  const board = document.getElementById('board');
  board.innerHTML = '';
  board.dataset.diff = state.difficulty;

  state.cards.forEach((cardData, i) => {
    board.appendChild(createCardEl(cardData, i));
  });
}

function getCardEl(index) {
  return document.querySelector(`.card[data-index="${index}"]`);
}

function handleCardClick(index) {
  if (state.isLocked)                          return; 
  if (state.gameOver)                          return;
  if (state.flippedCards.includes(index))      return; 
  if (state.matchedCards.has(index))           return; 
  if (state.flippedCards.length >= 2)          return; 


  startTimer();

 
  state.flippedCards.push(index);
  getCardEl(index).classList.add('flipped');
  Audio.flip();

  
  if (state.flippedCards.length === 2) {
    state.moves++;
    renderStats();
    checkMatch();
  }
}
function checkMatch() {
  const [i, j] = state.flippedCards;
  const match  = state.cards[i].emoji === state.cards[j].emoji;

  if (match) {
  
    state.matchedCards.add(i);
    state.matchedCards.add(j);
    getCardEl(i).classList.add('matched');
    getCardEl(j).classList.add('matched');
    state.flippedCards = [];
    renderStats();
    Audio.match();

    // Check win
    if (state.matchedCards.size === state.cards.length) {
      setTimeout(handleWin, 400);
    }

  } else {
    // ── NO MATCH — flip back after delay ─────
    state.isLocked = true;
    getCardEl(i).classList.add('wrong');
    getCardEl(j).classList.add('wrong');

    setTimeout(() => {
      getCardEl(i).classList.remove('flipped', 'wrong');
      getCardEl(j).classList.remove('flipped', 'wrong');
      state.flippedCards = [];
      state.isLocked     = false;
      Audio.error();
    }, 900);
  }
}

function handleWin() {
  state.gameOver = true;
  stopTimer();

  const pairs = DIFFICULTY[state.difficulty].pairs;
  document.getElementById('finalMoves').textContent = state.moves;
  document.getElementById('finalTime').textContent  = formatTime(state.seconds);
  document.getElementById('finalRating').textContent = calcRating(state.moves, pairs);

  document.getElementById('winModal').classList.add('show');
  Audio.win();
}

function newGame(difficulty = state.difficulty) {
  // Reset state
  stopTimer();
  state = {
    cards:        buildDeck(difficulty),
    flippedCards: [],
    matchedCards: new Set(),
    moves:        0,
    seconds:      0,
    timerID:      null,
    timerStarted: false,
    isLocked:     false,
    gameOver:     false,
    difficulty
  };


  document.getElementById('winModal').classList.remove('show');
  document.getElementById('movesVal').textContent = '0';
  document.getElementById('timeVal').textContent  = '0:00';
  const pairs = DIFFICULTY[difficulty].pairs;
  document.getElementById('matchVal').textContent = `0/${pairs}`;

  renderBoard();
  Audio.restart();
}

document.querySelectorAll('.diff-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.diff-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    newGame(btn.dataset.diff);
  });
});

document.getElementById('restartBtn').addEventListener('click', () => {
  newGame(state.difficulty);
});

document.getElementById('playAgainBtn').addEventListener('click', () => {
  newGame(state.difficulty);
});
newGame('easy');

