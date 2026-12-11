import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { Bell, ChevronDown, LogOut, Menu, Search, Settings, User, X } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const navLinkClassName = ({ isActive }) =>
    cn(
        "inline-flex h-9 items-center rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        isActive && "bg-accent text-accent-foreground"
    );

const iconButtonClassName =
    "relative inline-flex size-9 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function TopNavBar({
    brandName = "EUSDA",
    brandHref = "/dashboard",
    navItems = [],
    user, // { name, email, avatarUrl }
    unreadCount = 0,
    onSearch,
    onNotificationsClick, // bell logic comes in a later iteration
    onLogout,
    className,
}) {
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [query, setQuery] = useState("");
    const navigate = useNavigate();

    const closeMobileMenu = () => setIsMobileMenuOpen(false);

    const handleSearch = (event) => {
        event.preventDefault();
        const trimmed = query.trim();
        if (trimmed) onSearch?.(trimmed);
    };

    const handleLogout = async () => {
        // onLogout should clear the session/token
        await onLogout?.();
        navigate("/login", { replace: true });
    };

    return (
        <nav
            aria-label="Main navigation"
            className={cn(
                "sticky top-0 z-50 w-full border-b border-border bg-background/90 text-foreground shadow-sm backdrop-blur supports-[backdrop-filter]:bg-background/80",
                className
            )}
        >
            <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
                <div className="flex flex-wrap items-center gap-x-4 md:h-16 md:flex-nowrap">
                    <Link
                        to={brandHref}
                        className="flex h-16 shrink-0 items-center gap-2 rounded-md font-semibold tracking-tight text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        onClick={closeMobileMenu}
                    >
                        <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 p-1">
                            <img src="/eusda-logo.png" alt="EUSDA logo" className="h-full w-full object-contain" />
                        </span>
                        <span className="text-lg">{brandName}</span>
                    </Link>

                    {navItems.length > 0 && (
                        <div className="hidden items-center gap-1 md:flex">
                            {navItems.map((item) =>
                                item.submenu?.length ? (
                                    <details className="group relative" key={item.label}>
                                        <summary className="inline-flex h-9 cursor-pointer list-none items-center gap-1 rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                                            {item.label}
                                            <ChevronDown
                                                aria-hidden="true"
                                                className="size-4 transition-transform group-open:rotate-180"
                                            />
                                        </summary>
                                        <div className="absolute left-0 top-full z-50 mt-2 grid min-w-48 gap-1 rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-lg">
                                            {item.submenu.map((subItem) => (
                                                <NavLink
                                                    key={subItem.href}
                                                    to={subItem.href}
                                                    className={navLinkClassName}
                                                    onClick={(event) =>
                                                        event.currentTarget
                                                            .closest("details")
                                                            ?.removeAttribute("open")
                                                    }
                                                >
                                                    {subItem.label}
                                                </NavLink>
                                            ))}
                                        </div>
                                    </details>
                                ) : (
                                    <NavLink
                                        key={item.href}
                                        to={item.href}
                                        end={item.href === "/"}
                                        className={navLinkClassName}
                                    >
                                        {item.label}
                                    </NavLink>
                                )
                            )}
                        </div>
                    )}

                    {/* Second row on mobile, centred in the bar on desktop */}
                    <form
                        role="search"
                        onSubmit={handleSearch}
                        className="order-last w-full pb-3 md:order-none md:flex-1 md:pb-0"
                    >
                        <div className="relative mx-auto w-full md:max-w-md">
                            <Search
                                aria-hidden="true"
                                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                            />
                            <Input
                                type="search"
                                value={query}
                                onChange={(event) => setQuery(event.target.value)}
                                placeholder="Search..."
                                aria-label="Search"
                                className="pl-9"
                            />
                        </div>
                    </form>

                    <div className="ml-auto flex shrink-0 items-center gap-2">
                        <button
                            type="button"
                            className={iconButtonClassName}
                            onClick={onNotificationsClick}
                            aria-label={
                                unreadCount > 0
                                    ? `Notifications, ${unreadCount} unread`
                                    : "Notifications"
                            }
                        >
                            <Bell aria-hidden="true" className="size-5" />
                            {unreadCount > 0 && (
                                <span
                                    aria-hidden="true"
                                    className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold text-white"
                                >
                                    {unreadCount > 9 ? "9+" : unreadCount}
                                </span>
                            )}
                        </button>

                        <DropdownMenu>
                            <DropdownMenuTrigger
                                aria-label="Open account menu"
                                className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                                <Avatar className="size-9">
                                    <AvatarImage src={user?.avatarUrl} alt="" />
                                    <AvatarFallback>
                                        <User aria-hidden="true" className="size-5" />
                                    </AvatarFallback>
                                </Avatar>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-56">
                                <DropdownMenuGroup>
                                    <DropdownMenuLabel>
                                        <span className="block truncate">
                                            {user?.name ?? user?.username ?? "My account"}
                                        </span>
                                        {(user?.email || user?.role) && (
                                            <span className="block truncate text-xs font-normal capitalize text-muted-foreground">
                                                {user?.email || String(user.role).replace(/_/g, " ")}
                                            </span>
                                        )}
                                    </DropdownMenuLabel>
                                </DropdownMenuGroup>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem onClick={() => navigate("/notifications")}>
                                    <Bell aria-hidden="true" />
                                    Notifications
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => navigate("/settings")}>
                                    <Settings aria-hidden="true" />
                                    Account settings
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem variant="destructive" onClick={handleLogout}>
                                    <LogOut aria-hidden="true" />
                                    Log out
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>

                        {navItems.length > 0 && (
                            <button
                                type="button"
                                className={cn(iconButtonClassName, "md:hidden")}
                                onClick={() => setIsMobileMenuOpen((isOpen) => !isOpen)}
                                aria-label={isMobileMenuOpen ? "Close menu" : "Open menu"}
                                aria-expanded={isMobileMenuOpen}
                                aria-controls="mobile-navigation"
                            >
                                {isMobileMenuOpen ? (
                                    <X aria-hidden="true" className="size-5" />
                                ) : (
                                    <Menu aria-hidden="true" className="size-5" />
                                )}
                            </button>
                        )}
                    </div>
                </div>

                {isMobileMenuOpen && navItems.length > 0 && (
                    <div
                        id="mobile-navigation"
                        className="grid gap-1 border-t border-border py-3 md:hidden"
                    >
                        {navItems.map((item) =>
                            item.submenu?.length ? (
                                <details className="group" key={item.label}>
                                    <summary className="flex cursor-pointer list-none items-center justify-between rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground [&::-webkit-details-marker]:hidden">
                                        {item.label}
                                        <ChevronDown
                                            aria-hidden="true"
                                            className="size-4 transition-transform group-open:rotate-180"
                                        />
                                    </summary>
                                    <div className="grid gap-1 py-1 pl-4">
                                        {item.submenu.map((subItem) => (
                                            <NavLink
                                                key={subItem.href}
                                                to={subItem.href}
                                                className={navLinkClassName}
                                                onClick={closeMobileMenu}
                                            >
                                                {subItem.label}
                                            </NavLink>
                                        ))}
                                    </div>
                                </details>
                            ) : (
                                <NavLink
                                    key={item.href}
                                    to={item.href}
                                    end={item.href === "/"}
                                    className={navLinkClassName}
                                    onClick={closeMobileMenu}
                                >
                                    {item.label}
                                </NavLink>
                            )
                        )}
                    </div>
                )}
            </div>
        </nav>
    );
}

export default TopNavBar;