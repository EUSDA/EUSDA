import { useState } from "react";
import {
  LayoutDashboard,
  Settings,
  Users,
  FileText,
  BarChart3,
  LogOut,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Link, useLocation, useNavigate } from "react-router-dom";
import ThemeToggle from "./ThemeToggle";
import { useAuth } from "@/hooks/useAuth";

const navItems = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Transactions", href: "/transactions", icon: FileText },
  { label: "Review queue", href: "/review-queue", icon: Users },
  { label: "Categories", href: "/categories", icon: Settings },
  { label: "Analytics", href: "/analytics", icon: BarChart3 },
  { label: "Reports", href: "/reports", icon: FileText },
];

export default function SidebarNav() {
  const [isExpanded, setIsExpanded] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { logout } = useAuth();

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <div
      className={cn(
        "fixed left-4 top-1/2 z-50 hidden -translate-y-1/2 md:flex",
        "flex-col items-start gap-8"
      )}
    >
      {/* Theme toggle (top) */}
      <div
        className={cn(
          "flex h-20 w-12 items-center justify-center rounded-full",
          "border border-green-300 bg-background/85 backdrop-blur-lg",
          "shadow-lg shadow-black/5",
          "transition-all duration-300 ease-out",
          "hover:scale-105 hover:border-primary/40 hover:shadow-primary/10"
        )}
      >
        <ThemeToggle />
      </div>

      {/* Middle sidebar — glassmorphism, floats over content on hover without layout shift */}
      <aside
        onMouseEnter={() => setIsExpanded(true)}
        onMouseLeave={() => setIsExpanded(false)}
        className={cn(
          "flex flex-col rounded-2xl",
          "border border-white/50 bg-white/45 backdrop-blur-xl backdrop-saturate-150",
          "dark:border-white/15 dark:bg-emerald-950/40",
          "ring-1 ring-black/5 dark:ring-white/5",
          "shadow-[0_8px_32px_rgba(0,0,0,0.08)] dark:shadow-[0_8px_32px_rgba(0,0,0,0.42)]",
          "transition-[width,background-color,box-shadow] duration-500 ease-in-out",
          isExpanded ? "w-56 transition-width duration-500" : "w-14"
        )}
      >
        <nav className="flex flex-col gap-1 p-2" aria-label="Sidebar navigation">
          {navItems.map((item) => (
            <SidebarLink
              key={item.href}
              {...item}
              isExpanded={isExpanded}
              isActive={pathname === item.href}
            />
          ))}
        </nav>
      </aside>

      {/* Logout button (bottom, independent) */}
      <button
        type="button"
        onClick={handleLogout}
        aria-label="Log out"
        title="Log out"
        className={cn(
          "flex h-12 w-12 items-center justify-center rounded-full",
          "border border-border bg-background/85 backdrop-blur-lg",
          "text-muted-foreground",
          "shadow-lg shadow-black/5",
          "transition-all duration-300 ease-out",
          "hover:scale-105 hover:border-destructive/40 hover:text-destructive hover:shadow-destructive/10",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        )}
      >
        <LogOut className="h-5 w-5 rotate-180" />
      </button>
    </div>
  );
}

function SidebarLink({
  label,
  href,
  icon: Icon,
  isExpanded,
  isActive,
  variant = "default",
}) {
  return (
    <Link
      to={href}
      title={!isExpanded ? label : undefined}
      className={cn(
        "group flex h-10 items-center overflow-hidden rounded-lg px-2.5 text-foreground/90 transition-colors",
        "hover:bg-primary/15 hover:text-foreground dark:hover:bg-primary/20",
        isActive &&
          "bg-primary/20 font-semibold text-foreground shadow-xs dark:bg-primary/25",
        variant === "danger" && "hover:bg-destructive/15 hover:text-destructive"
      )}
    >
      <Icon className="h-5 w-5 shrink-0" />
      <span
        className={cn(
          "ml-3 whitespace-nowrap text-sm font-medium transition-opacity duration-200",
          "[text-shadow:0_1px_1px_rgba(255,255,255,0.55)] dark:[text-shadow:0_1px_2px_rgba(0,0,0,0.8)]",
          isExpanded ? "opacity-100" : "opacity-0"
        )}
      >
        {label}
      </span>
    </Link>
  );
}
