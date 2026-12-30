import { useEffect, type RefObject, useRef, useState } from "react";
import { EditorKind } from "./highlighting";
import type { EditorApi, EditorState, WindowWithEditor } from "./types";
import { ensureEditorReady, resolveEditorReady } from "./editorReady";
import { createHistoryManager } from "./historyManager";
import { createRenderer, scrollCaretIntoView, shouldScrollSelectionToCaret } from "./renderer";
import { createBeforeInputHandler } from "./beforeInputHandler";
import { normalizeNewlines } from "./lineUtils";
import {
    createKeydownHandler,
    createSelectionChangeHandler,
    createEditorClickHandler
} from "./handlers";
import { getCaret } from "./caretUtils";
import { loadVariants, allv } from "./getVariantName";
import { getAutocompleteContext } from "./autocompleteUtils";
import stdlib_macros from "../page/search/stdlib_macros";
import { loadFlags, flags } from "@/components/highlight/render-highlight";
import { getStoredVariables } from "@/components/highlight/macro-highlight.js";
import { EDITOR_TAB_SIZE_CHANGE_EVENT } from "./editorSettings";
import {
    buildMacroDefinitionUrl,
    getMacroDefinitionNameFromElement,
    buildVariableDefinitionUrl,
    getVariableDefinitionNameFromElement,
} from "./macroDefinition";
import { syncGutterScroll } from "./domUpdaters";

import JSONbig from "json-bigint";

type EditorRefs = {
    who: EditorKind;
    editorAreaRef: RefObject<HTMLDivElement | null>;
    gutterElRef: RefObject<HTMLDivElement | null>;
    gutterWrapRef: RefObject<HTMLDivElement | null>;
    scrollElRef: RefObject<HTMLDivElement | null>;
    defaultCode?: string;
    onCodeChange?: (code: string) => void;
    onAutocompleteChange?: (state: AutocompleteState) => void;
    onInsertSuggestionRef?: React.RefObject<((startIndex: number, text: string, focusEditor: boolean) => void) | null>;
    onHoverChange?: (state: HoverState) => void;
    onHoverControlsRef?: React.RefObject<HoverControls | null>;
};

export type HoverState =
    | { isOpen: false }
    | {
        isOpen: true;
        name: string;
        description: string;
        value?: string;
        creator: string | null;
        builtin: boolean;
        anchor: { top: number; bottom: number; left: number };
    };

/* Lets the tooltip component keep itself open while the mouse is over it. */
export type HoverControls = {
    hold: () => void;
    release: () => void;
};

type MacroInfo = { label: string; builtin?: boolean; creator: string; description?: string; value?: string  };

const HOVER_SHOW_DELAY = 300;
const HOVER_HIDE_DELAY = 300;
const HOVER_HIGHLIGHT_CLASS = "macro-name-hovered";

export type AutocompleteState = {
    isOpen: boolean;
    query: string;
    suggestions: Array<{ label: string; type: "macro" | "variant" | "flag" | "var"; builtin?: boolean; detail?: string | null }>;
    position: { top: number; left: number };
    startIndex: number;
    type: "macro" | "variant" | "flag" | "var";
    triggerChar?: string;
};

export function useEditorEngine({
    who,
    editorAreaRef,
    gutterElRef,
    gutterWrapRef,
    scrollElRef,
    defaultCode,
    onCodeChange,
    onAutocompleteChange,
    onInsertSuggestionRef,
    onHoverChange,
    onHoverControlsRef,
}: EditorRefs) {
    const isLetterTypingRef = useRef(false);
    const isACLetterTypingRef = useRef(false);
    const isAutocompleteOpenRef = useRef(false);
    const autocompleteTypeRef = useRef<AutocompleteState["type"]>("macro");
    const defaultCodeRef = useRef(defaultCode);

    useEffect(() => {
        const editorArea = editorAreaRef.current;
        const gutterEl = gutterElRef.current;
        const gutterWrap = gutterWrapRef.current;
        const scrollEl = scrollElRef.current;

        if (!editorArea || !gutterEl || !gutterWrap || !scrollEl) return;

        ensureEditorReady();

        const autocompleteEnabled = who !== "babalang";

        const state: EditorState = {
            value: "",
            history: [],
            historyIndex: -1,
            renderGen: 0,
        };

        const render = createRenderer({
            who,
            editorArea,
            gutterEl,
            gutterWrap,
            scrollEl,
            state,
        });

        const { saveState, undo, redo } = createHistoryManager(state, render, onCodeChange);

        const handleBeforeInput = createBeforeInputHandler({
            editorArea,
            state,
            saveState,
            render,
            undo,
            redo,
            onCodeChange,
        });
        const handleKeydown = createKeydownHandler({
            editorArea,
            state,
            saveState,
            render,
            undo,
            redo,
            onCodeChange
        });
        const handleClick = createEditorClickHandler(editorArea);

        const handleSelectionChange = createSelectionChangeHandler({ who, editorArea, gutterEl, state });

        const handleWhitespaceSelectionChange = () => {
            const selection = window.getSelection();
            const hasEditorTextSelection = Boolean(
                selection &&
                !selection.isCollapsed &&
                selection.anchorNode &&
                selection.focusNode &&
                editorArea.contains(selection.anchorNode) &&
                editorArea.contains(selection.focusNode)
            );
            editorArea.classList.toggle("has-text-selection", hasEditorTextSelection);

            const range = hasEditorTextSelection ? selection?.getRangeAt(0) : undefined;
            editorArea.querySelectorAll(".editor-whitespace-space, .editor-whitespace-tab").forEach((marker) => {
                marker.classList.toggle("is-selected", Boolean(range?.intersectsNode(marker)));
            });

            const lines = Array.from(editorArea.children);
            lines.forEach((line) => line.classList.remove("selected-line-break"));
            if (!range) return;

            const startLine = range.startContainer instanceof Element
                ? range.startContainer.closest(".editor-line")
                : range.startContainer.parentElement?.closest(".editor-line");
            const endLine = range.endContainer instanceof Element
                ? range.endContainer.closest(".editor-line")
                : range.endContainer.parentElement?.closest(".editor-line");
            const startIndex = lines.indexOf(startLine as Element);
            const endIndex = lines.indexOf(endLine as Element);

            if (startIndex >= 0 && endIndex > startIndex) {
                for (let index = startIndex; index < endIndex; index++) {
                    lines[index].classList.add("selected-line-break");
                }
            }
        };

        let isMacroReferenceActive = false;
        let isVariableReferenceActive = false;

        const updateMacroReferenceState = (active: boolean) => {
            isMacroReferenceActive = active;
            editorArea.querySelectorAll(".macro-name").forEach((el) => {
                el.classList.toggle("macro-ref", active);
            });
        };

        const updateVariableReferenceState = (active: boolean) => {
            isVariableReferenceActive = active;
            editorArea.querySelectorAll(".macro-variable").forEach((el) => {
                el.classList.toggle("variable-ref", active);
            });
        };

        const handleMacroReferenceKeydown = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && !(e.altKey || e.shiftKey))
                updateMacroReferenceState(true);
        };

        const handleMacroReferenceKeyup = (e: KeyboardEvent) => {
            if (e.key === "Control" || e.key === "Meta")
                updateMacroReferenceState(false);
        };

        const handleVariableReferenceKeydown = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && !(e.altKey || e.shiftKey))
                updateVariableReferenceState(true);
        };

        const handleVariableReferenceKeyup = (e: KeyboardEvent) => {
            if (e.key === "Control" || e.key === "Meta")
                updateVariableReferenceState(false);
        };

        const handleMacroReferenceBlur = () => {
            updateMacroReferenceState(false);
            updateVariableReferenceState(false);
        };

        const handleMacroReferencePageshowPersisted = (e: PageTransitionEvent) => {
            if (e.persisted) {
                updateMacroReferenceState(false);
                updateVariableReferenceState(false);
            }
        }

        const handleMacroHover = (e: MouseEvent) => {
            if (!isMacroReferenceActive) return;

            const macroName = getMacroDefinitionNameFromElement(e.target);
            if (!macroName) return;

            const textTarget = e.target instanceof Node
                ? e.target.nodeType === Node.TEXT_NODE
                    ? e.target.parentElement
                    : e.target instanceof Element
                        ? e.target
                        : null
                : null;
            const target = textTarget instanceof Element ? textTarget.closest(".macro-name") as HTMLElement | null : null;
            if (target) target.classList.add("macro-ref");
        };

        const handleMacroDefinition = (e: MouseEvent) => {
            if (!(e.ctrlKey || e.metaKey)) return;

            const macroName = getMacroDefinitionNameFromElement(e.target);
            if (!macroName) return;

            e.preventDefault();
            e.stopPropagation();
            window.location.assign(buildMacroDefinitionUrl(macroName));
        };

        const handleVariableHover = (e: MouseEvent) => {
            if (!isVariableReferenceActive) return;

            const macroVariable = getVariableDefinitionNameFromElement(e.target);
            if (!macroVariable) return;

            const textTarget = e.target instanceof Node
                ? e.target.nodeType === Node.TEXT_NODE
                    ? e.target.parentElement
                    : e.target instanceof Element
                        ? e.target
                        : null
                : null;
            const target = textTarget instanceof Element ? textTarget.closest(".macro-variable") as HTMLElement | null : null;
            if (target) target.classList.add("variable-ref");
        };

        const findFirstVariableDefinition = (name: string): { index: number; match: string; nameIndex: number } | null => {
            const trimmed = name.trim();
            if (!trimmed) return null;

            const escapedName = trimmed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            const pattern = new RegExp(`\\[(?:store|byte\\.set)\\/(${escapedName})(?=\\/|\\])`, "gi");
            const matches = [...state.value.matchAll(pattern)];
            const firstMatch = matches[0];

            if (!firstMatch || firstMatch.index === undefined) return null;
            const nameIndex = firstMatch.index + firstMatch[0].length - firstMatch[1].length;
            return { index: firstMatch.index, match: firstMatch[0], nameIndex };
        };

        const handleVariableDefinition = (e: MouseEvent) => {
            if (!(e.ctrlKey || e.metaKey)) return;

            const macroVariable = getVariableDefinitionNameFromElement(e.target);
            if (!macroVariable) return;

            const definition = findFirstVariableDefinition(macroVariable);

            e.preventDefault();
            e.stopPropagation();

            if (definition) {
                const caretPos = definition.nameIndex;
                editorArea.focus();
                render(caretPos, caretPos, { scrollToCaret: true });
                return;
            }

            window.location.assign(buildVariableDefinitionUrl(macroVariable));
        };

        const handleSelectionChangeWithScroll = () => {
            handleWhitespaceSelectionChange();
            if (document.activeElement !== editorArea) return;

            handleSelectionChange();

            const selection = window.getSelection();
            if (!shouldScrollSelectionToCaret(selection)) return;

            requestAnimationFrame(() => {
                if (document.activeElement !== editorArea) return;
                scrollCaretIntoView(scrollEl);
            });
        };

        const handleScroll = () => {
            syncGutterScroll(gutterWrap, editorArea);
        };

        const handleResize = () => {
            render.relayout();
            handleACSelectionChange();
        };

        const handleGlobalKeydown = (e: KeyboardEvent) => {
            isLetterTypingRef.current = e.key.length === 1
                && !e.ctrlKey
                && !e.metaKey
                && !e.altKey;
        };
        const handleACKeydown = (e: KeyboardEvent) => {
            isACLetterTypingRef.current = e.key.length === 1
                && !e.ctrlKey
                && !e.metaKey
                && !e.altKey;

            if (e.key === "Escape")
                isAutocompleteOpenRef.current = false;
        };

        const handleMouseDown = (e: MouseEvent) => {
            isLetterTypingRef.current = false;
            const clickedInEditor = editorArea.contains(e.target as Node);
            if (!clickedInEditor)
                isAutocompleteOpenRef.current = false;

            if (!isAutocompleteOpenRef.current)
                isACLetterTypingRef.current = false;
        };

        window.addEventListener("blur", handleMacroReferenceBlur);
        window.addEventListener("pageshow", handleMacroReferencePageshowPersisted);
        document.addEventListener("keydown", handleGlobalKeydown);
        document.addEventListener("keydown", handleACKeydown);
        document.addEventListener("keydown", handleMacroReferenceKeydown);
        document.addEventListener("keydown", handleVariableReferenceKeydown);
        document.addEventListener("keyup", handleMacroReferenceKeyup);
        document.addEventListener("keyup", handleVariableReferenceKeyup);
        document.addEventListener("mousedown", handleMouseDown);

        let macroList: MacroInfo[] = [];
        let macroInfo = new Map<string, MacroInfo>();

        // hover tooltip thing
        let showTimer: number | undefined;
        let hideTimer: number | undefined;
        let hoveredName: string | null = null;
        let hoverHeld = false;

        const isAutocompleteBlockingHover = () =>
            isAutocompleteOpenRef.current && document.activeElement === editorArea;

        const unhighlight = () => {
            editorArea.querySelectorAll(`.${HOVER_HIGHLIGHT_CLASS}`).forEach(node => {
                node.classList.remove(HOVER_HIGHLIGHT_CLASS)
            });
        };

        const closeHover = () => {
            window.clearTimeout(showTimer);
            window.clearTimeout(hideTimer);
            hoveredName = null;
            hoverHeld = false;
            unhighlight();
            onHoverChange?.({ isOpen: false });
        };

        const scheduleHide = () => {
            if (hoverHeld) return;
            window.clearTimeout(showTimer);
            window.clearTimeout(hideTimer);
            hideTimer = window.setTimeout(closeHover, HOVER_HIDE_DELAY);
        };

        const handleTooltipHover = (e: MouseEvent) => {
            if (hoverHeld) return;
            const name = getMacroDefinitionNameFromElement(e.target);
            if (!name) {
                scheduleHide();
                return;
            }

            window.clearTimeout(hideTimer);
            if (name === hoveredName) return;
            hoveredName = name;
            window.clearTimeout(showTimer);
            unhighlight();

            const info = macroInfo.get(name);
            const description = info?.description?.trim();
            if (!info || !description || isAutocompleteBlockingHover()) return;

            const el = (e.target as Element).closest(".macro-name");
            if (!el) return;
            const rect = el.getBoundingClientRect();


            showTimer = window.setTimeout(() => {
                if (hoveredName !== name || isAutocompleteBlockingHover()) return;
                el.classList.add(HOVER_HIGHLIGHT_CLASS);
                onHoverChange?.({
                    isOpen: true,
                    name,
                    description,
                    value: info.value,
                    creator: info.creator ?? null,
                    builtin: Boolean(info.builtin),
                    anchor: { top: rect.top, bottom: rect.bottom, left: rect.left },
                });
            }, HOVER_SHOW_DELAY);
        };

        const handleHoverKeydown = (e: KeyboardEvent) => {
            if (["Control", "Meta", "Alt", "Shift"].includes(e.key)) return;
            closeHover();
        };

        const handleHoverMouseDown = (e: MouseEvent) => {
            if (e.target instanceof Element && e.target.closest(".macro-hover-tooltip")) return;
            closeHover();
        };

        if (onHoverControlsRef) onHoverControlsRef.current = {
            hold: () => {
                hoverHeld = true;
                window.clearTimeout(hideTimer);
                window.clearTimeout(showTimer);
            },
            release: () => {
                hoverHeld = false;
                scheduleHide();
            },
        };

        async function fetchAutocompleteData() {
            try {
                await loadVariants();
                const macroMap = new Map<string, MacroInfo>();

                try {
                    const res = await fetch("https://ric-api.sno.mba/macros.json");
                    if (res.ok) {
                        const json = await res.text();
                        const data = JSONbig({ storeAsString: true }).parse(json);
                        for (const [key, val] of Object.entries(data)) {
                            const isBuiltin = Boolean((val as any)?.builtin);

                            macroMap.set(key, {
                                label: key,
                                builtin: isBuiltin,
                                creator: isBuiltin ? "builtin" : (val as any)?.creator,
                                description: typeof (val as any)?.description === "string"
                                    ? (val as any).description
                                    : undefined,
                                value: typeof (val as any)?.value === "string" ? (val as any).value : undefined,
                            });
                        }
                    }
                } catch (err) {
                    console.error("Failed to load remote macros:", err);
                }

                try {
                    const stdMacros = await stdlib_macros();
                    for (const [name, info] of stdMacros) {
                        macroMap.set(name, { label: name, builtin: info.builtin, creator: "builtin", description: info.description });
                    }
                } catch (err) {
                    console.error("Failed to load stdlib macros:", err);
                }

                macroList = Array.from(macroMap.values());
                macroInfo = new Map(macroList.map(m => [m.label, m]));
                handleACSelectionChange();
            } catch (err) {
                console.error("Failed to load autocomplete data:", err);
            }
        }
        fetchAutocompleteData();

        const getAutocompletePosition = (rect: DOMRect) => {
            const dropdownHeight = 200;
            const dropdownWidth = 400;
            const gap = 4;
            const fitsBelow = window.innerHeight - rect.bottom >= dropdownHeight + gap;
            const fitsAbove = rect.top >= dropdownHeight + gap;

            let top = fitsBelow || !fitsAbove
                ? rect.bottom + gap
                : rect.top - dropdownHeight - gap;
            let left = rect.left;

            top = Math.min(top, window.innerHeight - dropdownHeight - gap);
            top = Math.max(gap, top);
            left = Math.min(left, window.innerWidth - dropdownWidth - gap);
            left = Math.max(gap, left);

            return { top, left };
        };

        const handleACSelectionChange = () => {
            if (document.activeElement !== editorArea) return;
            if (!autocompleteEnabled || (!isACLetterTypingRef.current && !isAutocompleteOpenRef.current)) {
                if (!onAutocompleteChange) return;
                onAutocompleteChange({
                    isOpen: false,
                    query: "",
                    suggestions: [],
                    position: { top: 0, left: 0 },
                    startIndex: 0,
                    type: "macro",
                });
                return;
            }

            const lines = state.value.split("\n");
            const { start } = getCaret(editorArea, lines);

            if (onAutocompleteChange) {
                const isRenderMode = who === "render";
                const context = getAutocompleteContext(state.value, start, isRenderMode);

                if (context) {
                    let suggestions: Array<{ label: string; type: "macro" | "variant" | "flag" | "var"; builtin?: boolean, detail?: string }>
                        = context.type === "macro"
                        ? macroList.map(m => ({ label: m.label, type: "macro" as const, builtin: m.builtin, detail: m.creator }))
                        : context.type === "variant"
                        ? allv.map(v => ({ label: v, type: "variant" as const, builtin: false }))
                        : context.type === "flag"
                        ? flags.map(f => ({ label: f, type: "flag" as const, builtin: false }))
                        : context.type === "var"
                        ? getStoredVariables(state.value).map(variable => ({
                            label: variable,
                            type: "var" as const,
                            builtin: false,
                        }))
                        : [];
                    autocompleteTypeRef.current = context.type;

                    suggestions.sort((a, b) => {
                        if (a.builtin && !b.builtin) return -1;
                        if (!a.builtin && b.builtin) return 1;

                        if (context.query) {
                            const queryLower = context.query.toLowerCase();
                            const aStarts = a.label.toLowerCase().startsWith(queryLower);
                            const bStarts = b.label.toLowerCase().startsWith(queryLower);

                            if (aStarts && !bStarts) return -1;
                            if (!aStarts && bStarts) return 1;
                        }
                        return a.label.localeCompare(b.label);
                    });

                    const sel = window.getSelection();
                    if (sel && sel.rangeCount > 0) {
                        const range = sel.getRangeAt(0);
                        const rect = range.getBoundingClientRect();
                        const position = getAutocompletePosition(rect);

                        isAutocompleteOpenRef.current = true;
                        closeHover();
                        onAutocompleteChange({
                            isOpen: true,
                            query: context.query,
                            suggestions,
                            position,
                            startIndex: context.startIndex,
                            type: context.type,
                            triggerChar: context.triggerChar,
                        });
                        return;
                    }
                }
                isAutocompleteOpenRef.current = false;
                onAutocompleteChange({
                    isOpen: false,
                    query: "",
                    suggestions: [],
                    position: { top: 0, left: 0 },
                    startIndex: 0,
                    type: "macro",
                });
            }
        };

        const layoutResizeObserver = typeof ResizeObserver !== "undefined"
            ? new ResizeObserver(handleResize)
            : null;
        layoutResizeObserver?.observe(editorArea);
        layoutResizeObserver?.observe(scrollEl);

        const visualViewport = window.visualViewport;
        visualViewport?.addEventListener("resize", handleACSelectionChange);
        scrollEl.addEventListener("scroll", handleACSelectionChange);
        
        const insertSuggestion = (startIndex: number, text: string, focusEditor: boolean) => {
            isACLetterTypingRef.current = false;
            isAutocompleteOpenRef.current = false;

            const lines = state.value.split("\n");
            const { start } = getCaret(editorArea, lines);

            let insertText = text;
            let before = state.value.slice(0, startIndex);

            if (autocompleteTypeRef.current === "flag") {
                const match = before.match(/(--?)$/);
                if (match) {
                    console.log("Length: ", match[0].length);
                    before = state.value.slice(0, startIndex - match[0].length - (match[0].length === 2 ? 1 : 0));
                }
            }

            const after = state.value.slice(start);

            state.value = before + insertText + after;
            onCodeChange?.(state.value);

            const newPos = before.length + insertText.length;
            saveState(newPos, newPos);
            render(newPos, newPos);
            if (focusEditor)
                editorArea.focus();
            editorArea.dispatchEvent(new Event("input", { bubbles: true }));
        };

        if (onInsertSuggestionRef) onInsertSuggestionRef.current = insertSuggestion;

        window.addEventListener("resize", handleResize);
        document.addEventListener("selectionchange", handleSelectionChangeWithScroll);
        document.addEventListener("selectionchange", handleACSelectionChange);
        document.addEventListener("keydown", handleHoverKeydown);
        document.addEventListener("mousedown", handleHoverMouseDown);
        editorArea.addEventListener("beforeinput", handleBeforeInput as EventListener);
        editorArea.addEventListener("keydown", handleKeydown);
        editorArea.addEventListener("click", handleClick);
        editorArea.addEventListener("mouseover", handleMacroHover);
        editorArea.addEventListener("click", handleMacroDefinition);
        editorArea.addEventListener("mouseover", handleVariableHover);
        editorArea.addEventListener("click", handleVariableDefinition);
        editorArea.addEventListener("mouseover", handleTooltipHover);
        editorArea.addEventListener("mouseleave", scheduleHide);
        editorArea.addEventListener("beforeinput", closeHover);
        scrollEl.addEventListener("scroll", closeHover);
        scrollEl.addEventListener("scroll", handleScroll);

        const api: EditorApi = {
            get value() { return state.value },
            set value(v) {
                state.value = normalizeNewlines(String(v ?? ""));
                onCodeChange?.(state.value);
                saveState(0, 0);
                render(0, 0);
            },
            focus() {
                editorArea.focus();
                render(state.value.length, state.value.length);
            }
        };

        const refreshHighlighting = () => {
            const {start, end} = getCaret(editorArea, state.value.split("\n"));
            render(start, end);
        };

        window.addEventListener("executionmodechange", refreshHighlighting);
        window.addEventListener("rendersyntaxloaded", refreshHighlighting);
        window.addEventListener(EDITOR_TAB_SIZE_CHANGE_EVENT, refreshHighlighting);

        state.value = normalizeNewlines(defaultCodeRef.current ?? "");
        saveState(0, 0);
        render(state.value.length, state.value.length);

        resolveEditorReady?.(api);

        return () => {
            window.removeEventListener("resize", handleResize);
            window.removeEventListener("blur", handleMacroReferenceBlur);
            window.removeEventListener("pageshow", handleMacroReferencePageshowPersisted);
            window.removeEventListener("executionmodechange", refreshHighlighting);
            window.removeEventListener("rendersyntaxloaded", refreshHighlighting);
            window.removeEventListener(EDITOR_TAB_SIZE_CHANGE_EVENT, refreshHighlighting);
            window.clearTimeout(showTimer);
            window.clearTimeout(hideTimer);
            document.removeEventListener("keydown", handleGlobalKeydown);
            document.removeEventListener("keydown", handleACKeydown);
            document.removeEventListener("keydown", handleMacroReferenceKeydown);
            document.removeEventListener("keydown", handleVariableReferenceKeydown);
            document.removeEventListener("keyup", handleMacroReferenceKeyup);
            document.removeEventListener("keyup", handleVariableReferenceKeyup);
            document.removeEventListener("mousedown", handleMouseDown);
            document.removeEventListener("selectionchange", handleSelectionChangeWithScroll);
            document.removeEventListener("selectionchange", handleACSelectionChange);
            document.removeEventListener("keydown", handleHoverKeydown);
            document.removeEventListener("mousedown", handleHoverMouseDown);
            editorArea.removeEventListener("beforeinput", handleBeforeInput as EventListener);
            editorArea.removeEventListener("keydown", handleKeydown);
            editorArea.removeEventListener("click", handleClick);
            editorArea.removeEventListener("mouseover", handleMacroHover);
            editorArea.removeEventListener("click", handleMacroDefinition);
            editorArea.removeEventListener("mouseover", handleVariableHover);
            editorArea.removeEventListener("click", handleVariableDefinition);
            editorArea.removeEventListener("mouseover", handleTooltipHover);
            editorArea.removeEventListener("mouseleave", scheduleHide);
            editorArea.removeEventListener("beforeinput", closeHover);
            scrollEl.removeEventListener("scroll", closeHover);
            scrollEl.removeEventListener("scroll", handleACSelectionChange);
            scrollEl.removeEventListener("scroll", handleScroll);
            layoutResizeObserver?.disconnect();
            visualViewport?.removeEventListener("resize", handleACSelectionChange);
        };
    }, [editorAreaRef, gutterElRef, gutterWrapRef, scrollElRef]);
}