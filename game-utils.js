// Game-logic utilities for the server and tests (ES module).
// The code lives in game-utils.browser.js, a plain script the pages also load,
// so the server and the browser can never drift apart. Importing it for its
// side effect sets globalThis.GameUtils.
import './game-utils.browser.js';

export const {
    calculateScore,
    isSuperseded,
    calculateTotalScore,
    validateWordLocal,
    formatTimer,
    buildFoundProgressText,
    rollDice,
} = globalThis.GameUtils;
