// 1. Konstanta & Seleksi Simpul DOM Utama (ES6 const & querySelector)
const GRID_SIZE = 8;

const boardPlayerEl = document.querySelector('#board-player');
const boardBotEl = document.querySelector('#board-bot');
const playerHpEl = document.querySelector('#player-hp');
const botHpEl = document.querySelector('#bot-hp');
const playerFleetStatusEl = document.querySelector('#player-fleet-status');
const botFleetStatusEl = document.querySelector('#bot-fleet-status');
const turnStatusEl = document.querySelector('#turn-indicator');
const battleLogEl = document.querySelector('#battle-log');
const resultModalEl = document.querySelector('#result-modal');
const statShotsEl = document.querySelector('#stat-shots');
const statHitsEl = document.querySelector('#stat-hits');
const statAccuracyEl = document.querySelector('#stat-accuracy');
const statAiModeEl = document.querySelector('#stat-ai-mode');

// Konfigurasi Armada Kapal (total = 11 petak)
const FLEET_CONFIG = [
  { id: 'carrier', name: 'Kapal Induk', size: 4 },
  { id: 'cruiser', name: 'Kapal Penjelajah', size: 3 },
  { id: 'destroyer', name: 'Kapal Perusak', size: 2 },
  { id: 'submarine', name: 'Kapal Selam', size: 2 }
];

const TOTAL_SHIP_CELLS = FLEET_CONFIG.reduce((sum, { size }) => sum + size, 0);

// Arah tetangga untuk Bot AI Target Mode (atas, bawah, kiri, kanan)
const DIRECTIONS = [
  { dr: -1, dc: 0 },
  { dr: 1, dc: 0 },
  { dr: 0, dc: -1 },
  { dr: 0, dc: 1 }
];

let state = {};
let botTurnTimer = null;

// 2. Fungsi Utilitas Matriks & Pembangkitan Grid Dinamis
const createEmptyMatrix = () =>
  Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(null));

const createBooleanMatrix = () =>
  Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(false));

const renderOceanGrid = (containerEl, owner) => {
  // DocumentFragment: 1x layout reflow alih-alih 64x
  const fragment = document.createDocumentFragment();

  for (let row = 0; row < GRID_SIZE; row++) {
    for (let col = 0; col < GRID_SIZE; col++) {
      const cell = document.createElement('div');
      cell.classList.add('cell');
      cell.dataset.row = String(row);
      cell.dataset.col = String(col);
      cell.dataset.owner = owner;
      fragment.appendChild(cell);
    }
  }

  containerEl.replaceChildren(fragment);
};

// Pembangkitan daftar indikator armada (Lab Challenge #3)
const renderFleetStatus = (containerEl, owner, ships) => {
  const fragment = document.createDocumentFragment();

  ships.forEach(({ id, name, size, sunk }) => {
    const li = document.createElement('li');
    li.classList.add('fleet-item');
    li.dataset.owner = owner;
    li.dataset.shipId = id;
    if (sunk) li.classList.add('sunk');

    const nameSpan = document.createElement('span');
    nameSpan.textContent = name;

    const sizeSpan = document.createElement('span');
    sizeSpan.classList.add('fleet-item-size');
    sizeSpan.textContent = `${size} petak`;

    li.append(nameSpan, sizeSpan);
    fragment.appendChild(li);
  });

  containerEl.replaceChildren(fragment);
};

const syncFleetStatusUI = (owner, ships) => {
  // Gunakan querySelectorAll() untuk memperbarui seluruh item armada pemilik
  const items = document.querySelectorAll(`.fleet-item[data-owner="${owner}"]`);
  items.forEach((item) => {
    const ship = ships.find((s) => s.id === item.dataset.shipId);
    if (ship && ship.sunk) {
      item.classList.add('sunk');
    } else {
      item.classList.remove('sunk');
    }
  });
};

// 3. Penempatan Armada Kapal Acak (bebas tumpang tindih & bebas keluar batas)
const placeShipsRandomly = (matrix, boardEl, revealShips) => {
  const placedShips = [];

  FLEET_CONFIG.forEach(({ id, name, size }) => {
    let placed = false;

    while (!placed) {
      const isHorizontal = Math.random() < 0.5;
      const maxRow = isHorizontal ? GRID_SIZE : GRID_SIZE - size + 1;
      const maxCol = isHorizontal ? GRID_SIZE - size + 1 : GRID_SIZE;
      const startRow = Math.floor(Math.random() * maxRow);
      const startCol = Math.floor(Math.random() * maxCol);

      const coords = [];
      for (let i = 0; i < size; i++) {
        const r = isHorizontal ? startRow : startRow + i;
        const c = isHorizontal ? startCol + i : startCol;
        if (matrix[r][c] === null) {
          coords.push({ r, c });
        }
      }

      if (coords.length === size) {
        coords.forEach(({ r, c }) => {
          matrix[r][c] = { shipId: id, shipName: name, hit: false };

          if (revealShips) {
            const targetCell = boardEl.querySelector(
              `[data-row="${r}"][data-col="${c}"]`
            );
            const shipImg = document.createElement('img');
            shipImg.src = 'assets/images/ship-player.png';
            shipImg.alt = name;
            targetCell.classList.add('cell-ship');
            targetCell.appendChild(shipImg);
          }
        });

        placedShips.push({ id, name, size, coords: [...coords], sunk: false });
        // placed = true wajib di luar blok revealShips agar tidak terjadi infinite loop
        placed = true;
      }
    }
  });

  return placedShips;
};

// 4. Helper Log, Skor, Statistik, Efek Visual & Modal
const addBattleLog = (message) => {
  const li = document.createElement('li');
  const time = new Date().toLocaleTimeString('id-ID');
  // Menggunakan textContent (bukan innerHTML) untuk mencegah XSS
  li.textContent = `[${time}] ${message}`;
  battleLogEl.prepend(li);
};

const updateScoreboard = () => {
  playerHpEl.textContent = String(state.playerHp);
  botHpEl.textContent = String(state.botHp);

  // Lab Challenge #1: Statistik Akurasi Real-Time
  const { playerTotalShots, playerHits, botTargetQueue } = state;
  const accuracy =
    playerTotalShots === 0
      ? 0
      : Math.round((playerHits / playerTotalShots) * 100);

  statShotsEl.textContent = String(playerTotalShots);
  statHitsEl.textContent = String(playerHits);
  statAccuracyEl.textContent = `${accuracy}%`;
  statAiModeEl.textContent = botTargetQueue.length > 0 ? 'Target' : 'Hunt';
};

const checkIfShipSunk = (matrix, ships, shipId) => {
  const targetShip = ships.find((ship) => ship.id === shipId);
  if (!targetShip || targetShip.sunk) return null;

  // Menggunakan Array.prototype.some(): tenggelam jika tidak ada segmen yang belum terkena
  const hasUnhitCell = targetShip.coords.some(
    ({ r, c }) => !matrix[r][c].hit
  );

  if (!hasUnhitCell) {
    targetShip.sunk = true;
    return targetShip;
  }

  return null;
};

const renderAttackEffect = (cellEl, isHit) => {
  const effectImg = document.createElement('img');
  effectImg.src = isHit
    ? 'assets/images/explosion.png'
    : 'assets/images/splash.png';
  effectImg.alt = isHit ? 'Ledakan' : 'Cipratan air';

  cellEl.classList.remove('cell-ship');
  cellEl.classList.add(isHit ? 'cell-hit' : 'cell-miss');
  cellEl.replaceChildren(effectImg);
};

const setTurnIndicator = (text, mode = 'player') => {
  turnStatusEl.textContent = text;
  turnStatusEl.classList.remove('status-bot', 'status-end');
  if (mode === 'bot') turnStatusEl.classList.add('status-bot');
  if (mode === 'end') turnStatusEl.classList.add('status-end');
};

const showGameOverModal = (isPlayerWin) => {
  state.isGameOver = true;
  if (botTurnTimer !== null) {
    clearTimeout(botTurnTimer);
    botTurnTimer = null;
  }

  const titleEl = document.querySelector('#modal-title');
  const msgEl = document.querySelector('#modal-message');
  const modalStatsEl = document.querySelector('#modal-stats');
  const accuracy =
    state.playerTotalShots === 0
      ? 0
      : Math.round((state.playerHits / state.playerTotalShots) * 100);

  titleEl.textContent = isPlayerWin
    ? 'KEMENANGAN ARMADA!'
    : 'ARMADA ANDA TENGGELAM!';
  msgEl.textContent = isPlayerWin
    ? 'Selamat Komandan! Seluruh kapal Bot AI berhasil dihancurkan.'
    : 'Bot AI berhasil menenggelamkan seluruh kapal Anda. Coba strategi lain!';
  modalStatsEl.textContent = `Total Tembakan: ${state.playerTotalShots} | Tepat Sasaran: ${state.playerHits} | Akurasi: ${accuracy}%`;

  setTurnIndicator('Pertempuran selesai.', 'end');
  resultModalEl.classList.remove('hidden');
};

// 5. Logika Bot AI (Lab Challenge #2: Hunt & Target Mode)
const enqueueAdjacentTargets = (hitRow, hitCol) => {
  const candidates = DIRECTIONS.map(({ dr, dc }) => ({
    r: hitRow + dr,
    c: hitCol + dc
  })).filter(
    ({ r, c }) =>
      r >= 0 &&
      r < GRID_SIZE &&
      c >= 0 &&
      c < GRID_SIZE &&
      !state.shotsOnPlayer[r][c] &&
      !state.botTargetQueue.some((t) => t.r === r && t.c === c)
  );

  // Menggunakan spread operator untuk menggabungkan antrean target baru
  state.botTargetQueue = [...state.botTargetQueue, ...candidates];
};

const chooseBotTarget = () => {
  // Target Mode: prioritaskan koordinat tetangga dari HIT sebelumnya
  while (state.botTargetQueue.length > 0) {
    const candidate = state.botTargetQueue.shift();
    if (!state.shotsOnPlayer[candidate.r][candidate.c]) {
      return candidate;
    }
  }

  // Hunt Mode: pilih secara acak dari seluruh petak yang belum ditembak
  const availableTargets = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (!state.shotsOnPlayer[r][c]) {
        availableTargets.push({ r, c });
      }
    }
  }

  return availableTargets[Math.floor(Math.random() * availableTargets.length)];
};

const executeBotTurn = () => {
  botTurnTimer = null;
  if (state.isGameOver || state.isPlayerTurn) return;

  const pick = chooseBotTarget();
  if (!pick) return;

  const { r, c } = pick;
  state.shotsOnPlayer[r][c] = true;

  const targetCell = boardPlayerEl.querySelector(
    `[data-row="${r}"][data-col="${c}"]`
  );
  const shipData = state.playerMatrix[r][c];

  if (shipData) {
    shipData.hit = true;
    state.playerHp--;
    renderAttackEffect(targetCell, true);

    const sunkShip = checkIfShipSunk(
      state.playerMatrix,
      state.playerShips,
      shipData.shipId
    );

    if (sunkShip) {
      syncFleetStatusUI('player', state.playerShips);
      addBattleLog(
        `BOT MENEMBAK (${r + 1}, ${c + 1}) -> HIT! ${sunkShip.name} Anda TENGGELAM!`
      );
    } else {
      enqueueAdjacentTargets(r, c);
      addBattleLog(
        `BOT MENEMBAK (${r + 1}, ${c + 1}) -> HIT! ${shipData.shipName} terkena! (Target Mode aktif)`
      );
    }
  } else {
    renderAttackEffect(targetCell, false);
    addBattleLog(`BOT MENEMBAK (${r + 1}, ${c + 1}) -> Meleset ke laut.`);
  }

  updateScoreboard();

  if (state.playerHp <= 0) {
    showGameOverModal(false);
  } else {
    state.isPlayerTurn = true;
    setTurnIndicator('Giliran Anda: Klik Radar Musuh!', 'player');
  }
};

// 6. Event Delegation: 1 Event Listener pada Kontainer #board-bot
boardBotEl.addEventListener('click', (event) => {
  if (!state.isPlayerTurn || state.isGameOver) return;

  const cell = event.target.closest('.cell');
  if (!cell) return;

  const { row, col } = cell.dataset;
  const r = Number(row);
  const c = Number(col);

  // Abaikan petak yang sudah pernah ditembak
  if (state.shotsOnBot[r][c]) return;

  state.shotsOnBot[r][c] = true;
  state.playerTotalShots++;
  state.isPlayerTurn = false;

  const targetShip = state.botMatrix[r][c];

  if (targetShip) {
    targetShip.hit = true;
    state.playerHits++;
    state.botHp--;
    renderAttackEffect(cell, true);

    const sunkShip = checkIfShipSunk(
      state.botMatrix,
      state.botShips,
      targetShip.shipId
    );

    if (sunkShip) {
      syncFleetStatusUI('bot', state.botShips);
      addBattleLog(
        `ANDA MENEMBAK (${r + 1}, ${c + 1}) -> HIT! ${sunkShip.name} musuh TENGGELAM!`
      );
    } else {
      addBattleLog(
        `ANDA MENEMBAK (${r + 1}, ${c + 1}) -> HIT! Mengenai kapal musuh!`
      );
    }
  } else {
    renderAttackEffect(cell, false);
    addBattleLog(`ANDA MENEMBAK (${r + 1}, ${c + 1}) -> Meleset.`);
  }

  updateScoreboard();

  if (state.botHp <= 0) {
    showGameOverModal(true);
    return;
  }

  setTurnIndicator('Bot AI sedang membidik koordinat...', 'bot');
  botTurnTimer = setTimeout(executeBotTurn, 700);
});

// 7. Inisialisasi / Reset Permainan
const initGame = () => {
  if (botTurnTimer !== null) {
    clearTimeout(botTurnTimer);
    botTurnTimer = null;
  }

  state = {
    playerMatrix: createEmptyMatrix(),
    botMatrix: createEmptyMatrix(),
    shotsOnPlayer: createBooleanMatrix(),
    shotsOnBot: createBooleanMatrix(),
    playerShips: [],
    botShips: [],
    playerHp: TOTAL_SHIP_CELLS,
    botHp: TOTAL_SHIP_CELLS,
    playerTotalShots: 0,
    playerHits: 0,
    botTargetQueue: [],
    isPlayerTurn: true,
    isGameOver: false
  };

  resultModalEl.classList.add('hidden');
  battleLogEl.replaceChildren();
  setTurnIndicator('Giliran Anda: Klik Radar Musuh!', 'player');

  renderOceanGrid(boardPlayerEl, 'player');
  renderOceanGrid(boardBotEl, 'bot');

  state.playerShips = placeShipsRandomly(state.playerMatrix, boardPlayerEl, true);
  state.botShips = placeShipsRandomly(state.botMatrix, boardBotEl, false);

  renderFleetStatus(playerFleetStatusEl, 'player', state.playerShips);
  renderFleetStatus(botFleetStatusEl, 'bot', state.botShips);

  updateScoreboard();
  addBattleLog('Pertempuran dimulai! Bidik koordinat pada Radar Musuh.');
};

document.querySelector('#btn-reset').addEventListener('click', initGame);
document.querySelector('#btn-play-again').addEventListener('click', initGame);

// Jalankan permainan saat halaman siap
initGame();