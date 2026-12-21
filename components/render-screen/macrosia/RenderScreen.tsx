import applyOverflowFade from "@/components/OverflowFade";
import { useRef, useEffect, useState } from "react";

export function RenderScreen() {
    const outputRef = useRef<HTMLDivElement>(null);
    const [isOutputScreenClicked, setIsOutputScreenClicked] = useState(false);
    
    useEffect(() => {
        const output_element = outputRef.current;
        if (!output_element) return;

        const handleClick = (e: MouseEvent) => {
            if (output_element.contains(e.target as Node)) {
                setIsOutputScreenClicked(true);
            } else {
                setIsOutputScreenClicked(false);
            }
        };

        const handleKeySelectAll = (e: KeyboardEvent) => {
            if (e.ctrlKey && e.key.toLowerCase() === "a" && isOutputScreenClicked) {
                e.preventDefault();

                const selection = window.getSelection();
                const range = document.createRange();

                range.selectNodeContents(output_element);

                selection?.removeAllRanges();
                selection?.addRange(range);
            }
        }

        document.addEventListener("click", handleClick);
        document.addEventListener("keydown", handleKeySelectAll);

        return () => {
            document.removeEventListener("click", handleClick);
            document.removeEventListener("keydown", handleKeySelectAll);
        };
    }, [isOutputScreenClicked]);

    return (
        <div
            className="output-screen ascroll-y select-text"
            ref={outputRef}
        >
            <div id="macrosia-output" />
        </div>
    );
}
