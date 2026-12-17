
import { ReactNode, useEffect, useState, useRef, CSSProperties } from "react";
import { createPortal } from "react-dom";

interface WindowProps {
    width?: number | string;
    height?: number | string;

    minWidth?: number;
    minHeight?: number;
    maxWidth?: number;
    maxHeight?: number;

    resize?: boolean;
    draggable?: boolean;
    title?: string;
    closable?: boolean;

    icon?: string;

    open?: boolean;
    defaultOpen?: boolean;
    onOpen?: () => void;
    onClose?: () => void;

    children?: ReactNode;
}

function clamp (val: number, min: number, max: number) {
    return Math.min(max, Math.max(val, min));
}

export function Window({
    width = 600,
    height = 400,
    minWidth = 200,
    minHeight = 31,
    maxWidth,
    maxHeight,
    resize = true,
    draggable = true,
    title,
    closable = true,
    icon,
    open,
    defaultOpen = true,
    onOpen,
    onClose,
    children,
}: WindowProps) {
    const [isMounted, setIsMounted] = useState<boolean | null>(false);
    const [position, setPosition] = useState({ x: 100, y: 100 });
    const [size, setSize] = useState({
        width: typeof width === "number" ? width : 600,
        height: typeof height === "number" ? height : 400,
    });
    const windowRef = useRef<HTMLDivElement>(null);
    const wrapperRef = useRef<HTMLDivElement>(null);

    const [isWindowFocused, setIsWindowFocused] = useState<boolean | null>(false);
    const [internalOpen, setInternalOpen] = useState(defaultOpen);

    const isOpen = open ?? internalOpen;
    const wasOpenRef = useRef(false);

    const isMacOS =
    'userAgentData' in navigator && (navigator as any).userAgentData?.platform
        ? (navigator as any).userAgentData.platform === 'macOS'
        : /Macintosh|MacIntel|MacPPC|Mac68K/i.test(navigator.userAgent);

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
            initx: position.x,
            inity: position.y,
        };

        e.currentTarget.setPointerCapture(e.pointerId);
    }

    function handleHeaderPointerMove(e: React.PointerEvent<HTMLDivElement> ) {
        if (!dragRef.current.active) return;
        const drag = dragRef.current;

        setPosition({
            x: drag.initx + e.clientX - drag.sx,
            y: clamp(
                drag.inity + e.clientY - drag.sy,
                0,
                window.innerHeight - 20
            ),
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
            initx: position.x,
            inity: position.y,
            initw: rect.width,
            inith: rect.height,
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
        setPosition({ x: nx, y: ny });
    }

    function handleResizePointerUp() {
        resizeRef.current.active = false;
    }

    const wrapperStyle: CSSProperties = {
        position: "fixed",
        left: position.x,
        top: position.y,
        width: size.width,
        height: size.height,
    };

    const windowStyle: CSSProperties = {
        width: "100%",
        height: "100%",
        minWidth,
        minHeight,
        maxWidth,
        maxHeight,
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

    if (!isMounted) return null;

    return (<>
        {isMounted && createPortal(
            <div
                ref={wrapperRef}
                className={`window-wrapper ${isOpen ? "opened" : ""}`}
                style={wrapperStyle}
            >
                <div
                    ref={windowRef}
                    className={`window ${isWindowFocused ? "selected" : ""}`}
                    style={windowStyle}
                    onPointerDown={handleWindowPointerDown}
                >
                    <div
                        className="window-header"
                        onPointerDown={handleHeaderPointerDown}
                        onPointerMove={handleHeaderPointerMove}
                        onPointerUp={handleHeaderPointerUp}
                        onPointerCancel={handleHeaderPointerUp}
                    >
                        {!isMacOS
                            ? (<>
                                <div className="flex gap-[4px] items-center min-w-0">
                                    <span className="window-header-title">{title}</span>
                                </div>

                                <button
                                    className={`btn ibtn xxsmall wide plain ${!closable ? "disabled" : ""}`}
                                    disabled={!closable}
                                    onClick={handleClose}
                                >
                                    <i className="icon">close</i>
                                </button>
                            </>)
                            : (<>
                                <button
                                    className={`btn ibtn xxsmall wide plain ${!closable ? "disabled" : ""}`}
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
                            </>)
                        }
                    </div>

                    <div className="window-body">
                        {children}
                    </div>
                </div>

                {resize && directions.map((direction) => (
                    <div
                        key={direction}
                        className={`resize-handle resize-${direction}`}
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