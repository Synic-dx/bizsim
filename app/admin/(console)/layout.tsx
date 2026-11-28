import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/session";
import { getSelectedGame, listGames } from "@/actions/admin";
import { AdminProvider } from "@/components/admin/kit";
import AdminNav from "./AdminNav";
import { Notice } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin" };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!(await isAdmin())) redirect("/admin/login");
  const [games, sel] = await Promise.all([listGames(), getSelectedGame()]);
  const setupError = !games.ok ? games.error : !sel.ok ? sel.error : null;
  return (
    <AdminProvider game={sel.ok ? sel.data : null} games={games.ok ? games.data : []}>
      <div className="flex min-h-dvh">
        <AdminNav />
        <div className="min-w-0 flex-1 px-4 pb-6 pt-28 md:px-6 md:pt-6 lg:px-10">
          {setupError ? (
            <div className="mb-6">
              <Notice tone="error">
                Database problem: {setupError}. Check the Supabase env vars and that the migrations in supabase/migrations have been run.
              </Notice>
            </div>
          ) : null}
          {children}
        </div>
      </div>
    </AdminProvider>
  );
}
