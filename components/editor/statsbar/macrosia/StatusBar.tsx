import MenuSelect from "@/components/md3/MenuSelect";
import { Window } from "@/components/window/Window";
import { useState, useEffect } from "react";

import { default as DebugBody } from "@/components/page/debug/Body";

function clamp(val: number, min: number, max: number) {
    return Math.min(max, Math.max(val, min));
}

export function StatusBar({
    small = false,
    collapse = false,
}: {
    small?: boolean;
    collapse?: boolean;
}) {
    const [openDebugWindow, setOpenDebugWindow] = useState(false);

    const [showDebug, setShowDebug] = useState(false);
    const [debugLog, setDebugLog] = useState("");

    const [showSteps, setShowSteps] = useState("0");
    const [showTime, setShowTime] = useState("0ms");

    const [windowSize, setWindowSize] = useState<{
        width: number,
        height: number,
    } | null>(null);

    useEffect(() => {
        setWindowSize({
            width: window.innerWidth,
            height: window.innerHeight,
        });
    }, []);

    const dblw_w = clamp(700, 0, windowSize ? windowSize?.width : 1000 - (40 * 2));
    const dblw_h = clamp(500, 0, windowSize ? windowSize?.height : 1000 - (40 * 2));

    useEffect(() => {
        const handleDebugUpdate = (event: Event) => {
            const { hasBrackets, debugLog } = (
                event as CustomEvent<{ hasBrackets: boolean; debugLog: string }>
            ).detail;

            setShowDebug(hasBrackets);
            setDebugLog(debugLog);
        };

        const handleMacrosiaStatusDetails = (event: Event) => {
            const { steps, time } = (
                event as CustomEvent<{ steps: string; time: string; }>
            ).detail;

            setShowSteps(steps);
            setShowTime(time);
        }

        window.addEventListener("macro-debug-update", handleDebugUpdate);
        window.addEventListener("macro-status-details", handleMacrosiaStatusDetails);

        return () => {
            window.removeEventListener("macro-debug-update", handleDebugUpdate);
            window.removeEventListener("macro-status-details", handleMacrosiaStatusDetails);
        };
    }, []);

    return (
        <div className="status-bar">
            {!collapse && <>
                <div className="status">
                    {small
                        ? <span className="status-label icon emph">directions_walk</span>
                        : <span className="status-label emph">Steps</span>
                    }
                    <span className={`status-value ${showSteps === "Error" ? "error" : ""}`} id="status-steps">{showSteps}</span>
                </div>
                <div className="status">
                    {small
                        ? <span className="status-label icon">speed</span>
                        : <span className="status-label">Time</span>
                    }
                    <span className="status-value" id="status-time">{showTime}</span>
                </div>
            </>}
            {collapse && <MenuSelect
                id="status-collapsed"
                title="Status:"
                value=""
                options={[]}
                content={
                    <div className="flex flex-col ps-[4px]">
                        <div className="flex gap-[8px] items-center p-[12px]">
                            <i className="icon menu-option-icon">directions_walk</i>
                            <div><span className={`status-value ${showSteps === "Error" ? "error" : ""}`} id="status-steps">{showSteps}</span></div>
                        </div>

                        <div className="flex gap-[8px] items-center p-[12px]">
                            <i className="icon menu-option-icon">speed</i>
                            <div><span className="status-value" id="status-time">{showTime}</span></div>
                        </div>
                    </div>
                }
                trigger={({getInputProps}) =>
                    <button
                        {...getInputProps()}
                        className="menu-trigger status status-btn"
                    ><i className="icon">more_horiz</i>
                    </button>
                }
                onChange={() => {}}
            />}
            <button
                id="run-button"
                className="secondary-container status status-btn"
            ><i className="icon">play_arrow</i>
            </button>
            {showDebug && (
                <button
                    id="debug-button"
                    className="secondary-container status status-btn"
                    onClick={() => {
                        setOpenDebugWindow(true);

                        window.dispatchEvent(
                            new CustomEvent("macro-debug-request")
                        );
                    }}
                ><i className="icon">bug_report</i>
                </button>
            )}
            <Window
                title="Debug Log"
                icon="bug_report"
                open={openDebugWindow}
                onClose={() => setOpenDebugWindow(false)}
                width={dblw_w}
                height={dblw_h}
                maxWidth={dblw_w}
                maxHeight={dblw_h}
                position={{
                    x: windowSize
                        ? (windowSize.width / 2) - (dblw_w / 2)
                        : 100,
                    y: windowSize
                        ? (windowSize.height / 2) - (dblw_h / 2)
                        : 100,
                }}
            >
                <DebugBody
                    debugLog={debugLog}
                />
            </Window>
        </div>
    );
}