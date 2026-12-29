"use client";

import Body from "@/components/page/testing/Body";
import { useEffect } from "react";
import { nav_btn_select } from "@/components/nav_select";

export default function Home() {
//    useEffect(() => {
//        nav_btn_select("Settings");
//    }, []);
    return (
        <main className="align-layout">
            <Body />
        </main>
    );
}