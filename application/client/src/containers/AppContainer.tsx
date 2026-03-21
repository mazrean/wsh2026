import React, { Suspense, useCallback, useEffect, useState } from "react";
import { HelmetProvider } from "react-helmet";
import { Route, Routes, useLocation, useNavigate } from "react-router";

import { AppPage } from "@web-speed-hackathon-2026/client/src/components/application/AppPage";
import { TimelineSkeleton } from "@web-speed-hackathon-2026/client/src/components/foundation/Skeleton";
import { AuthModalContainer } from "@web-speed-hackathon-2026/client/src/containers/AuthModalContainer";
const NewPostModalContainer = React.lazy(() =>
  import("@web-speed-hackathon-2026/client/src/containers/NewPostModalContainer").then((m) => ({
    default: m.NewPostModalContainer,
  }))
);
import { fetchJSON, sendJSON } from "@web-speed-hackathon-2026/client/src/utils/fetchers";

import { TimelineContainer } from "./TimelineContainer";
import { PostContainer } from "./PostContainer";
import { UserProfileContainer } from "./UserProfileContainer";
const DirectMessageListContainer = React.lazy(() => import("./DirectMessageListContainer").then((m) => ({ default: m.DirectMessageListContainer })));
const DirectMessageContainer = React.lazy(() => import("./DirectMessageContainer").then((m) => ({ default: m.DirectMessageContainer })));
import { SearchContainer } from "./SearchContainer";
import { TermContainer } from "./TermContainer";
const CrokContainer = React.lazy(() =>
  import("./CrokContainer").then((m) => ({ default: m.CrokContainer }))
);
const NotFoundContainer = React.lazy(() => import("./NotFoundContainer").then((m) => ({ default: m.NotFoundContainer })));

type AppContainerProps = {
  initialActiveUser?: Models.User | null;
};

export const AppContainer = ({ initialActiveUser }: AppContainerProps = {}) => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  const [activeUser, setActiveUser] = useState<Models.User | null>(initialActiveUser ?? null);
  useEffect(() => {
    if (initialActiveUser !== undefined) return;

    void fetchJSON<Models.User>("/api/v1/me")
      .then((user) => {
        setActiveUser(user);
      })
      .catch(() => {});
  }, [initialActiveUser, setActiveUser]);
  const handleLogout = useCallback(async () => {
    await sendJSON("/api/v1/signout", {});
    setActiveUser(null);
    navigate("/");
  }, [navigate]);

  const authModalId = "auth-modal";
  const newPostModalId = "new-post-modal";

  return (
    <HelmetProvider>
      <AppPage
        activeUser={activeUser}
        authModalId={authModalId}
        newPostModalId={newPostModalId}
        onLogout={handleLogout}
      >
        <Suspense fallback={<TimelineSkeleton count={5} />}>
          <Routes>
            <Route element={<TimelineContainer />} path="/" />
            <Route
              element={
                <DirectMessageListContainer activeUser={activeUser} authModalId={authModalId} />
              }
              path="/dm"
            />
            <Route
              element={<DirectMessageContainer activeUser={activeUser} authModalId={authModalId} />}
              path="/dm/:conversationId"
            />
            <Route element={<SearchContainer />} path="/search" />
            <Route element={<UserProfileContainer />} path="/users/:username" />
            <Route element={<PostContainer />} path="/posts/:postId" />
            <Route element={<TermContainer />} path="/terms" />
            <Route
              element={<CrokContainer activeUser={activeUser} authModalId={authModalId} />}
              path="/crok"
            />
            <Route element={<NotFoundContainer />} path="*" />
          </Routes>
        </Suspense>
      </AppPage>

      <AuthModalContainer id={authModalId} onUpdateActiveUser={setActiveUser} />
      <Suspense fallback={null}>
        <NewPostModalContainer id={newPostModalId} />
      </Suspense>
    </HelmetProvider>
  );
};
