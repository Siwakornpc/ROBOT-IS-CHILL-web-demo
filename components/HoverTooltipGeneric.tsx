
"use client";

import React, { useLayoutEffect, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

interface HoverTooltipGenericProps {
    children: React.ReactNode;
    content: React.ReactNode;
    delay?: number;
    className?: string;
}

export function HoverTooltipGeneric({
    children,
    content,
    delay = 600,
    className = "",
}: HoverTooltipGenericProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [position, setPosition] = useState({ left: 0, top: 0, visibility: "hidden" as "hidden" | "visible" });
    const anchorRef = useRef<HTMLSpanElement>(null);
    const tooltipRef = useRef<HTMLDivElement>(null);
    const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const cancelTimeout = () => {
        if (timeoutRef.current) {
            clearTimeout(timeoutRef.current);
            timeoutRef.current = null;
        }
    };

    const handleMouseEnter = () => {
        cancelTimeout();

        timeoutRef.current = setTimeout(() => {
            setIsOpen(true);
            timeoutRef.current = null;
        }, delay);
    };

    const handleMouseLeave = () => {
        cancelTimeout();
        timeoutRef.current = setTimeout(() => {
            setIsOpen(false);
            timeoutRef.current = null;
        }, 100);
    };

    useEffect(() => {
        return cancelTimeout;
    }, []);

    useLayoutEffect(() => {
        if (!isOpen) return;

        const updatePosition = () => {
            const anchor = anchorRef.current;
            const tooltip = tooltipRef.current;
            if (!anchor || !tooltip) return;

            const anchorRect = anchor.getBoundingClientRect();
            const tooltipRect = tooltip.getBoundingClientRect();
            const margin = 8;
            const gap = 0;

            let left = anchorRect.left + (anchorRect.width - tooltipRect.width) / 2;
            left = Math.max(margin, Math.min(left, window.innerWidth - tooltipRect.width - margin));

            const roomBelow = window.innerHeight - anchorRect.bottom - gap - margin;
            const roomAbove = anchorRect.top - gap - margin;
            const placeBelow = roomAbove >= tooltipRect.height || roomAbove >= roomBelow;

            let top = placeBelow
                ? anchorRect.top - gap - tooltipRect.height
                : anchorRect.bottom + gap;

            top = Math.max(margin, Math.min(top, window.innerHeight - tooltipRect.height - margin));
            setPosition({ left: Math.round(left), top: Math.round(top), visibility: "visible" });
        };

        updatePosition();
        window.addEventListener("resize", updatePosition);
        window.addEventListener("scroll", updatePosition, true);

        return () => {
            window.removeEventListener("resize", updatePosition);
            window.removeEventListener("scroll", updatePosition, true);
        };
    }, [isOpen]);

    return (
        <span
            ref={anchorRef}
            className="relative inline-block"
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
        >
            {children}

            {isOpen && createPortal(
                <div
                    ref={tooltipRef}
                    className="fixed z-[var(--max-priority-z-index)]"
                    style={position}
                    onMouseEnter={cancelTimeout}
                    onMouseLeave={handleMouseLeave}
                >
                    <div
                        className={`hover-tooltip-generic m-[4px] ${className}`}
                    >
                        {content}
                    </div>
                </div>
                ,
                document.body
            )}
        </span>
    );
}
