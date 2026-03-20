import type { Writable } from "node:stream";

import { renderToPipeableStream } from "react-dom/server";
import { Provider } from "react-redux";
import { StaticRouter } from "react-router";
import { combineReducers, legacy_createStore as createStore } from "redux";
import { reducer as formReducer } from "redux-form";

import { AppContainer } from "@web-speed-hackathon-2026/client/src/containers/AppContainer";
import { type SSRData, SSRDataProvider } from "@web-speed-hackathon-2026/client/src/context/SSRDataContext";

function createSSRStore() {
  const rootReducer = combineReducers({
    form: formReducer,
  });
  return createStore(rootReducer);
}

interface SSRResult {
  pipe: (dest: Writable) => void;
  abort: () => void;
}

export function renderApp(
  url: string,
  ssrData: SSRData,
  onShellReady: (result: SSRResult) => void,
  onShellError: (error: unknown) => void,
  onError: (error: unknown) => void,
  options?: { activeUser?: Models.User | null },
): { abort: () => void } {
  const store = createSSRStore();

  const { pipe, abort } = renderToPipeableStream(
    <SSRDataProvider value={ssrData}>
      <Provider store={store}>
        <StaticRouter location={url}>
          <AppContainer initialActiveUser={options?.activeUser ?? null} />
        </StaticRouter>
      </Provider>
    </SSRDataProvider>,
    {
      onShellReady() {
        onShellReady({ pipe, abort });
      },
      onShellError(error) {
        onShellError(error);
      },
      onError(error) {
        onError(error);
      },
    },
  );

  return { abort };
}
