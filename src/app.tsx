import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { SiteLayout } from "./components/site-layout";
import {
  loadAccountPage,
  loadDynamicDeckPage,
  loadGreekPage,
  loadHomePage,
  loadLatinPage,
  loadNotFoundPage,
  loadPhilosophyPage,
  loadStatsPage,
  loadTranslationHelperPage,
  loadImmersiveReaderPage,
} from "./route-preload";

const HomePage = lazy(async () => ({ default: (await loadHomePage()).HomePage }));
const GreekPage = lazy(async () => ({ default: (await loadGreekPage()).GreekPage }));
const LatinPage = lazy(async () => ({ default: (await loadLatinPage()).LatinPage }));
const TranslationHelperPage = lazy(async () => ({ default: (await loadTranslationHelperPage()).TranslationHelperPage }));
const ImmersiveReaderPage = lazy(async () => ({ default: (await loadImmersiveReaderPage()).ImmersiveReaderPage }));
const StatsPage = lazy(async () => ({ default: (await loadStatsPage()).StatsPage }));
const DynamicDeckPage = lazy(async () => ({ default: (await loadDynamicDeckPage()).DynamicDeckPage }));
const AccountPage = lazy(async () => ({ default: (await loadAccountPage()).AccountPage }));
const NotFoundPage = lazy(async () => ({ default: (await loadNotFoundPage()).NotFoundPage }));
const PhilosophyPage = lazy(async () => ({ default: (await loadPhilosophyPage()).PrivatePhilosophyPage }));

function RouteLoading() {
  return <main className="page-shell"><div className="study-loading panel-surface" role="status"><span className="loading-mark">Α</span><p>Opening your study materials…</p></div></main>;
}

export function App() {
  return (
    <Suspense fallback={<RouteLoading />}>
      <Routes>
        <Route path="philosophy-room-3836bc028f080806cf485665" element={<PhilosophyPage />} />
        <Route element={<SiteLayout />}>
<Route index element={<HomePage />} />
<Route path="greek" element={<GreekPage />} />
<Route path="latin" element={<LatinPage />} />
<Route path="translation-helper" element={<TranslationHelperPage />} />
<Route path="immersive-reader" element={<ImmersiveReaderPage />} />
<Route path="latin/passive-indicative-paradigms" element={<Navigate to="/latin" replace />} />
<Route path="stats" element={<StatsPage />} />
<Route path="decks/:slug" element={<DynamicDeckPage />} />
<Route path="account" element={<AccountPage />} />
<Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
