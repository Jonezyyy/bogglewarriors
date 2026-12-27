document.addEventListener("DOMContentLoaded", () => {
    class BoggleGame {
        constructor() {
            this.initialLetters = ["B", "O", "G", "G", "L", "E", " ", " ", "W", "A", "R", "R", "I", "O", "R", "S"];
            this.finnishDice = [
                "AISPUJ", "AEENEA", "ÄIÖNST", "ANPRSK", "APHSKO",
                "DESRIL", "EIENUS", "HIKNMU", "AKAÄLÄ", "SIOTMU",
                "AJTOTO", "EITOSS", "ELYTTR", "AKITMV", "AILKVY", "ALRNNU"
            ];
            this.englishDice = [
                "AAEEGN", "ABBJOO", "ACHOPS", "AFFKPS", "AOOTTW",
                "CIMOTU", "DEILRX", "DELRUY", "DISTTY", "EEGHNW",
                "EEINSU", "EHRTVW", "EIOSST", "ELRTTY", "HIMNUQ", "HLNNRZ"
            ];

            // DOM elements
            this.boardElement = document.getElementById("board");
            this.timerElement = document.getElementById("timer");
            this.sidebarElement = document.getElementById("sidebar");
            this.selectedWordElement = document.getElementById("selected-word");
            this.newGameButton = document.getElementById("newGame");
            this.timeUpSound = new Audio("sounds/time_up.mp3");
            this.correctAnswerSound = new Audio("sounds/correct_answer.mp3");
            this.incorrectAnswerSound = new Audio("sounds/incorrect_answer.mp3");
            this.tapSound = new Audio("sounds/tap.m4a");
            this.tapSound.volume = 0.5;
            this.timeUpSound.preload = "auto";
            this.correctAnswerSound.preload = "auto";
            this.incorrectAnswerSound.preload = "auto";
            this.tapSound.preload = "auto";

            // Game state
            this.timeLeft = 90;
            this.foundWords = new Map(); // word -> { nominativePlural, isInflection, isNominativePlural }
            this.isPaused = false;
            this.currentWord = [];
            this.selectedTiles = [];
            this.timerInterval = null;
            this.countdownInterval = null;
            this.shuffleInterval = null;
            this.isGameOver = false;
            this.invalidWordSubmitted = false;
            this.messageTimeout = null;
            this.isSubmitting = false; // Prevent double submissions
            this.isDragging = false;
            this.dragMoved = false;
            this.touchMoved = false;
            this._rafPending = false;
            this._tileCenters = [];       // cached centers matching selectedTiles
            this._boardRect = null;        // cached board bounding rect
            this._boardResizeObserver = null;
            this.swipeCanvas = null;
            this.swipeCtx = null;
            this.pointerX = 0;
            this.pointerY = 0;
            this.pointerActive = false;
            this.boardLetters = [];
            this.validBoardWords = new Set();
            this.validBoardWordsMetadata = new Map();
            this.totalBoardWords = 0;
            this.maxBoardScore = 0;
            this.boardStatsLoaded = false;
            this.boardStatsError = null;
            this.hasActiveGame = false;
            this.isRevealed = false;
            this.session = 0; // bumped on reset so stale async work is dropped
            this.revealBtn = document.getElementById("revealBtn");

            // Initialize
            this.bindEvents();
            this.initializeBoard();
            this.setInitialBackground();
            this.setBoardLetters(this.initialLetters);
            this.updateModeUI();
            this.updateSidebar();

            document.addEventListener("click", (event) => this.handleOutsideClick(event));
        }

        bindEvents() {
            document.getElementById("newGame").addEventListener("click", () => { 
                this.tapSound.currentTime = 0; 
                this.tapSound.play().catch(() => {});
                this.startNewGame();
            });
            document.getElementById("submitWord").addEventListener("click", () => { this.tapSound.currentTime = 0; this.tapSound.play().catch(() => {}); this.submitWord(); });
            document.getElementById("revealBtn").addEventListener("click", () => this.revealMissedWords());

            // Swipe / drag selection
            this.boardElement.addEventListener("mousedown", (e) => this.onMouseDown(e));
            document.addEventListener("mousemove", (e) => this.onMouseMove(e));
            document.addEventListener("mouseup", (e) => this.onMouseUp(e));
            this.boardElement.addEventListener("touchstart", (e) => this.onTouchStart(e), { passive: false });
            this.boardElement.addEventListener("touchmove",  (e) => this.onTouchMove(e),  { passive: false });
            this.boardElement.addEventListener("touchend",   (e) => this.onTouchEnd(e));
            document.addEventListener("touchstart", (e) => this.onOutsideTouchStart(e), { passive: true });

            // Unlock audio context on first touch (required by iOS/Android)
            document.addEventListener("touchstart", () => {
                [this.timeUpSound, this.correctAnswerSound, this.incorrectAnswerSound, this.tapSound]
                    .forEach(a => { a.play().then(() => a.pause()).catch(() => {}); });
            }, { once: true });
        }

        handleOutsideClick(event) {
            if (this.isGameOver) return;
            // Only clear selection if click is truly outside the board and not on a tile or button
            const isClickInsideBoard = this.boardElement.contains(event.target);
            const isClickOnButton = event.target.closest("#newGame") ||
                                    event.target.closest("#submitWord") ||
                                    event.target.closest("#endRunBtn") ||
                                    event.target.closest("#leaderboardBtn") ||
                                    event.target.closest("#homeBtn") ||
                                    event.target.closest(".modal-overlay") ||
                                    event.target.closest(".drawer-overlay");
            if (!isClickInsideBoard && !isClickOnButton) {
                this.resetSelectedTiles();
                this.currentWord = [];
                this.selectedTiles = [];
                this.selectedWordElement.textContent = "";
            }
        }

        initializeBoard() {
            this.boardElement.innerHTML = "";
            for (let row = 0; row < 4; row++) {
                for (let col = 0; col < 4; col++) {
                    const tile = this.createTile(this.initialLetters[row * 4 + col], row, col);
                    this.boardElement.appendChild(tile);
                }
            }
            this.setupSwipeCanvas();
            this.setInitialBackground();
        }

        // ── New game & server check ────────────────────────────────────────

        async startNewGame() {
            this.clearIntervals();
            this.resetBackground();
            this.resetGameState();
            if (currentPlayMode === "zen") {
                await this.startZenGame();
                return;
            }
            this.startCountdown();
        }

        // Abandon the current game without saving a score.
        leaveGame() {
            this.clearIntervals();
            this.resetBackground();
            this.boardElement.querySelectorAll(".tile").forEach(t => {
                t.classList.remove("shuffle-shake");
                t.style.animationDelay = "";
            });
            this.resetGameState();
        }

        resetGameState() {
            this.session++;
            this.timeLeft = 90;
            this.isPaused = false;
            this.isGameOver = false;
            this.isCountdown = false;
            this.invalidWordSubmitted = false;
            this.foundWords = new Map();
            this.currentWord = [];
            this.resetSelectedTiles();
            this.selectedTiles = [];
            this.isSubmitting = false; // Reset submission flag
            this.isDragging = false;
            this.dragMoved = false;
            this.touchMoved = false;
            this.validBoardWords = new Set();
            this.validBoardWordsMetadata = new Map();
            this.totalBoardWords = 0;
            this.maxBoardScore = 0;
            this.boardStatsLoaded = false;
            this.boardStatsError = null;
            this.hasActiveGame = false;
            this.isRevealed = false;
            this.revealBtn.textContent = "Reveal";
            this.revealBtn.classList.add("hidden");
            this.sidebarElement.querySelectorAll("li.missed").forEach(li => li.remove());
            this.timerElement.style.color = "";
            this.clearMessage();
            this.boardElement.querySelectorAll(".tile span").forEach(span => {
                span.style.transform = "";
                delete span.dataset.rotation;
            });
            this.updateModeUI();
            this.updateSidebar();
        }

        // ── Countdown & timer ─────────────────────────────────────────────

        startCountdown() {
            this.hasActiveGame = true;
            this.updateModeUI();
            this.isCountdown = true;
            this.boardElement.querySelectorAll(".tile").forEach(t => {
                t.style.animationDelay = `${(Math.random() * 0.35).toFixed(2)}s`;
                t.classList.add("shuffle-shake");
            });
            let countdown = 3;
            this.timerElement.textContent = countdown;
            this.shuffleInterval = setInterval(() => this.shuffleBoard(), 300);
            this.countdownInterval = setInterval(() => {
                countdown--;
                if (countdown <= 0) {
                    this.timerElement.textContent = "Go!";
                    this.endCountdown();
                } else {
                    this.timerElement.textContent = countdown;
                }
            }, 1000);
        }

        async startZenGame() {
            this.hasActiveGame = true;
            this.timerElement.textContent = "Zen";
            this.timerElement.style.color = "";
            this.boardElement.querySelectorAll(".tile").forEach(t => {
                t.style.animationDelay = `${(Math.random() * 0.35).toFixed(2)}s`;
                t.classList.add("shuffle-shake");
            });
            this.shuffleInterval = setInterval(() => this.shuffleBoard(), 300);
            this.updateModeUI();
            const session = this.session;
            await new Promise(resolve => setTimeout(resolve, 2000));
            if (session !== this.session) return;
            this.boardElement.querySelectorAll(".tile").forEach(t => {
                t.classList.remove("shuffle-shake");
                t.style.animationDelay = "";
            });
            clearInterval(this.shuffleInterval);
            this.shuffleBoard();
            await this.loadBoardAnalysis();
        }

        async loadBoardAnalysis() {
            if (currentLanguage !== "fi") return;

            this.validBoardWords = new Set();
            this.validBoardWordsMetadata = new Map();
            this.totalBoardWords = 0;
            this.maxBoardScore = 0;
            this.boardStatsLoaded = false;
            this.boardStatsError = null;
            if (currentPlayMode === "zen") this.updateSidebar();

            const session = this.session;
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 15000);
            try {
                const response = await fetch(`${API}/board-analysis`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ letters: this.boardLetters, lang: currentLanguage, dict: currentDict }),
                    signal: controller.signal,
                });

                if (!response.ok) {
                    throw new Error(`Server error: ${response.status}`);
                }

                const data = await response.json();
                if (session !== this.session) return;
                this.validBoardWords = new Set(data.words.map(entry => entry.word));
                this.validBoardWordsMetadata = new Map(data.words.map(entry => [
                    entry.word,
                    { nominativePlural: entry.nominativePlural, isNominativePlural: entry.isNominativePlural }
                ]));
                this.totalBoardWords = data.totalWords || data.words.length;
                this.maxBoardScore = data.maxScore || 0;
                this.boardStatsLoaded = true;
            } catch (error) {
                console.error("Error analyzing board:", error);
                if (session !== this.session) return;
                this.boardStatsError = error.name === "AbortError"
                    ? "Timed out — tap to retry"
                    : "Unavailable — tap to retry";
            } finally {
                clearTimeout(timeoutId);
                if (session === this.session) {
                    if (currentPlayMode === "zen") this.updateSidebar();
                    this.updateRevealBtn();
                    this.updateBoardStatsRetry();
                }
            }
        }

        // Make the board-stats area a clickable retry target when analysis failed.
        updateBoardStatsRetry() {
            const el = document.getElementById("maxBoardScore");
            if (!el) return;
            if (this.boardStatsError) {
                el.textContent = this.boardStatsError;
                el.classList.add("retry-link");
                el.style.cursor = "pointer";
                el.onclick = () => { this.loadBoardAnalysis(); };
            } else {
                el.classList.remove("retry-link");
                el.style.cursor = "";
                el.onclick = null;
            }
        }

        endCountdown() {
            this.isCountdown = false;
            this.boardElement.querySelectorAll(".tile").forEach(t => {
                t.classList.remove("shuffle-shake");
                t.style.animationDelay = "";
            });
            clearInterval(this.countdownInterval);
            clearInterval(this.shuffleInterval);
            this.timerElement.textContent = "1:30";
            this.shuffleBoard();
            this.startTimer();
            this.updateModeUI();
        }

        startTimer() {
            this.clearIntervals("timer");
            this.timerInterval = setInterval(() => {
                if (this.timeLeft <= 0) {
                    this.endGame();
                } else {
                    this.updateTimer();
                }
            }, 1000);
        }

        updateTimer() {
            this.timeLeft -= 1;
            const minutes = Math.floor(this.timeLeft / 60);
            const seconds = this.timeLeft % 60;
            this.timerElement.textContent = `${minutes}:${seconds < 10 ? "0" : ""}${seconds}`;
        }

        endGame(reason = "timeout") {
            if (this.isGameOver) return;

            this.clearIntervals();
            this.hasActiveGame = false;
            this.isGameOver = true;
            this.resetSelectedTiles();
            this.currentWord = [];
            this.selectedTiles = [];

            if (reason === "timeout") {
                this.timerElement.textContent = "Time's up!";
                this.timerElement.style.color = "red";
                this.timeUpSound.play().catch(() => {});
                this.setTimeUpBackground();
            } else {
                this.timerElement.textContent = "Finished";
                this.timerElement.style.color = "";
                this.showMessage("Run finished", "#00dd00", 2000);
            }

            this.updateModeUI();
            if (currentLanguage === "fi") {
                if (this.boardStatsLoaded) {
                    // zen game ended with board already analyzed — show reveal immediately
                    this.updateRevealBtn();
                } else {
                    // timed mode: kick off board analysis post-game so reveal becomes available
                    this.loadBoardAnalysis();
                }
            }
            checkAndPromptScore(this.calculateTotalScore(), this.foundWords.size, currentPlayMode);
        }

        updateRevealBtn() {
            const shouldShow = this.boardStatsLoaded &&
                (this.isGameOver || currentPlayMode === "zen");
            this.revealBtn.classList.toggle("hidden", !shouldShow);
        }

        revealMissedWords() {
            if (!this.boardStatsLoaded) return;

            // Remove previously inserted missed words
            this.sidebarElement.querySelectorAll("li.missed").forEach(li => li.remove());

            if (this.isRevealed) {
                this.revealBtn.textContent = "Reveal";
                this.isRevealed = false;
                return;
            }

            const missed = Array.from(this.validBoardWords)
                .filter(w => !this.foundWords.has(w))
                .sort();

            missed.forEach(word => {
                const len = word.length;
                const listId = len <= 4 ? "foundWords-34" : len === 5 ? "foundWords-5" : len === 6 ? "foundWords-6" : "foundWords-7plus";
                const li = document.createElement("li");
                li.textContent = word;
                li.classList.add("missed");
                li.dataset.word = word;
                document.getElementById(listId).appendChild(li);
            });

            this.revealBtn.textContent = "Hide";
            this.isRevealed = true;
        }


        // ── Message helpers ───────────────────────────────────────────────

        showMessage(text, color = "white", autoClearMs = null) {
            if (this.messageTimeout) {
                clearTimeout(this.messageTimeout);
                this.messageTimeout = null;
            }
            this.selectedWordElement.textContent = text;
            this.selectedWordElement.style.color = color;
            if (autoClearMs) {
                this.messageTimeout = setTimeout(() => this.clearMessage(), autoClearMs);
            }
        }

        clearMessage() {
            if (this.messageTimeout) {
                clearTimeout(this.messageTimeout);
                this.messageTimeout = null;
            }
            this.selectedWordElement.textContent = "";
            this.selectedWordElement.style.color = "white";
        }

        updateSelectedWordDisplay() {
            this.selectedWordElement.style.color = "white";
            this.selectedWordElement.textContent = this.currentWord.join("");
            this.drawSelectionPath();
        }

        // ── Tile selection ────────────────────────────────────────────────

        createTile(letter, row, col) {
            const tile = document.createElement("div");
            tile.classList.add("tile");
            tile.setAttribute("role", "gridcell");
            tile.setAttribute("aria-pressed", "false");
            tile.setAttribute("aria-label", letter);
            const span = document.createElement("span");
            span.textContent = letter;
            tile.appendChild(span);
            tile._row = row;
            tile._col = col;
            tile.dataset.row = row;
            tile.dataset.col = col;
            return tile;
        }

        selectTile(tile) {
            if (this.isGameOver || this.isCountdown) return;

            if (this.invalidWordSubmitted) {
                this.clearMessage();
                this.invalidWordSubmitted = false;
            }

            if (this.selectedTiles.includes(tile)) {
                // Find the index of the clicked tile
                const idx = this.selectedTiles.indexOf(tile);
                // Remove it and everything after it
                const removed = this.selectedTiles.splice(idx);
                this.currentWord.splice(idx);
                this._tileCenters.splice(idx);
                removed.forEach(t => { t.classList.remove("selected"); t.setAttribute("aria-pressed", "false"); });
                this.updateSelectedWordDisplay();
                return;
            }

            if (this.selectedTiles.length > 0 && !this.isAdjacent(tile)) return;

            tile.classList.add("selected");
            tile.setAttribute("aria-pressed", "true");
            this.currentWord.push(tile.textContent);
            this.selectedTiles.push(tile);
            this._tileCenters.push(this._centerOf(tile));
            this.tapSound.currentTime = 0;
            this.tapSound.play().catch(() => {});
            this.updateSelectedWordDisplay();
        }

        isAdjacent(tile) {
            if (this.selectedTiles.length === 0) return true;
            const last = this.selectedTiles[this.selectedTiles.length - 1];
            return (
                Math.abs(last._row - tile._row) <= 1 &&
                Math.abs(last._col - tile._col) <= 1
            );
        }

        // ── Swipe / drag handlers ─────────────────────────────────────────

        // Returns the tile under (x, y) only if the point is inside its inner
        // 75% hit area, ignoring edge pixels to prevent accidental mis-selections.
        tileAtPoint(x, y) {
            const el = document.elementFromPoint(x, y);
            const tile = el ? el.closest('.tile') : null;
            if (!tile) return null;
            const r = tile.getBoundingClientRect();
            const margin = 0.125; // 12.5% inset on each side = 75% inner area
            const inX = x >= r.left + r.width  * margin && x <= r.right  - r.width  * margin;
            const inY = y >= r.top  + r.height * margin && y <= r.bottom - r.height * margin;
            return (inX && inY) ? tile : null;
        }

        onMouseDown(e) {
            const tile = e.target.closest(".tile");
            if (!tile) return;
            this.isDragging = true;
            this.dragMoved = false;
            this.pointerX = e.clientX;
            this.pointerY = e.clientY;
            this.pointerActive = true;
            this.startSwipe(tile);
        }

        onMouseMove(e) {
            this.pointerX = e.clientX;
            this.pointerY = e.clientY;
            if (!this.isDragging) return;
            this.drawSelectionPath();
            const tile = this.tileAtPoint(e.clientX, e.clientY);
            if (!tile) return;
            const last = this.selectedTiles[this.selectedTiles.length - 1];
            if (tile !== last) {
                this.dragMoved = true;
                this.swipeToTile(tile);
            }
        }

        onMouseUp(e) {
            if (!this.isDragging) return;
            this.isDragging = false;
            this.pointerActive = false;
            if (this.dragMoved) {
                this.submitWord();
            }
        }

        onTouchStart(e) {
            e.preventDefault();
            this.touchMoved = false;
            const touch = e.touches[0];
            this.pointerX = touch.clientX;
            this.pointerY = touch.clientY;
            this.pointerActive = true;
            const el = document.elementFromPoint(touch.clientX, touch.clientY);
            const tile = el ? el.closest(".tile") : null;
            this.startSwipe(tile);
        }

        onTouchMove(e) {
            e.preventDefault();
            const touch = e.touches[0];
            this.pointerX = touch.clientX;
            this.pointerY = touch.clientY;
            const tile = this.tileAtPoint(touch.clientX, touch.clientY);
            const lenBefore = this.selectedTiles.length;
            this.swipeToTile(tile);
            if (this.selectedTiles.length !== lenBefore) this.touchMoved = true;
            if (!this._rafPending) {
                this._rafPending = true;
                requestAnimationFrame(() => {
                    this.drawSelectionPath();
                    this._rafPending = false;
                });
            }
        }

        onTouchEnd(e) {
            if (this.isGameOver || this.isCountdown) return;
            this.pointerActive = false;
            // Only auto-submit when the finger swiped across tiles.
            // Single taps just select a tile; the user presses Submit to submit.
            if (!this.touchMoved) return;
            this.touchMoved = false;
            this.submitWord();
        }

        startSwipe(tile) {
            if (!tile) return;
            this.selectTile(tile);
        }

        onOutsideTouchStart(e) {
            if (this.isGameOver) return;
            if (this.selectedTiles.length === 0) return;
            const touch = e.touches[0];
            const el = document.elementFromPoint(touch.clientX, touch.clientY);
            const isInsideBoard = el && this.boardElement.contains(el);
            const isButton = el && (el.closest('#submitWord') || el.closest('#newGame'));
            if (!isInsideBoard && !isButton) {
                this.resetSelectedTiles();
                this.currentWord = [];
                this.selectedTiles = [];
                this.selectedWordElement.textContent = "";
            }
        }

        swipeToTile(tile) {
            if (this.isGameOver || this.isCountdown) return;
            if (!tile) return;
            const last = this.selectedTiles[this.selectedTiles.length - 1];
            if (tile === last) return; // still hovering over the same tile

            // Rubber-band: swiping back to second-to-last deselects the last tile
            const secondToLast = this.selectedTiles[this.selectedTiles.length - 2];
            if (tile === secondToLast) {
                const removed = this.selectedTiles.pop();
                this.currentWord.pop();
                this._tileCenters.pop();
                removed.classList.remove("selected");
                removed.setAttribute("aria-pressed", "false");
                this.updateSelectedWordDisplay();
                return;
            }

            // Can't loop back to an already-selected tile
            if (this.selectedTiles.includes(tile)) return;

            // Must be adjacent to the last selected tile
            if (!this.isAdjacent(tile)) return;

            tile.classList.add("selected");
            tile.setAttribute("aria-pressed", "true");
            this.currentWord.push(tile.textContent);
            this.selectedTiles.push(tile);
            this._tileCenters.push(this._centerOf(tile));
            this.tapSound.currentTime = 0;
            this.tapSound.play().catch(() => {});
            this.updateSelectedWordDisplay();
        }

        // ── Word submission ───────────────────────────────────────────────

        async submitWord() {
            // Prevent double submissions
            if (this.isSubmitting) return;
            this.isSubmitting = true;

            const word = this.currentWord.join("");

            if (word.length < 3) {
                this.animateInvalidWord();
                this.showMessage("Too short — min 3 letters", "#ff9900", 2000);
                this.incorrectAnswerSound.play().catch(() => {});
                setTimeout(() => {
                    this.resetSelectedTiles();
                    this.currentWord = [];
                    this.selectedTiles = [];
                    this.isSubmitting = false;
                }, 300);
                return;
            }

            if (this.foundWords.has(word.toLowerCase())) {
                this.animateInvalidWord();
                this.showMessage("Word already found!", "#ff9900", 2000);
                this.incorrectAnswerSound.play().catch(() => {});
                setTimeout(() => {
                    this.resetSelectedTiles();
                    this.currentWord = [];
                    this.selectedTiles = [];
                    this.isSubmitting = false;
                }, 300);
                return;
            }

            this.showMessage("Validating...", "#aaaaaa");

            const session = this.session;
            const result = await this.validateWord(word);
            if (session !== this.session) return;

            if (this.isGameOver) {
                this.isSubmitting = false;
                return;
            }

            if (result.error) {
                this.animateInvalidWord();
                this.showMessage("Server is not responding", "#ff4444", 3000);
                this.incorrectAnswerSound.play().catch(() => {});
                this.invalidWordSubmitted = true;
                setTimeout(() => {
                    this.resetSelectedTiles();
                    this.currentWord = [];
                    this.selectedTiles = [];
                    this.isSubmitting = false;
                }, 300);
            } else if (result.exists) {
                // Reject base word if its plural is already found
                if (result.nominativePlural && this.foundWords.has(result.nominativePlural)) {
                    this.animateInvalidWord();
                    this.showMessage("Plural already found!", "#ff9900", 2000);
                    this.incorrectAnswerSound.play().catch(() => {});
                    this.invalidWordSubmitted = true;
                    setTimeout(() => {
                        this.resetSelectedTiles();
                        this.currentWord = [];
                        this.selectedTiles = [];
                        this.isSubmitting = false;
                    }, 300);
                    return;
                }

                // Play animation on correct word
                this.animateCorrectWord();
                this.correctAnswerSound.play().catch(() => {});
                const wordLower = word.toLowerCase();
                this.foundWords.set(wordLower, {
                    nominativePlural: result.nominativePlural,
                    isInflection: result.isInflection,
                    isNominativePlural: result.isNominativePlural
                });
                const points = this.calculateScore(word);
                // Check if this word is the plural of an already-found base word
                const baseEntry = Array.from(this.foundWords.entries())
                    .find(([w, m]) => w !== wordLower && m.nominativePlural === wordLower);
                if (baseEntry) {
                    const extraPoints = points - this.calculateScore(baseEntry[0]);
                    this.showMessage(`Plural +${extraPoints} points`, "#00dd00", 2000);
                } else {
                    this.showMessage(`+${points} points`, "#00dd00", 2000);
                }
                this.selectedWordElement.classList.add('points-popup');
                this._appendWordToSidebar(wordLower);
                this.invalidWordSubmitted = false;

                // Reset tiles after animation completes
                setTimeout(() => {
                    this.resetSelectedTiles();
                    this.currentWord = [];
                    this.selectedTiles = [];
                    this.isSubmitting = false;
                    this.selectedWordElement.classList.remove('points-popup');
                }, 150);
            } else {
                this.animateInvalidWord();
                this.showMessage(`"${word}" is not a word`, "#ff4444", 2000);
                this.incorrectAnswerSound.play().catch(() => {});
                this.invalidWordSubmitted = true;
                setTimeout(() => {
                    this.resetSelectedTiles();
                    this.currentWord = [];
                    this.selectedTiles = [];
                    this.isSubmitting = false;
                }, 300);
            }
        }

        animateCorrectWord() {
            // Apply animation to each tile in the word
            this.selectedTiles.forEach(tile => {
                tile.classList.add('correct-word');
            });
            // Remove animation after it completes (300ms)
            setTimeout(() => {
                this.selectedTiles.forEach(tile => {
                    tile.classList.remove('correct-word');
                });
            }, 150);
        }

        animateInvalidWord() {
            // Apply combined shake + red flash animation to each selected tile
            this.selectedTiles.forEach(tile => {
                tile.classList.add('invalid-word');
            });
            // Remove animation after it completes
            setTimeout(() => {
                this.selectedTiles.forEach(tile => {
                    tile.classList.remove('invalid-word');
                });
            }, 300);
        }

        // Returns { exists, isInflection, nominativePlural, isNominativePlural } or { error: true, message }
        async validateWord(word) {
            const wordLower = word.toLowerCase();
            // Fast local validation if board analysis is ready
            if (this.boardStatsLoaded) {
                const meta = this.validBoardWordsMetadata.get(wordLower);
                if (meta) {
                    return { exists: true, isInflection: false, nominativePlural: meta.nominativePlural, isNominativePlural: meta.isNominativePlural };
                }
                return { exists: false };
            }
            // Fallback to server if board analysis not yet ready
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 5000);
            try {
                const response = await fetch(
                    `${API}/validate-word/${word}?lang=${currentLanguage}&dict=${currentDict}`,
                    { signal: controller.signal }
                );
                if (!response.ok) return { error: true, message: `Server error: ${response.status}` };
                const data = await response.json();
                return {
                    exists: data.exists,
                    isInflection: data.isInflection || false,
                    nominativePlural: data.nominativePlural || null,
                    isNominativePlural: data.isNominativePlural || false
                };
            } catch (error) {
                console.error("Error validating word:", error);
                return { error: true, message: error.message };
            } finally {
                clearTimeout(timeout);
            }
        }

        // ── Sidebar & scoring ─────────────────────────────────────────────

        isSuperseded(word) {
            return GameUtils.isSuperseded(word, this.foundWords);
        }

        getFoundProgressText() {
            return GameUtils.buildFoundProgressText(
                this.boardStatsError, this.boardStatsLoaded,
                this.foundWords, this.validBoardWords, this.totalBoardWords
            );
        }

        updateModeUI() {
            this.newGameButton.textContent = "New";
            this.newGameButton.classList.remove("end-mode");

            if (!this.hasActiveGame && !this.isGameOver) {
                this.timerElement.textContent = currentPlayMode === "zen" ? "Zen" : "1:30";
            }
        }

        updateSidebar() {
            document.getElementById("totalScore").textContent = this.calculateTotalScore();
            const boardStatsElement = document.getElementById("boardStats");
            const maxBoardScoreElement = document.getElementById("maxBoardScore");
            const foundProgressElement = document.getElementById("foundProgress");
            const foundWordsHeadingElement = document.getElementById("foundWordsHeading");
            const foundWordsCount = this.foundWords.size;

            if (currentPlayMode === "zen") {
                boardStatsElement.classList.remove("hidden");
                if (!this.boardStatsLoaded) {
                    maxBoardScoreElement.textContent = "...";
                    document.getElementById("cat-heading-34").textContent = "3-4 letters";
                    document.getElementById("cat-heading-5").textContent = "5 letters";
                    document.getElementById("cat-heading-6").textContent = "6 letters";
                    document.getElementById("cat-heading-7plus").textContent = "7+ letters";
                } else {
                    const foundBoardCount = Array.from(this.foundWords.keys())
                        .filter(w => this.validBoardWords.has(w)).length;
                    maxBoardScoreElement.textContent = `${foundBoardCount}/${this.totalBoardWords}`;

                    // Per-category totals from validBoardWords
                    let total34 = 0, total5 = 0, total6 = 0, total7 = 0;
                    let found34 = 0, found5 = 0, found6 = 0, found7 = 0;
                    for (const w of this.validBoardWords) {
                        const l = w.length;
                        if (l <= 4) total34++;
                        else if (l === 5) total5++;
                        else if (l === 6) total6++;
                        else total7++;
                    }
                    for (const w of this.foundWords.keys()) {
                        if (!this.validBoardWords.has(w)) continue;
                        const l = w.length;
                        if (l <= 4) found34++;
                        else if (l === 5) found5++;
                        else if (l === 6) found6++;
                        else found7++;
                    }
                    document.getElementById("cat-heading-34").textContent = `3-4 letters (${found34}/${total34})`;
                    document.getElementById("cat-heading-5").textContent = `5 letters (${found5}/${total5})`;
                    document.getElementById("cat-heading-6").textContent = `6 letters (${found6}/${total6})`;
                    document.getElementById("cat-heading-7plus").textContent = `7+ letters (${found7}/${total7})`;
                }
                foundProgressElement.classList.add("hidden");
                foundWordsHeadingElement.textContent = "Found Words";
            } else {
                boardStatsElement.classList.add("hidden");
                foundWordsHeadingElement.textContent = `Found Words: ${foundWordsCount}`;
                document.getElementById("cat-heading-34").textContent = "3-4 letters";
                document.getElementById("cat-heading-5").textContent = "5 letters";
                document.getElementById("cat-heading-6").textContent = "6 letters";
                document.getElementById("cat-heading-7plus").textContent = "7+ letters";
            }

            // Organize found words by letter count
            const words34 = [];
            const words5 = [];
            const words6 = [];
            const words7plus = [];

            Array.from(this.foundWords.keys()).reverse().forEach(word => {
                const wordLen = word.length;
                const score = this.calculateScore(word);
                const displayText = this.isSuperseded(word) 
                    ? `<li data-word="${word}"><s>${word} - 0</s></li>` 
                    : `<li data-word="${word}">${word} - ${score}</li>`;

                if (wordLen === 3 || wordLen === 4) {
                    words34.push(displayText);
                } else if (wordLen === 5) {
                    words5.push(displayText);
                } else if (wordLen === 6) {
                    words6.push(displayText);
                } else if (wordLen >= 7) {
                    words7plus.push(displayText);
                }
            });

            document.getElementById("foundWords-34").innerHTML = words34.join('');
            document.getElementById("foundWords-5").innerHTML = words5.join('');
            document.getElementById("foundWords-6").innerHTML = words6.join('');
            document.getElementById("foundWords-7plus").innerHTML = words7plus.join('');
        }

        _appendWordToSidebar(wordLower) {
            document.getElementById("totalScore").textContent = this.calculateTotalScore();

            if (currentPlayMode === "zen") {
                if (this.boardStatsLoaded) {
                    const foundBoardCount = Array.from(this.foundWords.keys())
                        .filter(w => this.validBoardWords.has(w)).length;
                    document.getElementById("maxBoardScore").textContent = `${foundBoardCount}/${this.totalBoardWords}`;

                    let total34 = 0, total5 = 0, total6 = 0, total7 = 0;
                    let found34 = 0, found5 = 0, found6 = 0, found7 = 0;
                    for (const w of this.validBoardWords) {
                        const l = w.length;
                        if (l <= 4) total34++;
                        else if (l === 5) total5++;
                        else if (l === 6) total6++;
                        else total7++;
                    }
                    for (const w of this.foundWords.keys()) {
                        if (!this.validBoardWords.has(w)) continue;
                        const l = w.length;
                        if (l <= 4) found34++;
                        else if (l === 5) found5++;
                        else if (l === 6) found6++;
                        else found7++;
                    }
                    document.getElementById("cat-heading-34").textContent = `3-4 letters (${found34}/${total34})`;
                    document.getElementById("cat-heading-5").textContent = `5 letters (${found5}/${total5})`;
                    document.getElementById("cat-heading-6").textContent = `6 letters (${found6}/${total6})`;
                    document.getElementById("cat-heading-7plus").textContent = `7+ letters (${found7}/${total7})`;
                }
            } else {
                document.getElementById("foundWordsHeading").textContent = `Found Words: ${this.foundWords.size}`;
            }

            // If this word is a plural, strikethrough the base word's existing <li>
            const meta = this.foundWords.get(wordLower);
            if (meta && meta.isNominativePlural) {
                for (const [w, m] of this.foundWords.entries()) {
                    if (w !== wordLower && m.nominativePlural === wordLower) {
                        const baseLi = this.sidebarElement.querySelector(`li[data-word="${w}"]`);
                        if (baseLi) baseLi.innerHTML = `<s>${w} - 0</s>`;
                        break;
                    }
                }
            }

            // Prepend the new <li>
            const score = this.calculateScore(wordLower);
            const li = document.createElement('li');
            li.dataset.word = wordLower;
            li.innerHTML = this.isSuperseded(wordLower) ? `<s>${wordLower} - 0</s>` : `${wordLower} - ${score}`;
            const len = wordLower.length;
            const listId = len <= 4 ? 'foundWords-34' : len === 5 ? 'foundWords-5' : len === 6 ? 'foundWords-6' : 'foundWords-7plus';
            document.getElementById(listId).prepend(li);
        }

        calculateScore(word) {
            return GameUtils.calculateScore(word);
        }

        calculateTotalScore() {
            return GameUtils.calculateTotalScore(this.foundWords);
        }

        // ── Board ─────────────────────────────────────────────────────────

        setBoardLetters(letters) {
            this.boardLetters = [...letters];
        }

        resetSelectedTiles() {
            this.boardElement.querySelectorAll(".selected").forEach(t => {
                t.classList.remove("selected");
                t.setAttribute("aria-pressed", "false");
            });
            this._tileCenters = [];
            if (this.swipeCanvas && this.swipeCtx) {
                this.swipeCtx.clearRect(0, 0, this.swipeCanvas.width, this.swipeCanvas.height);
            }
        }

        setupSwipeCanvas() {
            const old = this.boardElement.querySelector('.swipe-canvas');
            if (old) old.remove();
            const canvas = document.createElement('canvas');
            canvas.classList.add('swipe-canvas');
            // Insert as first child so tiles are always above
            this.boardElement.insertBefore(canvas, this.boardElement.firstChild);
            this.swipeCanvas = canvas;
            this.swipeCtx = canvas.getContext('2d');

            this._boardRect = this.boardElement.getBoundingClientRect();
            if (this._boardResizeObserver) this._boardResizeObserver.disconnect();
            this._boardResizeObserver = new ResizeObserver(() => {
                this._boardRect = this.boardElement.getBoundingClientRect();
                if (this.selectedTiles.length > 0) {
                    this._tileCenters = this.selectedTiles.map(t => this._centerOf(t));
                }
            });
            this._boardResizeObserver.observe(this.boardElement);
        }

        _centerOf(tile) {
            const r = tile.getBoundingClientRect();
            const b = this.boardElement.getBoundingClientRect();
            return { x: r.left - b.left + r.width * 0.5, y: r.top - b.top + r.height * 0.5 };
        }

        drawSelectionPath() {
            if (!this.swipeCanvas || this.selectedTiles.length === 0) {
                if (this.swipeCanvas && this.swipeCtx) {
                    this.swipeCtx.clearRect(0, 0, this.swipeCanvas.width, this.swipeCanvas.height);
                }
                return;
            }
            const canvas = this.swipeCanvas;
            const ctx = this.swipeCtx;
            const boardRect = this._boardRect || this.boardElement.getBoundingClientRect();
            if (canvas.width !== boardRect.width || canvas.height !== boardRect.height) {
                canvas.width  = boardRect.width;
                canvas.height = boardRect.height;
            } else {
                ctx.clearRect(0, 0, canvas.width, canvas.height);
            }

            const centers = this._tileCenters; // pre-cached, no layout reflow

            // Connecting line between committed tiles
            if (centers.length >= 2) {
                ctx.beginPath();
                ctx.moveTo(centers[0].x, centers[0].y);
                for (let i = 1; i < centers.length; i++) {
                    ctx.lineTo(centers[i].x, centers[i].y);
                }
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
                ctx.lineWidth   = 40;
                ctx.lineCap     = 'round';
                ctx.lineJoin    = 'round';
                ctx.stroke();
            }

        }

        shuffleBoard() {
            const letters = this.randomizeDice();
            this.setBoardLetters(letters);
            const rotations = [0, 90, 180, 270];
            const tiles = this.boardElement.querySelectorAll(".tile");
            tiles.forEach((tile, i) => {
                const span = tile.querySelector("span");
                span.textContent = letters[i];
                if (groupMode) {
                    const deg = rotations[Math.floor(Math.random() * 4)];
                    span.dataset.rotation = String(deg);
                    span.style.transform = `rotate(${deg}deg)`;
                } else {
                    span.style.transform = "";
                    delete span.dataset.rotation;
                }
            });
        }

        randomizeDice() {
            const diceSet = currentLanguage === 'en' ? this.englishDice : this.finnishDice;
            const dice = [...diceSet];
            for (let i = dice.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [dice[i], dice[j]] = [dice[j], dice[i]];
            }
            return dice.map(die => die[Math.floor(Math.random() * die.length)]);
        }

        // ── Background ────────────────────────────────────────────────────

        setInitialBackground() {
            document.body.classList.add("background");
        }

        setTimeUpBackground() {
            document.body.style.backgroundImage = "url('images/time_up_background.png')";
            document.body.classList.add("time-up-background");
        }

        resetBackground() {
            document.body.style.backgroundImage = "";
            document.body.classList.remove("time-up-background");
            document.body.classList.add("background");
        }

        // ── Intervals ─────────────────────────────────────────────────────

        clearIntervals(type = "all") {
            if (type === "all" || type === "timer") clearInterval(this.timerInterval);
            if (type === "all" || type === "countdown") clearInterval(this.countdownInterval);
            if (type === "all" || type === "shuffle") clearInterval(this.shuffleInterval);
        }
    }

    // ── Overlay logic ──────────────────────────────────────────────────────

    const API = "https://bogglewarriors-production.up.railway.app";

    // Track which element had focus before an overlay opened, so we can restore it.
    const _overlayFocusReturn = new Map();
    const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

    function openOverlay(id) {
        const el = document.getElementById(id);
        _overlayFocusReturn.set(id, document.activeElement);
        el.classList.add("active");
        el.setAttribute("aria-hidden", "false");
        // Focus first focusable element inside the overlay
        const first = el.querySelector(FOCUSABLE);
        if (first) {
            // Defer to next tick so transitions don't fight the focus
            setTimeout(() => first.focus(), 0);
        }
    }
    function closeOverlay(id) {
        const el = document.getElementById(id);
        el.classList.remove("active");
        el.setAttribute("aria-hidden", "true");
        const prev = _overlayFocusReturn.get(id);
        _overlayFocusReturn.delete(id);
        if (prev && typeof prev.focus === "function") {
            try { prev.focus(); } catch (_) { /* ignore */ }
        }
    }

    // Global Escape + Tab focus trap for any open overlay
    document.addEventListener("keydown", (e) => {
        const open = document.querySelector(".drawer-overlay.active, .modal-overlay.active");
        if (!open) return;
        if (e.key === "Escape") {
            e.preventDefault();
            closeOverlay(open.id);
            return;
        }
        if (e.key === "Tab") {
            const focusables = Array.from(open.querySelectorAll(FOCUSABLE))
                .filter(el => el.offsetParent !== null);
            if (focusables.length === 0) return;
            const first = focusables[0];
            const last = focusables[focusables.length - 1];
            if (e.shiftKey && document.activeElement === first) {
                e.preventDefault();
                last.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault();
                first.focus();
            }
        }
    });

    // ── Leaderboard ────────────────────────────────────────────────────────

    let currentLbType = "daily";
    let currentLanguage = "fi";
    let lbLanguage = "fi";
    let currentPlayMode = "timed";
    let currentDict = "sanakirja";
    let groupMode = false;

    function formatLbDate(unixSeconds) {
        const d = new Date(unixSeconds * 1000);
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const yesterday = new Date(today - 86400000);
        const entry = new Date(d.getFullYear(), d.getMonth(), d.getDate());
        if (entry.getTime() === today.getTime()) return "Today";
        if (entry.getTime() === yesterday.getTime()) return "Yesterday";
        return d.toLocaleDateString("fi-FI");
    }

    async function fetchLeaderboard(type = "alltime") {
        const list = document.getElementById("leaderboardList");
        list.innerHTML = `<li class="lb-loading">Loading...</li>`;
        try {
            const res = await fetch(`${API}/leaderboard?type=${type}&lang=${lbLanguage}&mode=timed`);
            if (!res.ok) throw new Error("Server error");
            const rows = await res.json();
            if (rows.length === 0) {
                list.innerHTML = `<li class="lb-empty">No scores yet!</li>`;
                return;
            }
            list.innerHTML = rows.map((row, i) => {
            const date = type === 'daily' ? '' : new Date(row.created_at * 1000).toLocaleDateString("fi-FI");
                return `<li class="lb-row">
                    <span class="lb-rank">${i + 1}</span>
                    <span class="lb-name">${escapeHtml(row.nickname)}</span>
                    <span class="lb-score">${row.score}p</span>
                    <span class="lb-words">${row.word_count} words</span>
                    ${date ? `<span class="lb-date">${date}</span>` : ''}
                </li>`;
            }).join("");
        } catch (e) {
            list.innerHTML = `<li class="lb-error">Could not load leaderboard</li>`;
        }
    }

    function escapeHtml(str) {
        return str.replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
    }

    function setLeaderboardLanguage(lang) {
        lbLanguage = lang;
        document.querySelectorAll(".lb-lang").forEach(btn => {
            const isActive = btn.dataset.lbLang === lang;
            btn.classList.toggle("active", isActive);
            btn.setAttribute("aria-pressed", String(isActive));
        });
    }

    function showView(view) {
        const isHome = view === "home";
        document.body.classList.toggle("view-home", isHome);
        document.getElementById("home").classList.toggle("hidden", !isHome);
        ["game", "homeBtn", "language-indicator", "timer"].forEach(id => {
            document.getElementById(id).classList.toggle("hidden", isHome);
        });
        // Zen scores are not ranked, and the home screen has no leaderboard button
        document.getElementById("leaderboardBtn").classList.toggle("hidden", isHome || currentPlayMode === "zen");
        window.scrollTo(0, 0);
    }

    document.getElementById("leaderboardBtn").addEventListener("click", (e) => {
        e.stopPropagation();
        setLeaderboardLanguage(currentLanguage);
        openOverlay("leaderboardOverlay");
        fetchLeaderboard(currentLbType);
    });
    document.getElementById("leaderboardClose").addEventListener("click", () => {
        closeOverlay("leaderboardOverlay");
    });
    document.getElementById("leaderboardOverlay").addEventListener("click", (e) => {
        if (e.target === e.currentTarget) closeOverlay("leaderboardOverlay");
    });

    // Tab switching
    document.querySelectorAll(".lb-tab").forEach(tab => {
        tab.addEventListener("click", () => {
            document.querySelectorAll(".lb-tab").forEach(t => t.classList.remove("active"));
            tab.classList.add("active");
            currentLbType = tab.dataset.type;
            fetchLeaderboard(currentLbType);
        });
    });



    document.querySelectorAll(".lb-lang").forEach(btn => {
        btn.addEventListener("click", () => {
            setLeaderboardLanguage(btn.dataset.lbLang);
            fetchLeaderboard(currentLbType);
        });
    });

    // ── Home screen ────────────────────────────────────────────────────────

    // Daily card: today's date, and whether this browser has played it.
    // daily.js writes the localStorage keys; the board rolls over on Helsinki time.
    const dailyIdleText = document.getElementById("dailyStatus").textContent;

    function readStored(key) {
        try {
            return JSON.parse(localStorage.getItem(key));
        } catch (_) {
            return null;
        }
    }

    function refreshDailyCard() {
        const now = new Date();
        const zone = { timeZone: "Europe/Helsinki" };
        const date = now.toLocaleDateString("sv-SE", zone);
        document.getElementById("dailyDay").textContent =
            now.toLocaleDateString("en-GB", { ...zone, day: "numeric" });
        document.getElementById("dailyMonth").textContent =
            now.toLocaleDateString("en-GB", { ...zone, month: "short" }).slice(0, 3);

        const result = readStored(`bw_daily_${date}`);
        const progress = readStored(`bw_daily_progress_${date}`);
        let status = dailyIdleText;
        if (result) {
            const words = result.foundWords?.length ?? 0;
            status = `Played today \u00b7 ${Number(result.score) || 0} pts, ${words} ${words === 1 ? "word" : "words"}`;
        } else if (progress?.timeLeft > 0) {
            status = "In progress \u00b7 tap to resume";
        }
        document.getElementById("dailyStatus").textContent = status;
        document.getElementById("dailyCard").classList.toggle("done", Boolean(result));
    }

    refreshDailyCard();
    // Coming back from daily.html may restore this page from cache without reloading it.
    window.addEventListener("pageshow", refreshDailyCard);
    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") refreshDailyCard();
    });

    document.querySelectorAll("[data-game-mode]").forEach(btn => {
        btn.addEventListener("click", () => {
            const isZen = btn.dataset.gameMode === "zen";
            currentPlayMode = isZen ? "zen" : "timed";
            currentLanguage = btn.dataset.lang;
            groupMode = !isZen && document.getElementById("groupToggle").checked;
            document.getElementById("language-indicator").textContent = currentLanguage.toUpperCase();
            showView("game");
            game.startNewGame();
        });
    });

    document.getElementById("homeBtn").addEventListener("click", () => {
        if (game.hasActiveGame && game.foundWords.size > 0 &&
            !confirm("Quit this game? Your words will be lost.")) return;
        game.leaveGame();
        refreshDailyCard();
        showView("home");
    });

    // ── Nickname / score submit ────────────────────────────────────────────

    let pendingScore = null;

    async function checkAndPromptScore(score, wordCount, mode = currentPlayMode) {
        if (score <= 0 || mode === "zen") return;
        try {
            const [resAll, resDay] = await Promise.all([
                fetch(`${API}/leaderboard/qualifies?score=${score}&type=alltime&lang=${currentLanguage}&mode=timed`),
                fetch(`${API}/leaderboard/qualifies?score=${score}&type=daily&lang=${currentLanguage}&mode=timed`)
            ]);
            const all = await resAll.json();
            const day = await resDay.json();
            if (all.qualifies || day.qualifies) {
                pendingScore = { score, wordCount, mode };
                document.getElementById("nicknameInput").value = "";
                document.getElementById("nicknameError").textContent = "";
                openOverlay("nicknameOverlay");
            }
        } catch (e) {
            console.error("Could not check leaderboard qualification:", e);
        }
    }

    async function submitScore(nickname) {
        if (!pendingScore) return;
        const { score, wordCount, mode } = pendingScore;
        try {
            const res = await fetch(`${API}/scores`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ nickname, score, word_count: wordCount, language: currentLanguage, mode })
            });
            if (!res.ok) throw new Error("Server error");
            pendingScore = null;
            closeOverlay("nicknameOverlay");
        } catch (e) {
            document.getElementById("nicknameError").textContent = "Could not save score, try again.";
        }
    }

    document.getElementById("nicknameSubmit").addEventListener("click", () => {
        const nickname = document.getElementById("nicknameInput").value.trim();
        if (!nickname) {
            document.getElementById("nicknameError").textContent = "Please enter a nickname.";
            return;
        }
        submitScore(nickname);
    });

    document.getElementById("nicknameInput").addEventListener("keydown", (e) => {
        if (e.key === "Enter") document.getElementById("nicknameSubmit").click();
    });

    document.getElementById("nicknameInput").addEventListener("input", (e) => {
        // Enable Save button only if nickname has text
        document.getElementById("nicknameSubmit").disabled = e.target.value.trim() === "";
    });

    document.getElementById("nicknameClose").addEventListener("click", () => {
        pendingScore = null;
        closeOverlay("nicknameOverlay");
    });

    // Don't allow closing nickname overlay by clicking backdrop - user must explicitly Save or close with X button
    // This prevents accidental loss of score

    const game = new BoggleGame();

});