import { AlertTriangle, Check, Cpu, HardDrive, KeyRound, Wifi, WifiOff, X } from "lucide-react";

import { GpuMeter, LedMeter } from "../components/meters";
import { SectionTitle } from "../components/ui";
import { UpdateNotice } from "../components/Updates";
import { bytes, cx, duration } from "../lib/format";
import { useLive } from "../lib/live";

const SECRET_HELP: Record<string, string> = {
  HF_TOKEN: "受限的 Hugging Face 模型（FLUX、Llama、SD 3.5 等）",
  NGROK_AUTHTOKEN: "ngrok 隧道，支持实时流式输出",
  NGROK_DOMAIN: "免费的 ngrok 静态域名",
  CF_TUNNEL_TOKEN: "Cloudflare 命名隧道",
  CF_TUNNEL_HOSTNAME: "命名隧道的主机名",
  KAGGLEUI_PASSWORD: "固定的访问密码",
  KAGGLEUI_ADMIN_TOKEN: "固定的管理员 Token",
  KAGGLEUI_API_KEY: "固定的 API Key",
  KAGGLEUI_NOTIFY_URL: "把访问地址推送到 ntfy.sh 或 Discord Webhook",
};

export default function System() {
  const { overview } = useLive();
  if (!overview) return null;
  const s = overview.system;
  const devices = s.gpus.length ? s.gpus : s.tpus ?? [];
  return (
    <div>
      <SectionTitle title={s.accelerator_label} description={`${s.platform}。硬件、存储、会话时间以及 KaggleUI 能读取到的 Secrets。`} />
      <UpdateNotice full />
      {s.notes.length > 0 && (
        <div className="mb-4 space-y-2">
          {s.notes.map((n) => (
            <div key={n} className="flex items-start gap-2 rounded-lg border border-tight/40 bg-tight-soft px-3.5 py-2.5 text-[13.5px] text-tight">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" /> {n}
            </div>
          ))}
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-3">
        <section className="panel min-w-0 p-5 lg:col-span-2">
          <div className="readout mb-4">加速器</div>
          {devices.length === 0 ? (
            <p className="text-fg-2">未检测到 GPU 或 TPU。</p>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2">
              {devices.map((g) => (
                <div key={g.index} className="rounded-xl border border-line bg-bg-2 p-4">
                  <div className="mb-3 flex items-baseline justify-between">
                    <span className="display text-[24px]">{g.name.replace("NVIDIA ", "")}</span>
                    <span className="font-mono text-[11px] text-fg-3">{g.kind === "tpu" ? "HBM" : `sm_${g.sm ?? "?"}`}</span>
                  </div>
                  <GpuMeter gpu={g} />
                </div>
              ))}
            </div>
          )}
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <div>
              <div className="mb-2 flex items-center gap-2">
                <Cpu className="size-4 text-fg-2" />
                <span className="readout">CPU 与内存</span>
              </div>
              <LedMeter value={(s.ram_total - s.ram_available) / s.ram_total} segments={28} className="h-2.5" />
              <div className="mt-1.5 flex justify-between font-mono text-[11px] text-fg-2">
                <span>
                  {bytes(s.ram_total - s.ram_available)} / {bytes(s.ram_total)}
                </span>
                <span>{s.cpu_count} 核</span>
              </div>
            </div>
            <div>
              <div className="mb-2 flex items-center gap-2">
                {s.internet ? <Wifi className="size-4 text-signal" /> : <WifiOff className="size-4 text-worst" />}
                <span className="readout">会话</span>
              </div>
              <div className="space-y-1 font-mono text-[12px] text-fg-2">
                <div className="flex justify-between"><span>已运行</span><span>{duration(s.session_elapsed)}</span></div>
                <div className="flex justify-between"><span>约剩余</span><span>{duration(s.session_remaining)}</span></div>
                <div className="flex justify-between"><span>运行类型</span><span>{s.run_type ?? "—"}</span></div>
                <div className="flex justify-between"><span>互联网</span><span>{s.internet ? "已开启" : "未开启"}</span></div>
              </div>
            </div>
          </div>
        </section>

        <section className="panel min-w-0 p-5">
          <div className="mb-4 flex items-center gap-2">
            <HardDrive className="size-4 text-fg-2" />
            <span className="readout">存储</span>
          </div>
          <div className="space-y-5">
            {s.disks.map((d) => (
              <div key={d.key}>
                <div className="mb-1 flex items-baseline justify-between gap-2">
                  <span className="font-medium">{d.label}</span>
                  <span className="font-mono text-[11px] text-fg-2">剩余 {bytes(d.free)}</span>
                </div>
                {d.total > 0 && <LedMeter value={d.used / d.total} segments={24} className="h-2" />}
                <div className="mt-1 flex justify-between gap-2 text-[11.5px] text-fg-3">
                  <span>{d.note}</span>
                  {d.total > 0 && <span className="shrink-0 font-mono">{bytes(d.used)} / {bytes(d.total)}</span>}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="panel min-w-0 p-5 lg:col-span-3">
          <div className="mb-1 flex items-center gap-2">
            <KeyRound className="size-4 text-fg-2" />
            <span className="readout">Kaggle Secrets</span>
          </div>
          <p className="mb-4 text-[13px] text-fg-3">
            可选。可在 <a href="/access#secrets" className="text-fg-2 underline underline-offset-4 hover:text-fg">访问与 API → 密钥与令牌</a> 中设置，或添加为 Kaggle Secrets（<b>Add-ons → Secrets</b>，并为当前 Notebook 开启）后在那里点击重新加载。
          </p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {Object.entries(overview.secrets).map(([name, on]) => (
              <div key={name} className={cx("flex items-start gap-2.5 rounded-lg border px-3 py-2.5", on ? "border-signal/40" : "border-line")}>
                {on ? <Check className="mt-0.5 size-4 shrink-0 text-signal" /> : <X className="mt-0.5 size-4 shrink-0 text-fg-3" />}
                <span className="min-w-0">
                  <code className="block truncate font-mono text-[11.5px]">{name}</code>
                  <span className="block text-[12px] text-fg-3">{SECRET_HELP[name]}</span>
                </span>
              </div>
            ))}
          </div>
          <div className="mt-4 font-mono text-[10.5px] text-fg-3">KaggleUI {overview.version}</div>
        </section>
      </div>
    </div>
  );
}
