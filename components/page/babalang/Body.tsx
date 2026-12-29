import { UnderConstructionPage } from "@/app/under-construction";
import EditorScreen from "@/components/editor";

export default function Body() {
    return (
        <main className="flex w-full">
            <div className="main-body">
                {/* <UnderConstructionPage/> */}
                <EditorScreen/>
            </div>
        </main>
    );
}
