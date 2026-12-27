"use client";

import { useRef, useCallback, useEffect, useState, CSSProperties } from "react";

type PrecisionFormat = `${"<" | ">" | ""}${number}${"d" | "f"}` | number | null | undefined;

function formatPrecision(value: number, precision: PrecisionFormat): string {
    if (precision == null) return value.toString();
    if (typeof precision === "number") return value.toPrecision(precision);

    const match = precision.match(/^([<>])?(\d+)([df])$/);
    if (!match) {
        const parsed = Number(precision);
        return isNaN(parsed) ? value.toString() : value.toPrecision(parsed);
    }

    const direction = match[1] as "<" | ">" | undefined;
    const count = parseInt(match[2], 10);
    const type = match[3];

    if (type === "d") {
        const fixed = value.toFixed(count);
        if (direction === "<") return Number(fixed).toString();
        return fixed;
    } 
    
    if (type === "f") {
        const precise = value.toPrecision(count);
        if (direction === "<") return Number(precise).toString();
        return precise;
    }

    return value.toString();
}

interface SliderProps {
    value: number;
    min?: number;
    max?: number;
    step?: number;
    size?: "xsmall" | "small" | "medium" | "large" | "xlarge";
    showTicks?: boolean;
    onChange: (value: number) => void;
    className?: string;
    style?: CSSProperties;
    thumbLabel?: string | number;
    precision?: PrecisionFormat;
    icon?: React.ReactNode;
    orientation?: "horizontal" | "vertical";
    onDragStateChange?: (isDragging: boolean) => void;
}

export default function Slider({
    value,
    min = 0,
    max = 100,
    step,
    size = "xsmall",
    showTicks = false,
    onChange,
    className = "",
    style,
    precision = "<2d",
    thumbLabel = formatPrecision(value, precision),
    icon,
    orientation = "horizontal",
    onDragStateChange,
}: SliderProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const handleRef = useRef<HTMLDivElement>(null);
    const thumbLabelRef = useRef<HTMLSpanElement>(null);
    const dragRef = useRef(false);
    const [containerLength, setContainerLength] = useState(0);
    const [isPressed, setIsPressed] = useState(false);
    const [hoveredValue, setHoveredValue] = useState<number | null>(null);

    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        const observer = new ResizeObserver(([entry]) => {
            const rect = entry.target.getBoundingClientRect();
            setContainerLength(orientation === "vertical" ? rect.height : rect.width);
        });
        observer.observe(container);

        return () => observer.disconnect();
    }, [orientation]);

    const clampedValue = Math.min(Math.max(value, min), max);
    const range = max - min;
    const ratio = range === 0 ? 0 : (clampedValue - min) / range;
    const sliderLength = Math.max(0, containerLength - 12);
    const position = sliderLength * ratio;
    const zeroPosition = range === 0 ? 0 : -sliderLength * min / range;
    const thumbGapOffset = isPressed ? 7 : 8;
    const hasZero = min < 0 && max > 0;
    const zeroAtStart = zeroPosition <= 0;
    const zeroAtEnd = zeroPosition >= sliderLength;

    useEffect(() => {
        const container = containerRef.current;
        const handle = handleRef.current;
        const label = thumbLabelRef.current;
        if (!container || !handle || !label) return;

        const keepLabelInBounds = () => {
            const containerRect = container.getBoundingClientRect();
            const handleRect = handle.getBoundingClientRect();
            const labelWidth = label.offsetWidth;
            const centeredLeft = handleRect.left + handleRect.width / 2
                - containerRect.left - labelWidth / 2;
            const minLeft = 4;
            const maxLeft = Math.max(minLeft, containerRect.width - labelWidth - 4);
            const shift = Math.min(maxLeft, Math.max(minLeft, centeredLeft)) - centeredLeft;

            const value = `${shift}px`;
            if (label.style.getPropertyValue("--slider-thumb-label-shift") !== value) {
                label.style.setProperty("--slider-thumb-label-shift", value);
            }
        };

        keepLabelInBounds();
        const observer = new ResizeObserver(keepLabelInBounds);
        observer.observe(label);

        return () => observer.disconnect();
    }, [containerLength, position, thumbLabel, hoveredValue, isPressed]);

    const leftTrackEnd = Math.max(-6, Math.min(zeroPosition - 2, position - thumbGapOffset));
    const leftFillStart = Math.max(-6, position - thumbGapOffset);
    const leftFillEnd = Math.max(
        -6,
        Math.min(zeroPosition + 2, position - thumbGapOffset)
    );
    const rightFillStart = Math.min(
        6 + sliderLength,
        Math.max(zeroPosition - 2, position + thumbGapOffset)
    );
    const rightFillEnd = Math.min(6 + sliderLength, position + thumbGapOffset);
    const rightTrackEnd = Math.min(
        6 + sliderLength,
        Math.max(zeroPosition + 2, position + thumbGapOffset)
    );

    const trackSegments = [
        ...(zeroAtStart
            ? []
            : [{
                key: "start",
                className: "slider-track slider-start-track secondary-container",
                start: 0,
                end: leftTrackEnd + 6,
            }]),
        {
            key: "start-fill",
            className: `slider-track ${zeroAtStart ? "slider-start-track" : "slider-mid-track"} primary`,
            start: zeroAtStart ? 0 : leftFillStart + 6,
            end: zeroAtStart
                ? Math.max(leftFillStart + 6, leftFillEnd + 6)
                : leftFillEnd + 6,
        },
        {
            key: "end-fill",
            className: `slider-track ${zeroAtEnd ? "slider-end-track" : "slider-mid-track"} primary`,
            start: zeroAtEnd
                ? Math.min(rightFillStart + 6, rightFillEnd + 6)
                : rightFillStart + 6,
            end: zeroAtEnd ? containerLength : rightFillEnd + 6,
        },
        ...(zeroAtEnd
            ? []
            : [{
                key: "end",
                className: "slider-track slider-end-track secondary-container",
                start: containerLength,
                end: rightTrackEnd + 6,
            }]),
    ];

    const trackSegmentStyle = (
        start: number,
        end: number
    ): CSSProperties & {
        "--slider-track-offset": string;
        "--slider-track-length": string;
    } => ({
        position: "absolute",
        insetInlineStart: start,
        insetBlockStart: "50%",
        transform: orientation === "vertical" ? "translateX(-50%)" : "translateY(-50%)",
        flex: "none",
        ...(orientation === "vertical"
            ? { height: Math.abs(end - start) }
            : { width: Math.abs(end - start) }),
        marginInlineStart: Math.min(0, end - start),
        "--slider-track-offset": `${Math.min(start, end) - 6}px`,
        "--slider-track-length": `${sliderLength}px`,
    });

    const getValueFromPosition = useCallback(
        (clientX: number, clientY: number) => {
            const container = containerRef.current;
            if (!container) return null;

            const rect = container.getBoundingClientRect();
            const isRtl = window.getComputedStyle(container).direction === "rtl";
            const length = orientation === "vertical" ? rect.height : rect.width;
            const pointerPosition = orientation === "vertical" ? clientY : clientX;
            const rectStart = orientation === "vertical" ? rect.top : rect.left;

            let rawRatio = length <= 12
                ? 0
                : (pointerPosition - rectStart - 6) / (length - 12);
            if (isRtl) rawRatio = 1 - rawRatio;

            rawRatio = Math.min(1, Math.max(0, rawRatio));
            let rawValue = min + rawRatio * (max - min);

            if (step && step > 0) {
                const steppedValue = Math.round((rawValue - min) / step) * step + min;
                rawValue = Math.min(max, Math.max(min, steppedValue));
            }
            return rawValue;
        },
        [min, max, step, orientation]
    );

    const updateValueFromPosition = useCallback(
        (clientX: number, clientY: number) => {
            const nextValue = getValueFromPosition(clientX, clientY);
            if (nextValue !== null) onChange(nextValue);
        },
        [getValueFromPosition, onChange]
    );

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        dragRef.current = true;
        setHoveredValue(null);
        setIsPressed(true);
        onDragStateChange?.(true);
        updateValueFromPosition(e.clientX, e.clientY);
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
        if (dragRef.current) {
            updateValueFromPosition(e.clientX, e.clientY);
            return;
        }

        if (e.pointerType === "touch" || !window.matchMedia("(hover: hover)").matches) return;
        const nextValue = getValueFromPosition(e.clientX, e.clientY);
        setHoveredValue((currentValue) => currentValue === nextValue ? currentValue : nextValue);
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
        dragRef.current = false;
        setHoveredValue(null);
        setIsPressed(false);
        onDragStateChange?.(false);
        if (e.currentTarget.hasPointerCapture(e.pointerId))
            e.currentTarget.releasePointerCapture(e.pointerId);
    };

    const handlePointerCancel = () => {
        const wasDragging = dragRef.current;
        dragRef.current = false;
        setHoveredValue(null);
        setIsPressed(false);
        if (wasDragging) onDragStateChange?.(false);
    };

    const ticks: number[] = [];
    if (showTicks && step && step > 0) {
        const count = Math.round((max - min) / step);
        for (let i = 0; i <= count; i++) {
            const val = Number((min + i * step).toFixed(10));
            if (val <= max) ticks.push(val);
        }
    }

    const isTickFilled = (tickVal: number) => {
        if (hasZero) {
            if (clampedValue >= 0)
                return tickVal >= 0 && tickVal <= clampedValue;
            else
                return tickVal >= clampedValue && tickVal <= 0;
        } else if (min >= 0) {
            return tickVal <= clampedValue;
        } else {
            return tickVal >= clampedValue;
        }
    };

    const startFillStart = trackSegments.find((segment) => segment.key === "start-fill")?.start ?? 0;
    const startFillEnd = trackSegments.find((segment) => segment.key === "start-fill")?.end ?? 0;
    const endFillStart = trackSegments.find((segment) => segment.key === "end-fill")?.start ?? 0;
    const endFillEnd = trackSegments.find((segment) => segment.key === "end-fill")?.end ?? 0;
    return (
        <div
            ref={containerRef}
            className={`slider-container ${size} ${orientation === "vertical" ? "vertical" : ""} ${isPressed ? "is-pressed" : ""} ${className}`}
            style={style as CSSProperties}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerLeave={() => setHoveredValue(null)}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerCancel}
            onLostPointerCapture={handlePointerCancel}
        >
            {trackSegments.map(({ key, className: segmentClassName, start, end }) => (
                <div
                    key={key}
                    className={segmentClassName}
                    style={trackSegmentStyle(start, end)}
                >{["medium", "large", "xlarge"].includes(size) && (
                    zeroAtStart
                        ? (Math.abs(startFillEnd - startFillStart) > (size === "medium" ? 34 : size === "large" ? 36 : 48) ? key === "start-fill" : key === "end")
                        : zeroAtEnd
                        ? (Math.abs(endFillEnd - endFillStart) > (size === "medium" ? 34 : size === "large" ? 36 : 48) ? key === "end-fill" : key === "start")
                        : key === "start-fill" || key === "end-fill"
                    )
                    ? typeof icon === "string"
                        ? <i className={`icon ${zeroAtEnd && "inset-e-0"}`}>{icon}</i>
                        : icon
                    : null}</div>
            ))}
            <div ref={handleRef} className="slider-handle primary" style={{ insetInlineStart: position + 6 }}>
                <span ref={thumbLabelRef} className="slider-thumb-label">
                    {thumbLabel}
                    {hoveredValue !== null && hoveredValue != thumbLabel &&
                        <>
                            <i className="icon">arrow_forward</i>
                            <span>{formatPrecision(hoveredValue, precision)}</span>
                        </>
                    }
                </span>
            </div>

            {showTicks && ticks.map((tickVal) => {
                const tickRatio = range === 0 ? 0 : (tickVal - min) / range;
                const tickPosition = sliderLength * tickRatio;
                if (
                    Math.abs(tickPosition - position) < 10 ||
                    Math.abs(tickPosition - zeroPosition) < 4
                ) return null;

                const filled = isTickFilled(tickVal);
                return (
                    <div
                        key={tickVal}
                        style={{
                            position: "absolute",
                            insetInlineStart: `calc(${tickRatio} * (100% - 12px))`,
                            zIndex: 2,
                            pointerEvents: "none",
                        }}
                    ><div className={`slider-tick ${filled ? "slider-tick-filled" : ""}`} />
                    </div>
                );
            })}
        </div>
    );
}