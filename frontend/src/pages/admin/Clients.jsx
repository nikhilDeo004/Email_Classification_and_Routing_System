import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import toast from "react-hot-toast";

import { adminApi } from "@/api/endpoints";
import { PageHeader } from "@/components/common/common";
import { Button, Card, ErrorBox, Spinner } from "@/components/ui/ui";

export default function AdminClients() {
  const location = useLocation();
  const queryClient = useQueryClient();
  const [statusChanges, setStatusChanges] = useState({});

  const clientsQuery = useQuery({
    queryKey: ["admin-clients"],
    queryFn: async () => (await adminApi.clients()).data,
  });

  const accessMutation = useMutation({
    mutationFn: ({ clientId, status }) =>
      adminApi.setAccess(clientId, status),
    onSuccess: async (_response, variables) => {
      setStatusChanges((current) => {
        const next = { ...current };
        delete next[variables.clientId];
        return next;
      });

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-clients"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] }),
      ]);

      toast.success("Client access updated");
    },
    onError: (error) => {
      toast.error(
        error.response?.data?.detail || "Could not update client access",
      );
    },
  });

  const response = clientsQuery.data;
  const clients = Array.isArray(response)
    ? response
    : response?.clients ?? response?.items ?? [];

  useEffect(() => {
    if (!location.hash || !clients.length) return;
    const target = document.getElementById(location.hash.slice(1));
    target?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [clients.length, location.hash]);

  if (clientsQuery.isLoading) return <Spinner />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Clients"
        text="Review client accounts and manage their access."
      />

      <ErrorBox error={clientsQuery.error || accessMutation.error} />

      {clients.length === 0 ? (
        <Card>
          <p className="text-sm text-muted">No clients found.</p>
        </Card>
      ) : (
        <div className="space-y-3">
          {clients.map((client) => {
            const currentStatus =
              statusChanges[client.id] ?? client.status ?? "Pending";
            const isPending = client.status === "Pending";

            return (
              <Card
                key={client.id}
                id={`client-${client.id}`}
                className="scroll-mt-20 flex flex-wrap items-center justify-between gap-4"
              >
                <div>
                  <h2 className="font-medium">
                    {client.company_name || `Client #${client.id}`}
                  </h2>
                  <p className="text-sm text-muted">{client.main_mail}</p>
                  <p className="text-xs text-muted">
                    Client ID: {client.id} · Access: {client.status}
                  </p>
                  <p className="text-xs text-muted">
                    Mail today: {client.mails_today} · Total mail:{" "}
                    {client.mails_total}
                  </p>
                  {client.last_error && (
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-red-500">
                      <span>Latest connection error: {client.last_error}</span>
                      <Link
                        to={`/admin/error-logs?client_id=${client.id}`}
                        className="font-medium text-brand hover:underline"
                      >
                        View client error logs
                      </Link>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <select
                    className="rounded-md border border-border bg-bg px-3 py-2 text-sm text-text"
                    value={currentStatus}
                    disabled={isPending}
                    onChange={(event) =>
                      setStatusChanges((current) => ({
                        ...current,
                        [client.id]: event.target.value,
                      }))
                    }
                    aria-label={`Access status for ${client.company_name || `client ${client.id}`}`}
                  >
                    {isPending && (
                      <option value="Pending" disabled>
                        Pending
                      </option>
                    )}
                    <option value="Active">Active</option>
                    <option value="Suspended">Suspended</option>
                    <option value="Denied">Denied</option>
                  </select>

                  <Button
                    type="button"
                    loading={accessMutation.isPending}
                    disabled={
                      isPending ||
                      !client.id ||
                      currentStatus === client.status
                    }
                    onClick={() =>
                      accessMutation.mutate({
                        clientId: client.id,
                        status: currentStatus,
                      })
                    }
                  >
                    Save
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
