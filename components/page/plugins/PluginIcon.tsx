"use client";

import { useEffect, useState } from "react";

type PluginIconProps = {
    src: string;
    alt: string;
    className?: string;
};

function isSvgSource(source: string) {
    return /<svg\b/i.test(source) && /\bcurrentColor\b/i.test(source);
}

function isLikelySvgUrl(src: string) {
    return (
        /^data:image\/svg\+xml/i.test(src) ||
        /^blob:/i.test(src) ||
        /\.svg(?:[?#]|$)/i.test(src)
    );
}

function isKnownRasterUrl(src: string) {
    return (
        /^data:image\/(?:png|jpe?g|gif|webp|avif|x-icon)/i.test(src) ||
        /\.(?:png|jpe?g|gif|webp|avif|ico)(?:[?#]|$)/i.test(src)
    );
}

export default function PluginIcon({ src, alt, className }: PluginIconProps) {
    const [mask, setMask] = useState<{ src: string; url: string } | null>(null);

    useEffect(() => {
        let cancelled = false;

        async function loadSvgMask() {
            if (!src || isKnownRasterUrl(src)) return;

            try {
                const response = await fetch(src);
                if (!response.ok) {
                    throw new Error(`Could not load plugin icon (${response.status})`);
                }

                const contentType = response.headers.get("content-type") ?? "";
                if (!isLikelySvgUrl(src) && !contentType.includes("image/svg+xml")) {
                    return;
                }

                const source = await response.text();
                if (cancelled || source.length > 131072 || !isSvgSource(source)) return;

                setMask({
                    src,
                    url: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}`,
                });
            } catch (error) {
                if (!cancelled) console.warn("Could not inspect plugin icon SVG:", error);
            }
        }

        void loadSvgMask();

        return () => {
            cancelled = true;
        };
    }, [src]);

    if (mask?.src === src) {
        return (
            <span
                role="img"
                aria-label={alt}
                className={`${className ?? ""} block`}
                style={{
                    backgroundColor: "currentColor",
                    maskImage: `url("${mask.url}")`,
                    WebkitMaskImage: `url("${mask.url}")`,
                    maskMode: "alpha",
                    maskRepeat: "no-repeat",
                    WebkitMaskRepeat: "no-repeat",
                    maskPosition: "center",
                    WebkitMaskPosition: "center",
                    maskSize: "contain",
                    WebkitMaskSize: "contain",
                }}
            />
        );
    }

    return <img className={className} src={src} alt={alt} />;
}
