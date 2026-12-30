"use client";

import Body from "@/components/page/babalang/Body";
import { useState, useEffect } from "react";
import { nav_btn_select } from "@/components/nav_select";
import { readSearchUrlState, writeSearchUrlState, } from "@/components/url_state/searchUrlState";
import { type SearchMode } from "@/components/page/search/SearchSelect";

export default function Home() {
    useEffect(() => {
        nav_btn_select("Babalang");
    }, []);

    return (
        <main className="align-layout">
            <Body />
        </main>
    )
}