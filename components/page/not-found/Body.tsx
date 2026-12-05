import MaterialShape from "@/components/md3/MaterialShape";

const materialShapeNames = [
    "4-leaf_clover",
    "4-sided_cookie",
    "6-sided_cookie",
    "7-sided_cookie",
    "8-leaf_clover",
    "9-sided_cookie",
    "12-sided_cookie",
    "arch",
    "arrow",
    "boom",
    "bun",
    "burst",
    "circle",
    "clamshell",
    "diamond",
    "fan",
    "flower",
    "gem",
    "ghost-ish",
    "heart",
    "oval",
    "pentagon",
    "pill",
    "pixel_circle",
    "pixel_triangle",
    "puffy",
    "puffy_diamond",
    "semicircle",
    "slanted",
    "soft_boom",
    "soft_burst",
    "square",
    "sunny",
    "triangle",
    "very_sunny",
];

export default function Body() {
    return (
        <div className="stack justify-center items-center">
            <MaterialShape
                shape={materialShapeNames[Math.floor(Math.random() * materialShapeNames.length)]}
                background="rgb(var(--md-color-on-primary))"
                size="min(32em, 100dvw, 100dvh)"
                role="img"
                className="relative -top-[28px]"
            />
            <main className="flex">
                <div className="main-body flex flex-col h-full justify-center items-center text-center">
                    <h1
                        className="font-bold text-[rgb(var(--md-color-primary))]]! font-bold text-[rgb(var(--md-color-primary))]"
                        style={{ fontSize: "min(10em, 30dvw)" }}
                    >404</h1>
                    <p>Sorry, we couldn't find the page you're looking for.</p>
                </div>
            </main>
        </div>
    );
}