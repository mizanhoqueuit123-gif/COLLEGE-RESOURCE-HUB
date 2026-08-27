import { useAuth } from "@/_core/hooks/useAuth";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { startLogin } from "@/const";
import { useIsMobile } from "@/hooks/useMobile";
import { ArrowLeft, Bookmark, BookOpen, Cpu, FolderOpen, Home, LayoutDashboard, LogOut, PanelLeft, ScanSearch, Upload, UserRound, Users } from "lucide-react";
import { CSSProperties, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { DashboardLayoutSkeleton } from './DashboardLayoutSkeleton';
import { Button } from "./ui/button";
import { getCsrfHeaders } from "@/lib/csrf";

const getMenuItems = (isAdmin: boolean) => [
  { icon: UserRound, label: "Your profile", path: "/profile" },
  { icon: Bookmark, label: "Saved materials", path: "/saved-materials" },
  { icon: FolderOpen, label: "My uploads", path: "/my-uploads" },
  { icon: Cpu, label: "IoT Lab", path: "/iot-lab" },
  { icon: ScanSearch, label: "Component Scanner", path: "/component-scanner" },
  { icon: BookOpen, label: "AEIE Study Hub", path: "/aeie-hub" },
  ...(isAdmin ? [{ icon: LayoutDashboard, label: "Admin dashboard", path: "/dashboard" }] : []),
  { icon: Upload, label: "Submit notes", path: "/submit" },
  { icon: BookOpen, label: "Resource catalogue", path: "/resources" },
];

const SIDEBAR_WIDTH_KEY = "sidebar-width";
const DEFAULT_WIDTH = 280;
const MIN_WIDTH = 200;
const MAX_WIDTH = 480;

export default function DashboardLayout({
  children,
  hideAdminNavigation = false,
}: {
  children: React.ReactNode;
  hideAdminNavigation?: boolean;
}) {
  const [sidebarWidth, setSidebarWidth] = useState(() => {
    const saved = localStorage.getItem(SIDEBAR_WIDTH_KEY);
    return saved ? parseInt(saved, 10) : DEFAULT_WIDTH;
  });
  const { loading, user, refresh } = useAuth();
  const [localEmail, setLocalEmail] = useState("");
  const [localPassword, setLocalPassword] = useState("");
  const [localAuthError, setLocalAuthError] = useState<string | null>(null);
  const [isLocalSigningIn, setIsLocalSigningIn] = useState(false);

  const signInLocally = async (event: React.FormEvent) => {
    event.preventDefault();
    setLocalAuthError(null);
    setIsLocalSigningIn(true);
    try {
      const response = await fetch("/api/local-auth/login", { method: "POST", headers: { "Content-Type": "application/json", ...getCsrfHeaders() }, credentials: "include", body: JSON.stringify({ email: localEmail, password: localPassword }) });
      if (!response.ok) { const payload = await response.json().catch(() => null); throw new Error(payload?.error || "Unable to sign in."); }
      await refresh();
    } catch (error) {
      setLocalAuthError(error instanceof Error ? error.message : "Unable to sign in.");
    } finally { setIsLocalSigningIn(false); }
  };

  useEffect(() => {
    localStorage.setItem(SIDEBAR_WIDTH_KEY, sidebarWidth.toString());
  }, [sidebarWidth]);

  if (loading) {
    return <DashboardLayoutSkeleton />
  }

  if (!user) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="flex flex-col items-center gap-8 p-8 max-w-md w-full">
          <div className="flex flex-col items-center gap-6">
            <h1 className="text-2xl font-semibold tracking-tight text-center">
              Sign in to continue
            </h1>
            <p className="text-sm text-muted-foreground text-center max-w-sm">
              Access to this dashboard requires authentication. Continue to launch the login flow.
            </p>
          </div>
          <Button
            onClick={() => startLogin()}
            size="lg"
            className="w-full shadow-lg hover:shadow-xl transition-all"
          >
            Sign in
          </Button>
          <details className="w-full rounded-xl border border-slate-200 bg-slate-50 p-4 text-left">
            <summary className="cursor-pointer text-sm font-semibold text-slate-700">Use a local team account</summary>
            <p className="mt-2 text-xs leading-5 text-slate-500">Use the secure local credentials supplied by the Super Admin. Local Admins and Contributors can submit resources, while publication and platform management remain restricted.</p>
            <form onSubmit={signInLocally} className="mt-3 space-y-3">
              <label className="block text-xs font-semibold text-slate-600">Email<input type="email" autoComplete="username" value={localEmail} onChange={event => setLocalEmail(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" required /></label>
              <label className="block text-xs font-semibold text-slate-600">Password<input type="password" autoComplete="current-password" value={localPassword} onChange={event => setLocalPassword(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" required /></label>
              {localAuthError ? <p role="alert" className="text-xs font-medium text-red-600">{localAuthError}</p> : null}
              <Button type="submit" disabled={isLocalSigningIn || localPassword.length < 14} className="w-full bg-[#0b4eb3] hover:bg-[#062b6f]">{isLocalSigningIn ? "Signing in…" : "Sign in with local account"}</Button>
            </form>
          </details>
        </div>
      </div>
    );
  }

  return (
    <SidebarProvider
      style={
        {
          "--sidebar-width": `${sidebarWidth}px`,
        } as CSSProperties
      }
    >
      <DashboardLayoutContent setSidebarWidth={setSidebarWidth} hideAdminNavigation={hideAdminNavigation}>
        {children}
      </DashboardLayoutContent>
    </SidebarProvider>
  );
}

type DashboardLayoutContentProps = {
  children: React.ReactNode;
  setSidebarWidth: (width: number) => void;
  hideAdminNavigation: boolean;
};

function DashboardLayoutContent({
  children,
  setSidebarWidth,
  hideAdminNavigation,
}: DashboardLayoutContentProps) {
  const { user, logout } = useAuth();
  const [location] = useLocation();
  const { state, toggleSidebar } = useSidebar();
  const isCollapsed = state === "collapsed";
  const [isResizing, setIsResizing] = useState(false);
  const sidebarRef = useRef<HTMLDivElement>(null);
  const menuItems = getMenuItems(!hideAdminNavigation && user?.institutionRole === "super_admin");
  const activeMenuItem = menuItems.find(item => item.path === location.split("?")[0]);
  const isMobile = useIsMobile();

  useEffect(() => {
    if (isCollapsed) {
      setIsResizing(false);
    }
  }, [isCollapsed]);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return;

      const sidebarLeft = sidebarRef.current?.getBoundingClientRect().left ?? 0;
      const newWidth = e.clientX - sidebarLeft;
      if (newWidth >= MIN_WIDTH && newWidth <= MAX_WIDTH) {
        setSidebarWidth(newWidth);
      }
    };

    const handleMouseUp = () => {
      setIsResizing(false);
    };

    if (isResizing) {
      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";
    }

    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
  }, [isResizing, setSidebarWidth]);

  return (
    <>
      <div className="relative" ref={sidebarRef}>
        <Sidebar
          collapsible="icon"
          className="border-r-0"
          disableTransition={isResizing}
        >
          <SidebarHeader className="gap-2 px-2 py-2">
            <div className="flex items-center gap-3 px-2 transition-all w-full">
              <button
                onClick={toggleSidebar}
                className="h-8 w-8 flex items-center justify-center hover:bg-accent rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring shrink-0"
                aria-label="Toggle navigation"
              >
                <PanelLeft className="h-4 w-4 text-muted-foreground" />
              </button>
              {!isCollapsed ? (
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-semibold tracking-tight truncate">
                    Navigation
                  </span>
                </div>
              ) : null}
            </div>
            <Link href="/" className="flex h-9 items-center gap-2 rounded-lg bg-blue-50 px-2.5 text-xs font-semibold text-[#062b6f] transition hover:bg-blue-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0" aria-label="Back to public home"><ArrowLeft size={15} /><span className="group-data-[collapsible=icon]:hidden">Back to public hub</span></Link>
          </SidebarHeader>

          <SidebarContent className="gap-0">
            <SidebarMenu className="px-2 py-1">
              {menuItems.map(item => {
                const isActive = location === item.path;
                return (
                  <SidebarMenuItem key={item.path}>
                    <SidebarMenuButton
                      asChild
                      isActive={isActive}
                      tooltip={item.label}
                      className={`h-10 transition-all font-normal`}
                    >
                      <Link href={item.path === "/resources" ? `/resources?returnTo=${encodeURIComponent(location.split("?")[0])}` : item.path}>
                        <item.icon
                          className={`h-4 w-4 ${isActive ? "text-primary" : ""}`}
                        />
                        <span>{item.label}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarContent>

          <SidebarFooter className="p-3">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-3 rounded-lg px-1 py-1 hover:bg-accent/50 transition-colors w-full text-left group-data-[collapsible=icon]:justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <Avatar className="h-9 w-9 border shrink-0">
                    <AvatarFallback className="text-xs font-medium">
                      {user?.email?.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0 group-data-[collapsible=icon]:hidden">
                    <p className="text-sm font-medium truncate leading-none">
                      {user?.email?.split("@")[0] || "-"}
                    </p>
                    <p className="text-xs text-muted-foreground truncate mt-1.5">
                      {user?.email || "-"}
                    </p>
                  </div>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem
                  onClick={logout}
                  className="cursor-pointer text-destructive focus:text-destructive"
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  <span>Sign out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarFooter>
        </Sidebar>
        <div
          className={`absolute top-0 right-0 w-1 h-full cursor-col-resize hover:bg-primary/20 transition-colors ${isCollapsed ? "hidden" : ""}`}
          onMouseDown={() => {
            if (isCollapsed) return;
            setIsResizing(true);
          }}
          style={{ zIndex: 50 }}
        />
      </div>

      <SidebarInset>
        {isMobile && (
          <div className="flex border-b h-14 items-center justify-between bg-background/95 px-2 backdrop-blur supports-[backdrop-filter]:backdrop-blur sticky top-0 z-40">
            <div className="flex items-center gap-2">
              <SidebarTrigger className="h-9 w-9 rounded-lg bg-background" />
              <div className="flex items-center gap-3">
                <div className="flex flex-col gap-1">
                  <span className="tracking-tight text-foreground">
                    {activeMenuItem?.label ?? "Menu"}
                  </span>
                </div>
              </div>
            </div>
            <Link href="/" aria-label="Back to public home" className="ml-auto grid h-9 w-9 place-items-center rounded-lg bg-blue-50 text-[#062b6f] transition hover:bg-blue-100"><Home size={17} /></Link>
          </div>
        )}
        <main className="flex-1 p-4">{children}</main>
      </SidebarInset>
    </>
  );
}
