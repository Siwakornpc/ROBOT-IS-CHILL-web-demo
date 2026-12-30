"use client";

import { useRef, useState, useLayoutEffect, useEffect } from "react";
import { useEditorEngine, type HoverState, type HoverControls } from "./useEditorEngine";
import { useEditorSettings } from "./editorSettings";
import { AutocompleteDropdown, SuggestionItem } from "./autocompleteDropdown";
import { updateMacroStaticHighlight } from "@/components/highlight/macro-highlight-static.js";
import { useDiscordUser } from "../DiscordUser";
import { DiscordMarkdown } from "../DiscordMarkdown";
import "./editorReady";
import { createPortal } from "react-dom";
import { EditorKind } from "./highlighting";

function MacroCreator({ id }: { id: string }) {
    const { user, loading } = useDiscordUser(id);
    return <p className="macro-hover-tooltip-creator">@{loading ? "loading..." : user?.username ?? id}</p>;
}

export interface MacroHoverTooltipProps {
    isOpen: boolean;
    name: string;
    description: string;
    value?: string;
    creator: string | null;
    builtin?: boolean;
    /** Viewport-space rectangle of the hovered token. */
    anchor: { top: number; bottom: number; left: number };
    onMouseEnter?: () => void;
    onMouseLeave?: () => void;
}

function MacroHoverTooltip({
    isOpen,
    description,
    value,
    creator,
    builtin,
    anchor,
    onMouseEnter,
    onMouseLeave,
}: MacroHoverTooltipProps) {
    const ref = useRef<HTMLDivElement | null>(null);
    const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
    const valueRef = useRef<HTMLDivElement | null>(null);
    const [isMounted, setIsMounted] = useState(false);

    useEffect(() => setIsMounted(true), []);

    useLayoutEffect(() => {
        if (valueRef.current && value) updateMacroStaticHighlight(valueRef.current, value);
    }, [value, isOpen]);

    useLayoutEffect(() => {
        if (!isOpen || !ref.current) return;

        const { width, height } = ref.current.getBoundingClientRect();
        const gap = 2;
        const above = anchor.top - height - gap;

        setPos({
            top: above >= gap ? above : anchor.bottom + gap,
            left: Math.max(gap, Math.min(anchor.left, window.innerWidth - width - gap)),
        });
    }, [isOpen, isMounted, anchor, description]);

    if (!isOpen || !description) return null;

    return (isMounted && createPortal(
            <div
                ref={ref}
                className="macro-hover-tooltip inset-scrollbar flex flex-col gap-[8px]"
                style={{
                    position: "fixed",
                    top: pos?.top ?? 0,
                    left: pos?.left ?? 0,
                    visibility: pos ? "visible" : "hidden", // hidden until measured, avoids a flash at 0,0
                }}
                onMouseEnter={onMouseEnter}
                onMouseLeave={onMouseLeave}
            >
                <div className="flex text-label select-none">
                    {!builtin
                        ? <>
                            <i className="icon">person</i>
                            {creator && <MacroCreator id={creator} />}
                        </>
                        : <>
                            <i className="icon">build</i>
                            <span className="pl-[4px]">Builtin Macro</span>
                        </>
                    }
                </div>
                <hr/>
                <DiscordMarkdown>{description}</DiscordMarkdown>
                {!builtin && value && <div ref={valueRef} className="macro macro-hover-tooltip-value" />}
            </div>
        , document.body
    ));
}

export function EditorScreen({
    who,
    onCodeChange,
    defaultCode = "",
    className = "",
}: {
    who: EditorKind;
    onCodeChange?: (code: string) => void;
    defaultCode?: string;
    className?: string;
}) {
    const editorSettings = useEditorSettings();
    const editorAreaRef = useRef<HTMLDivElement | null>(null);
    const gutterElRef = useRef<HTMLDivElement | null>(null);
    const gutterWrapRef = useRef<HTMLDivElement | null>(null);
    const scrollElRef = useRef<HTMLDivElement | null>(null);
    const insertSuggestionRef = useRef<((startIndex: number, text: string, focusEditor: boolean) => void) | null>(null);

    const hoverControlsRef = useRef<HoverControls | null>(null);
    const [hover, setHover] = useState<HoverState>({ isOpen: false });

    const [autoComplete, setAutoComplete] = useState({
        isOpen: false,
        query: "",
        suggestions: [] as SuggestionItem[],
        position: { top: 0, left: 0 },
        startIndex: 0,
        type: "macro" as const,
        triggerChar: undefined as string | undefined,
    });

    const handleSelectSuggestion = (item: SuggestionItem, source: "mouse" | "keyboard") => {
        if (insertSuggestionRef.current)
            insertSuggestionRef.current(autoComplete.startIndex, item.label, source === "mouse");
        setAutoComplete(prev => ({ ...prev, isOpen: false }));
    };

    useEditorEngine({
        who,
        editorAreaRef,
        gutterElRef,
        gutterWrapRef,
        scrollElRef,
        defaultCode,
        onCodeChange,
        onAutocompleteChange: (state: any) => setAutoComplete(state),
        onInsertSuggestionRef: insertSuggestionRef,
        onHoverChange: setHover,
        onHoverControlsRef: hoverControlsRef,
    });

    return (
        <div className={`editor-code ${className}`}>
            <div className="editor-body-row ascroll-y" id="editor-text-scroll" ref={scrollElRef}>
                <div
                    className="editor-gutter-wrap"
                    id="editor-gutter-wrap"
                    ref={gutterWrapRef}
                    hidden={!editorSettings.showLineNumbers}
                >
                    <div className="editor-gutter" id="editor-gutter" ref={gutterElRef}></div>
                </div>
                <div className="editor-text" id="editor-text-scroll-inner">
                    <div
                        id="editor-area"
                        className={[
                            "editor-input",
                            ...(editorSettings.showWhitespace
                                ? editorSettings.whitespaceIcons.map((icon) => `editor-show-whitespace-${icon}`)
                                : []),
                            editorSettings.whitespaceOnlyWhenSelected && "editor-whitespace-only-when-selected",
                            editorSettings.showIndentGuides && "editor-indent-guides",
                        ].filter(Boolean).join(" ")}
                        style={{ "--editor-tab-size": editorSettings.tabSize } as React.CSSProperties}
                        contentEditable="true"
                        spellCheck="false"
                        autoCapitalize="off"
                        autoCorrect="off"
                        translate="no"
                        role="textbox"
                        aria-multiline="true"
                        ref={editorAreaRef}
                    ></div>
                </div>
            </div>

            <AutocompleteDropdown
                isOpen={autoComplete.isOpen}
                query={autoComplete.query}
                suggestions={autoComplete.suggestions}
                position={autoComplete.position}
                triggerChar={autoComplete.triggerChar}
                onSelect={handleSelectSuggestion}
                onClose={() => setAutoComplete(prev => ({ ...prev, isOpen: false }))}
            />

            {hover.isOpen && (
                <MacroHoverTooltip
                    key={hover.name}
                    isOpen
                    name={hover.name}
                    description={hover.description}
                    value={hover.value}
                    creator={hover.creator}
                    builtin={hover.builtin}
                    anchor={hover.anchor}
                    onMouseEnter={() => hoverControlsRef.current?.hold()}
                    onMouseLeave={() => hoverControlsRef.current?.release()}
                />
            )}
        </div>
    );
}

export default EditorScreen;