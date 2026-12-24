import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDownToLine, ArrowUpRight, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";

import { api } from "../lib/api";
import { Button, useToast } from "./ui";

export function UpdateNotice({ full = false }: { full?: boolean }) {
  const cache = useQueryClient();
  const toast = useToast();
  const [logs, setLogs] = useState<string[] | null>(null);
  const query = useQuery({ queryKey: ["updates"], queryFn: () => api.updates(), staleTime: 60_000,
    refetchInterval: q => ["installing", "restarting"].includes(q.state.data?.progress?.status ?? "") ? 1500 : 600_000 });
  const update = query.data;
  useEffect(() => {
    if (update?.progress?.status === "complete" && update.current.localeCompare(__APP_VERSION__, undefined, { numeric: true }) > 0) window.location.reload();
  }, [update?.progress?.status, update?.current]);
  const running = ["installing", "restarting"].includes(update?.progress?.status ?? "");
  if (!full && !update?.available && !update?.blocked && !running) return null;
  return <section className={full ? "panel mb-6 p-5" : "update-notice mb-6"} aria-label="KaggleUI 更新">
    <div className="flex flex-wrap items-center gap-4">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-signal-soft text-signal"><ArrowDownToLine className="size-4" /></span>
      <div className="min-w-0 flex-1">
        <h2 className="text-[14px] font-semibold">{update?.blocked ? "需要更新" : update?.available ? `发现官方新版本 ${update.latest}` : `KaggleUI ${update?.current ?? __APP_VERSION__} · 汉化版`}</h2>
        <p className="mt-0.5 text-[13px] text-fg-2">{running ? update?.progress?.message : update?.blocked ? update.message : update?.available ? "当前为第三方汉化版，不提供自动更新，以免覆盖中文界面；如需升级请等待汉化版跟进。" : update?.latest ? "当前工作区已是最新版本。" : query.isFetching ? "正在检查版本…" : "无法获取版本状态，请稍后重试。"}</p>
      </div>
      {full && <Button size="sm" variant="ghost" busy={query.isFetching} onClick={async () => {
        try { cache.setQueryData(["updates"], await api.updates(true)); }
        catch (error) { toast(error instanceof Error ? error.message : "检查版本失败", "error"); }
      }}><RefreshCw className="size-3.5" /> 检查更新</Button>}
      {update?.release_url && <a href={update.release_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[12px] text-fg-2 hover:text-fg">更新日志 <ArrowUpRight className="size-3.5" /></a>}
    </div>
    {(full || running || update?.available) && <p className="mt-3 text-[12px] text-fg-3">更新会中断正在进行的请求并重新拉起部署。链接、凭证和已下载的模型会保留，页面会自动重连。重新打开 Notebook 会话、完全停止或隧道异常时，临时 URL 可能会变化。</p>}
    {update?.progress?.status === "error" && <p role="alert" className="mt-2 text-[13px] text-worst">{update.progress.message}</p>}
    {full && query.error && <p role="alert" className="mt-2 text-[12px] text-tight">{query.error.message}</p>}
    {full && update?.error && <p className="mt-2 text-[12px] text-tight">{update.error}</p>}
    {full && <div className="mt-3"><Button variant="ghost" size="sm" onClick={async () => {
      try { setLogs(logs ? null : (await api.updateLogs()).lines); }
      catch (error) { toast(error instanceof Error ? error.message : "读取更新日志失败", "error"); }
    }}>{logs ? "收起更新日志" : "查看更新日志"}</Button>{logs && <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-bg-2 p-3 font-mono text-[10px] text-fg-2">{logs.join("\n") || "暂无更新记录。"}</pre>}</div>}
    {full && <p className="mt-3 text-[12px] text-fg-3">最低支持版本：{update?.minimum_supported ?? "检查中…"}。支持兼容性检查的版本在被吊销后会停止提供模型服务；没有此检查的旧版本无法远程禁用。</p>}
  </section>;
}
