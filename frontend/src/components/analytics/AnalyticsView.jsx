import { useQuery } from "@tanstack/react-query";
import { useRef } from "react";

import {
  ImportanceBars,
  SentimentDonut,
  SentimentTrend,
  SimpleBars,
  StackedByDept,
} from "@/components/charts/Charts";
import {
  DateRangeBar,
  PageHeader,
  StatCard,
} from "@/components/common/common";
import { Card, ErrorBox, Spinner } from "@/components/ui/ui";
import { useRange } from "@/hooks/useRange";
import DownloadMenu from "./DownloadMenu";

export default function AnalyticsView({
  title,
  text,
  queryFn,
  reportFn,
  extra = {},
  keyBase = "analytics",
}) {
  const [range, setRange] = useRange();
  const reportRef = useRef(null);
  const params = { ...range, ...(extra.params || {}) };

  const query = useQuery({
    queryKey: [keyBase, params],
    queryFn: async () => (await queryFn(params)).data,
  });

  const data = query.data;
  const kpis = data?.kpis;

  return (
    <>
      <PageHeader title={title} text={text}>
        {extra.element}
        <DateRangeBar value={range} onChange={setRange} />
        <DownloadMenu
          targetRef={reportRef}
          reportFn={reportFn}
          params={params}
        />
      </PageHeader>

      <ErrorBox error={query.error} />

      {query.isLoading && <Spinner />}

      {data && kpis && (
        <div ref={reportRef} className="space-y-4 bg-bg p-1">
          <p className="text-xs text-muted">
            Report period: {data.range?.from} to {data.range?.to}
            {" · "}Filters: {data.filters || "All departments"}
            {" · "}Timezone: {data.timezone || "UTC"}
          </p>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <StatCard label="Received" value={kpis.received} />
            <StatCard label="Routed" value={kpis.routed} />
            <StatCard label="General" value={kpis.general} />
            <StatCard label="Failed" value={kpis.failed} />
            <StatCard label="Important" value={kpis.important} />
            <StatCard label="Needs review" value={kpis.needs_review} />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Mail by department">
              <SimpleBars
                data={data.by_department || []}
                x="name"
                y="received"
              />
            </Card>

            <Card title="Sentiment">
              <SentimentDonut data={data.sentiment || {}} />
            </Card>

            <Card title="Sentiment over time">
              <SentimentTrend data={data.sentiment_trend || []} />
            </Card>

            <Card title="Importance">
              <ImportanceBars data={data.importance || []} />
            </Card>

            <Card title="Importance by department">
              <StackedByDept data={data.importance_by_department || []} />
            </Card>

            <Card title="Mail volume by day">
              <SimpleBars
                data={data.volume?.by_day || []}
                x="date"
                y="count"
              />
            </Card>

            <Card title="Mail volume by hour">
              <SimpleBars
                data={data.volume?.by_hour || []}
                x="hour"
                y="count"
                color="#a78bfa"
              />
            </Card>

            <Card title="Top senders">
              {data.top_senders?.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr>
                        <th className="py-2 pr-4">Sender</th>
                        <th className="py-2 text-right">Messages</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.top_senders.map((sender) => (
                        <tr
                          key={sender.sender}
                          className="border-t border-border"
                        >
                          <td className="py-2 pr-4">{sender.sender}</td>
                          <td className="py-2 text-right">{sender.count}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-sm text-muted">
                  No sender data for this period.
                </p>
              )}
            </Card>
          </div>
        </div>
      )}
    </>
  );
}
