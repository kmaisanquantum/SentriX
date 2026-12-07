import { revalidatePath } from "next/cache";
import { requirePortal, portalScoped } from "@/lib/tenant";
import { prisma } from "@/lib/prisma";
import { companyNotificationWhere } from "@/lib/notifications";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { SubmitButton } from "@/components/ui/submit-button";
import { formatDateTime } from "@/lib/utils";
import { markNotificationRead, markAllNotificationsRead } from "../actions";

export const metadata = { title: "Notifications — Customer Portal" };

// Thin FormData wrappers so the shared actions can be used directly with <form>.
async function markReadAction(formData: FormData) {
  "use server";
  await markNotificationRead({ notificationId: String(formData.get("notificationId") ?? "") });
  revalidatePath("/portal/notifications");
  revalidatePath("/portal");
}

async function markAllReadAction() {
  "use server";
  await markAllNotificationsRead();
  revalidatePath("/portal/notifications");
  revalidatePath("/portal");
}

export default async function PortalNotificationsPage() {
  const actor = await requirePortal();
  const scope = portalScoped(actor);

  const notifications = await prisma.notification.findMany({
    where: companyNotificationWhere(scope.companyId, actor.userId),
    orderBy: { createdAt: "desc" },
  });

  const hasUnread = notifications.some((notification) => !notification.readAt);

  return (
    <>
      <PageHeader
        title="Notifications"
        description="Messages shared by your security provider."
        actions={
          hasUnread ? (
            <form action={markAllReadAction}>
              <SubmitButton variant="outline" size="sm" pendingLabel="Marking…">
                Mark all as read
              </SubmitButton>
            </form>
          ) : null
        }
      />

      <Card>
        {notifications.length === 0 ? (
          <EmptyState title="No notifications" description="You have no notifications right now." />
        ) : (
          <CardContent className="divide-y divide-slate-100 p-0">
            {notifications.map((notification) => (
              <div key={notification.id} className="flex items-start justify-between gap-4 px-5 py-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium text-slate-900">{notification.title}</p>
                    {notification.readAt ? (
                      <Badge tone="slate">Read</Badge>
                    ) : (
                      <Badge tone="blue">Unread</Badge>
                    )}
                  </div>
                  {notification.body ? <p className="mt-1 text-sm text-slate-600">{notification.body}</p> : null}
                  <p className="mt-1 text-xs text-slate-400">{formatDateTime(notification.createdAt)}</p>
                </div>
                {notification.readAt ? null : (
                  <form action={markReadAction} className="shrink-0">
                    <input type="hidden" name="notificationId" value={notification.id} />
                    <SubmitButton variant="outline" size="sm" pendingLabel="Saving…">
                      Mark as read
                    </SubmitButton>
                  </form>
                )}
              </div>
            ))}
          </CardContent>
        )}
      </Card>
    </>
  );
}
