/**
 * Pyramid Solitaire Luxe - Premium Logic
 */

const SUITS = [
    { name: 'spades', symbol: '♠', color: 'black' },
    { name: 'hearts', symbol: '♥', color: 'red' },
    { name: 'diamonds', symbol: '♦', color: 'red' },
    { name: 'clubs', symbol: '♣', color: 'black' }
];

const VALUES = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

class Card {
    constructor(suit, value, numValue) {
        this.suit = suit;
        this.value = value;
        this.numValue = numValue;
        this.id = Math.random().toString(36).substr(2, 9);
        this.element = this.createCardElement();
        this.isExposed = false;
        this.location = 'deck'; // pyramid, waste, stock, removed
        this.row = -1;
        this.col = -1;
    }

    createCardElement() {
        const card = document.createElement('div');
        card.className = 'card';
        card.dataset.id = this.id;
        
        const inner = document.createElement('div');
        inner.className = 'card-inner';
        
        const top = document.createElement('div');
        top.className = `card-top suit-${this.suit.color}`;
        top.innerHTML = `<span>${this.value}</span><span>${this.suit.symbol}</span>`;
        
        const center = document.createElement('div');
        center.className = `card-center suit-${this.suit.color}`;
        center.textContent = this.suit.symbol;
        
        const bottom = document.createElement('div');
        bottom.className = `card-bottom suit-${this.suit.color}`;
        bottom.innerHTML = `<span>${this.value}</span><span>${this.suit.symbol}</span>`;
        
        inner.appendChild(top);
        inner.appendChild(center);
        inner.appendChild(bottom);
        card.appendChild(inner);
        
        return card;
    }
}

class Game {
    constructor() {
        this.deck = [];
        this.pyramid = [];
        this.stock = [];
        this.waste = [];
        this.removed = [];
        this.selectedCard = null;
        this.score = 0;
        this.startTime = null;
        this.timerInterval = null;
        this.history = [];
        
        // Difficulty settings
        this.difficulty = 'normal';
        this.recyclesUsed = 0;
        this.maxRecycles = 1;

        this.initElements();
        this.bindEvents();
        this.startNewGame();
    }

    initElements() {
        this.pContainer = document.getElementById('pyramid-container');
        this.stockPile = document.getElementById('stock-pile');
        this.wastePile = document.getElementById('waste-pile');
        this.scoreEl = document.getElementById('score');
        this.timerEl = document.getElementById('timer');
        this.stockCountEl = this.stockPile.querySelector('.stock-count');
        this.winModal = document.getElementById('win-modal');
        this.lossModal = document.getElementById('loss-modal');
        this.toastContainer = document.getElementById('toast-container');
        this.diffSelect = document.getElementById('diff-select');
        
        // Highscore elements
        this.bestScoreEl = document.getElementById('best-score');
        this.bestTimeEl = document.getElementById('best-time');
        
        this.loadRecords();
    }

    bindEvents() {
        this.stockPile.addEventListener('click', () => this.drawFromStock());
        
        // Use event delegation for cards
        document.addEventListener('click', (e) => {
            const cardEl = e.target.closest('.card');
            if (!cardEl) return;
            
            const cardId = cardEl.dataset.id;
            const card = this.deck.find(c => c.id === cardId);
            if (card) this.handleCardClick(card);
        });

        document.getElementById('undo-btn').addEventListener('click', () => this.undo());
        document.getElementById('new-game-btn').addEventListener('click', () => this.startNewGame());
        document.getElementById('hint-btn').addEventListener('click', () => this.showHint());
        this.diffSelect.addEventListener('change', () => this.startNewGame());
        
        document.getElementById('play-again-btn').addEventListener('click', () => {
            this.winModal.classList.add('hidden');
            this.startNewGame();
        });

        document.getElementById('retry-btn').addEventListener('click', () => {
            this.lossModal.classList.add('hidden');
            this.startNewGame();
        });

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.ctrlKey && e.key === 'z') this.undo();
            if (e.key === 'h') this.showHint();
            if (e.key === 'r') this.startNewGame();
        });
    }

    startNewGame() {
        this.difficulty = this.diffSelect.value;
        this.maxRecycles = this.difficulty === 'easy' ? 3 : (this.difficulty === 'normal' ? 1 : 0);
        this.recyclesUsed = 0;

        this.resetState();
        this.createDeck();
        this.shuffleDeck();
        
        // Easy Mode Logic: Place some Kings in the pyramid for a head start
        if (this.difficulty === 'easy') {
            this.boostEasyDeal();
        }

        this.layoutPyramid();
        this.layoutRemaining();
        this.updateUI();
        this.startTime = Date.now();
        this.startTimer();
        this.showToast(`Modo ${this.difficulty.toUpperCase()} iniciado`);
    }

    boostEasyDeal() {
        // Find all Kings
        const kings = this.deck.filter(c => c.numValue === 13);
        // Move at least 2 kings to the front of the deck (first 28 cards go to pyramid)
        for (let i = 0; i < 2; i++) {
            const kIdx = this.deck.indexOf(kings[i]);
            const targetIdx = Math.floor(Math.random() * 28);
            [this.deck[kIdx], this.deck[targetIdx]] = [this.deck[targetIdx], this.deck[kIdx]];
        }
    }

    resetState() {
        this.pContainer.innerHTML = '';
        this.wastePile.innerHTML = '';
        this.score = 0;
        this.scoreEl.textContent = '0';
        this.selectedCard = null;
        this.pyramid = [];
        this.stock = [];
        this.waste = [];
        this.removed = [];
        this.history = [];
        if (this.timerInterval) clearInterval(this.timerInterval);
        this.winModal.classList.add('hidden');
        this.lossModal.classList.add('hidden');
    }

    createDeck() {
        this.deck = [];
        SUITS.forEach(suit => {
            VALUES.forEach((val, idx) => {
                this.deck.push(new Card(suit, val, idx + 1));
            });
        });
    }

    shuffleDeck() {
        for (let i = this.deck.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [this.deck[i], this.deck[j]] = [this.deck[j], this.deck[i]];
        }
    }

    layoutPyramid() {
        let cardIdx = 0;
        
        for (let r = 0; r < 7; r++) {
            this.pyramid[r] = [];
            for (let c = 0; c <= r; c++) {
                const card = this.deck[cardIdx++];
                card.location = 'pyramid';
                card.row = r;
                card.col = c;
                
                // Position logic using centered calculation
                // Row Width = (row * width) + (row * gap)
                // Left = 50% - (RowWidth / 2) + (col * (width + gap))
                const cardWPlusGap = `(var(--card-w) + var(--p-h-gap))`;
                const rowOffset = `( (${r} * ${cardWPlusGap}) / 2 )`;
                const colOffset = `( ${c} * ${cardWPlusGap} )`;
                
                card.element.style.left = `calc(50% - ${rowOffset} + ${colOffset} - (var(--card-w) / 2))`;
                card.element.style.top = `calc(${r} * var(--p-v-gap))`;
                card.element.style.zIndex = cardIdx + 10;
                card.element.classList.add('dealing');
                card.element.style.animationDelay = `${cardIdx * 0.05}s`;
                
                this.pContainer.appendChild(card.element);
                this.pyramid[r][c] = card;
            }
        }
        this.checkExposedCards();
    }

    layoutRemaining() {
        this.stock = this.deck.slice(28);
        this.stock.forEach(card => {
            card.location = 'stock';
            card.element.classList.add('face-down');
        });
    }

    checkExposedCards() {
        // A card in row R, col C is exposed if:
        // R == 6 (bottom row) OR
        // R < 6 AND (pyramid[R+1][C] and pyramid[R+1][C+1] are removed)
        
        for (let r = 0; r < 7; r++) {
            for (let c = 0; c <= r; c++) {
                const card = this.pyramid[r][c];
                if (card.location !== 'pyramid') continue;

                if (r === 6) {
                    card.isExposed = true;
                } else {
                    const leftBelow = this.pyramid[r + 1][c];
                    const rightBelow = this.pyramid[r + 1][c + 1];
                    card.isExposed = (leftBelow.location === 'removed' && rightBelow.location === 'removed');
                }

                if (card.isExposed) {
                    card.element.classList.remove('blocked');
                    if (this.difficulty === 'hard') {
                        card.element.classList.remove('face-down');
                    }
                } else {
                    card.element.classList.add('blocked');
                    if (this.difficulty === 'hard') {
                        card.element.classList.add('face-down');
                    }
                }
            }
        }
    }

    isActive(card) {
        if (card.location === 'waste') {
            return card === this.waste[this.waste.length - 1];
        }
        if (card.location === 'pyramid') {
            return card.isExposed;
        }
        return false;
    }

    handleCardClick(card) {
        if (!this.isActive(card)) return;

        // If King (13), remove immediately
        if (card.numValue === 13) {
            this.saveHistory();
            this.removeCards([card]);
            this.showToast('Rey eliminado');
            return;
        }

        if (!this.selectedCard) {
            this.selectedCard = card;
            card.element.classList.add('selected');
        } else if (this.selectedCard === card) {
            this.selectedCard = null;
            card.element.classList.remove('selected');
        } else {
            // Check pairing
            if (this.selectedCard.numValue + card.numValue === 13) {
                this.saveHistory();
                this.removeCards([this.selectedCard, card]);
                this.showToast('Pareja eliminada (+10)');
            } else {
                this.selectedCard.element.classList.remove('selected');
                this.selectedCard = card;
                card.element.classList.add('selected');
            }
        }
    }

    removeCards(cards) {
        cards.forEach(card => {
            card.location = 'removed';
            card.element.classList.add('discarded');
            card.element.classList.remove('selected');
            
            // If it was in waste, clear it
            if (this.waste.includes(card)) {
                this.waste = this.waste.filter(c => c !== card);
            }

            // Force disappear and remove from DOM after animation
            setTimeout(() => {
                if (card.element.parentNode) {
                    card.element.parentNode.removeChild(card.element);
                }
            }, 600);
        });

        this.selectedCard = null;
        this.score += cards.length * 10;
        this.scoreEl.textContent = this.score;
        
        setTimeout(() => {
            this.checkExposedCards();
            this.updateWasteUI();
            this.checkWinCondition();
        }, 300);
    }

    drawFromStock() {
        if (this.stock.length === 0) {
            if (this.waste.length > 0) {
                this.recycleWaste();
            } else {
                this.showToast('No quedan más cartas');
            }
            return;
        }

        this.saveHistory();
        const card = this.stock.pop();
        card.location = 'waste';
        card.element.classList.remove('face-down');
        this.waste.push(card);
        this.updateUI();
        this.updateWasteUI();
        this.checkWinCondition();
    }

    recycleWaste() {
        if (this.waste.length === 0) return;
        
        if (this.recyclesUsed >= this.maxRecycles) {
            this.showToast('No quedan más reciclajes');
            return;
        }

        this.recyclesUsed++;
        this.saveHistory();
        this.stock = [...this.waste].reverse();
        this.waste = [];
        this.stock.forEach(c => {
            c.location = 'stock';
            c.element.classList.add('face-down');
            c.element.classList.remove('discarded');
            if (c.element.parentNode) c.element.parentNode.removeChild(c.element);
        });
        
        const remaining = this.maxRecycles - this.recyclesUsed;
        this.showToast(`Mazo reciclado (${remaining} restantes)`);
        this.updateUI();
        this.updateWasteUI();
        this.checkWinCondition(); // Re-check moves after recycle
    }

    updateUI() {
        this.stockCountEl.textContent = this.stock.length;
        if (this.stock.length === 0) {
            this.stockPile.classList.remove('card-back');
            this.stockPile.style.opacity = '0.3';
        } else {
            this.stockPile.classList.add('card-back');
            this.stockPile.style.opacity = '1';
        }
    }

    updateWasteUI() {
        this.wastePile.innerHTML = '';
        if (this.waste.length === 0) return;

        // Show only the top card to avoid confusion or "seeing the card behind"
        const topCard = this.waste[this.waste.length - 1];
        topCard.element.style.position = 'absolute';
        topCard.element.style.left = '0';
        topCard.element.style.top = '0';
        topCard.element.style.zIndex = '150';
        topCard.element.style.width = '100%';
        topCard.element.style.height = '100%';
        this.wastePile.appendChild(topCard.element);
    }

    saveHistory() {
        // Deep clone state (simplified for this demo)
        // A real undo would store exact positions and locations
        this.history.push({
            score: this.score,
            stockIds: this.stock.map(c => c.id),
            wasteIds: this.waste.map(c => c.id),
            pyramidStates: this.deck.map(c => ({ id: c.id, location: c.location, isExposed: c.isExposed }))
        });
        if (this.history.length > 20) this.history.shift();
    }

    undo() {
        if (this.history.length === 0) return;
        this.showToast('Deshacer no habilitado en esta versión demo');
        // Implementation of undo requires careful state restoral
    }

    showHint() {
        const available = [];
        // Check pyramid
        for (let r = 0; r < 7; r++) {
            for (let c = 0; c <= r; c++) {
                if (this.isActive(this.pyramid[r][c])) available.push(this.pyramid[r][c]);
            }
        }
        // Check waste
        if (this.waste.length > 0) available.push(this.waste[this.waste.length - 1]);

        // Look for 13
        for (let i = 0; i < available.length; i++) {
            if (available[i].numValue === 13) {
                this.highlight(available[i]);
                return;
            }
            for (let j = i + 1; j < available.length; j++) {
                if (available[i].numValue + available[j].numValue === 13) {
                    this.highlight(available[i]);
                    this.highlight(available[j]);
                    return;
                }
            }
        }
        this.showToast('No hay movimientos obvios');
    }

    highlight(card) {
        card.element.classList.add('hint');
        setTimeout(() => card.element.classList.remove('hint'), 2000);
    }

    startTimer() {
        this.timerInterval = setInterval(() => {
            const elapsed = Math.floor((Date.now() - this.startTime) / 1000);
            this.timerEl.textContent = this.formatTime(elapsed * 1000);
        }, 1000);
    }

    loadRecords() {
        const bestScore = localStorage.getItem('pyramid_best_score') || 0;
        const bestTime = localStorage.getItem('pyramid_best_time') || null;
        
        this.bestScoreEl.textContent = bestScore;
        this.bestTimeEl.textContent = bestTime ? this.formatTime(parseInt(bestTime)) : '--:--';
    }

    saveRecords(currentScore, currentTimeMs) {
        let isRecord = false;
        
        // Save Score
        const bestScore = parseInt(localStorage.getItem('pyramid_best_score') || 0);
        if (currentScore > bestScore) {
            localStorage.setItem('pyramid_best_score', currentScore);
            isRecord = true;
        }

        // Save Time
        const bestTime = localStorage.getItem('pyramid_best_time');
        if (!bestTime || currentTimeMs < parseInt(bestTime)) {
            localStorage.setItem('pyramid_best_time', currentTimeMs);
            isRecord = true;
        }

        this.loadRecords();
        return isRecord;
    }

    formatTime(ms) {
        const s_total = Math.floor(ms / 1000);
        const m = Math.floor(s_total / 60).toString().padStart(2, '0');
        const s = (s_total % 60).toString().padStart(2, '0');
        return `${m}:${s}`;
    }

    checkWinCondition() {
        const pyramidItems = this.deck.filter(c => c.location === 'pyramid');
        if (pyramidItems.length === 0) {
            clearInterval(this.timerInterval);
            const elapsedMs = Date.now() - this.startTime;
            
            document.getElementById('final-score').textContent = this.score;
            document.getElementById('final-time').textContent = this.timerEl.textContent;
            
            const isRecord = this.saveRecords(this.score, elapsedMs);
            const recordMsg = document.getElementById('new-record-msg');
            if (isRecord) recordMsg.classList.remove('hidden');
            else recordMsg.classList.add('hidden');

            this.winModal.classList.remove('hidden');
            return true;
        }

        // Check for Game Over (Loss)
        if (this.stock.length === 0 && this.recyclesUsed >= this.maxRecycles) {
            const available = [];
            for (let r = 0; r < 7; r++) {
                for (let c = 0; c <= r; c++) {
                    if (this.isActive(this.pyramid[r][c])) available.push(this.pyramid[r][c]);
                }
            }
            if (this.waste.length > 0) available.push(this.waste[this.waste.length - 1]);

            let movesLeft = false;
            for (let i = 0; i < available.length; i++) {
                if (available[i].numValue === 13) { movesLeft = true; break; }
                for (let j = i + 1; j < available.length; j++) {
                    if (available[i].numValue + available[j].numValue === 13) { movesLeft = true; break; }
                }
                if (movesLeft) break;
            }

            if (!movesLeft) {
                clearInterval(this.timerInterval);
                document.getElementById('loss-score').textContent = this.score;
                this.lossModal.classList.remove('hidden');
                return true;
            }
        }
        return false;
    }

    showToast(msg) {
        const t = document.createElement('div');
        t.className = 'toast';
        t.textContent = msg;
        this.toastContainer.appendChild(t);
        setTimeout(() => t.remove(), 3000);
    }
}

// Global initialization
window.addEventListener('DOMContentLoaded', () => {
    new Game();
});
