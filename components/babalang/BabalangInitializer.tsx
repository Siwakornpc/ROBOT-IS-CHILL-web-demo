"use client";

import { useEffect } from "react";
import { initBabalang } from "@/components/babalang/babalang";

export default function BabalangInitializer({ getCode }: { getCode: () => string }) {
    useEffect(() => {
        const controller = new AbortController();

        initBabalang(controller.signal, getCode).catch(error => {
            console.error("Babalang initialization failed:", error);
        });

        return () => controller.abort();
    }, []);

    return null;
}