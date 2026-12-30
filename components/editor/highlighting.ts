import type { WindowWithEditor } from "./types";
import { macroHighlighter, updateHighlightState as updateMacroHighlightState } from "@/components/highlight/macro-highlight.js";
import { combinedHighlighter } from "@/components/highlight/combined-highlight.js";
import { babalangHighlighter } from "@/components/highlight/babalang-highlight.js";

export type EditorKind = "render" | "macrosia" | "babalang";

export function highlight(who: string, text: string) {
    switch (who as EditorKind) {
        case "render":
            return combinedHighlighter(text);
        case "macrosia":
            return macroHighlighter(text);
        case "babalang":
            return babalangHighlighter(text);
    }
}

export function updateCaretMatch(who: string, editorArea: HTMLElement, start: number, end: number) {
    updateMacroHighlightState(editorArea, start, end);
}
