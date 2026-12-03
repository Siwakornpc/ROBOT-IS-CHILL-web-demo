"use client";

import {
    CSSProperties,
    FocusEvent,
    MouseEvent as ReactMouseEvent,
    ReactNode,
    cloneElement,
    isValidElement,
    useCallback,
    useEffect,
    useId,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import {createPortal} from "react-dom";

/* ----------
    Types
---------- */

export type MenuPlacement =
    | "bottom-left"
    | "bottom-right"
    | "bottom-center"
    | "bottom-start"
    | "bottom-end"
    | "top-left"
    | "top-right"
    | "top-center"
    | "top-start"
    | "top-end"
    | "right-down"
    | "right-center"
    | "left-down"
    | "left-center";

export interface MenuOption<T extends string = string> {
    value: T;
    label: string;
    description?: string;
    icon?: ReactNode;
    disabled?: boolean;
    children?: MenuOption<T>[];
}

type Side = "top" | "bottom" | "left" | "right";
type ElementRef = { readonly current: HTMLElement | null };

interface PlacedMenu {
    left: number;
    top: number;
    maxHeight: number;
    placement: MenuPlacement;
}

const MIN_MENU_HEIGHT = 60;
const OPPOSITE: Record<Side, Side> = {top: "bottom", bottom: "top", left: "right", right: "left"};

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));

/* ----------------
    Measurement
---------------- */

// Natural size of the menu, ignoring any max-height and any open/close transform.
function measureNaturalSize(element: HTMLElement) {
    const {visibility, display, maxHeight} = element.style;
    element.style.visibility = "hidden";
    element.style.display = "block";
    element.style.maxHeight = "none";
    const size = {width: element.offsetWidth, height: element.offsetHeight};
    element.style.visibility = visibility;
    element.style.display = display;
    element.style.maxHeight = maxHeight;
    return size;
}

/* ----------------
    Positioning
---------------- */

// Same idea as the HTML: try the preferred spot, flip if it doesn't fit, then clamp to the viewport.
function placeMenu(
    anchor: DOMRect,
    width: number,
    height: number,
    placement: MenuPlacement,
    margin: number,
    gap: number
): PlacedMenu {
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const isRtl = getComputedStyle(document.documentElement).direction === "rtl";

    const [preferredSide, align] = placement.split("-") as [Side, string];
    let side = preferredSide;

    const room: Record<Side, number> = {
        top: anchor.top - gap - margin,
        bottom: viewportHeight - anchor.bottom - gap - margin,
        left: anchor.left - gap - margin,
        right: viewportWidth - anchor.right - gap - margin,
    };

    const needed = side === "top" || side === "bottom" ? height : width;
    if (room[side] < needed && room[OPPOSITE[side]] > room[side]) side = OPPOSITE[side];

    let left: number;
    let top: number;
    let maxHeight: number;

    if (side === "top" || side === "bottom") {
        maxHeight = Math.max(MIN_MENU_HEIGHT, room[side]);
        const visibleHeight = Math.min(height, maxHeight);
        top = side === "bottom" ? anchor.bottom + gap : anchor.top - gap - visibleHeight;

        const alignEnd =
            align === "right"
            || (align === "end" && !isRtl)
            || (align === "start" && isRtl);

        if (align === "center") {
            left = anchor.left + (anchor.width - width) / 2;
        } else if (alignEnd) {
            left = anchor.right - width;
            if (left < margin) left = anchor.left;
        } else {
            left = anchor.left;
            if (left + width > viewportWidth - margin) left = anchor.right - width;
        }
    } else {
        maxHeight = Math.max(MIN_MENU_HEIGHT, viewportHeight - margin * 2);
        const visibleHeight = Math.min(height, maxHeight);
        left = side === "right" ? anchor.right + gap : anchor.left - gap - width;
        top = align === "center" ? anchor.top + (anchor.height - visibleHeight) / 2 : anchor.top;
    }

    const visibleHeight = Math.min(height, maxHeight);
    left = clamp(left, margin, viewportWidth - width - margin);
    top = clamp(top, margin, viewportHeight - visibleHeight - margin);

    return {
        left: Math.round(left),
        top: Math.round(top),
        maxHeight: Math.round(maxHeight),
        placement: `${side}-${align}` as MenuPlacement,
    };
}

function anchorClassFor(placement: MenuPlacement) {
    const [side, align] = placement.split("-");
    if (side === "top") return align === "start" ? "anchor-st" : align === "end" ? "anchor-et" : "anchor-t";
    if (side === "bottom") return align === "start" ? "anchor-sb" : align === "end" ? "anchor-eb" : "anchor-b";
    if (side === "left") return align === "down" ? "anchor-tl" : "anchor-l";
    return align === "down" ? "anchor-tr" : "anchor-r";
}

// Shared by the root menu and every submenu.
function useFloatingMenu(
    open: boolean,
    anchorRef: ElementRef,
    menuRef: ElementRef,
    placement: MenuPlacement,
    margin: number,
    gap: number
) {
    const [style, setStyle] = useState<CSSProperties>({position: "fixed", visibility: "hidden"});
    const [anchorClass, setAnchorClass] = useState(() => anchorClassFor(placement));

    useLayoutEffect(() => {
        if (!open) {
            setStyle((prev) => ({...prev, visibility: "hidden"}));
            return;
        }

        const update = () => {
            const anchor = anchorRef.current;
            const menu = menuRef.current;
            if (!anchor || !menu) return;

            const {width, height} = measureNaturalSize(menu);
            const result = placeMenu(anchor.getBoundingClientRect(), width, height, placement, margin, gap);

            setAnchorClass(anchorClassFor(result.placement));
            setStyle({
                position: "fixed",
                left: result.left,
                top: result.top,
                maxHeight: result.maxHeight,
                visibility: "visible",
            });
        };

        let frame = 0;
        const schedule = (event?: Event) => {
            // Scrolling inside this menu shouldn't move it.
            if (
                event?.type === "scroll"
                && event.target instanceof Node
                && menuRef.current?.contains(event.target)
            ) return;
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(update);
        };

        update();
        schedule(); // second pass once fonts / icons have laid out

        window.addEventListener("load", schedule);
        window.addEventListener("resize", schedule);
        window.addEventListener("scroll", schedule, {passive: true, capture: true});

        return () => {
            cancelAnimationFrame(frame);
            window.removeEventListener("load", schedule);
            window.removeEventListener("resize", schedule);
            window.removeEventListener("scroll", schedule, {capture: true});
        };
    }, [open, anchorRef, menuRef, placement, margin, gap]);

    return {style, anchorClass};
}

/* ------------
    Helpers
------------ */

function findNestedOption<T extends string>(
    options: readonly MenuOption<T>[],
    value: T
): MenuOption<T> | null {
    for (const option of options) {
        if (option.value === value) return option;
        if (option.children?.length) {
            const found = findNestedOption(option.children, value);
            if (found) return found;
        }
    }
    return null;
}

function renderOptionIcon<T extends string>(
    option: MenuOption<T>,
    isSelected: boolean,
    optionIcon?: (option: MenuOption<T>) => ReactNode
) {
    if (isSelected) return <i className="icon menu-option-icon">check</i>;

    const icon = optionIcon ? optionIcon(option) : option.icon;
    if (!icon) return null;
    if (typeof icon === "string") return <i className="icon menu-option-icon">{icon}</i>;
    if (isValidElement<{className?: string}>(icon)) {
        return cloneElement(icon, {
            className: [icon.props.className, "menu-option-icon"].filter(Boolean).join(" "),
        });
    }
    return icon;
}

/* ------------------
    Menu context
------------------ */

interface MenuContext<T extends string> {
    selectedValue: T;
    select: (value: T) => void;
    optionIcon?: (option: MenuOption<T>) => ReactNode;
    submenuPlacement: MenuPlacement;
    margin: number;
    gap: number;
    instanceId: string;
    itemClassName?: string;
}

/* --------------
    MenuItems
-------------- */

// One level of a menu. Like the HTML, each level owns at most one open submenu.
function MenuItems<T extends string>({
    options,
    ctx,
    open = true,
}: {
    options: readonly MenuOption<T>[];
    ctx: MenuContext<T>;
    open?: boolean;
}) {
    const [active, setActive] = useState<{value: T; anchor: HTMLElement} | null>(null);

    useEffect(() => {
        if (!open) setActive(null);
    }, [open]);

    const activeOption = active ? options.find((option) => option.value === active.value) : undefined;

    return (<>
        {options.map((option) => {
            const hasChildren = Boolean(option.children?.length);
            const isSelected = option.value === ctx.selectedValue;
            const isExpanded = active?.value === option.value;

            // Hovering an item with children opens its submenu;
            // hovering anything else closes this level's submenu.
            const hover = (element: HTMLElement) => {
                if (option.disabled || !hasChildren) {
                    setActive(null);
                    return;
                }
                setActive((prev) =>
                    prev?.value === option.value ? prev : {value: option.value, anchor: element}
                );
            };

            const activate = (element: HTMLElement) => {
                if (option.disabled) return;
                if (hasChildren) hover(element);
                else ctx.select(option.value);
            };

            return (
                <div
                    key={option.value}
                    className={["menu-option-wrapper", ctx.itemClassName].filter(Boolean).join(" ")}
                >
                    <div
                        role={hasChildren ? "menuitem" : "menuitemradio"}
                        aria-haspopup={hasChildren || undefined}
                        aria-expanded={hasChildren ? isExpanded : undefined}
                        aria-checked={!hasChildren ? isSelected : undefined}
                        aria-disabled={option.disabled || undefined}
                        tabIndex={option.disabled ? -1 : 0}
                        className={[
                            "menu-option",
                            isSelected ? "selected" : "",
                            isExpanded ? "hover-active" : "",
                            option.disabled ? "disabled" : "",
                        ].filter(Boolean).join(" ")}
                        onPointerOver={(event) => {
                            const from = event.relatedTarget;
                            if (from instanceof Node && event.currentTarget.contains(from)) return;
                            hover(event.currentTarget);
                        }}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={(event) => {
                            event.preventDefault();
                            event.stopPropagation();
                            activate(event.currentTarget);
                        }}
                        onKeyDown={(event) => {
                            if (event.key !== "Enter" && event.key !== " ") return;
                            event.preventDefault();
                            activate(event.currentTarget);
                        }}
                    >
                        {renderOptionIcon(option, isSelected, ctx.optionIcon)}
                        <div>
                            <div className="menu-option-label">{option.label}</div>
                            {option.description && <div className="menu-option-desc">{option.description}</div>}
                        </div>
                        {hasChildren && <i className="icon menu-option-menu-icon">arrow_right</i>}
                    </div>
                </div>
            );
        })}

        {active && activeOption?.children?.length ? (
            <Submenu
                key={activeOption.value}
                option={activeOption}
                anchor={active.anchor}
                ctx={ctx}
            />
        ) : null}
    </>);
}

/* ------------
    Submenu
------------ */

function Submenu<T extends string>({
    option,
    anchor,
    ctx,
}: {
    option: MenuOption<T>;
    anchor: HTMLElement;
    ctx: MenuContext<T>;
}) {
    const menuRef = useRef<HTMLDivElement>(null);
    const anchorRef = useMemo(() => ({current: anchor}), [anchor]);
    const [shown, setShown] = useState(false);

    const {style, anchorClass} = useFloatingMenu(
        true, anchorRef, menuRef, ctx.submenuPlacement, ctx.margin, ctx.gap
    );

    // Add "visible" a frame after mount so CSS enter transitions can run.
    useEffect(() => {
        const frame = requestAnimationFrame(() => setShown(true));
        return () => cancelAnimationFrame(frame);
    }, []);

    const childCtx = useMemo(() => ({...ctx, itemClassName: undefined}), [ctx]);

    return createPortal(
        <div
            ref={menuRef}
            role="menu"
            data-menu-instance={ctx.instanceId}
            className={[
                "menu",
                "submenu-popout",
                anchorClass,
                "ascroll-y",
                "inset-scrollbar",
                shown ? "visible" : "",
            ].filter(Boolean).join(" ")}
            style={style}
            onMouseDown={(event) => event.stopPropagation()}
        >
            <MenuItems options={option.children!} ctx={childCtx} />
        </div>,
        document.body
    );
}

/* ---------------
    MenuSelect
--------------- */

interface MenuSelectProps<T extends string> {
    id?: string;
    title?: string;
    value: T;
    options: readonly MenuOption<T>[];
    content?: ReactNode;
    onChange: (value: T) => void;
    triggerValue?: (selectedOption: MenuOption<T>) => ReactNode;
    trigger?: (props: any) => ReactNode;
    optionIcon?: (option: MenuOption<T>) => ReactNode;
    className?: string;
    style?: CSSProperties;
    placement?: MenuPlacement;
    submenuPlacement?: MenuPlacement;
    pageMargin?: number;
    menuGap?: number;
    closeOnSelect?: boolean;
}

export default function MenuSelect<T extends string>({
    id,
    title,
    value,
    options,
    content,
    onChange,
    triggerValue,
    trigger,
    optionIcon,
    className = "",
    style,
    placement = "bottom-start",
    submenuPlacement = "right-down",
    pageMargin = 64,
    menuGap = 4,
    closeOnSelect = true,
}: MenuSelectProps<T>) {
    const [isOpen, setIsOpen] = useState(false);
    const [isMounted, setIsMounted] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);
    const triggerRef = useRef<HTMLElement | null>(null);
    const instanceId = useId();

    const {style: menuStyle, anchorClass} = useFloatingMenu(
        isOpen, triggerRef, menuRef, placement, pageMargin, menuGap
    );

    useEffect(() => setIsMounted(true), []);

    /* -----------------
        Open / close
    ----------------- */

    const openMenu = useCallback(() => setIsOpen(true), []);
    const closeMenu = useCallback(() => setIsOpen(false), []);
    const toggleMenu = useCallback(() => setIsOpen((open) => !open), []);

    const select = useCallback((next: T) => {
        onChange(next);
        if (closeOnSelect) closeMenu();
    }, [onChange, closeOnSelect, closeMenu]);

    // Outside click (any menu level of this instance counts as inside) + Escape.
    useEffect(() => {
        if (!isOpen) return;

        const handlePointerDown = (event: PointerEvent) => {
            const target = event.target;
            if (!(target instanceof Element)) return;
            if (triggerRef.current?.contains(target)) return;
            if (target.closest(`[data-menu-instance="${instanceId}"]`)) return;
            closeMenu();
        };
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") closeMenu();
        };

        document.addEventListener("pointerdown", handlePointerDown);
        document.addEventListener("keydown", handleKeyDown);
        return () => {
            document.removeEventListener("pointerdown", handlePointerDown);
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [isOpen, instanceId, closeMenu]);

    /* --------------------
        Selected option
    -------------------- */

    const selectedOption = useMemo(
        () => findNestedOption(options, value) ?? options[0],
        [options, value]
    );

    useEffect(() => {
        if (!isOpen) return;

        const frame = requestAnimationFrame(() => {
            menuRef.current
                ?.querySelector<HTMLElement>(".menu-option.selected")
                ?.scrollIntoView({block: "nearest"});
        });

        return () => cancelAnimationFrame(frame);
    }, [isOpen, value]);

    /* ------------------
        Trigger props
    ------------------ */

    const getInputProps = useCallback((customProps: Record<string, any> = {}) => {
        const {onFocus, onClick, ref, style: customStyle, ...rest} = customProps;

        return {
            ...rest,
            ref: (node: HTMLElement | null) => {
                if (node) triggerRef.current = node;
                if (typeof ref === "function") ref(node);
                else if (ref && typeof ref === "object") ref.current = node;
            },
            style: {...customStyle},
            onFocus: (event: FocusEvent<HTMLInputElement>) => {
                openMenu();
                onFocus?.(event);
            },
            onClick: (event: ReactMouseEvent<HTMLInputElement>) => {
                openMenu();
                onClick?.(event);
            },
        };
    }, [openMenu]);

    /* ------------
        Trigger
    ------------ */

    const triggerElement = trigger
        ? trigger({
            isOpen,
            toggle: toggleMenu,
            open: openMenu,
            close: closeMenu,
            setIsOpen: (open: boolean) => (open ? openMenu() : closeMenu()),
            selectedOption,
            getInputProps,
        })
        : <button
            ref={(node) => { triggerRef.current = node; }}
            type="button"
            aria-haspopup="menu"
            aria-expanded={isOpen}
            className={[
                "menu-trigger",
                className || "dropdown-trigger",
                id || "",
                isOpen ? "clicked" : "",
            ].filter(Boolean).join(" ")}
            onClick={toggleMenu}
            style={style}
        >
            {triggerValue ? triggerValue(selectedOption) : <span>{selectedOption.label}</span>}
        </button>;

    const triggerClasses = isValidElement<{className?: string}>(triggerElement)
        ? (triggerElement.props.className ?? "").trim().split(/\s+/)
        : [];
    const isFab = triggerClasses.includes("fab");
    const fabItemClass = !isFab ? undefined
        : triggerClasses.some((c) => c.includes("primary")) ? "primary-container"
        : triggerClasses.some((c) => c.includes("secondary")) ? "secondary-container"
        : triggerClasses.some((c) => c.includes("tertiary")) ? "tertiary-container"
        : undefined;

    const ctx = useMemo<MenuContext<T>>(() => ({
        selectedValue: value,
        select,
        optionIcon,
        submenuPlacement,
        margin: pageMargin,
        gap: menuGap,
        instanceId,
        itemClassName: fabItemClass,
    }), [value, select, optionIcon, submenuPlacement, pageMargin, menuGap, instanceId, fabItemClass]);

    /* -----------
        Render
    ----------- */

    return (<>
        {triggerElement}
        {isMounted && createPortal(
            <div
                ref={menuRef}
                role="menu"
                data-menu-instance={instanceId}
                className={[
                    "menu",
                    isFab ? "fab-menu" : "",
                    anchorClass,
                    "ascroll-y",
                    "inset-scrollbar",
                    isOpen ? "visible" : "",
                    id ? `${id}-options` : "",
                ].filter(Boolean).join(" ")}
                style={menuStyle}
                onMouseDown={(event) => event.stopPropagation()}
            >
                {title && <div className="menu-title">{title}</div>}
                {content ?? <MenuItems options={options} ctx={ctx} open={isOpen} />}
            </div>,
            document.body
        )}
    </>);
}