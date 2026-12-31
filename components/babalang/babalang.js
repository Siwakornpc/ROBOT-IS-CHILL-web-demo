const HEADER_BYTES = 8;
const INPUT_CAPACITY = 64 * 1024;

export async function initBabalang(signal, getCode) {
    /*
        Initialize elements
    */

    const editor = await window.editorReady;
    await new Promise(resolve => setTimeout(resolve, 0));
    if (signal?.aborted) return;
    
    const editorArea = document.getElementById("editor-area");
    const output = document.getElementById("babalang-output") ?? document.getElementById("output");
    const terminal = document.getElementById("babalang-terminal");
    const run_button = document.getElementById("run-button");
    const run_button_icon = run_button.querySelector(".icon");

    const stdin = document.getElementById("stdin");

    if (!editor || !terminal || !output || !run_button || !stdin) {
        throw new Error("Could not initialize Babalang: missing UI elements.");
    }

    /*
        Initialize state
    */

    let worker = null;

    let sharedBuffer = null;
    let sharedState = null;
    let sharedBytes = null;

    let waitingForInput = false;
    let running = false;

    let delayTimer = null;

    output.textContent = "Ready.";

    function cancelScheduled() {
        clearTimeout(delayTimer);
        delayTimer = null;
    }

    function scheduleRun() {
        cancelScheduled();
        finish();
        output.classList.remove("error");

        output.textContent = "Waiting for pause...";
        run_button_icon.textContent = "stop";
        delayTimer = setTimeout(runBabalang, 800);
    }

    /*
        Terminal helpers
    */

    function scrollToBottom() {
        terminal.scrollTop = terminal.scrollHeight;
    }

    function appendOutput(text) {
        output.appendChild(
            document.createTextNode(text)
        );

        scrollToBottom();
    }

    function clearOutput() {
        output.textContent = "";
        scrollToBottom();
    }

    /*
        Worker management
    */

    function finish() {
        cancelScheduled();

        worker?.terminate();
        worker = null;

        running = false;
        waitingForInput = false;

        stdin.textContent = "";
        stdin.hidden = true;

        run_button_icon.textContent = "play_arrow";
    }

    function createWorker(program) {
        if (worker) return;

        if (typeof SharedArrayBuffer === "undefined") {
            appendOutput(
                "\n[Error] SharedArrayBuffer is not supported. " +
                "Check your COOP/COEP headers.\n"
            );
            return;
        }

        sharedBuffer = new SharedArrayBuffer(HEADER_BYTES + INPUT_CAPACITY);
        sharedState = new Int32Array( sharedBuffer, 0, 2);
        sharedBytes = new Uint8Array(sharedBuffer, HEADER_BYTES, INPUT_CAPACITY);

        worker = new Worker(new URL("./babalang-worker.js", import.meta.url), {
            type: "module"
        });

        let start;

        worker.addEventListener("message", ({ data }) => {
            switch (data.type) {
                case "started":
                    start = performance.now();
                    running = true;
                    break;

                case "output":
                    appendOutput(data.text);
                    break;

                case "input-needed":
                    waitingForInput = true;

                    stdin.hidden = false;
                    stdin.focus();

                    scrollToBottom();
                    break;

                case "finished":
                    const end = performance.now();
                    const executionTime = start !== undefined
                        ? (end - start).toFixed(3)
                        : "0.000";
                    
                    window.dispatchEvent(
                        new CustomEvent("babalang-exectime", {
                            detail: {
                                time: `${executionTime}ms`
                            }
                        })
                    );

                    output.classList.remove("error");
                    if (data.exitCode) output.classList.add("error");

                    appendOutput(
                        `\n[Program exited with code ${data.exitCode}]\n`
                    );

                    finish();
                    break;

                case "error":
                    appendOutput(
                        `\n[Error] ${data.message}\n`
                    );

                    finish();
                    break;
            }
        });

        worker.addEventListener("error", (error) => {
            appendOutput(
                `\n[Worker error] ${error.message}\n`
            );

            finish();
        });

        worker.addEventListener("messageerror", () => {
            appendOutput(
                "\n[Worker error] Failed to deserialize message.\n"
            );

            finish();
        });
        
        worker.postMessage({
            type: "run",
            program,
            sharedBuffer
        });
    }

    /*
        Program execution
    */

    function runBabalang() {
        const code = getCode?.() || editor.value || "";

        if (worker) return;

        clearOutput();

        waitingForInput = false;
        running = false;
        run_button_icon.textContent = "stop";

        stdin.textContent = "";
        stdin.hidden = true;

        createWorker(code);

        if (!worker) {
            run_button_icon.textContent = "play_arrow";
        }
    }

    function stopBabalang() {
        if (!worker && !delayTimer) return;

        appendOutput("\n[Program stopped]\n");
        finish();
    }

    /*
        Input handling
    */

    function submitInput() {
        if (!waitingForInput) return;

        const text = stdin.textContent ?? "";

        const bytes = new TextEncoder().encode(
            text + "\n"
        );

        if (bytes.length > INPUT_CAPACITY) {
            appendOutput(
                "\n[Error] Input exceeds buffer capacity.\n"
            );
            return;
        }

        waitingForInput = false;

        stdin.hidden = true;
        stdin.textContent = "";

        appendOutput(text + "\n");

        sharedBytes.set(bytes);

        Atomics.store(sharedState, 1, bytes.length);

        // Wake the Worker.
        Atomics.store(sharedState, 0, 2);
        Atomics.notify(sharedState, 0);
    }

    /*
        Event listeners
    */

    run_button.addEventListener("click", () => {
        if (worker) {
            stopBabalang();
        } else {
            runBabalang();
        }
    }, { signal });

    stdin.addEventListener("keydown", (event) => {
        if (event.key !== "Enter" || event.isComposing) {
            return;
        }

        event.preventDefault();

        submitInput();
    }, { signal });

    terminal.addEventListener("click", () => {
        if (waitingForInput && getSelection().isCollapsed) {
            stdin.focus();
        }
    }, { signal });

    signal?.addEventListener("abort", finish);
    run_button_icon.textContent = "play_arrow";

    editorArea.addEventListener("input", scheduleRun, { signal });

    editorArea.addEventListener("keydown", (e) => {
        if ((e.ctrlKey || e.metaKey) && (e.code === "KeyZ" || e.code === "KeyY")) {
            scheduleRun();
        }
    }, { signal });

    console.log("[Babalang] Initial editor state:", {
        editorValue: editor.value,
        callbackValue: getCode?.(),
        url: window.location.href,
    });

    setTimeout(() => {
        console.log("[Babalang] Editor state after 1 second:", {
            editorValue: editor.value,
            callbackValue: getCode?.(),
        });
    }, 1000);

    if (getCode?.() || editor.value) {
        scheduleRun();
    }
}
