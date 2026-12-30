"use client";

import { useState, useEffect, useRef } from "react";
import { EditorScreen } from "@/components/editor/EditorScreen";
import BabalangInitializer from "@/components/babalang/BabalangInitializer";
import { RenderScreen } from "@/components/render-screen/babalang/RenderScreen";
import { StatusBar } from '../../editor/statsbar/babalang/StatusBar';
import type { WindowWithEditor } from "../../editor/types";

export default function Body({ onCodeChange }: { onCodeChange?: (code: string) => void }) {
    const [isSmallScreen, setIsSmallScreen] = useState(false);
    const [isSmallLeftSplitScreen, setIsSmallLeftSplitScreen] = useState(false);
    const [isVerySmallLeftSplitScreen, setVerySmallLeftSplitScreen] = useState(false);
    const [isSideBySideSupported, setIsSideBySideSupported] = useState(false);

    const [isMounted, setIsMounted] = useState(false);

    const min_size = 200;

    const [splitPosition, setSplitPosition] = useState(min_size);
    const mainBodyRef = useRef<HTMLDivElement>(null);

    const [splitscreen, setSplitscreen] = useState("top-bottom");

    const thisSRef = useRef<HTMLDivElement>(null);

    const statusBarRef = useRef<HTMLDivElement>(null);
    const runControlsRef = useRef<HTMLDivElement>(null);
    const leftControlsRef = useRef<HTMLParagraphElement>(null);
    const splitToggleRef = useRef<HTMLDivElement>(null);
    const [isVerySmallScreen, setIsVerySmallScreen] = useState(false);
    const statusDensityRef = useRef<"full" | "small" | "collapsed">("full");
    const statusWidthsRef = useRef({ full: 0, small: 0 });

    const codeRef = useRef("");

    const handleCodeChange = (code: string) => {
        codeRef.current = code;
        onCodeChange?.(code);
    };

    useEffect(() => {
        setIsMounted(true);

        try {
            const saved = localStorage.getItem("splitscreen");
            if (saved === "top-bottom" || saved === "left-right") {
                setSplitscreen(saved);
            }

            const savedPosition = Number(localStorage.getItem("split-position"));
            if (savedPosition >= min_size) {
                setSplitPosition(savedPosition);
            }
        } catch {
            // localStorage unavailable/full
        }

        const checkScreenSize = () => {
            // this is for when you need the split screen option on smaller browser window size
            // had to note bruhhh
            setIsSideBySideSupported(window.innerHeight < 580
                ? window.innerWidth >= 380
                : window.innerWidth >= 820
            );
        };

        checkScreenSize();
        window.addEventListener("resize", checkScreenSize);

        return () => window.removeEventListener("resize", checkScreenSize);
    }, []);

    useEffect(() => {
        if (!isMounted) return;

        try {
            localStorage.setItem("splitscreen", splitscreen);
        } catch (error) {
            console.warn("Could not save splitscreen preference:", error);
        }
    }, [splitscreen, isMounted]);

    useEffect(() => {
        if (!isMounted) return;

        try {
            localStorage.setItem("split-position", String(splitPosition));
        } catch {
            // localStorage unavailable/full
        }
    }, [splitPosition, isMounted]);

    const activeSplitscreen = isMounted && isSideBySideSupported
        ? splitscreen
        : "top-bottom";
    
    const clampSplitPosition = (position: number, axisSize: number) => {
        const endLimit = axisSize - min_size;

        if (endLimit < min_size) {
            return axisSize / 2;
        }

        return Math.min(endLimit, Math.max(min_size, position));
    };

    const getSplitAxisMetrics = (orientation: string, bounds: DOMRect) => {
        const mainBody = mainBodyRef.current;
        if (!mainBody) return null;

        const styles = window.getComputedStyle(mainBody);
        const isLeftRight = orientation === "left-right";
        const startInset = parseFloat(isLeftRight ? styles.paddingLeft : styles.paddingTop);
        const endInset = parseFloat(isLeftRight ? styles.paddingRight : styles.paddingBottom);
        const axisSize = (isLeftRight ? bounds.width : bounds.height) - startInset - endInset;
        const axisStart = (isLeftRight ? bounds.left : bounds.top) + startInset;

        return { axisSize, axisStart };
    };

    useEffect(() => {
        if (!isMounted) return;

        const mainBody = mainBodyRef.current;
        const thisS = thisSRef.current;
        const statusBar = statusBarRef.current;
        const runControls = runControlsRef.current;
        const leftControls = leftControlsRef.current;
        const splitToggle = splitToggleRef.current;

        if (!mainBody || !thisS || !runControls || !leftControls) return;

        const updateLayout = () => {
            const axis = getSplitAxisMetrics(
                activeSplitscreen,
                mainBody.getBoundingClientRect()
            );

            if (axis) {
                setSplitPosition((currentPosition) =>
                    clampSplitPosition(currentPosition, axis.axisSize)
                );
            }

            const barWidth = statusBar?.getBoundingClientRect().width ?? 0;
            const isLeftRight = activeSplitscreen === "left-right";
            const density = statusDensityRef.current;
            if (density !== "collapsed") {
                statusWidthsRef.current[density] = barWidth;
            }

            const splitToggleWidth = splitToggle?.getBoundingClientRect().width ?? 0;
            const availableWidth = Math.max(
                0,
                runControls.getBoundingClientRect().width -
                    leftControls.getBoundingClientRect().width -
                    splitToggleWidth -
                    (splitToggle ? 16 : 8)
            );
            const fullWidth = statusWidthsRef.current.full;
            const smallWidth = statusWidthsRef.current.small;
            const nextDensity = fullWidth > 0 && availableWidth >= fullWidth
                ? "full"
                : smallWidth > 0 && availableWidth >= smallWidth
                    ? "small"
                    : density === "full" && smallWidth === 0
                        ? "small"
                        : "collapsed";

            statusDensityRef.current = nextDensity;
            const toSmall = nextDensity === "small";
            const toVerySmall = nextDensity === "collapsed";

            setIsSmallScreen(!isLeftRight && toSmall);
            setIsVerySmallScreen(!isLeftRight && toVerySmall);
            setIsSmallLeftSplitScreen(isLeftRight && toSmall);
            setVerySmallLeftSplitScreen(isLeftRight && toVerySmall);

        };

        updateLayout();

        const resizeObserver = new ResizeObserver(updateLayout);

        resizeObserver.observe(mainBody);
        resizeObserver.observe(thisS);
        resizeObserver.observe(runControls);
        resizeObserver.observe(leftControls);

        if (statusBar) {
            resizeObserver.observe(statusBar);
        }
        if (splitToggle) {
            resizeObserver.observe(splitToggle);
        }

        return () => resizeObserver.disconnect();
    }, [activeSplitscreen, isMounted]);


    const handleOnClick = () => {
        const nextSplitscreen = activeSplitscreen === "top-bottom" ? "left-right" : "top-bottom";
        const bounds = mainBodyRef.current?.getBoundingClientRect();

        if (bounds) {
            const currentAxis = getSplitAxisMetrics(activeSplitscreen, bounds);
            const nextAxis = getSplitAxisMetrics(nextSplitscreen, bounds);
            if (currentAxis && nextAxis) {
                const relativePosition = currentAxis.axisSize > 0
                    ? splitPosition / currentAxis.axisSize
                    : 0.5;

                setSplitPosition(clampSplitPosition(relativePosition * nextAxis.axisSize, nextAxis.axisSize));
            }
        }

        setSplitscreen(nextSplitscreen);
    };

    const handleSplitPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
        if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;

        const bounds = mainBodyRef.current?.getBoundingClientRect();
        if (!bounds) return;

        const axis = getSplitAxisMetrics(activeSplitscreen, bounds);
        if (!axis) return;

        const position = activeSplitscreen === "left-right"
            ? event.clientX - axis.axisStart
            : event.clientY - axis.axisStart;

        setSplitPosition(clampSplitPosition(position, axis.axisSize));
    };

    return (
        // <main className="flex w-full">
        //     <div className="main-body">
        //         <EditorScreen who="babalang"/>
        //         <RenderScreen />
        //     </div>
        // </main>
        <main style={{ width: "stretch" }}>
            <div
                ref={mainBodyRef}
                className={`main-body ${activeSplitscreen} is-o`}
                style={{ "--split-position": `${splitPosition}px` } as React.CSSProperties}
            >
                <div ref={thisSRef} className="flex flex-col gap-[8px] this-s">
                    <div ref={runControlsRef} className="run-controls">
                        <p ref={leftControlsRef} className="text-label">Execute</p>

                        <div className="flex gap-[8px]">
                            <div ref={statusBarRef} className="w-fit">
                                <StatusBar
                                    small={isSmallScreen || isSmallLeftSplitScreen}
                                    collapse={isVerySmallLeftSplitScreen || isVerySmallScreen}
                                />
                            </div>
                            
                            {isMounted && isSideBySideSupported && activeSplitscreen === "top-bottom" && (
                                <div ref={splitToggleRef} className="status-bar splitscreen">
                                    <button
                                        type="button"
                                        className="status status-btn"
                                        onClick={handleOnClick}
                                    >
                                        <span className="icon">
                                            splitscreen_right
                                        </span>
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                    <EditorScreen who="babalang" onCodeChange={handleCodeChange} />
                    
                    <BabalangInitializer getCode={() => codeRef.current} />
                </div>

                <div
                    className="split-handle-hitbox"
                    role="separator"
                    aria-orientation={activeSplitscreen === "left-right" ? "vertical" : "horizontal"}
                    aria-valuemin={min_size}
                    aria-valuenow={Math.round(splitPosition)}
                    onPointerDown={(event) => {
                        event.currentTarget.setPointerCapture(event.pointerId);
                    }}
                    onPointerMove={handleSplitPointerMove}
                >
                    <div className="split-handle" />
                </div>

                <div className="flex flex-col gap-[8px] h-full min-h-0 this-e">
                    <div className="run-controls">
                        <p className="text-label">Output</p>

                        {isMounted && isSideBySideSupported && activeSplitscreen === "left-right" && (
                            <div className="status-bar splitscreen">
                                <button
                                    type="button"
                                    className="status status-btn"
                                    onClick={handleOnClick}
                                >
                                    <span className="icon">
                                        splitscreen_bottom
                                    </span>
                                </button>
                            </div>
                        )}
                    </div>
                    <RenderScreen />
                </div>
            </div>
        </main>
    );
}
