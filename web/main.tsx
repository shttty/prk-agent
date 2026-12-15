import { createRoot } from "react-dom/client";
import { I18nextProvider } from "react-i18next";
import { i18n, t } from "./i18n/assemble-i18n.ts";
import { loadPageLanguage } from "./i18n/load-page-language.ts";
import "@mantine/core/styles.css";
import "./design-system/tokens/fonts.css";
import App from "./shell/page/App.tsx";
import { createWorkbenchStore } from "./workbench/store/assemble-workbench-store.ts";
import ThemeProvider from "./design-system/theme/ThemeProvider.tsx";
import { WorkbenchContext } from "./workbench/subscription/workbench-context.ts";
import { SessionDragProvider } from "./sessions/drag/SessionDragProvider.tsx";
import "./design-system/tokens/tokens.css";
import "./design-system/element-styles/element-styles.css";

await loadPageLanguage();
document.title = t("shell.topbar.title");
document.querySelector('meta[name="description"]')?.setAttribute("content", t("language.page.description"));
const store = createWorkbenchStore();
const root = document.getElementById("root");
if (!root) throw new Error("index.html has no #root element.");
createRoot(root).render(
  <I18nextProvider i18n={i18n}>
    <ThemeProvider api={store.actions.api}>
      <WorkbenchContext.Provider value={store}><SessionDragProvider><App store={store} /></SessionDragProvider></WorkbenchContext.Provider>
    </ThemeProvider>
  </I18nextProvider>,
);
