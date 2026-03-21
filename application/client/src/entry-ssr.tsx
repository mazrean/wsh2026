import { Readable, type Writable } from "node:stream";

import { renderToStringAsync } from "preact-render-to-string";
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

  let aborted = false;

  renderToStringAsync(
    <SSRDataProvider value={ssrData}>
      <Provider store={store}>
        <StaticRouter location={url}>
          <AppContainer initialActiveUser={options?.activeUser ?? null} />
        </StaticRouter>
      </Provider>
    </SSRDataProvider>,
  ).then(
    (html) => {
      if (aborted) return;
      const readable = Readable.from([html]);
      onShellReady({
        pipe: (dest: Writable) => readable.pipe(dest),
        abort: () => readable.destroy(),
      });
    },
    (error) => {
      if (aborted) return;
      onShellError(error);
      onError(error);
    },
  );

  return { abort: () => { aborted = true; } };
}
