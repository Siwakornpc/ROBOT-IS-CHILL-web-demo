"use client";

import { ReactNode, useEffect, useLayoutEffect, useState, useRef, CSSProperties } from "react";
import { createPortal } from "react-dom";

interface WindowProps {
    width?: number | string;
    height?: number | string;
    minWidth?: number;
    maxWidth?: number;
    minHeight?: number;
    maxHeight?: number;
    position?: {
        x?: number;
        y?: number;
        top?: number;
        left?: number;
        bottom?: number;
        right?: number;
    }
    resize?: boolean;
    draggable?: boolean;
    icon?: string;
    title?: string;
    closable?: boolean;
    open?: boolean;
    defaultOpen?: boolean;
    onOpen?: () => void;
    onClose?: () => void;
    children?: ReactNode;
}

function clamp (val: number, min: number, max: number) {
    return Math.min(max, Math.max(val, min));
}

function snap(v: number) {
    const dpr = typeof window !== "undefined"
        ? window.devicePixelRatio || 1
        : 1;

    return Math.round(v * dpr) / dpr;
}

export function Window({
    width = 600,
    height = 400,
    minWidth = 200,
    maxWidth,
    minHeight = 0,
    maxHeight,
    position: initialPosition = {},
    resize = true,
    draggable = true,
    icon,
    title,
    closable = true,
    open,
    defaultOpen = true,
    onOpen,
    onClose,
    children,
}: WindowProps) {
    const [isMounted, setIsMounted] = useState<boolean | null>(false);
    const [this_position, setThis_Position] = useState({ x: 100, y: 100 });
    const [size, setSize] = useState({
        width: typeof width === "number" ? width : 600,
        height: typeof height === "number" ? height : 400,
    });
    const windowRef = useRef<HTMLDivElement>(null);
    const wrapperRef = useRef<HTMLDivElement>(null);

    const headerRef = useRef<HTMLDivElement>(null);
    const [headerHeight, setHeaderHeight] = useState(0);

    const [isWindowFocused, setIsWindowFocused] = useState<boolean | null>(false);
    const [internalOpen, setInternalOpen] = useState(defaultOpen);

    const [showChildren, setShowChildren] = useState(open ?? defaultOpen);
    const [isMacOS, setIsMacOS] = useState(false);
    const [isMobile, setIsMobile] = useState(false);

    useEffect(() => {
        const ua = navigator.userAgent;

        const platform =
            (navigator as any).userAgentData?.platform ??
            navigator.platform;

        setIsMacOS(
            platform === "macOS" ||
            /Macintosh|MacIntel|MacPPC|Mac68K/i.test(ua)
        );

        setIsMobile(
            /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua)
        );
    }, []);

    const isOpen = open ?? internalOpen;
    const wasOpenRef = useRef(false);

    useLayoutEffect(() => {
        const el = headerRef.current;
        if (!el) return;

        const update = () => setHeaderHeight(el.offsetHeight);
        update();

        const ro = new ResizeObserver(update);
        ro.observe(el);

        return () => ro.disconnect();
    }, [isMounted]);

    const handleTransitionEnd = (
        e: React.TransitionEvent<HTMLDivElement>
    ) => {
        if (e.target !== e.currentTarget) return;

        if (e.propertyName === "transform" && isOpen) {
            setShowChildren(true);
        }

        if (e.propertyName === "transform" && !isOpen) {
            setShowChildren(false);
        }
    };

    const padding = 2;
    const pad = padding * 2;

    const dragRef = useRef({
        active: false,
        sx: 0,
        sy: 0,
        initx: 0,
        inity: 0,
    });

    const resizeRef = useRef({
        active: false,
        direction: "",
        sx: 0,
        sy: 0,
        initx: 0,
        inity: 0,
        initw: 0,
        inith: 0,
    });

    const directions = [
        "n", "s", "e", "w",
        "ne", "nw", "se", "sw",
    ];

    const placedRef = useRef(false);

    useLayoutEffect(() => {
        if (placedRef.current || !headerHeight) return;
        placedRef.current = true;

        const totalW = size.width + pad;
        const totalH = size.height + headerHeight + pad;
        const p = initialPosition;

        const x =
            p.x ??
            p.left ??
            (p.right !== undefined ? window.innerWidth - totalW - p.right : 100);

        const y =
            p.y ??
            p.top ??
            (p.bottom !== undefined ? window.innerHeight - totalH - p.bottom : 100);

        setThis_Position({
            x: snap(x),
            y: snap(y),
        });
    }, [headerHeight, size.width, size.height, initialPosition]);

    useEffect(() => setIsMounted(true), []);

    function handleWindowPointerDown() {
        setIsWindowFocused(true);

        // Bring window to front here ...
    }

    useEffect(() => {
        function handleOutsidePointerDown(e: PointerEvent) {
            if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
                setIsWindowFocused(false);
            }
        }

        document.addEventListener("pointerdown", handleOutsidePointerDown);

        return () => {
            document.removeEventListener("pointerdown", handleOutsidePointerDown);
        };
    }, []);

    function handleHeaderPointerDown(e: React.PointerEvent<HTMLDivElement>) {
        if (!draggable || e.button !== 0) return;
        if ((e.target as HTMLElement).closest("button")) return; // add this

        dragRef.current = {
            active: true,
            sx: e.clientX,
            sy: e.clientY,
            initx: this_position.x,
            inity: this_position.y,
        };

        e.currentTarget.setPointerCapture(e.pointerId);
    }

    function handleHeaderPointerMove(e: React.PointerEvent<HTMLDivElement> ) {
        if (!dragRef.current.active) return;
        const drag = dragRef.current;
        setThis_Position({
            x: snap(drag.initx + e.clientX - drag.sx),
            y: snap(clamp(drag.inity + e.clientY - drag.sy, 0, window.innerHeight - 20)),
        });
    }

    function handleHeaderPointerUp() {
        dragRef.current.active = false;
    }

    function handleResizePointerDown(
        e: React.PointerEvent<HTMLDivElement>,
        direction: string
    ) {
        if (!resize || e.button !== 0 || !windowRef.current) return;

        setIsWindowFocused(true);

        const rect = windowRef.current.getBoundingClientRect();

        resizeRef.current = {
            active: true,
            direction,
            sx: e.clientX,
            sy: e.clientY,
            initx: this_position.x,
            inity: this_position.y,
            initw: size.width,
            inith: size.height,
        };

        e.currentTarget.setPointerCapture(e.pointerId);
    }

    function handleResizePointerMove(e: React.PointerEvent<HTMLDivElement>) {
        const r = resizeRef.current;
        if (!r.active) return;

        const dx = e.clientX - r.sx;
        const dy = e.clientY - r.sy;

        let nw = r.initw;
        let nh = r.inith;
        let nx = r.initx;
        let ny = r.inity;

        setSize({
            width: snap(nw),
            height: snap(nh),
        });
        setThis_Position({
            x: snap(nx),
            y: snap(ny),
        });

        if (r.direction.includes("e")) nw += dx;
        if (r.direction.includes("w")) nw -= dx;

        if (r.direction.includes("s")) nh += dy;
        if (r.direction.includes("n")) nh -= dy;

        nw = clamp(nw, minWidth, maxWidth ?? Infinity);
        nh = clamp(nh, minHeight, maxHeight ?? Infinity);

        if (r.direction.includes("w")) {
            nx = r.initx + r.initw - nw;
        }

        if (r.direction.includes("n")) {
            ny = r.inity + r.inith - nh;
        }

        setSize({ width: nw, height: nh });
        setThis_Position({ x: nx, y: ny });
    }

    function handleResizePointerUp() {
        resizeRef.current.active = false;
    }

    const wrapperStyle: CSSProperties = {
        position: "fixed",
        left: this_position.x,
        top: this_position.y,
        width: size.width + pad,
        height: size.height + headerHeight + pad,
    };

    const windowStyle: CSSProperties = {
        width: "100%",
        height: "100%",
        minWidth: minWidth + pad,
        maxWidth: maxWidth !== undefined ? maxWidth + pad : undefined,
        minHeight: minHeight + headerHeight + pad,
        maxHeight: maxHeight !== undefined ? maxHeight + headerHeight + pad : undefined,
    };

    useEffect(() => {
        if (!isMounted) return;

        if (isOpen && !wasOpenRef.current) onOpen?.();
        wasOpenRef.current = isOpen;
    }, [isMounted, isOpen]);

    function handleClose() {
        if (open === undefined) {
            setInternalOpen(false);
        }

        onClose?.();
    }

    useEffect(() => {
        const mq = window.matchMedia(
            `(resolution: ${window.devicePixelRatio}dppx)`
        );

        const onChange = () => {
            setThis_Position(p => ({
                x: snap(p.x),
                y: snap(p.y),
            }));

            setSize(s => ({
                width: snap(s.width),
                height: snap(s.height),
            }));
        };

        mq.addEventListener("change", onChange);

        return () => mq.removeEventListener("change", onChange);
    }, []);

    if (!isMounted) return null;

    /*
        gng it's here
    */

    return (<>
        {isMounted && createPortal(
            <div
                ref={wrapperRef}
                className={`window-wrapper ${isOpen ? "opened" : ""}`}
                style={wrapperStyle}
                onTransitionEnd={handleTransitionEnd}
            >
                {
                    // Insides
                }
                <div
                    ref={windowRef}
                    className={`window ${isWindowFocused ? "selected" : ""}`}
                    style={windowStyle}
                    onPointerDown={handleWindowPointerDown}
                >
                    {
                        // Header
                    }
                    <div
                        ref={headerRef}
                        className="window-header"
                        onPointerDown={handleHeaderPointerDown}
                        onPointerMove={handleHeaderPointerMove}
                        onPointerUp={handleHeaderPointerUp}
                        onPointerCancel={handleHeaderPointerUp}
                    >
                        {!isMacOS
                            ? <>
                                <div className="flex gap-[4px] items-center min-w-0 px-[8px]">
                                    {icon && <i className="icon">{icon}</i>}
                                    <span className="window-header-title">{title}</span>
                                </div>

                                <button
                                    className={`btn ibtn xsmall wide square plain ${!closable ? "disabled" : ""}`}
                                    disabled={!closable}
                                    onClick={handleClose}
                                >
                                    <i className="icon">close</i>
                                </button>
                            </>
                            : <>
                                <button
                                    className={`btn ibtn xsmall wide square plain ${!closable ? "disabled" : ""}`}
                                    disabled={!closable}
                                    onClick={handleClose}
                                >
                                    <i className="icon">close</i>
                                </button>

                                <div className="flex gap-[4px] justify-center items-center min-w-0 w-full">
                                    {icon && (
                                        <img
                                            className="aspect-square"
                                            src={icon}
                                            alt=""
                                        />
                                    )}

                                    <span className="window-header-title">{title}</span>
                                </div>

                                <div className="aspect-square h-full"/>
                            </>
                        }
                    </div>

                    {
                        // Body Content
                    }
                    <div className="window-body">
                        {showChildren && children}
                    </div>
                </div>

                {resize && directions.map((direction) => (
                    <div
                        key={direction}
                        className={`resize-handle resize-${direction} ${isMobile ? "mobile" : ""}`}
                        onPointerDown={(e) => {
                            handleResizePointerDown(e, direction);
                        }}
                        onPointerMove={handleResizePointerMove}
                        onPointerUp={handleResizePointerUp}
                        onPointerCancel={handleResizePointerUp}
                    />
                ))}
            </div>, document.body
        )}
    </>);
}