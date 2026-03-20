import { hydrateRoot, createRoot } from "react-dom/client";
import { Provider } from "react-redux";
import { BrowserRouter } from "react-router";

import { AppContainer } from "@web-speed-hackathon-2026/client/src/containers/AppContainer";
import { type SSRData, SSRDataProvider } from "@web-speed-hackathon-2026/client/src/context/SSRDataContext";
import { store } from "@web-speed-hackathon-2026/client/src/store";

const ssrData: SSRData = (window as unknown as { __SSR_DATA__?: SSRData }).__SSR_DATA__ ?? {};
const initialActiveUser = (ssrData["__activeUser__"] as Models.User | undefined) ?? null;
delete ssrData["__activeUser__"];

const app = (
  <SSRDataProvider value={ssrData}>
    <Provider store={store}>
      <BrowserRouter>
        <AppContainer initialActiveUser={initialActiveUser} />
      </BrowserRouter>
    </Provider>
  </SSRDataProvider>
);

const container = document.getElementById("app")!;
if (container.childNodes.length > 0) {
  hydrateRoot(container, app);
} else {
  createRoot(container).render(app);
}
