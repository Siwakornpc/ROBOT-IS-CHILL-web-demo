import { useRef, useEffect, useState } from "react";

export function RenderScreen() {
    const outputRef = useRef<HTMLDivElement>(null);
    const [isOutputScreenClicked, setIsOutputScreenClicked] = useState(false);

    useEffect(() => {
        const outputElement = outputRef.current;
        if (!outputElement) return;

        const handleClick = (e: MouseEvent) => {
            setIsOutputScreenClicked(
                outputElement.contains(e.target as Node)
            );
        };

        const handleKeySelectAll = (e: KeyboardEvent) => {
            if (
                e.ctrlKey &&
                e.key.toLowerCase() === "a" &&
                isOutputScreenClicked
            ) {
                e.preventDefault();

                const selection = window.getSelection();
                const range = document.createRange();

                range.selectNodeContents(outputElement);

                selection?.removeAllRanges();
                selection?.addRange(range);
            }
        };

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
            <div id="babalang-terminal"><div id="babalang-output" /><div
                    id="stdin"
                    contentEditable="plaintext-only"
                    spellCheck={false}
                    autoCapitalize="off"
                    hidden
/></div>
        </div>
    );
}