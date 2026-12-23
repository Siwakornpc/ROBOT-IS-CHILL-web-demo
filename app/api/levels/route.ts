import { NextResponse } from "next/server";
import { loadLevels } from "@/data/levels";

export const dynamic = "force-static";

export async function GET() {
    try {
        const levels = await loadLevels();

        return NextResponse.json(levels);
    } catch (error) {
        console.error("Could not load levels.", error);

        return NextResponse.json(
            {
                error:
                    error instanceof Error
                        ? error.message
                        : String(error),
            },
            { status: 500 }
        );
    }
}