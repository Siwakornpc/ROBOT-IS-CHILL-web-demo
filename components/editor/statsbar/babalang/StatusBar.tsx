import MenuSelect from "@/components/md3/MenuSelect";
import { useState, useEffect } from "react";

export function StatusBar({
    small = false,
    collapse = false,
    isRunning = false,
    onRun,
}: {
    small?: boolean;
    collapse?: boolean;
    isRunning?: boolean;
    onRun?: () => void;
}) {
    const [showTime, setShowTime] = useState("0ms");
    
    useEffect(() => {
        const handleExecTimeStatus = (event: Event) => {
            const { time } = (
                event as CustomEvent<{ time: string; }>
            ).detail;

            setShowTime(time);
        }

        window.addEventListener("babalang-exectime", handleExecTimeStatus);

        return () => {
            window.removeEventListener("babalang-exectime", handleExecTimeStatus);
        };
    }, []);
    return (
        <div className="status-bar">
            {!collapse && <>
                <div className="status">
                    {small
                        ? <span className="status-label icon">speed</span>
                        : <span className="status-label">Time</span>
                    }
                    <span className="status-value">{showTime}</span>
                </div>
            </>}
            {collapse && <MenuSelect
                id="status-collapsed"
                title="Status:"
                value=""
                options={[]}
                content={
                    <div
                        className="flex flex-col ps-[4px]"
                        style={{ color: "rgb(var(--md-color-outline))" }}
                    >
                        <div className="flex gap-[8px] items-center p-[12px]">
                            <i className="icon menu-option-icon">speed</i>
                            <div><span className="status-value">{showTime}</span></div>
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
                type="button"
                id="run-button"
                className="secondary-container status status-btn"
                onClick={onRun}
                aria-label={isRunning ? "Stop render" : "Run render"}
                title={isRunning ? "Stop render" : "Run render"}
            ><i className="icon">{isRunning ? "stop" : "play_arrow"}</i>
            </button>
        </div>
    );
}