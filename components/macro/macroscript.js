import { flags, variants } from "../highlight/render-highlight";

// Delay (ms) between clicking Run and actually invoking the macro engine.
const EXECUTION_DELAY_MS = 800;
let hasCodeInEditor = true;

const limit_char_size = 16 * (10 ** 6);

function takeUiLog(debug) {
    let chars = 0;
    let end = 0;

    for (; end + 2 < debug.length; end += 3) {
        chars += debug[end].length + debug[end + 1].length + debug[end + 2].length + 40;
        
        if (chars > limit_char_size && end > 0) break;
    }

    return {
        lines: debug.slice(0, end),
        truncated: end < debug.length
    };
}

function hasUnescapedBrackets(code) {
    for (let i = 0; i < code.length; i++) {
        const c = code[i];
        if (c === "\\") {
            i++; continue;
        }
        if (c === "[" || c === "]") return true;
    }
    return false;
}

export async function initMacro() {
    const dynamicImport = new Function(
        "url",
        "return import(url)"
    );

    // lesson learned: always include the version
    const mod = await dynamicImport(
        "https://cdn.jsdelivr.net/gh/Siwakornpc/macrosia_changes@40f6cbf35109ce25d9e87cce6e505e9f42c9f7b5/wasm-demo/crate/pkg/glue.js"
    );

    const {
        default: init,
        evaluate,
        get_stdlib_macro_names,
        initialize_executor,
        cancel_running_macro,
    } = mod;

    const editor = await window.editorReady;
    const editorArea = document.getElementById("editor-area");
    const output = document.getElementById("render-output") ?? document.getElementById("macrosia-output") ?? document.getElementById("output");
    const run_button = document.getElementById("run-button");

    if (!editor.value) {
        hasCodeInEditor = false;
    }

    let running = false;
    let delaying = false;
    let cancelledDuringDelay = false;
    let tiles = {};

    output.textContent = "Getting database macros...";

    await init();

    /*
        Load database macros from API
    */
    let dbMacros = {};

    try {
        const res = await fetch("https://ric-api.sno.mba/macros.json", {
            mode: "cors"
        });

        const dbMacrosf = await res.json();
        initialize_executor(dbMacrosf);

        dbMacros = dbMacrosf;

        output.textContent = "Fetching...";

        const tilesRes = await fetch("https://ric-api.sno.mba/tiles.json", {
            mode: "cors"
        });

        tiles = await tilesRes.json();
    }
    catch (err) {
        initialize_executor({});
        dbMacros = {};

        output.textContent =
    `Failed to get macros from the RIC database!

You can still use builtins, but you'll have to refresh to try again.

The [tiles] macro will also be non-functional.

Error:
${err}`;
    }

    window.getTiles = () => {
        for (const tile of Object.values(tiles)) {
            tile.inactive_color = tile.inactive_color.map(x => x ?? 0);
        }
        return tiles;
    };

    /*
        Load macros
    */

    const stdMacros = {};

    for (const entry of get_stdlib_macro_names()) {
        const lines = entry.split(/\n/);
        const name = lines.shift();
        stdMacros[name] = lines.join("\n");
    }

    const flagsData = flags;
    const variantsData = variants;

    output.classList.add("success");
    output.textContent =
    `Loaded ${Object.keys(stdMacros).length + Object.keys(dbMacros).length} macros, ${flagsData.length} flags, ${Object.keys(variantsData).length} varaints.

[Built-in macros]:
${Object.keys(stdMacros).length} macros.

[Custom macros]:
${Object.keys(dbMacros).length} macros.`;
    /*
        Auto execution
    */

    let delayTimer = null;

    function stopMacro() {
        if (delayTimer) {
            clearTimeout(delayTimer);
            delayTimer = null;
        }

        if (running) {
            cancel_running_macro();
            running = false;
        }

        run_button_icon.textContent = "play_arrow";

        output.textContent = "Stopped.";
    }

    function downloadDebugLog() {
        const lines = window.__fullDebugLog;
        if (!lines || lines.length === 0) return;

        const parts = [];
        for (const line of lines) parts.push(line, "\n");

        const blob = new Blob(parts, { type: "text/plain;charset=utf-8" });
        const url = URL.createObjectURL(blob);

        const now = new Date().toISOString().slice(0, -1);

        const a = document.createElement("a");
        a.href = url;
        a.download = `debug-${now}.log`;

        document.body.appendChild(a);
        a.click();
        a.remove();

        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    window.downloadDebugLog = downloadDebugLog;

    let debugBusy = false;

    async function debugRun({ download = true } = {}) {
        if (debugBusy || running) return;

        if (delayTimer) {
            clearTimeout(delayTimer);
            delayTimer = null;
            run_button_icon.textContent = "play_arrow";
        }

        debugBusy = true;
        
        const debug_button = document.getElementById("debug-button");
        debug_button?.classList.add("loading");

        output.classList.remove("success");
        output.classList.remove("error");
        output.textContent = "Evaluating...";

        const start = performance.now();

        try {
            const code = editor.value ?? "";
            const { result: outputText, debug = [] } = await evaluate(`${code}
    <--[add/[step]/-2]`, true);

            let result = outputText;

            const executionTime = (performance.now() - start).toFixed(3);

            const stepMatch = /<--(\d+)$/gm;
            
            const steps = [...result.matchAll(stepMatch)]
                .map(match => Number(match[1]));

            window.dispatchEvent(
                new CustomEvent("macro-status-details", {
                    detail: {
                        steps:
                            result.includes("[MACRO ERROR]")
                            ? "Error"
                            : steps[0]?.toLocaleString("en-US") ?? "0",
                        time: `${executionTime}ms`
                    }
                })
            );

            result = result.replace(/\n? {4}<--(\d+)$/, "");

            if (result.includes("[MACRO ERROR]")) {
                output.classList.add("error");
                result = result.replace(/\n? {4}<--\[add\/\[step\]\/-2\](\n-----)/, "$1");
            }

            output.textContent = result;

            window.__fullDebugLog = debug;

            const totalSteps = Math.floor(debug.length / 3);
            const { lines, truncated } = takeUiLog(debug);

            const dbl_lines = lines.join("\n");
            const dbl_steps = [...dbl_lines.matchAll(/^\s*\[Step \d+\]/gm)];
            let dbl_result = dbl_lines;

            if (dbl_steps.length >= 1) {
                const lastStepIndex = dbl_steps[dbl_steps.length - 1].index;
                const lastStepContent = dbl_lines.slice(lastStepIndex);

                if (!/^\s*\[Context\]\s*$/m.test(lastStepContent)) {
                    dbl_result = dbl_lines.slice(0, lastStepIndex);
                }
            }

            dbl_result = dbl_result.replace(/^\s*<--.*$/gm, "").trimEnd();

            window.dispatchEvent(new CustomEvent("macro-debug-update", {
                detail: {
                    hasBrackets: hasUnescapedBrackets(code),
                    debugLog: dbl_result,
                    truncated,
                    totalSteps,
                },
            }));

            if (download) downloadDebugLog();
        } catch (err) {
            output.classList.add("error");
            output.textContent = `[JAVASCRIPT ERROR]\n${err}`;

            window.dispatchEvent(
                new CustomEvent("macro-status-details", {
                    detail: {
                        steps: "Error",
                        time: `${(performance.now() - start).toFixed(3)}ms`
                    }
                })
            );

            console.error("debug run failed:", err);
        } finally {
            debugBusy = false;
            debug_button?.classList.remove("loading");
        }
    }

    document.getElementById("debug-button")?.addEventListener("click", () => {
        debugRun({ download: false });
    });

    window.addEventListener("macro-debug-request", () => {
        debugRun({ download: false });
    });

    function macroRunner(skipDelay = false) {
        if (debugBusy) return;

        if (delayTimer) {
            clearTimeout(delayTimer);
            delayTimer = null;
        }

        if (running) {
            cancel_running_macro();
            running = false;
            run_button_icon.textContent = "play_arrow";
        }

        run_button_icon.textContent = "stop";

        output.classList.remove("success");
        output.classList.remove("error");

        const run = async () => {
            running = true;

            output.textContent = "Evaluating...";

            try {
                const start = performance.now();
                const { result: outputText } = await evaluate(`${editor.value}
    <--[add/[step]/-2]`, false);

                let result = outputText;
                const executionTime = (performance.now() - start).toFixed(3);

                const stepMatch = /<--(\d+)$/gm;

                const steps = [...result.matchAll(stepMatch)]
                    .map(match => Number(match[1]));

                window.dispatchEvent(
                    new CustomEvent("macro-status-details", {
                        detail: {
                            steps:
                                result.includes("[MACRO ERROR]")
                                ? "Error"
                                : steps[0]?.toLocaleString("en-US") ?? "0",
                            time: `${executionTime}ms`
                        }
                    })
                )

                output.classList.remove("error");

                result = result.replace(/\n? {4}<--(\d+)$/, "");

                if (result.includes("[MACRO ERROR]")) {
                    output.classList.add("error");
                    result = result.replace(/\n? {4}<--\[add\/\[step\]\/-2\](\n-----)/, "$1");
                }

                output.textContent = result;
                run_button_icon.textContent = "play_arrow";
                
                window.__fullDebugLog = null;
                window.dispatchEvent(
                    new CustomEvent("macro-debug-update", {
                        detail: {
                            hasBrackets: hasUnescapedBrackets(editor.value ?? ""),
                            debugLog: null,
                            truncated: false,
                            totalSteps: 0,
                        },
                    })
                );
            }
            catch (err) {
                output.classList.add("error");
                output.textContent = `[JAVASCRIPT ERROR]\n${err}`;
            }
            finally {
                running = false;
                delayTimer = null;
            }
        };

        if (skipDelay) {
            run();
        } else {
            output.textContent = "Waiting for pause...";

            delayTimer = setTimeout(run, EXECUTION_DELAY_MS);
        }
    }

    editorArea.addEventListener("input", async () => {
        macroRunner();
    });

    const run_button_icon = run_button.querySelector(".icon")

    run_button.addEventListener("click", async () => {
        if (running || delayTimer) {
            stopMacro();
        } else {
            macroRunner(true);
        }
    });

    editorArea.addEventListener("keydown", async (e) => {
        if (
            ((e.ctrlKey || e.metaKey) && e.code.toLowerCase() === "keyz") ||
            ((e.ctrlKey || e.metaKey) && e.code.toLowerCase() === "keyy")
        )
        macroRunner();
    });

    if (hasCodeInEditor) {
        macroRunner();
    }
}