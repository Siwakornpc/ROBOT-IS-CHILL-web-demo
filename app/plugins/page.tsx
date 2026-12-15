"use client";

import Body from "@/components/page/plugins/Body";
import PluginUploadPanel from "@/components/page/plugins/PluginUploadPanel";
import { LeftBar, RightBarSearch } from "@/components/page/SideBars";
import { useEffect, useState } from "react";
import { nav_btn_select } from "@/components/nav_select";
import PluginDetails from "@/components/page/plugins/PluginDetails";

export default function Home() {
    const [showUploadPanel, setShowUploadPanel] = useState(false);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [showSettingsPanel, setShowSettingsPanel] = useState(false);

    useEffect(() => {
        nav_btn_select("Plugins");
    }, []);
    return (
        <main className="align-layout">
            <LeftBar />
            <Body
                onAddPlugin={() => {
                    setSelectedId(null);
                    setShowUploadPanel(true);
                }}
                onSelectPlugin={(id) => {
                    setShowUploadPanel(false);
                    setSelectedId(id);
                }}
            />
            {showUploadPanel &&
                <RightBarSearch>
                    <PluginUploadPanel onClose={() => setShowUploadPanel(false)} />
                </RightBarSearch>
            }

            {selectedId && 
                <RightBarSearch>
                    <PluginDetails selected={selectedId} onClose={() => setSelectedId(null)} />
                </RightBarSearch>
            }
        </main>
    );
}