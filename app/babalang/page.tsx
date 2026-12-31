"use client";

import Body from "@/components/page/babalang/Body";
import { useEffect } from "react";
import { nav_btn_select } from "@/components/nav_select";
import {
    readSearchUrlState,
    writeSearchUrlState,
} from "@/components/url_state/searchUrlState";

export default function Home() {
    useEffect(() => {
        nav_btn_select("Babalang");

        const loadCode = async () => {
            const editor = await (window as any).editorReady;
            const { baba } = readSearchUrlState();

            if (baba !== null) {
                editor.value = baba;
            }
        };

        loadCode();
    }, []);

    const handleCodeChange = (code: string) => {
        writeSearchUrlState({
            baba: code || null,
        });
    };

    return (
        <main className="align-layout">
            <Body onCodeChange={handleCodeChange} />
        </main>
    );
}