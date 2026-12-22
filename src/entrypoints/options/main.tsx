import { TooltipProvider } from "obp-ui";
import { createRoot } from "react-dom/client";
import "../../app.css";
import { Options } from "./Options";

createRoot(document.getElementById("root") as HTMLElement).render(
    <TooltipProvider>
        <Options />
    </TooltipProvider>,
);
