import { useEffect, useState } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  LogOut,
  Home,
  Compass,
  CalendarClock,
  Clapperboard,
  BookMarked,
  ClipboardList,
  MessageSquare,
  Shield,
  Moon,
  Sun,
  Search,
  ChevronDown,
  User,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/shared/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/shared/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu";
import { useAuthStore } from "@/features/auth";
import { useThemeStore, resolveEffectiveTheme } from "@/features/theme";
import { NotificationBell } from "@/features/notifications";
import { SearchCommand } from "@/features/search";
import { t } from "@/shared/i18n";

const LOGO_LIGHT = "https://www.slntech.com.br/logo-light.svg";
const LOGO_DARK = "https://www.slntech.com.br/logo-dark.svg";

/** Páginas cujo topo é trailer/arte de ponta a ponta: header começa transparente. */
function isImmersive(pathname: string) {
  return (
    pathname === "/" ||
    pathname.startsWith("/movie/") ||
    pathname.startsWith("/tv/") ||
    pathname === "/retrospectiva"
  );
}

type NavTo =
  | "/"
  | "/library"
  | "/explore"
  | "/upcoming"
  | "/watchlist"
  | "/requests"
  | "/feed"
  | "/admin/requests";

interface NavItem {
  to: NavTo;
  label: string;
  icon: LucideIcon;
}

const NAV: NavItem[] = [
  { to: "/", label: t("Início"), icon: Home },
  { to: "/library", label: t("Catálogo"), icon: Clapperboard },
  { to: "/explore", label: t("Explorar"), icon: Compass },
  { to: "/upcoming", label: t("Em breve"), icon: CalendarClock },
  { to: "/watchlist", label: t("Minha lista"), icon: BookMarked },
  { to: "/requests", label: t("Pedidos"), icon: ClipboardList },
  { to: "/feed", label: t("Feed"), icon: MessageSquare },
];

const ADMIN_ITEM: NavItem = {
  to: "/admin/requests",
  label: "Admin",
  icon: Shield,
};

/** Abas da barra inferior no celular (as demais ficam no menu do avatar). */
const MOBILE_TABS: NavTo[] = [
  "/",
  "/library",
  "/watchlist",
  "/requests",
  "/feed",
];

function useScrolled(threshold = 8) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > threshold);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [threshold]);
  return scrolled;
}

/**
 * Header no estilo Netflix: fixo, transparente sobre o trailer do topo
 * (com degradê para legibilidade) e sólido ao rolar ou nas outras páginas.
 * No celular, a navegação vai para uma barra de abas fixa embaixo.
 */
export function ProtectedHeader() {
  const user = useAuthStore((s) => s.user);
  const profile = useAuthStore((s) => s.profile);
  const isAdmin = useAuthStore((s) => s.isAdmin);
  const logout = useAuthStore((s) => s.logout);
  const mode = useThemeStore((s) => s.mode);
  const toggle = useThemeStore((s) => s.toggle);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const scrolled = useScrolled();
  const [searchOpen, setSearchOpen] = useState(false);

  const displayName = profile?.display_name ?? user?.email ?? "";
  const avatarUrl = profile?.avatar_url ?? undefined;
  const initials = displayName
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  const effective = resolveEffectiveTheme(mode);

  // Transparente só no topo de páginas imersivas; o texto fica branco por
  // cima do vídeo independentemente do tema.
  const overlay = isImmersive(pathname) && !scrolled;
  const navItems = isAdmin() ? [...NAV, ADMIN_ITEM] : NAV;
  const current = navItems.find(
    (n) =>
      pathname === n.to ||
      pathname.startsWith(`${n.to}/`) ||
      // Admin tem abas (pedidos, usuários): qualquer /admin/* marca o item.
      (n.to === "/admin/requests" && pathname.startsWith("/admin/")),
  );

  const handleLogout = async () => {
    await logout();
    queryClient.clear();
    navigate({ to: "/login" });
  };

  return (
    <>
      <header
        className={`vt-header fixed inset-x-0 top-0 z-50 transition-colors duration-500 ${
          overlay
            ? "bg-gradient-to-b from-black/75 via-black/30 to-transparent text-white"
            : "bg-background/95 text-foreground shadow-[0_1px_0_0_var(--border)] backdrop-blur-md"
        }`}
      >
        <div className="flex h-16 items-center gap-6 px-4 sm:px-[4%] mt-[var(--safe-top)]">
          <Link to="/" className="shrink-0" aria-label={t("Início")}>
            <img
              src={overlay || effective === "dark" ? LOGO_LIGHT : LOGO_DARK}
              alt="CineDash"
              className="h-8 sm:h-9"
            />
          </Link>

          {/* Desktop largo: links em texto, como na Netflix */}
          <nav className="hidden lg:flex items-center gap-1 text-sm">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`rounded-full px-3.5 py-1.5 transition-colors ${
                  current?.to === item.to
                    ? overlay
                      ? "bg-white/20 font-semibold text-white backdrop-blur-sm"
                      : "bg-foreground/10 font-semibold"
                    : overlay
                      ? "text-white/75 hover:text-white/95"
                      : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {/* Tablet: menu "Navegar" */}
          <div className="hidden md:block lg:hidden">
            <DropdownMenu>
              <DropdownMenuTrigger className="flex items-center gap-1 text-sm font-semibold outline-none">
                {current?.label ?? t("Navegar")}
                <ChevronDown className="size-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-48">
                {navItems.map(({ to, label, icon: Icon }) => (
                  <DropdownMenuItem key={to} onClick={() => navigate({ to })}>
                    <Icon className="size-4" />
                    {label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <Button
              variant="ghost"
              size="sm"
              aria-label={t("Buscar")}
              onClick={() => setSearchOpen(true)}
              className={overlay ? "hover:bg-white/15 hover:text-white" : ""}
            >
              <Search className="size-5" />
            </Button>
            <NotificationBell />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  className="flex items-center gap-1 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label={t("Menu da conta")}
                >
                  <Avatar className="size-8 rounded-md">
                    <AvatarImage src={avatarUrl} alt={displayName} />
                    <AvatarFallback className="rounded-md text-xs">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                  <ChevronDown className="hidden sm:block size-4 opacity-80" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <div className="px-2 py-1.5">
                  <p className="text-sm font-medium truncate">{displayName}</p>
                  <p className="text-xs text-muted-foreground truncate">
                    {user?.email}
                  </p>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => navigate({ to: "/profile" })}>
                  <User className="size-4" />
                  {t("Perfil")}
                </DropdownMenuItem>
                {/* No celular, o que não cabe na barra de abas fica aqui */}
                {navItems
                  .filter((n) => !MOBILE_TABS.includes(n.to))
                  .map(({ to, label, icon: Icon }) => (
                    <DropdownMenuItem
                      key={to}
                      className="md:hidden"
                      onClick={() => navigate({ to })}
                    >
                      <Icon className="size-4" />
                      {label}
                    </DropdownMenuItem>
                  ))}
                <DropdownMenuItem onClick={toggle}>
                  {effective === "dark" ? (
                    <Sun className="size-4" />
                  ) : (
                    <Moon className="size-4" />
                  )}
                  {effective === "dark" ? t("Tema claro") : t("Tema escuro")}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout}>
                  <LogOut className="size-4" />
                  {t("Sair")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <SearchCommand open={searchOpen} onOpenChange={setSearchOpen} />

      <MobileTabBar
        items={navItems.filter((n) => MOBILE_TABS.includes(n.to))}
        currentTo={current?.to}
      />
    </>
  );
}

function MobileTabBar({
  items,
  currentTo,
}: {
  items: NavItem[];
  currentTo?: NavTo;
}) {
  return (
    <nav
      aria-label={t("Navegação principal")}
      className="vt-tabbar fixed inset-x-0 bottom-0 z-50 border-t bg-background/95 backdrop-blur-md md:hidden pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="flex h-14 items-stretch">
        {items.map(({ to, label, icon: Icon }) => {
          const active = currentTo === to;
          return (
            <li key={to} className="flex-1">
              <Link
                to={to}
                aria-current={active ? "page" : undefined}
                className={`flex h-full flex-col items-center justify-center gap-0.5 text-[10px] transition-colors ${
                  active
                    ? "text-foreground font-semibold"
                    : "text-muted-foreground"
                }`}
              >
                <Icon className={`size-5 ${active ? "stroke-[2.5]" : ""}`} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
