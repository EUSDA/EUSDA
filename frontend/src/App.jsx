import { Routes, Route, Navigate, Outlet, Link } from "react-router-dom";
import { Suspense, lazy } from "react";
import { Loader2 } from "lucide-react";
import { Toaster } from "react-hot-toast";
import TopNavBar from "./components/navBar";
import SidebarNav from "./components/sideBarNav";
import { ProtectedRoute, PublicOnlyRoute } from "./components/RouteGuards";
import { useAuth } from "./hooks/useAuth";

const LoginPage = lazy(() => import("./pages/login"));
const DashboardPage = lazy(() => import("./pages/dashboard"));
const TransactionsPage = lazy(() => import("./pages/transactions"));
const ReviewQueuePage = lazy(() => import("./pages/review-queue"));
const CategoriesPage = lazy(() => import("./pages/categories"));

function PageLoader() {
  return (
    <div className="flex h-[calc(100vh-4rem)] items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}

function MainLayout() {
  const { user, logout } = useAuth();

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground lg:h-screen lg:overflow-hidden">
      <TopNavBar
        user={
          user
            ? {
                name: user.username,
                role: user.role,
              }
            : undefined
        }
        onLogout={logout}
      />
      <SidebarNav />
      <main className="flex-1 min-h-0 md:pl-20">
        <Outlet />
      </main>
    </div>
  );
}

export default function App() {
  return (
    <>
      <Toaster position="top-right" />
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route element={<PublicOnlyRoute />}>
            <Route path="/login" element={<LoginPage />} />
          </Route>

          <Route element={<ProtectedRoute />}>
            <Route element={<MainLayout />}>
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/transactions" element={<TransactionsPage />} />
              <Route path="/review-queue" element={<ReviewQueuePage />} />
              <Route path="/categories" element={<CategoriesPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </Suspense>
    </>
  );
}

function NotFoundPage() {
  return (
    <div className="flex h-[calc(100vh-4rem)] flex-col items-center justify-center gap-4">
      <h1 className="text-4xl font-bold">404</h1>
      <p className="text-muted-foreground">Page not found</p>
      <Link to="/dashboard" className="text-primary underline underline-offset-4">
        Go to dashboard
      </Link>
    </div>
  );
}
