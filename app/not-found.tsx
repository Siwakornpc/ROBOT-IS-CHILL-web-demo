import Link from 'next/link';
import { LeftBar } from "@/components/page/SideBars";
import Body from "@/components/page/not-found/Body";

export default function NotFound() {
  return (
        <main className="align-layout">
            <LeftBar />
            <Body />
        </main>
    );
}