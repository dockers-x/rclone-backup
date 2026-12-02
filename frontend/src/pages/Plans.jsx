import { useState } from "react";
import {
  HardDrive,
  Check,
  Globe2,
  Clock3,
  Play,
  Pencil,
  Trash2,
  ArrowRight,
  Search,
  Folder,
  ShieldCheck,
} from "lucide-react";
import { useApp } from "../App";
import { Badge, Button, IconButton, Empty, Tabs } from "../components/ui";
import { api } from "../lib/api";
export function PlansPage() {
  const {
    plans,
    runs,
    metrics,
    remotes,
    status,
    t,
    say,
    openPlan,
    openRun,
    confirm,
    action,
    navigate,
  } = useApp();
  const [filter, setFilter] = useState(0);
  const [query, setQuery] = useState("");
  const [pending, setPending] = useState(null);
  const recent = runs
    .slice(0, 20)
    .filter((run) => ["success", "failed"].includes(run.status));
  const rate = recent.length
    ? `${Math.round((recent.filter((run) => run.status === "success").length / recent.length) * 100)}%`
    : "–";
  const ready = status.rclone_ready && !status.rclone_quarantined;
  const term = query.trim().toLocaleLowerCase();
  const selected = plans.filter(
    (plan) =>
      (filter === 0 || plan.enabled === (filter === 1)) &&
      [
        plan.name,
        ...plan.sources.flatMap(({ name, path }) => [name, path]),
        ...plan.remotes.map(({ name, directory }) => `${name}:${directory}`),
      ].some((value) => value.toLocaleLowerCase().includes(term)),
  );
  return (
    <>
      {!ready && (
        <div className="setup-notice">
          <ShieldCheck size={24} />
          <div>
            <strong>
              {t(
                status.rclone_quarantined
                  ? "rcloneQuarantined"
                  : "rcloneWaiting",
              )}
            </strong>
            <p>
              {t(
                status.rclone_quarantined
                  ? "rcloneQuarantinedHint"
                  : "rcloneWaitingHint",
              )}
            </p>
          </div>
          {!status.rclone_quarantined && (
            <Button onClick={() => navigate("accounts")}>
              {t("configureStorage")}
              <ArrowRight size={16} />
            </Button>
          )}
        </div>
      )}
      <section className="metrics" aria-label={t("metrics")}>
        {[
          [
            HardDrive,
            t("activePlans"),
            plans.filter((plan) => plan.enabled).length,
          ],
          [
            Check,
            say("近 24 小时成功", "24h successes"),
            metrics?.successful_runs_24h ?? "–",
          ],
          [
            ShieldCheck,
            t("successRate"),
            rate,
            say(
              `最近 ${recent.length} 次已结束运行`,
              `Last ${recent.length} completed runs`,
            ),
          ],
          [Globe2, t("storageAccounts"), remotes.length],
        ].map(([Icon, label, value, hint]) => (
          <div className="metric" key={label}>
            <div className="metric-top">
              <Icon size={17} />
              <span>{label}</span>
            </div>
            <strong>{value}</strong>
            {hint && recent.length > 0 && <small>{hint}</small>}
          </div>
        ))}
      </section>
      <section className="content-section" aria-labelledby="plan-list-title">
        <div className="list-heading">
          <h2 id="plan-list-title">{say("方案列表", "Plan list")}</h2>
          <span className="list-count" role="status">
            <span className="sr-only">
              {say("匹配方案", "Matching plans")}{" "}
            </span>
            {selected.length} / {plans.length}
          </span>
        </div>
        {plans.length > 0 && (
          <div className="section-toolbar">
            <Tabs
              tabs={[
                say("全部方案", "All plans"),
                t("enabledBadge"),
                t("disabledBadge"),
              ]}
              value={filter}
              onChange={setFilter}
              label={t("backupPlans")}
              panels={[null, null, null]}
            />
            <label className="search-field">
              <Search size={16} />
              <input
                type="search"
                aria-label={say(
                  "搜索方案名称、来源或目标",
                  "Search plans by name, source, or destination",
                )}
                placeholder={say(
                  "搜索名称、来源或目标",
                  "Search name, source, or destination",
                )}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
          </div>
        )}
        {!plans.length ? (
          <Empty title={t("noPlans")} hint={t("noPlansHint")} />
        ) : !selected.length ? (
          <Empty title={say("没有匹配的方案", "No matching plans")} />
        ) : (
          <div className="plan-list">
            {selected.map((plan) => (
              <article className="plan-row" key={plan.id}>
                <div className="plan-overview">
                  <span className="object-icon">
                    <Folder size={19} />
                  </span>
                  <div>
                    <h3>{plan.name}</h3>
                    <div className="plan-schedule">
                      <Clock3 size={14} />
                      <code>{plan.schedule}</code>
                      <span>{plan.timezone}</span>
                    </div>
                  </div>
                  <Badge status={plan.enabled ? "success" : "muted"}>
                    {t(plan.enabled ? "enabledBadge" : "disabledBadge")}
                  </Badge>
                </div>
                <dl className="plan-paths">
                  <div>
                    <dt>{t("source")}</dt>
                    <dd
                      title={plan.sources
                        .map((source) => source.path)
                        .join("\n")}
                    >
                      {plan.sources
                        .map((source) => source.name || source.path)
                        .join(", ")}
                    </dd>
                  </div>
                  <div>
                    <dt>{t("target")}</dt>
                    <dd>
                      {plan.remotes
                        .map(({ name, directory }) => `${name}:${directory}`)
                        .join(", ")}
                    </dd>
                  </div>
                </dl>
                <div className="plan-footer">
                  <Button
                    disabled={!ready}
                    busy={pending === plan.id}
                    onClick={async () => {
                      setPending(plan.id);
                      try {
                        const result = await action(
                          () =>
                            api(`/api/plans/${plan.id}/run`, {
                              method: "POST",
                            }),
                          t("runQueued"),
                        );
                        openRun(result.run_id);
                      } catch {
                      } finally {
                        setPending(null);
                      }
                    }}
                  >
                    <Play size={15} />
                    {t("runNow")}
                  </Button>
                  <div>
                    <IconButton
                      icon={Pencil}
                      label={`${t("edit")} ${plan.name}`}
                      onClick={() => openPlan(plan)}
                    />
                    <IconButton
                      icon={Trash2}
                      label={`${t("delete")} ${plan.name}`}
                      onClick={() =>
                        confirm({
                          title: `${t("delete")} · ${plan.name}`,
                          description: t("deleteConfirm"),
                          onConfirm: () =>
                            action(
                              () =>
                                api(`/api/plans/${plan.id}`, {
                                  method: "DELETE",
                                }),
                              t("deleteSuccess"),
                            ),
                        })
                      }
                    />
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
