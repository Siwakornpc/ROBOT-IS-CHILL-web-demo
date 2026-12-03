
"use client";

import Link from "next/link";
import { useMenu } from "./md3/MenuContext";
import { useEffect, useRef, useState } from "react";
import { buildSearchUrlHash, readSearchUrlState } from "@/components/url_state/searchUrlState";

function navigateWithCode(
    event: React.MouseEvent<HTMLAnchorElement>,
    path: string
) {
    if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
    ) {return}

    event.preventDefault();

    const target = new URL(path, window.location.href);
    const state = readSearchUrlState();
    target.hash = buildSearchUrlHash({ ...state, details: null }, target.pathname, false);

    window.location.href = target.toString();
}

export function Header() {
    const { toggleMenu, toggleRightMenu } = useMenu();
    const titleRef = useRef<HTMLDivElement>(null);
    const gtnRef = useRef<HTMLDivElement>(null);

    const [isFirstNameShortened, setIsFirstNameShortened] = useState(false);
    const [isSecondNameShortened, setIsSecondNameShortened] = useState(false);

    useEffect(() => {
        const title_element = titleRef.current;
        const gtn_element = gtnRef.current;

        if (!title_element || !gtn_element) return;

        const about_element = gtn_element.parentElement
            ?.parentElement
            ?.querySelector(".header-link");

        if (!about_element) return;

        const measureWidth = (first: string, second: string) => {
            const clone = title_element.cloneNode(true) as HTMLDivElement;
            const n1 = clone.querySelector("#name-1");
            const n2 = clone.querySelector("#name-2");

            const padding_side = 20;

            if (!n1 || !n2) return 0;

            n1.textContent = first;
            n2.textContent = second;

            Object.assign(clone.style, {
                position: "absolute",
                width: "max-content",
                whiteSpace: "nowrap",
                visibility: "hidden",
                pointerEvents: "none"
            });

            title_element.parentElement?.appendChild(clone);

            const width = clone.getBoundingClientRect().width;
            clone.remove();

            return width + padding_side;
        };

        const handleResize = () => {
            const available = about_element.getBoundingClientRect().left
                - title_element.getBoundingClientRect().left;

            const fullWidth = measureWidth("ROBOT IS CHILL", "web demo");
            const firstShortWidth = measureWidth("RIC", "web demo");
            const bothShortWidth = measureWidth("RIC", "wd");

            const shortenFirst = fullWidth >= available;
            const shortenSecond = firstShortWidth >= available;

            setIsFirstNameShortened(shortenFirst);
            setIsSecondNameShortened(shortenSecond);
        };

        const observer = new ResizeObserver(handleResize);

        observer.observe(gtn_element);
        observer.observe(about_element);

        handleResize();

        return () => observer.disconnect();
    }, []);


    return (
        <div className="header w-full">
            <div ref={gtnRef} className="group-title-name w-full">
                <div className="flex gap-[8px] items-center">
                    <button className="header-btn left" onClick={toggleMenu} aria-label="Open left menu">
                        <span className="icon">menu</span>
                    </button>

                    <Link href="/" className="title-name">
                        <div ref={titleRef}>
                            <span id="name-1">
                                {isFirstNameShortened ? "RIC" : "ROBOT IS CHILL"}
                            </span>&nbsp;<span id="name-2">
                                {isSecondNameShortened ? "wd" : "web demo"}
                            </span>
                        </div>
                    </Link>
                </div>

                <div className="spacer" />
            </div>

            <Link
                href="../about"
                className="header-link"
                aria-label="About"
                onClick={(e) => navigateWithCode(e, "/about")}
            >
                <i className="icon">info</i>
                <span className="header-link-label">About</span>
            </Link>
            <Link
                href="../docs"
                className="header-link"
                aria-label="Docs"
                onClick={(e) => navigateWithCode(e, "/docs")}
            >
                <i className="icon">description</i>
                <span className="header-link-label">Docs</span>
            </Link>
        </div>
    );
}
