import { Header } from "@/components/Header";
import type { Metadata } from "next";
import {
    Nunito_Sans,
    IBM_Plex_Sans,
    Inter,
    Roboto_Flex,
    Google_Sans_Flex,
    Noto_Sans,
    Geist,
    IBM_Plex_Mono,
    JetBrains_Mono,
    Bytesized,
    Cascadia_Code,
    Source_Code_Pro,
    Courier_Prime,
    Noto_Sans_Mono,
    Geist_Mono,
} from "next/font/google";
import "./globals.css";
import { LeftBar } from "@/components/page/SideBars";
import ThemeScript, { ThemeProvider } from '@/components/themescript';
import { MenuProvider } from '@/components/md3/MenuContext';
import FontScript, { FontProvider } from '@/components/fontscript';
import ButtonWidthTransition from '@/components/md3/ButtonWidthTransition';
import "material-symbols";

import { PluginProvider } from "@/components/page/plugins/PluginProvider";

const nunitoSans = Nunito_Sans({
    subsets: ["latin"],
    variable: "--font-nunito-sans",
});
const ibmPlexSans = IBM_Plex_Sans({
    subsets: ["latin"],
    variable: "--font-ibm-plex-sans",
});
const inter = Inter({
    subsets: ["latin"],
    variable: "--font-inter",
});
const robotoFlex = Roboto_Flex({
    subsets: ["latin"],
    variable: "--font-roboto-flex",
    axes: ["GRAD", "slnt", "wdth", "XOPQ", "YOPQ"]
});
const googleSansFlex = Google_Sans_Flex({
    subsets: ["latin"],
    variable: "--font-google-sans-flex",
    axes: ["GRAD", "slnt", "wdth", "ROND"]
});
const notoSans = Noto_Sans({
    subsets: ["latin"],
    variable: "--font-noto-sans",
});
const geist = Geist({
    subsets: ["latin"],
    variable: "--font-geist",
});

const ibmPlexMono = IBM_Plex_Mono({
    subsets: ["latin"],
    variable: "--font-ibm-plex-mono",
    weight: "400",
});
const jetBrainsMono = JetBrains_Mono({
    subsets: ["latin"],
    variable: "--font-jetbrains-mono",
    weight: "400",
});
const bytesized = Bytesized({
    subsets: ["latin"],
    variable: "--font-bytesized",
    weight: "400",
});
const cascadiaCode = Cascadia_Code({
    subsets: ["latin"],
    variable: "--font-cascadia-code",
    weight: "400",
});
const sourceCodePro = Source_Code_Pro({
    subsets: ["latin"],
    variable: "--font-source-code-pro",
    weight: "500",
});
const courierPrime = Courier_Prime({
    subsets: ["latin"],
    variable: "--font-courier-prime",
    weight: "400",
});
const notoSansMono = Noto_Sans_Mono({
    subsets: ["latin"],
    variable: "--font-noto-sans-mono",
    weight: "400",
});
const geistMono = Geist_Mono({
    subsets: ["latin"],
    variable: "--font-geist-mono",
    weight: "500",
});

export const metadata: Metadata = {
    title: "Robot Is Chill Web Demo",
    description: "A free web demo of the Discord Bot: ROBOT IS CHILL in Vercel App",
};

export default function RootLayout({children}: Readonly<{children: React.ReactNode}>) {
    return (
        <html
            lang="en"
            className={`${[
                // sans
                googleSansFlex,
                nunitoSans,
                ibmPlexSans,
                inter,
                robotoFlex,
                notoSans,
                geist,

                // both
                bytesized,

                // mono
                cascadiaCode,
                ibmPlexMono,
                jetBrainsMono,
                sourceCodePro,
                courierPrime,
                notoSansMono,
                geistMono,
            ].map((font) => font.variable).join(" ")} h-full antialiased`}
        >
            <body className="min-h-full flex flex-col bg-background text-foreground">
                <ThemeScript /> <FontScript />
                <ButtonWidthTransition />
                <MenuProvider><ThemeProvider><FontProvider>
                    <Header />
                    <PluginProvider>
                        <div className="flex">
                            <LeftBar />
                            {children}
                        </div>
                    </PluginProvider>
                </FontProvider></ThemeProvider></MenuProvider>
            </body>
        </html>
    );
}
