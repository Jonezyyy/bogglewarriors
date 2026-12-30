// Short game sounds, played with Web Audio so that a sound started on every
// letter does not make the page wait for a media element to rewind and restart.
// Loaded as a plain script (no ES modules), exposes window.Sounds.
//
// Interface
//   Sounds.create({ name: { src, volume? } }) -> { play(name) }
//
// Browsers only allow sound after a tap, so the first tap unlocks it. Until
// Web Audio is ready, or where it is missing, play() uses an <audio> element.
(function (root) {
    function create(files) {
        const Context = root.AudioContext || root.webkitAudioContext;
        const context = Context ? new Context() : null;
        const buffers = {};
        const elements = {};

        for (const [name, { src, volume = 1 }] of Object.entries(files)) {
            const element = new Audio(src);
            element.volume = volume;
            // Web Audio loads the file itself; the element is only the fallback.
            element.preload = context ? 'none' : 'auto';
            elements[name] = element;
            if (!context) continue;
            fetch(src)
                .then(response => response.arrayBuffer())
                .then(data => new Promise((resolve, reject) => context.decodeAudioData(data, resolve, reject)))
                .then(buffer => { buffers[name] = buffer; })
                .catch(() => {});
        }

        // iOS also stops the context when the app goes to the background.
        function wake() {
            if (context && context.state !== 'running') context.resume().catch(() => {});
        }
        for (const type of ['touchend', 'mousedown', 'keydown']) {
            document.addEventListener(type, wake, { passive: true });
        }

        function play(name) {
            if (context && context.state === 'running' && buffers[name]) {
                const source = context.createBufferSource();
                const gain = context.createGain();
                gain.gain.value = files[name].volume ?? 1;
                source.buffer = buffers[name];
                source.connect(gain).connect(context.destination);
                source.start();
                return;
            }
            wake();
            elements[name].currentTime = 0;
            elements[name].play().catch(() => {});
        }

        return { play };
    }

    root.Sounds = { create };
})(window);
