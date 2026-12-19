import { useRef, useState, useEffect, useMemo } from "react";
import { updateMacroStaticHighlight } from "@/components/highlight/macro-highlight-static";
import Slider from "@/components/md3/slider";
import { debug } from "console";

function clamp(val: number, min: number, max: number) {
    return Math.min(max, Math.max(val, min));
}

export default function Body({
    debugLog,
}: {
    debugLog?: string | null
}) {
    const macroElementRef = useRef<HTMLDivElement>(null);
    const playbackContainerRef = useRef<HTMLDivElement>(null);
    const [stepSlider, setStepSlider] = useState(1);
    const [autoPlay, setAutoPlay] = useState(false);
    const [isLoaded, setIsLoaded] = useState(false);
    const [stepSpeed, setStepSpeed] = useState(1);
    const [playbackLayout, setPlaybackLayout] = useState<"wide" | "medium" | "narrow">("wide");

    useEffect(() => setIsLoaded(true), []);

    useEffect(() => {
        const container = playbackContainerRef.current;
        if (!container) return;

        const observer = new ResizeObserver(([entry]) => {
            if (!entry) return;

            const width = entry.contentRect.width;
            setPlaybackLayout(width <= 400 ? "narrow" : width <= 640 ? "medium" : "wide");
        });

        observer.observe(container);
        return () => observer.disconnect();
    }, []);

    const debugLog_structured = useMemo(() => {
        if (!debugLog) return [];
        const regex = /^\s*\[Step (\d+)\]\r?\n^\[Target\] ([\s\S]*?)\r?\n^\[Context\] ([\s\S]*?)(?=\r?\n^\s*\[Step \d+\]|\s*(?![\s\S]))/gm;

        return Array.from(debugLog.matchAll(regex), match => ({
            step: Number(match[1]),
            target: match[2],
            context: match[3],
        }));
    }, [debugLog]);

    const currentStep = debugLog_structured[stepSlider - 1];
    const activeText = currentStep?.context ?? "";

    function markTarget(root: HTMLElement, target: string) {
        root.querySelectorAll("span.target").forEach((span) => {
            span.replaceWith(...Array.from(span.childNodes));
        });

        root.normalize();

        if (!target) return;

        const start = (root.textContent ?? "").indexOf(target);

        if (start < 0) return;

        const end = start + target.length;

        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        const hits: {
            node: Text;
            from: number;
            to: number
        }[] = [];
        let pos = 0;

        for (let n = walker.nextNode() as Text | null; n; n = walker.nextNode() as Text | null) {
            const len = n.data.length;

            if (pos + len > start && pos < end) {
                hits.push(
                    {
                        node: n,
                        from: Math.max(start - pos, 0),
                        to: Math.min(end - pos, len)
                    }
                );
            }

            pos += len;

            if (pos >= end) break;
        }

        // wrap each piece separately, since the target can span several highlight spans
        for (const { node, from, to } of hits) {
            const range = document.createRange();
            range.setStart(node, from);
            range.setEnd(node, to);
            const span = document.createElement("span");
            span.className = "target";
            range.surroundContents(span);
        }
    }

    const activeTarget = currentStep?.target ?? "";

    useEffect(() => {
        const element = macroElementRef.current;
        if (!element) return;

        updateMacroStaticHighlight(element, activeText);
        markTarget(element, activeTarget);

        const target = element.querySelector(".target");

        target?.scrollIntoView({
            block: "center",
            inline: "nearest",
        });
        }, [activeText, activeTarget]);

    useEffect(() => {
        if (!autoPlay) return;

        if (debugLog_structured.length === 0) {
            setAutoPlay(false);
            return;
        }

        const interval = window.setInterval(() => {
            setStepSlider((currentStep) => {
                if (currentStep >= debugLog_structured.length - 1) {
                    setAutoPlay(false);
                    return debugLog_structured.length;
                }

                return currentStep + 1;
            });
        }, 500 / stepSpeed);

        return () => window.clearInterval(interval);
    }, [autoPlay, debugLog_structured.length]);

    return (
        <div ref={playbackContainerRef} className="bg-background w-full h-full overflow-auto overflow-x-hidden">
            <main style={{ width: 'stretch'}} className="h-full!">
                <div className="main-body h-full!">
                    <div className="status-bar">
                        <span className="status">
                            <span className="status-label gap-[1em]">
                                Step
                            </span>
                            <span className="status-value gap-[1em]">
                                <span className="font-[family-name:var(--font-family-code)]">
                                    {stepSlider - 1}
                                    /
                                    {debugLog_structured.length - 1}
                                </span>
                            </span>
                        </span>
                    </div>

                    <div
                        hidden={false}
                        ref={macroElementRef}
                        className="search-details-detailbox macro h-full overflow-auto"
                    >{activeText}
                    </div>

                    <div className="flex gap-[8px]">
                        <div className="aspect-square h-full flex justify-center items-center">
                            0
                        </div>
                        <Slider
                            value={stepSlider - 1}
                            min={0}
                            max={debugLog_structured.length - 1}
                            step={1}
                            onChange={(value) => {
                                setStepSlider(value + 1);
                            }}
                            showTicks={debugLog_structured.length < 31}
                        />
                        <div className="aspect-square h-full flex justify-center items-center">
                            {debugLog_structured.length - 1}
                        </div>
                    </div>

                    <div
                        className={`btn-group justify-center ${playbackLayout === "medium" ? "flex-wrap" : ""}`}
                        style={playbackLayout === "narrow"
                            ? {
                                display: "grid",
                                gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                                width: "100%",
                                gap: "8px",
                            }
                            : undefined}
                    >
                        <button
                            className="btn ibtn small outlined"
                            style={playbackLayout === "narrow"
                                ? {width: "stretch", margin: 0}
                                : undefined
                            }
                            onClick={() => setStepSlider(1)}
                        >
                            <i className="icon">skip_previous</i>
                        </button>
                        <button
                            type="button"
                            className="btn ibtn small outlined wide"
                            style={playbackLayout === "narrow"
                                ? {gridColumn: "span 2", width: "stretch", margin: 0}
                                : undefined
                            }
                            onClick={() => setStepSlider((value) => Math.max(1, value - 1))}
                        >
                            <i className="icon">fast_rewind</i>
                        </button>
                        <label
                            data-auto-size-transition="width"
                            className="btn medium primary"
                            style={playbackLayout === "narrow"
                                ? {gridColumn: "span 3", width: "stretch", margin: 0}
                                : undefined
                            }
                        >
                            <input
                                type="checkbox"
                                className="hidden"
                                onChange={() => {
                                    setAutoPlay(!autoPlay);
                                    if (!autoPlay && stepSlider >= debugLog_structured.length - 1) {
                                        setStepSlider(1);
                                    }
                                }}
                                checked={autoPlay}
                                aria-pressed={autoPlay}
                            />
                            {stepSlider === debugLog_structured.length && !autoPlay
                                ? <span className="btn-false"><i className="icon">replay</i>Replay</span>
                                : <span className="btn-false"><i className="icon">play_arrow</i>Play</span>
                            }
                            
                            <span className="btn-true"><i className="icon">pause</i>Pause</span>
                        </label>
                        <button
                            className="btn ibtn small outlined wide"
                            style={playbackLayout === "narrow"
                                ? {width: "stretch", margin: 0}
                                : undefined
                            }
                            onClick={() => setStepSlider((value) => Math.min(debugLog_structured.length, value + 1))}
                        >
                            <i className="icon">fast_forward</i>
                        </button>
                        <button
                            className="btn ibtn small outlined"
                            style={playbackLayout === "narrow"
                                ? {width: "stretch", margin: 0}
                                : undefined
                            }
                            onClick={() => setStepSlider(debugLog_structured.length)}
                        >
                            <i className="icon">skip_next</i>
                        </button>
                        
                        <label
                            className="text-field has-placeholder"
                            style={playbackLayout === "narrow"
                                ? {width: "stretch"}
                                : undefined
                            }
                        >
                            <span className="text-field-label">Speed</span>
                            <input
                                type="number"
                                min={0.1}
                                max={10}
                                step={0.1}
                                value={String(stepSpeed).replace(/^0+(?=\d)/, "")}
                                placeholder="1"
                                onChange={(e) => {
                                    const value = Number(e.target.value);

                                    if (Number.isFinite(value)) {
                                        setStepSpeed(value);
                                    }
                                }}
                                onBlur={(e) => {
                                    const value = Number(e.target.value);

                                    if (Number.isFinite(value)) {
                                        setStepSpeed(clamp(value, 0.1, 10));
                                    }
                                }}
                            />
                        </label>
                    </div>
                </div>
            </main>
        </div>
    )
}