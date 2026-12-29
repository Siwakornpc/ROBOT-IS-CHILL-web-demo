
export default function Body() {
    return (
        <main className="flex w-full">
            <svg className="absolute w-0 h-0">
                <defs>
                    <filter id="noise-displacement">
                        <feTurbulence
                            type="fractalNoise"
                            baseFrequency="0.3"
                            numOctaves="3"
                            seed="8"
                            result="noise"
                        />
                        <feDisplacementMap
                            in="SourceGraphic"
                            in2="noise"
                            scale="200"
                            xChannelSelector="R"
                            yChannelSelector="G"
                        />
                    </filter>

                    <linearGradient
                        id="noise-fade"
                        x1="0"
                        y1="0"
                        x2="1"
                        y2="1"
                    >
                        <stop offset="0%" stopColor="white" />
                        <stop offset="40%" stopColor="white" />
                        <stop offset="100%" stopColor="black" />
                    </linearGradient>

                    <mask id="noise-mask">
                        <rect
                            width="100%"
                            height="100%"
                            fill="url(#noise-fade)"
                        />
                    </mask>
                </defs>
            </svg>

            <div className="bg-linear-[135deg,rgb(var(--md-color-primary),25%)_0%,rgb(var(--md-color-primary),0%)_100%] w-full h-full fixed top-0 left-0">
            </div>

            <div
                className="absolute inset-0 pointer-events-none"
                style={{
                    opacity: 1,
                    filter: "url(#noise-displacement)",
                    backdropFilter: "blur(2px)",
                    background: "rgba(255,255,255,0.04)",
                    mask: "url(#noise-mask)",
                    WebkitMask: "linear-gradient(135deg, black 0%, black 40%, transparent 100%)"
                }}
            />

            <div className="main-body">
                <div className="bg-[rgb(var(--md-color-surface-container))] p-[1em] rounded-[1em] w-fit">
                    <h1 className="font-bold">Under construction</h1>
                </div>
            </div>
        </main>
    );
}
