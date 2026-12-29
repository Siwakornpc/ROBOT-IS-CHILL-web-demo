"use client";

import Body from "@/components/page/babalang/Body";
import { useEffect } from "react";
import { nav_btn_select } from "@/components/nav_select";
import { UnderConstructionPage } from "../under-construction";

export default function Home() {
    useEffect(() => {
        nav_btn_select("babalang");
    }, []);
    
    return (
        <main className="align-layout">
            <Body />
            {/* <UnderConstructionPage /> */}
        </main>
    )
}