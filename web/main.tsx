import { createRoot } from "react-dom/client";
import "@mantine/core/styles.css";
import "./design-system/tokens/fonts.css";
import App from "./shell/page/App.tsx";
import { createWorkbenchStore } from "./workbench/store/assemble-workbench-store.ts";
import ThemeProvider from "./design-system/theme/ThemeProvider.tsx";
import { WorkbenchContext } from "./workbench/subscription/workbench-context.ts";
import { SessionDragProvider } from "./sessions/drag/SessionDragProvider.tsx";
import "./design-system/tokens/tokens.css";
import "./design-system/element-styles/element-styles.css";
const store = createWorkbenchStore();
const root = document.getElementById("root");
if (!root) throw new Error("index.html has no #root element.");
createRoot(root).render(
  <ThemeProvider api={store.actions.api}>
    <WorkbenchContext.Provider value={store}><SessionDragProvider><App store={store} /></SessionDragProvider></WorkbenchContext.Provider>
  </ThemeProvider>,
);
