import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";

import { profileApi } from "@/api/endpoints";
import { fmtDateTime } from "@/lib/utils";
import { PageHeader } from "@/components/common/common";
import ProfileForm from "@/components/profile/ProfileForm";
import {
  Button,
  Card,
  ErrorBox,
  Input,
  Spinner,
  Textarea,
} from "@/components/ui/ui";

const SAMPLE_SUBJECT = "Invoice payment is overdue";
const SAMPLE_BODY =
  "Hello, our invoice is overdue and we have not received payment. Please resolve this urgently.";
const EVALUATION_SAMPLES = [
  {
    id: "hr-leave",
    label: "HR · leave approval",
    subject: "Request for leave approval — 18–20 November",
    body: "I would like to request annual leave for these dates. Please let me know if HR needs any forms.",
    department: "HR",
  },
  {
    id: "sales-quote",
    label: "Sales · office chair quote",
    subject: "Quote request for 25 office chairs",
    body: "Please send pricing, delivery timing, and warranty details for a purchase of 25 chairs.",
    department: "Sales",
  },
  {
    id: "finance-invoice",
    label: "Finance · invoice payment",
    subject: "Invoice 1842 payment status",
    body: "Could you confirm whether invoice 1842 has been paid and provide the remittance details?",
    department: "Finance",
  },
  {
    id: "support-login",
    label: "Support · sign-in problem",
    subject: "Cannot sign in after password reset",
    body: "The password reset succeeds, but the HopMail application still reports an authentication error.",
    department: "Support",
  },
  {
    id: "ambiguous",
    label: "Ambiguous · payroll software quote",
    subject: "Payroll platform quote for HR",
    body: "HR is evaluating payroll software and wants a vendor quote. Please review this before routing.",
    department: "",
  },
];

function profilePayload(profile) {
  if (!profile) return undefined;

  return {
    general_context: profile.general_context || "",
    positive_desc: profile.positive_desc,
    negative_desc: profile.negative_desc,
    neutral_desc: profile.neutral_desc,
    levels: (profile.levels || []).map((level) => ({
      name: level.name,
      description: level.description,
      color: level.color || "#9CA3AF",
      notify: Boolean(level.notify),
      is_default: Boolean(level.is_default),
    })),
  };
}

export default function ClassificationProfile() {
  const queryClient = useQueryClient();

  const [sampleSubject, setSampleSubject] = useState(SAMPLE_SUBJECT);
  const [sampleBody, setSampleBody] = useState(SAMPLE_BODY);
  const [expectedDepartment, setExpectedDepartment] = useState("");
  const [sampleCaseId, setSampleCaseId] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [reanalysisJobId, setReanalysisJobId] = useState(null);

  const profileQuery = useQuery({
    queryKey: ["classification-profile"],
    queryFn: async () => {
      const { data } = await profileApi.get();
      if (data) return data.profile ?? data;
      return (await profileApi.defaults()).data;
    },
  });

  const versionsQuery = useQuery({
    queryKey: ["profile-versions"],
    queryFn: async () => (await profileApi.versions()).data,
  });

  const restoreMutation = useMutation({
    mutationFn: (version) => profileApi.restore(version),
    onSuccess: async (response, version) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["classification-profile"] }),
        queryClient.invalidateQueries({ queryKey: ["profile-versions"] }),
      ]);
      toast.success(`Version ${version} restored as version ${response.data.version}`);
    },
    onError: (error) => {
      toast.error(error.response?.data?.detail || "Could not restore this version");
    },
  });

  const saveMutation = useMutation({
    mutationFn: (values) => profileApi.save(values),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["profile-versions"] });
      await queryClient.invalidateQueries({
        queryKey: ["classification-profile"],
      });
      toast.success("Classification profile saved");
    },
    onError: () => {
      toast.error("Could not save the classification profile");
    },
  });

  const testMutation = useMutation({
    mutationFn: (body) => profileApi.test(body),
    onSuccess: () => toast.success("Sample email analyzed"),
    onError: () => toast.error("Could not analyze the sample email"),
  });

  const accuracyQuery = useQuery({
    queryKey: ["department-accuracy"],
    queryFn: async () => (await profileApi.departmentAccuracy()).data,
  });

  const calibrationMutation = useMutation({
    mutationFn: () => profileApi.applyCalibration(),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["department-accuracy"] });
      toast.success("Recommended department threshold applied");
    },
    onError: (error) => toast.error(error.response?.data?.detail || "Could not apply calibration"),
  });

  const reanalysisMutation = useMutation({
    mutationFn: (body) => profileApi.reanalyze(body),
    onSuccess: (response) => {
      setReanalysisJobId(response.data.job_id);
      toast.success("Reanalysis job queued");
    },
    onError: (error) => {
      toast.error(
        error.response?.data?.detail || "Could not queue reanalysis",
      );
    },
  });

  const reanalysisStatusQuery = useQuery({
    queryKey: ["profile-reanalysis", reanalysisJobId],
    queryFn: async () =>
      (await profileApi.reanalysisStatus(reanalysisJobId)).data,
    enabled: Boolean(reanalysisJobId),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === "Queued" || status === "Running" ? 2000 : false;
    },
  });

  const profile = profileQuery.data?.profile ?? profileQuery.data;
  // Start each save with an empty "What did you change?" note; the memo keeps
  // the same object so ProfileForm doesn't reset on every render.
  const formDefaults = useMemo(
    () => (profile ? { ...profile, change_note: "" } : profile),
    [profile],
  );

  if (profileQuery.isLoading) return <Spinner />;

  function submitSample(event) {
    event.preventDefault();

    testMutation.mutate({
      subject: sampleSubject,
      body: sampleBody,
      department: expectedDepartment.trim() || undefined,
      profile: profilePayload(profile),
    });
  }

  function submitReanalysis(event) {
    event.preventDefault();

    reanalysisMutation.mutate({
      date_from: dateFrom || undefined,
      date_to: dateTo || undefined,
    });
  }

  const result = testMutation.data?.data;
  const job =
    reanalysisStatusQuery.data || reanalysisMutation.data?.data || null;
  const processed = (job?.done || 0) + (job?.failed || 0);
  const progress = job?.total
    ? Math.round((processed / job.total) * 100)
    : 100;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Classification profile"
        text="Tell HopMail how to understand your company's mail and importance levels."
      />

      <ErrorBox error={profileQuery.error || saveMutation.error} />
      <ErrorBox error={accuracyQuery.error || calibrationMutation.error} />

      <ProfileForm
        defaultValues={formDefaults}
        onSubmit={(values) => saveMutation.mutate(values)}
        submitLabel="Save profile"
        busy={saveMutation.isPending}
        showNote
      />

      <Card className="space-y-3">
        <div>
          <h2 className="font-medium">Version history</h2>
          <p className="mt-1 text-sm text-muted">
            Every save is kept. Restoring copies an old version into a new one, so nothing is lost.
          </p>
        </div>
        <ErrorBox error={versionsQuery.error} />
        {(versionsQuery.data || []).map((version) => (
          <div
            key={version.id}
            className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-2 text-sm"
          >
            <div>
              <p className="font-medium">
                Version {version.version}
                {version.is_active && (
                  <span className="ml-2 rounded-full border border-emerald-500/40 px-2 py-0.5 text-xs text-emerald-500">
                    active
                  </span>
                )}
              </p>
              <p className="text-muted">
                {version.change_note || "No note"} · {fmtDateTime(version.created_at)}
              </p>
            </div>
            {!version.is_active && (
              <Button
                type="button"
                variant="outline"
                loading={restoreMutation.isPending && restoreMutation.variables === version.version}
                onClick={() => restoreMutation.mutate(version.version)}
              >
                Restore
              </Button>
            )}
          </div>
        ))}
      </Card>

      <Card className="space-y-4">
        <div>
          <h2 className="font-medium">Test with a sample email</h2>
          <p className="mt-1 text-sm text-muted">
            Preview how this profile classifies a message. Testing does not
            save or forward the sample.
          </p>
        </div>

        <ErrorBox error={testMutation.error} />

        <form onSubmit={submitSample} className="space-y-4">
          <label className="flex flex-col gap-1 text-sm">
            Evaluation example
            <select
              className="rounded-md border border-border bg-bg px-3 py-2 text-text"
              value={sampleCaseId}
              onChange={(event) => {
                const sample = EVALUATION_SAMPLES.find(
                  (item) => item.id === event.target.value,
                );
                setSampleCaseId(event.target.value);
                if (sample) {
                  setSampleSubject(sample.subject);
                  setSampleBody(sample.body);
                  setExpectedDepartment(sample.department);
                }
              }}
            >
              <option value="">Choose a sample email</option>
              {EVALUATION_SAMPLES.map((sample) => (
                <option key={sample.id} value={sample.id}>{sample.label}</option>
              ))}
            </select>
          </label>

          <Input
            label="Subject"
            value={sampleSubject}
            onChange={(event) => setSampleSubject(event.target.value)}
            maxLength={255}
            required
          />

          <Textarea
            label="Message body"
            value={sampleBody}
            onChange={(event) => setSampleBody(event.target.value)}
            maxLength={3000}
            required
          />

          <Input
            label="Expected department (optional)"
            value={expectedDepartment}
            onChange={(event) => setExpectedDepartment(event.target.value)}
            placeholder="For example, Finance"
          />

          <Button type="submit" loading={testMutation.isPending}>
            Analyze sample
          </Button>
        </form>

        {result && (
          <div className="grid gap-3 border-t border-border pt-4 sm:grid-cols-3">
            <div className="rounded-md border border-border p-3">
              <p className="text-sm text-muted">Department</p>
              <p className="mt-1 font-medium">
                {result.department?.name || "General"}
              </p>
              <p className="mt-1 text-xs text-muted">
                Confidence:{" "}
                {Math.round((result.department?.confidence || 0) * 100)}%
              </p>
              <p className="mt-1 text-xs text-muted">
                Classifier: {result.department?.source || "unknown"} · threshold {Math.round((result.department?.threshold || 0) * 100)}%
              </p>
              <p className="mt-1 text-xs text-muted">
                Local: {result.department?.local_department || "General"} ({Math.round((result.department?.local_confidence || 0) * 100)}%) · Ollama: {result.department?.ollama_department || "General"} ({result.department?.ollama_confidence == null ? "—" : `${Math.round(result.department.ollama_confidence * 100)}%`})
              </p>
              {result.department?.disagreement && (
                <p className="mt-1 text-xs text-amber-500">
                  The classifiers disagree; HopMail would leave this in General for review.
                </p>
              )}
              {result.department_matches !== null &&
                result.department_matches !== undefined && (
                  <p className="mt-1 text-xs text-muted">
                    {result.department_matches
                      ? "Matches expected department"
                      : "Does not match expected department"}
                  </p>
                )}
              {result.department?.reason && (
                <p className="mt-2 text-xs text-muted">
                  {result.department.reason}
                </p>
              )}
            </div>

            <div className="rounded-md border border-border p-3">
              <p className="text-sm text-muted">Sentiment</p>
              <p className="mt-1 font-medium">
                {result.sentiment?.label || "Neutral"}
              </p>
              <p className="mt-1 text-xs text-muted">
                Confidence:{" "}
                {Math.round((result.sentiment?.confidence || 0) * 100)}%
              </p>
              {result.sentiment?.reason && (
                <p className="mt-2 text-xs text-muted">
                  {result.sentiment.reason}
                </p>
              )}
            </div>

            <div className="rounded-md border border-border p-3">
              <p className="text-sm text-muted">Importance</p>
              <p className="mt-1 font-medium">
                {result.importance?.name || "Not classified"}
              </p>
              <p className="mt-1 text-xs text-muted">
                Confidence:{" "}
                {Math.round((result.importance?.confidence || 0) * 100)}%
              </p>
              {result.importance?.reason && (
                <p className="mt-2 text-xs text-muted">
                  {result.importance.reason}
                </p>
              )}
            </div>
          </div>
        )}
      </Card>

      <Card className="space-y-4">
        <div>
          <h2 className="font-medium">Department accuracy and calibration</h2>
          <p className="mt-1 text-sm text-muted">
            Based only on department decisions a person corrected or explicitly confirmed. This is a reviewed sample, not measured accuracy for every incoming email.
          </p>
        </div>
        {accuracyQuery.isLoading ? (
          <Spinner />
        ) : accuracyQuery.data ? (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-md border border-border p-3">
                <p className="text-sm text-muted">Reviewed examples</p>
                <p className="mt-1 text-xl font-semibold">{accuracyQuery.data.reviewed_sample_count}</p>
              </div>
              <div className="rounded-md border border-border p-3">
                <p className="text-sm text-muted">Reviewed sample accuracy</p>
                <p className="mt-1 text-xl font-semibold">
                  {accuracyQuery.data.reviewed_sample_accuracy == null
                    ? "—"
                    : `${Math.round(accuracyQuery.data.reviewed_sample_accuracy * 100)}%`}
                </p>
              </div>
              <div className="rounded-md border border-border p-3">
                <p className="text-sm text-muted">Current threshold</p>
                <p className="mt-1 text-xl font-semibold">
                  {Math.round((accuracyQuery.data.current_threshold || 0) * 100)}%
                </p>
              </div>
            </div>

            {Object.keys(accuracyQuery.data.by_department || {}).length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead><tr className="border-b border-border text-muted"><th className="py-2">Reviewed label</th><th>Examples</th><th>Correct</th><th>Corrections</th><th>Accuracy</th></tr></thead>
                  <tbody>
                    {Object.entries(accuracyQuery.data.by_department).map(([name, item]) => (
                      <tr key={name} className="border-b border-border">
                        <td className="py-2">{name}</td><td>{item.reviewed}</td><td>{item.correct}</td><td>{item.corrections}</td><td>{Math.round(item.accuracy * 100)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {accuracyQuery.data.recommendation ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border p-3">
                <p className="text-sm">
                  Suggested threshold: <b>{Math.round(accuracyQuery.data.recommendation.threshold * 100)}%</b>
                  {" · "}{Math.round(accuracyQuery.data.recommendation.measured_precision * 100)}% precision on {accuracyQuery.data.recommendation.reviewed_at_or_above} reviewed examples
                </p>
                <Button type="button" loading={calibrationMutation.isPending} onClick={() => calibrationMutation.mutate()}>
                  Apply suggestion
                </Button>
              </div>
            ) : (
              <p className="text-sm text-muted">
                {accuracyQuery.data.recommendation_status === "need_more_reviewed_examples"
                  ? "At least 10 reviewed examples are needed before recommending a threshold. Confirm correct decisions and correct mistakes from the mail details."
                  : "No threshold met the 90% target on at least 10 reviewed examples. Keep collecting confirmations and corrections."}
              </p>
            )}

            {accuracyQuery.data.monthly_trend?.length > 0 && (
              <div className="space-y-2 border-t border-border pt-3">
                <h3 className="text-sm font-medium">Monthly review and routing outcomes</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead><tr className="border-b border-border text-muted"><th className="py-2">Month</th><th>Reviewed</th><th>Accuracy</th><th>Corrections</th><th>Routing outcomes</th></tr></thead>
                    <tbody>
                      {accuracyQuery.data.monthly_trend.map((month) => {
                        const outcomeCounts = Object.entries(month.departments || {}).map(([name, item]) =>
                          `${name}: ${item.sent} sent, ${item.general} general, ${item.failed} failed, ${item.avg_confidence == null ? "—" : `${Math.round(item.avg_confidence * 100)}% avg. confidence`}`,
                        );
                        return (
                          <tr key={month.month} className="border-b border-border align-top">
                            <td className="py-2">{month.month}</td>
                            <td>{month.reviewed}</td>
                            <td>{month.reviewed_accuracy == null ? "—" : `${Math.round(month.reviewed_accuracy * 100)}%`}</td>
                            <td>{month.corrections}</td>
                            <td className="py-2 text-xs text-muted">{outcomeCounts.length ? outcomeCounts.join(" · ") : "No mail"}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        ) : null}
      </Card>

      <Card className="space-y-4">
        <div>
          <h2 className="font-medium">Reanalyze saved mail</h2>
          <p className="mt-1 text-sm text-muted">
            Reclassify saved Gmail messages using the current profile. Leave
            the dates blank to include all saved Gmail messages. Messages will
            not be forwarded again.
          </p>
        </div>

        <ErrorBox
          error={reanalysisMutation.error || reanalysisStatusQuery.error}
        />

        <form onSubmit={submitReanalysis} className="grid gap-4 sm:grid-cols-3">
          <Input
            label="From date (optional)"
            type="date"
            value={dateFrom}
            onChange={(event) => setDateFrom(event.target.value)}
          />

          <Input
            label="To date (optional)"
            type="date"
            value={dateTo}
            onChange={(event) => setDateTo(event.target.value)}
          />

          <div className="flex items-end">
            <Button
              type="submit"
              loading={reanalysisMutation.isPending}
            >
              Start reanalysis
            </Button>
          </div>
        </form>

        {job && (
          <div className="space-y-2 rounded-md border border-border p-3">
            <p className="font-medium">
              Job #{job.job_id} · {job.status}
            </p>
            <p className="text-sm text-muted">
              Processed {processed} of {job.total} · Failed {job.failed}
            </p>
            <progress className="w-full" value={progress} max="100" />
          </div>
        )}
      </Card>
    </div>
  );
}
