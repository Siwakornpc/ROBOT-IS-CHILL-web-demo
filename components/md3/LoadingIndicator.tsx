"use client";

import { useEffect, useRef, useState } from "react";
import MaterialShape from "@/components/md3/MaterialShape";

interface LoadingIndicatorProps extends React.HTMLAttributes<HTMLDivElement> {
    shapes?: string[];
    size?: number | string;
    contained?: boolean;
    color?: React.CSSProperties["color"];
}

const defaultShapes = ["soft_burst", "9-sided_cookie", "pentagon", "pill", "sunny", "4-sided_cookie", "oval"];
const SHAPE_CHANGE_INTERVAL = 700;

export default function LoadingIndicator({
    shapes = defaultShapes,
    size = 48,
    contained = false,
    color,
    className,
    style,
    ...props
}: LoadingIndicatorProps) {
    const [shapeIndex, setShapeIndex] = useState(0);
    const shapeIndexRef = useRef(0);
    const shapeAnimationRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const element = shapeAnimationRef.current;
        if (!element) return;

        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            if (shapes.length < 2) return;

            const intervalId = window.setInterval(() => {
                setShapeIndex((currentIndex) => {
                    const nextIndex = (currentIndex + 1) % shapes.length;
                    shapeIndexRef.current = nextIndex;
                    return nextIndex;
                });
            }, SHAPE_CHANGE_INTERVAL);

            return () => window.clearInterval(intervalId);
        }

        const totalSteps = shapes.length > 1 ? shapes.length : 7;
        const duration = SHAPE_CHANGE_INTERVAL * totalSteps;
        const stepAngle = 720 / totalSteps;
        const keyframes = [];

        for (let i = 0; i < totalSteps; i++) {
            const startAngle = i * stepAngle;
            const endAngle = (i + 1) * stepAngle;

            if (i === 0) {
                keyframes.push({
                    rotate: `${startAngle}deg`,
                    scale: 1,
                    easing: "cubic-bezier(.42, 1.67, .21, .9)",
                    offset: i / totalSteps,
                });
            }
            keyframes.push({
                scale: .95,
                easing: "cubic-bezier(.42, 1.67, .21, .9)",
                offset: (i + .1) / totalSteps,
            });
            keyframes.push({
                scale: 1.05,
                offset: (i + .3) / totalSteps,
            });
            keyframes.push({
                scale: 1,
                offset: (i + .5) / totalSteps,
            });
            keyframes.push({
                rotate: `${endAngle}deg`,
                easing: i < totalSteps - 1 ? "cubic-bezier(.42, 1.67, .21, .9)" : "linear",
                offset: (i + 1) / totalSteps,
            });
        }

        const animation = element.animate(keyframes, {
            duration,
            iterations: Infinity,
        });

        const startingShapeIndex = shapes.length > 1
            ? shapeIndexRef.current % shapes.length
            : 0;
        animation.currentTime = startingShapeIndex * SHAPE_CHANGE_INTERVAL;
        let currentShapeIndex = startingShapeIndex;
        let frameId: number | null = null;
        const syncShapeToAnimation = () => {
            const currentTime = Number(animation.currentTime ?? 0);
            const nextShapeIndex = Math.floor(
                (currentTime % duration) / SHAPE_CHANGE_INTERVAL
            );
            if (nextShapeIndex !== currentShapeIndex) {
                currentShapeIndex = nextShapeIndex;
                shapeIndexRef.current = nextShapeIndex;
                setShapeIndex(nextShapeIndex);
            }
            frameId = requestAnimationFrame(syncShapeToAnimation);
        };
        if (shapes.length > 1) {
            frameId = requestAnimationFrame(syncShapeToAnimation);
        }

        return () => {
            if (frameId !== null) cancelAnimationFrame(frameId);
            animation.cancel();
        };
    }, [shapes.length]);

    const shape = shapes.length > 0
        ? shapes[shapeIndex % shapes.length]
        : defaultShapes[0];

    return (
        <div
            {...props}
            className={`loading-indicator${className ? ` ${className}` : ""}`}
            style={{
                width: size,
                height: size,
                background: contained ? "rgb(var(--md-color-primary-container))" : undefined,
                ...style,
            }}
        >
            <div className="loading-indicator-clip">
                <div>
                    <div ref={shapeAnimationRef}>
                        <MaterialShape
                            shape={shape}
                            size={typeof size === "number"
                                ? size * 38 / 48
                                : `calc(${size} * 38 / 48)`
                            }
                            background={color ?? (contained
                                ? "rgb(var(--md-color-on-primary-container))"
                                : "rgb(var(--md-color-primary))")}
                        />
                    </div>
                </div>
            </div>
        </div>
    );
}