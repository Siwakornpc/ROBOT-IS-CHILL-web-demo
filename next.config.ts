import type { NextConfig } from "next";

/** @type {import('next').Config} */
const nextConfig = {
    serverExternalPackages: ["discord.js"],
    
    async headers() {
        return [
            {
                source: "/:path*",
                headers: [
                    {
                        key: "Cross-Origin-Opener-Policy",
                        value: "same-origin",
                    },
                    {
                        key: "Cross-Origin-Embedder-Policy",
                        value: "credentialless",
                    },
                ],
            },
        ];
    },

    async rewrites() {
        return [
            {
                source: '/api/external-data/:path*',
                destination: 'https://blocked-domain.com*', // The URL throwing CORB
            },
        ];
    },
};

export default nextConfig;
