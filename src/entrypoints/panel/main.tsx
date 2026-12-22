import { TooltipProvider } from "obp-ui";
import { createRoot } from "react-dom/client";
import "../../app.css";
import { Panel } from "./Panel";

createRoot(document.getElementById("root") as HTMLElement).render(
    <TooltipProvider>
        <Panel />
    </TooltipProvider>,
);
