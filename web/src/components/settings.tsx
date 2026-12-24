import { AlertTriangle, Check, Cloud, Globe2, Laptop, RefreshCw, Zap } from "lucide-react";
import type { ReactNode } from "react";

import { api } from "../lib/api";
import { cx } from "../lib/format";
import { useLive } from "../lib/live";
import type { Settings, TunnelProvider } from "../lib/types";
import { Button, CopyField, Toggle, useToast } from "./ui";

export function OptionCard({
  active,
  disabled,
  onClick,
  icon,
  title,
  children,
  badge,
}: {
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
  icon?: ReactNode;
  title: ReactNode;
  children?: ReactNode;
  badge?: ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cx(
        "relative flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition-colors",
        active ? "border-signal bg-signal-soft" : "border-line bg-bg-2 hover:border-line-2",
        disabled && "cursor-not-allowed opacity-45 hover:border-line",
      )}
    >
      {icon && <span className={cx("mt-0.5", active ? "text-signal" : "text-fg-2")}>{icon}</span>}
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2 font-medium">
          {title}
          {badge}
        </span>
        {children && <span className="mt-0.5 block text-[13px] leading-snug text-fg-2">{children}</span>}
      </span>
      <span
        className={cx(
          "mt-1 grid size-4 shrink-0 place-items-center rounded-full border",
          active ? "border-signal bg-signal text-signal-ink" : "border-line-2",
        )}
      >
        {active && <Check className="size-3" strokeWidth={3} />}
      </span>
    </button>
  );
}

export function ExposurePicker({ value, onChange }: { value: TunnelProvider; onChange: (v: TunnelProvider) => void }) {
  const { overview } = useLive();
  const sec = overview?.secrets ?? {};
  const named = Boolean(sec.CF_TUNNEL_TOKEN && sec.CF_TUNNEL_HOSTNAME);
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <OptionCard active={value === "cloudflare"} onClick={() => onChange("cloudflare")} icon={<Cloud className="size-4" />} title="Cloudflare 快速隧道" badge={<Tag>默认</Tag>}>
        无需账号。应用更新后链接不变；重新打开 Notebook 会话或隧道重连后会变化。API 流式响应会一次性整块返回。
      </OptionCard>
      <OptionCard
        active={value === "cloudflare_named"}
        disabled={!named}
        onClick={() => onChange("cloudflare_named")}
        icon={<Globe2 className="size-4" />}
        title="Cloudflare 命名隧道"
        badge={<Tag tone="signal">固定地址</Tag>}
      >
        {named ? "使用你自己的域名，支持实时流式输出。" : "添加 CF_TUNNEL_TOKEN 和 CF_TUNNEL_HOSTNAME 两个 Secret 后启用。"}
      </OptionCard>
      <OptionCard
        active={value === "ngrok"}
        disabled={!sec.NGROK_AUTHTOKEN}
        onClick={() => onChange("ngrok")}
        icon={<Zap className="size-4" />}
        title="ngrok"
        badge={<Tag tone="signal">支持流式</Tag>}
      >
        {sec.NGROK_AUTHTOKEN ? "支持实时流式输出；可通过 NGROK_DOMAIN 使用免费静态域名。" : "添加 NGROK_AUTHTOKEN Secret 后启用。"}
      </OptionCard>
      <OptionCard active={value === "none"} onClick={() => onChange("none")} icon={<Laptop className="size-4" />} title="仅本地">
        不生成公网地址，只能从 Notebook 内部访问。
      </OptionCard>
    </div>
  );
}

function Tag({ children, tone = "plain" }: { children: ReactNode; tone?: "plain" | "signal" }) {
  return (
    <span className={cx("rounded-[5px] px-1.5 py-px text-[11px] font-medium", tone === "signal" ? "bg-good-soft text-good" : "bg-panel-3 text-fg-3")}>
      {children}
    </span>
  );
}

export function AccessForm({ enabled, onChange, showSecret = true }: { enabled: boolean; onChange: (v: boolean) => void; showSecret?: boolean }) {
  const { overview, dispatch } = useLive();
  const toast = useToast();
  return (
    <div className="space-y-4">
      <Toggle
        checked={enabled}
        onChange={onChange}
        label="为界面设置访问密码"
        hint="工作台、Gradio、Open WebUI 和 ComfyUI 会要求输入此密码；控制面板始终需要管理员 Token。"
      />
      {enabled && showSecret && overview && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <CopyField label="访问密码" value={overview.credentials.password} secret />
          </div>
          <Button
            size="md"
            onClick={async () => {
              const creds = await api.regenerate("password");
              dispatch({ type: "credentials", data: creds });
              toast("已生成新密码，使用旧密码登录的用户会被登出。");
            }}
          >
            <RefreshCw className="size-3.5" /> 新密码
          </Button>
        </div>
      )}
    </div>
  );
}

export type ApiState = Settings["api"];

export function ApiForm({ value, onChange, showSecret = true }: { value: ApiState; onChange: (v: ApiState) => void; showSecret?: boolean }) {
  const { overview, dispatch } = useLive();
  const toast = useToast();
  const set = (patch: Partial<ApiState>) => onChange({ ...value, ...patch });
  const surfaces: { key: "openai" | "anthropic" | "ollama"; title: string; desc: string }[] = [
    { key: "openai", title: "兼容 OpenAI", desc: "/v1/chat/completions、embeddings、images、audio、videos" },
    { key: "anthropic", title: "兼容 Anthropic", desc: "/v1/messages，支持工具调用与流式输出（适配 Claude 风格 SDK）" },
    { key: "ollama", title: "兼容 Ollama", desc: "/api/chat、/api/generate、/api/tags，供 Ollama 客户端使用" },
  ];
  return (
    <div className="space-y-4">
      <Toggle checked={value.enabled} onChange={(v) => set({ enabled: v })} label="开放 API" hint="通过公网地址从代码或其他应用调用你的模型。" />
      {value.enabled && (
        <>
          <div className="grid gap-2 md:grid-cols-3">
            {surfaces.map((s) => (
              <OptionCard key={s.key} active={value[s.key]} onClick={() => set({ [s.key]: !value[s.key] } as Partial<ApiState>)} title={s.title}>
                <span className="font-mono text-[11px]">{s.desc}</span>
              </OptionCard>
            ))}
          </div>
          <Toggle checked={value.require_key} onChange={(v) => set({ require_key: v })} label="要求 API Key" hint="强烈建议开启：隧道地址是公开的。" />
          {value.require_key && showSecret && overview && (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <div className="min-w-0 flex-1">
                <CopyField label="API Key" value={overview.credentials.api_key} secret />
              </div>
              <Button
                onClick={async () => {
                  const creds = await api.regenerate("api_key");
                  dispatch({ type: "credentials", data: creds });
                  toast("已生成新的 API Key，旧 Key 立即失效。");
                }}
              >
                <RefreshCw className="size-3.5" /> 新 Key
              </Button>
            </div>
          )}
          {!value.require_key && (
            <div className="flex items-start gap-2 rounded-lg border border-worst/40 bg-worst-soft px-3 py-2 text-[13px] text-worst">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              任何知道该地址的人都能通过 API 使用你的 GPU。
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function StreamingNote() {
  const { overview } = useLive();
  if (!overview || overview.streaming_ok || overview.settings.exposure.provider === "none") return null;
  return (
    <div className="flex items-start gap-2 rounded-lg border border-tight/40 bg-tight-soft px-3 py-2.5 text-[13px] text-tight">
      <AlertTriangle className="mt-0.5 size-4 shrink-0" />
      <span>
        Cloudflare 快速隧道会缓冲流式 HTTP 响应。使用 <code className="font-mono">stream: true</code> 时回复仍会返回，但会在最后一次性整块到达。工作台通过 WebSocket 逐字流式输出；如需 API 实时流式输出，请改用 ngrok 或命名隧道。
      </span>
    </div>
  );
}
