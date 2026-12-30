const dynamicImport = new Function(
    "url",
    "return import(url)"
);

const GLUE_URL = "https://cdn.jsdelivr.net/gh/Siwakornpc/babalang_changes@master/wasm-demo/crate/pkg/glue.js";

const HEADER_BYTES = 8;
const INPUT_CAPACITY = 64 * 1024;

let sharedBuffer;
let state;
let sharedBytes;

let pendingInput = new Uint8Array(0);
let exitCode = null;

const decoders = new Map();

function getDecoder(fd) {
    if (!decoders.has(fd)) {
        decoders.set(fd, new TextDecoder());
    }

    return decoders.get(fd);
}

globalThis.babalangHost = {
    read(max) {
        if (pendingInput.length === 0) {
            Atomics.store(state, 0, 1);
            self.postMessage({ type: "input-needed" });

            Atomics.wait(state, 0, 1);

            const length = Atomics.load(state, 1);

            pendingInput = sharedBytes.slice(0, length);
            Atomics.store(state, 0, 0);
        }

        const length = Math.min(max, pendingInput.length);
        const result = pendingInput.slice(0, length);

        pendingInput = pendingInput.slice(length);

        return result;
    },

    write(fd, data) {
        const decoder = getDecoder(fd);
        const text = decoder.decode(data, { stream: true });

        if (text.length > 0) {
            self.postMessage({
                type: "output",
                fd,
                text
            });
        }
    },

    exit(code) {
        exitCode = code;
    }
};

self.addEventListener("message", async ({ data }) => {
    if (data.type !== "run") return;

    sharedBuffer = data.sharedBuffer;

    state = new Int32Array(sharedBuffer, 0, 2);

    sharedBytes = new Uint8Array(
        sharedBuffer,
        HEADER_BYTES,
        INPUT_CAPACITY
    );

    try {
        console.log("[Worker] Loading WASM...");
        const { default: init, run } = await dynamicImport(GLUE_URL);
        await init();
        console.log("[Worker] WASM initialized.");

        self.postMessage({ type: "started" });
        run(data.program);

        self.postMessage({
            type: "finished",
            exitCode: exitCode ?? 0
        });

    } catch (error) {
        if (exitCode !== null) {
            self.postMessage({
                type: "finished",
                exitCode
            });
        } else {
            self.postMessage({
                type: "error",
                message: String(error)
            });
        }
    } finally {
        for (const [fd, decoder] of decoders) {
            const text = decoder.decode();

            if (text.length > 0) {
                self.postMessage({
                    type: "output",
                    fd,
                    text
                });
            }
        }
    }
});
