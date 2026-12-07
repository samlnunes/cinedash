import { Link } from "@tanstack/react-router";
import { t } from "@/shared/i18n";

/** Abas do Admin: pedidos e usuários do servidor. */
export function AdminTabs() {
  const tabs = [
    { to: "/admin/requests", label: t("Pedidos") },
    { to: "/admin/users", label: t("Usuários") },
    { to: "/admin/servidor", label: t("Servidor") },
  ] as const;
  return (
    <nav className="flex gap-6 border-b text-sm font-medium">
      {tabs.map((tab) => (
        <Link
          key={tab.to}
          to={tab.to}
          className="-mb-px border-b-2 border-transparent pb-3 text-muted-foreground transition-colors hover:text-foreground"
          activeProps={{ className: "!border-foreground !text-foreground" }}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
