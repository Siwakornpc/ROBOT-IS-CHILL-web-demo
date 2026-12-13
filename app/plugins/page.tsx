"use client";

import Body from "@/components/page/plugins/Body";
import PluginUploadPanel from "@/components/page/plugins/PluginUploadPanel";
import { PluginProvider } from "@/components/page/plugins/PluginProvider";
import { LeftBar, RightBarSearch } from "@/components/page/SideBars";
import { useEffect, useState } from "react";
import { nav_btn_select } from "@/components/nav_select";

export default function Home() {
    const [showUploadPanel, setShowUploadPanel] = useState(false);

    useEffect(() => {
        nav_btn_select("Plugins");
    }, []);
    return (
        <PluginProvider>
            <main className="align-layout">
                <LeftBar />
                <Body onAddPlugin={() => setShowUploadPanel(true)} />
                {showUploadPanel &&
                    <RightBarSearch>
                        <PluginUploadPanel onClose={() => setShowUploadPanel(false)} />
                    </RightBarSearch>
                }
            </main>
        </PluginProvider>
    );
}