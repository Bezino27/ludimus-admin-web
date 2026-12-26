import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import AdminLayout from "./components/layout/AdminLayout";
import ClubProvider from "./context/ClubProvider";
import { sectionCapabilities } from "./context/clubAccess";
import ClubSectionRoute from "./components/layout/ClubSectionRoute";
import ProtectedRoute from "./components/layout/ProtectedRoute";
import DashboardPage from "./pages/DashboardPage";
import LoginPage from "./pages/LoginPage";
import PollCreatePage from "./pages/polls/PollCreatePage";
import PollDetailPage from "./pages/polls/PollDetailPage";
import PollEditPage from "./pages/polls/PollEditPage";
import PollsListPage from "./pages/polls/PollsListPage";
import PageCreatePage from "./pages/pages/PageCreatePage";
import PageDetailPage from "./pages/pages/PageDetailPage";
import PagesListPage from "./pages/pages/PagesListPage";
import PostCreatePage from "./pages/posts/PostCreatePage";
import PostEditPage from "./pages/posts/PostEditPage";
import PostsListPage from "./pages/posts/PostsListPage";
import ClubInfoPage from "./pages/club-info/ClubInfoPage";
import CategoriesPage from "./pages/categories/CategoriesPage";
import SportsDataPage from "./pages/sports-data/SportsDataPage";
import PlayersPage from "./pages/players/PlayersPage";
import PartnersPage from "./pages/partners/PartnersPage";
import MembershipsPage from "./pages/memberships/MembershipsPage";
import MembershipDetailPage from "./pages/memberships/MembershipDetailPage";

const AnalyticsPage = lazy(() => import("./pages/analytics/AnalyticsPage"));
const RecruitmentListPage = lazy(() => import("./pages/recruitment/RecruitmentListPage"));
const RecruitmentDetailPage = lazy(() => import("./pages/recruitment/RecruitmentDetailPage"));
const RecruitmentTemplatesPage = lazy(() => import("./pages/recruitment/RecruitmentTemplatesPage"));
const RecruitmentSettingsPage = lazy(() => import("./pages/recruitment/RecruitmentSettingsPage"));

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        <Route
          path="/"
          element={
            <ProtectedRoute>
              <ClubProvider>
                <AdminLayout />
              </ClubProvider>
            </ProtectedRoute>
          }
        >
          <Route index element={<DashboardPage />} />
          <Route element={<Suspense fallback={<p role="status">Načítavam analytiku…</p>}><ClubSectionRoute capability={sectionCapabilities.analytics} /></Suspense>}>
            <Route path="analytics" element={<AnalyticsPage />} />
          </Route>

          <Route element={<ClubSectionRoute capability={sectionCapabilities.posts} />}>
            <Route path="posts" element={<PostsListPage />} />
            <Route path="posts/create" element={<PostCreatePage />} />
            <Route path="posts/:id/edit" element={<PostEditPage />} />
          </Route>

          <Route element={<ClubSectionRoute capability={sectionCapabilities.pages} />}>
            <Route path="pages" element={<PagesListPage />} />
            <Route path="pages/new" element={<PageCreatePage />} />
            <Route path="pages/:id" element={<PageDetailPage />} />
            <Route path="admin/pages/new" element={<PageCreatePage />} />
            <Route path="admin/pages/:id" element={<PageDetailPage />} />
          </Route>

          <Route element={<ClubSectionRoute capability={sectionCapabilities.polls} />}>
            <Route path="polls" element={<PollsListPage />} />
            <Route path="polls/create" element={<PollCreatePage />} />
            <Route path="polls/:id" element={<PollDetailPage />} />
            <Route path="polls/:id/edit" element={<PollEditPage />} />
          </Route>

          <Route element={<ClubSectionRoute capability={sectionCapabilities["club-info"]} />}>
            <Route path="club-info" element={<ClubInfoPage />} />
          </Route>
          <Route element={<ClubSectionRoute capability={sectionCapabilities.partners} />}>
            <Route path="partners" element={<PartnersPage />} />
          </Route>
          <Route element={<ClubSectionRoute capability={sectionCapabilities.categories} />}>
            <Route path="categories" element={<CategoriesPage />} />
          </Route>
          <Route element={<ClubSectionRoute capability={sectionCapabilities["sports-data"]} />}>
            <Route path="sports-data" element={<SportsDataPage />} />
          </Route>
          <Route element={<Suspense fallback={<p role="status">Načítavam nábor…</p>}><ClubSectionRoute capability={sectionCapabilities.recruitment} /></Suspense>}>
            <Route path="recruitment" element={<RecruitmentListPage />} />
            <Route path="recruitment/:id" element={<RecruitmentDetailPage />} />
          </Route>
          <Route element={<Suspense fallback={<p role="status">Načítavam šablóny…</p>}><ClubSectionRoute capability="recruitment.applications.manage" /></Suspense>}>
            <Route path="recruitment/templates" element={<RecruitmentTemplatesPage />} />
          </Route>
          <Route element={<Suspense fallback={<p role="status">Načítavam nastavenie…</p>}><ClubSectionRoute capability="recruitment.settings.manage" /></Suspense>}>
            <Route path="recruitment/settings" element={<RecruitmentSettingsPage />} />
          </Route>
          <Route element={<ClubSectionRoute capability={sectionCapabilities.users} />}>
            <Route path="users" element={<MembershipsPage />} />
            <Route path="users/:id" element={<MembershipDetailPage />} />
          </Route>
          <Route element={<ClubSectionRoute capability={sectionCapabilities.players} />}>
            <Route path="players" element={<PlayersPage />} />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
