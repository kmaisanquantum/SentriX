import { requireTenant, scoped } from "@/lib/tenant";
import { prisma } from "@/lib/prisma";
import { companyNotificationWhere } from "@/lib/notifications";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/utils";
import { MarkReadButton, MarkAllReadButton } from "./mark-read";

export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const actor = await requireTenant();
  const scope = scoped(actor);

  const notifications = await prisma.notification.findMany({
    where: companyNotificationWhere(scope.companyId, actor.userId),
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  const unread = notifications.filter((n) => !n.readAt).length;

  return (
    <div>
      <PageHeader
        title="Notifications"
        description="Company announcements and system updates."
        actions={unread > 0 ? <MarkAllReadButton /> : null}
      />

      <Card>
        {notifications.length === 0 ? (
          <EmptyState title="No notifications" description="You're all caught up." />
        ) : (
          <CardContent className="divide-y divide-slate-100 p-0">
            {notifications.map((n) => (
              <div key={n.id} className={`flex items-start justify-between gap-3 px-5 py-4 ${n.readAt ? "" : "bg-blue-50/40"}`}>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-slate-900">{n.title}</p>
                    {!n.readAt ? <Badge tone="blue">New</Badge> : null}
                    <Badge tone="slate">{n.type}</Badge>
                  </div>
                  {n.body ? <p className="mt-1 text-sm text-slate-600">{n.body}</p> : null}
                  <p className="mt-1 text-xs text-slate-400">{formatDateTime(n.createdAt)}</p>
                </div>
                {!n.readAt ? <MarkReadButton notificationId={n.id} /> : null}
              </div>
            ))}
          </CardContent>
        )}
      </Card>
    </div>
  );
}
