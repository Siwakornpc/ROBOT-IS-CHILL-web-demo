import { flags, variants } from "../highlight/render-highlight";

// Delay (ms) between clicking Run and actually invoking the macro engine.
const EXECUTION_DELAY_MS = 800;
let hasCodeInEditor = true;

export async function initMacro() {
    const dynamicImport = new Function(
        "url",
        "return import(url)"
    );

    const mod = await dynamicImport(
        "https://cdn.jsdelivr.net/gh/Siwakornpc/macrosia_changes/wasm-demo/crate/pkg/glue.js"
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
    const output = document.getElementById("render-output") ?? document.getElementById("macrosia-output");
    const run_button = document.getElementById("run-button");
    const debug_button = document.getElementById("debug-button");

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

    window.getTiles = () => tiles;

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

    function macroRunner(skipDelay = false) {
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
                const {
                    result: outputText,
                    debug
                } = await evaluate(`${editor.value}
                    <--[add/[step]/-2]`);

                let result = outputText;
                const executionTime = (performance.now() - start).toFixed(3);

                const stepMatch = /<--(\d+)$/gm;

                const steps = [...result.matchAll(stepMatch)]
                    .map(match => Number(match[1]));

                document.querySelectorAll("#status-time").forEach(
                    time => time.textContent = `${executionTime}ms`
                );

                document.querySelectorAll("#status-steps").forEach(step => {
                    if (result.includes("[MACRO ERROR]")) {
                        step.classList.add("error");
                        step.textContent = "Error";
                    } else {
                        step.classList.remove("error");
                        step.textContent = steps[0]?.toLocaleString("en-US") ?? "0";
                    }
                });

                output.classList.remove("error");

                result = result.replace(/\n? {4}<--(\d+)$/, "");

                if (result.includes("[MACRO ERROR]")) {
                    output.classList.add("error");
                    result = result.replace(/\n? {4}<--\[add\/\[step\]\/-2\](\n-----)/, "$1");
                }

                output.textContent = result;
                run_button_icon.textContent = "play_arrow";

                const dbl_lines = debug.join("\n");
                const dbl_steps = [...dbl_lines.matchAll(/^\s*\[Step \d+\]/gm)];

                let dbl_result = dbl_lines;

                if (dbl_steps.length >= 1) {
                    const lastStepIndex = dbl_steps[dbl_steps.length - 1].index;
                    const lastStepContent = dbl_lines.slice(lastStepIndex);

                    const hasEmptyContext = /^\s*\[Context\]\s*$/m.test(lastStepContent);

                    if (!hasEmptyContext) {
                        dbl_result = dbl_lines.slice(0, lastStepIndex);
                    }
                }

                dbl_result = dbl_result
                    .replace(/^\s*<--.*$/gm, "")
                    .trimEnd();

                let hasBrackets = false;

                if (editor.value) {
                    for (let i = 0; i < editor.value.length; i++) {
                        const c = editor.value[i];
                        const nc = editor.value[i + 1];

                        if (c === "\\" && nc === "]") {
                            i++;
                            continue;
                        }

                        if (c === "[" || c === "]") {
                            hasBrackets = true;
                            break;
                        }
                    }
                }

                window.dispatchEvent(
                    new CustomEvent("macro-debug-update", {
                        detail: {
                            hasBrackets,
                            debugLog: dbl_result,
                        },
                    })
                );

                console.log("[Debug Log]\n" + dbl_result);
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
