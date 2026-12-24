import { ArrowRight, ArrowUpRight, Boxes, Download, FileCode2, KeyRound, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router";

import { GpuMeter, LedMeter, ProgressBar } from "../components/meters";
import { ModelLogo } from "../components/ModelLogo";
import { Button, CopyButton, SectionTitle } from "../components/ui";
import { bytes, cx, duration, memoryPool, MODALITY_LABEL } from "../lib/format";
import { useLive } from "../lib/live";
import type { Deployment } from "../lib/types";

const STARTING = ["queued", "installing", "downloading", "loading"];

function headline(ready: number, starting: number): string {
  if (ready && starting) return `${ready} 个运行中，${starting} 个启动中`;
  if (ready) return `${ready} 个模型运行中`;
  if (starting) return `${starting} 个模型启动中`;
  return "还没有运行中的模型";
}

function hm(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h ? `${h}h ${m}m` : `${m}m`;
}

function StatusText({ d }: { d: Deployment }) {
  if (d.status === "ready") {
    return (
      <span className="inline-flex items-center gap-2 text-[12.5px] text-fg-2">
        <span className="dot dot-live" /> 就绪
      </span>
    );
  }
  if (d.status === "error") {
    return (
      <span className="inline-flex items-center gap-2 text-[12.5px] text-worst">
        <span className="dot dot-bad" /> 失败
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-2 text-[12.5px] capitalize text-fg-2">
      <span className="dot dot-warn" /> {d.status}
    </span>
  );
}

function RunRow({ d }: { d: Deployment }) {
  const starting = STARTING.includes(d.status);
  return (
    <Link to={d.status === "ready" ? `/studio/${d.id}` : `/deployments#${d.id}`} className="run-row">
      <ModelLogo id={d.spec.model.id} name={d.name} source={d.spec.model.source} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-[14px] font-medium">{d.name}</div>
        <div className="mt-0.5 truncate text-[12.5px] text-fg-3">
          {MODALITY_LABEL[d.modality]} · {d.spec.model.engine}
          {d.info?.device === "tpu"
            ? ` · TPU ×${d.info.tensor_parallel ?? ""}`
            : d.gpus.length
              ? ` · ${d.gpus.map((g) => `GPU${g}`).join(" + ")}`
              : ""}
        </div>
        {starting && (
          <div className="mt-2.5 max-w-sm">
            <ProgressBar value={d.progress} />
            <div className="mt-1 truncate text-[12px] text-fg-3">{d.message}</div>
          </div>
        )}
        {d.status === "error" && <p className="mt-1 line-clamp-1 text-[12.5px] text-worst">{d.error || d.message}</p>}
      </div>
      <div className="hidden shrink-0 sm:block">
        <StatusText d={d} />
      </div>
      <span className="go flex items-center gap-1 text-[12.5px]">
        <span className="hidden md:inline">{d.status === "ready" ? "打开" : "详情"}</span>
        <ArrowRight className="size-4" />
      </span>
    </Link>
  );
}

function GettingStarted() {
  return (
    <div className="panel p-6 sm:p-7">
      <h3 className="display text-[30px]">三步跑起一个模型</h3>
      <ol className="start-steps mt-5">
        <li>
          <span className="text-[14px] font-medium">挑选适合本机的模型</span>
          <span className="text-[13px] text-fg-2">
            目录里的每个模型都会先按本机的 GPU、内存和磁盘评估体积，再决定是否下载。
          </span>
        </li>
        <li>
          <span className="text-[14px] font-medium">选择使用方式</span>
          <span className="text-[13px] text-fg-2">内置工作台、Gradio 或 Open WebUI，可加访问密码和 API Key。</span>
        </li>
        <li>
          <span className="text-[14px] font-medium">随时随地使用</span>
          <span className="text-[13px] text-fg-2">在工作台里聊天，或用 OpenAI、Anthropic、Ollama 客户端调用。</span>
        </li>
      </ol>
      <div className="mt-6 flex flex-wrap gap-2">
        <Link to="/models">
          <Button variant="primary">
            <Boxes className="size-4" /> 浏览模型
          </Button>
        </Link>
        <Link to="/imports">
          <Button variant="ghost">导入自己的模型</Button>
        </Link>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { overview } = useLive();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, []);
  if (!overview) return null;
  const system = overview.system;
  const pool = memoryPool(system);
  const active = overview.deployments.filter((d) => !["stopped", "stopping"].includes(d.status));
  const ready = active.filter((d) => d.status === "ready");
  const starting = active.filter((d) => STARTING.includes(d.status));
  const disk = system.disks.find((d) => d.key === "models");
  const remaining = Math.max(0, system.session_started + system.session_limit - now / 1000);
  const tunnel = overview.tunnels.find((t) => t.name === "main");
  const publicUrl = tunnel?.url ?? overview.main_url;

  return (
    <div>
      <SectionTitle
        title={headline(ready.length, starting.length)}
        description={
          <>
            {system.accelerator_label}
            {pool.devices.length > 0 && (
              <>，{pool.tpu ? "HBM" : "显存"} {bytes(pool.total)} 中可用 {bytes(pool.free)}</>
            )}。本次会话大约还剩 {hm(remaining)}。
          </>
        }
      >
        <Link to="/models">
          <Button>浏览模型</Button>
        </Link>
        <Link to="/deploy/new">
          <Button variant="primary">
            <Plus className="size-4" /> 部署模型
          </Button>
        </Link>
      </SectionTitle>

      <div className="overview-grid">
        <section className="min-w-0 stagger" aria-labelledby="running-heading">
          <div className="section-heading">
            <h2 id="running-heading">运行中</h2>
            {active.length > 0 && <Link to="/deployments">所有部署 →</Link>}
          </div>
          {active.length ? (
            <div className="run-list">
              {active.slice(0, 8).map((d) => (
                <RunRow key={d.id} d={d} />
              ))}
            </div>
          ) : (
            <GettingStarted />
          )}

          <div className="mt-10">
            <div className="section-heading">
              <h2>快捷入口</h2>
            </div>
            <Link to="/imports" className="shortcut">
              <Download className="size-4 text-fg-3" />
              <div>
                <div className="text-[13.5px] font-medium">导入检查点</div>
                <div className="text-[12.5px] text-fg-3">支持 Hugging Face 仓库、Git 地址或直接文件链接。</div>
              </div>
              <ArrowRight className="go size-4" />
            </Link>
            <Link to="/access" className="shortcut">
              <KeyRound className="size-4 text-fg-3" />
              <div>
                <div className="text-[13.5px] font-medium">连接应用</div>
                <div className="text-[12.5px] text-fg-3">API Key、接口地址以及分享链接的访问密码。</div>
              </div>
              <ArrowRight className="go size-4" />
            </Link>
            <Link to="/deployments" className="shortcut">
              <FileCode2 className="size-4 text-fg-3" />
              <div>
                <div className="text-[13.5px] font-medium">把当前配置保存为启动单元格</div>
                <div className="text-[12.5px] text-fg-3">下次会话自动还原，或配合 Save & Run All 无人值守运行。</div>
              </div>
              <ArrowRight className="go size-4" />
            </Link>
          </div>
        </section>

        <aside className="min-w-0" aria-labelledby="machine-heading">
          <div className="section-heading">
            <h2 id="machine-heading">本机状态</h2>
            <Link to="/system">详情 →</Link>
          </div>
          <div className="machine-card">
            <section>
              <div className="mb-4 flex items-baseline justify-between gap-3">
                <span className="text-[14px] font-medium">{system.accelerator_label}</span>
                <span className="text-[12px] text-fg-3">{system.platform}</span>
              </div>
              {pool.devices.length ? (
                <div className="space-y-4">
                  {pool.devices.map((gpu) => (
                    <GpuMeter key={gpu.index} gpu={gpu} />
                  ))}
                </div>
              ) : (
                <p className="text-[13px] text-fg-2">没有 GPU。请在 Notebook 设置中开启加速器（推荐 GPU T4 ×2）。</p>
              )}
            </section>
            <section className="space-y-3">
              <div>
                <div className="stat-line">
                  <span>内存</span>
                  <b>{bytes(system.ram_available)} 可用</b>
                </div>
                <LedMeter value={(system.ram_total - system.ram_available) / system.ram_total} segments={30} className="mt-2 h-1.5" />
              </div>
              {disk && (
                <div>
                  <div className="stat-line">
                    <span>模型磁盘</span>
                    <b>{bytes(disk.free)} 可用</b>
                  </div>
                  <LedMeter value={disk.total ? disk.used / disk.total : 0} segments={30} className="mt-2 h-1.5" />
                </div>
              )}
              <div className="stat-line pt-1">
                <span>会话剩余</span>
                <b className={cx(remaining < system.session_limit * 0.1 && "text-worst")}>{duration(remaining)}</b>
              </div>
              <div className="stat-line">
                <span>互联网</span>
                <b className={cx(!system.internet && "text-worst")}>{system.internet ? "已开启" : "未开启"}</b>
              </div>
            </section>
            <section>
              <div className="stat-line mb-2">
                <span>公网链接</span>
                <span className="text-[12px] text-fg-3">{tunnel?.label ?? "仅本地"}</span>
              </div>
              <div className="flex h-9 items-center gap-1 rounded-lg border border-line bg-bg-2 pl-3 pr-1">
                <span className="min-w-0 flex-1 truncate font-mono text-[12px] text-fg-2">{publicUrl.replace(/^https?:\/\//, "")}</span>
                <CopyButton text={publicUrl} />
                <a href={publicUrl} target="_blank" rel="noreferrer" className="toolbar-icon !size-7" aria-label="打开公网链接">
                  <ArrowUpRight className="size-3.5" />
                </a>
              </div>
            </section>
          </div>
          <p className="mt-4 px-1 text-[12px] leading-relaxed text-fg-3">
            模型存放在 Notebook 的临时磁盘上，会话结束即消失。保存启动单元格可在下次会话恢复。
          </p>
        </aside>
      </div>
    </div>
  );
}
