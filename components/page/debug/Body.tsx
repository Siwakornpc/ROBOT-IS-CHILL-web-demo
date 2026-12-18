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
    const [stepSlider, setStepSlider] = useState(0);
    const [autoPlay, setAutoPlay] = useState(false);
    const [isLoaded, setIsLoaded] = useState(false);
    const [stepSpeed, setStepSpeed] = useState(1);

    useEffect(() => setIsLoaded(true), []);

    const debugLog_structured = useMemo(() => {
        if (!debugLog) return [];
        const regex = /^\s*\[Step (\d+)\]\r?\n^\[Target\] ([\s\S]*?)\r?\n^\[Context\] ([\s\S]*?)(?=\r?\n^\s*\[Step \d+\]|\s*(?![\s\S]))/gm;

        return Array.from(debugLog.matchAll(regex), match => ({
            step: Number(match[1]),
            target: match[2],
            context: match[3],
        }));
    }, [debugLog]);

    const currentStep = debugLog_structured[stepSlider];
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
    }, [activeText, activeTarget]);

    useEffect(() => {
        if (autoPlay && stepSlider >= debugLog_structured.length - 1){
            setAutoPlay(false);
        }
    }, [stepSlider, autoPlay, debugLog_structured.length]);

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
                    return currentStep;
                }

                return currentStep + 1;
            });
        }, 800 / stepSpeed);

        return () => window.clearInterval(interval);
    }, [autoPlay, debugLog_structured.length]);

    return (<div className="bg-background w-full h-full overflow-auto">
        <main style={{ width: 'stretch'}} className="h-full!">
            <div className="main-body h-full!">
                <h2 className="text-label font-bold">
                    Evaluation Playback
                </h2>

                <div className="status-bar">
                    <span className="status">
                        <span className="status-label emph">Steps</span>
                        <span className="status-value" id="status-steps">{stepSlider}</span>
                    </span>
                </div>

                <div
                    hidden={false}
                    ref={macroElementRef}
                    className="search-details-detailbox macro h-[300px] overflow-auto"
                >{activeText}
                </div>
                
                {isLoaded &&
                    <Slider
                        value={stepSlider}
                        min={0}
                        max={debugLog_structured.length - 1}
                        step={1}
                        onChange={(value) => {
                            setStepSlider(value);
                        }}
                    />
                }
                <div className="flex justify-center">
                    <div className="btn-group">
                        <button
                            className="btn ibtn small outlined wide"
                            onClick={() => setStepSlider(0)}
                        >
                            <i className="icon">fast_rewind</i>
                        </button>
                        <button
                            type="button"
                            className="btn ibtn small outlined wide"
                            onClick={() => setStepSlider((value) => Math.max(0, value - 1))}
                        >
                            <i className="icon">skip_previous</i>
                        </button>
                        <label
                            data-auto-size-transition="width"
                            className={`btn medium primary`}
                        >
                            <input
                                type="checkbox"
                                className="hidden"
                                onChange={() => []}
                                onClick={() => {
                                    if (!autoPlay) {
                                        if (stepSlider >= debugLog_structured.length - 1) {
                                            setStepSlider(0);
                                        }

                                        setAutoPlay(true);
                                    } else {
                                        setAutoPlay(false);
                                    }
                                }}
                                checked={autoPlay}
                                aria-pressed={autoPlay}
                            />
                            {stepSlider === debugLog_structured.length - 1 && !autoPlay ?
                                <span className="btn-false"><i className="icon">replay</i>Replay</span> :
                                <span className="btn-false"><i className="icon">play_arrow</i>Play</span>
                            }
                            
                            <span className="btn-true"><i className="icon">pause</i>Pause</span>
                        </label>
                        <button
                            className="btn ibtn small outlined wide"
                            onClick={() => setStepSlider((value) => Math.min(debugLog_structured.length - 1, value + 1))}
                        >
                            <i className="icon">skip_next</i>
                        </button>
                        <button
                            className="btn ibtn small outlined wide"
                            onClick={() => setStepSlider(debugLog_structured.length - 1)}
                        >
                            <i className="icon">fast_forward</i>
                        </button>
                       

                    <label className="text-field small has-placeholder">
                        <input
                            type="number"
                            min={0.1}
                            max={10}
                            step={0.1}
                            value={stepSpeed}
                            placeholder="1"
                            onChange={(e) => {
                                const value = Number(e.target.value);
                                if (Number.isFinite(value)) {
                                    setStepSpeed(clamp(value, 0.1, 1000));
                                }
                            }}
                        />
                    </label>
                    </div>
                </div>
            </div>
        </main>
    </div>)
}