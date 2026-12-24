import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, CircleAlert, ExternalLink, RefreshCw, Trash2 } from "lucide-react";
import { useState } from "react";

import { api } from "../lib/api";
import { cx } from "../lib/format";
import type { SecretDetails, SecretItem } from "../lib/types";
import { Button, Input, useToast } from "./ui";

const INFO: Record<string, { label: string; help: string; link?: string; placeholder?: string }> = {
  HF_TOKEN: {
    label: "Hugging Face Token",
    help: "下载受限模型（FLUX、Llama、SD 3.5 等）时需要。只读权限的 Token 即可；请先在模型 HF 页面同意许可协议。",
    link: "https://huggingface.co/settings/tokens",
    placeholder: "hf_…",
  },
  NGROK_AUTHTOKEN: { label: "ngrok authtoken", help: "启用 ngrok 隧道，支持实时 API 流式输出。", link: "https://dashboard.ngrok.com/get-started/your-authtoken" },
  NGROK_DOMAIN: { label: "ngrok 静态域名", help: "可选的免费固定地址，例如 you.ngrok-free.app。", placeholder: "you.ngrok-free.app" },
  CF_TUNNEL_TOKEN: { label: "Cloudflare 隧道 Token", help: "用于绑定自己域名的命名隧道。" },
  CF_TUNNEL_HOSTNAME: { label: "Cloudflare 隧道主机名", help: "映射到 http://localhost:8890 的公网域名。", placeholder: "ai.example.com" },
  KAGGLEUI_NOTIFY_URL: { label: "通知地址", help: "ntfy.sh 主题地址或 Discord Webhook，KaggleUI 启动时会推送访问链接。", placeholder: "https://ntfy.sh/your-topic" },
};

const SOURCE_LABEL: Record<string, string> = { kaggle: "来自 Kaggle Secret", kaggleui: "在 KaggleUI 中设置", env: "来自环境变量" };

function Row({ item, hf, onSaved }: { item: SecretItem; hf?: SecretDetails["hf"]; onSaved: (d: SecretDetails) => void }) {
  const info = INFO[item.name] ?? { label: item.name, help: "" };
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState<"save" | "clear" | null>(null);
  const toast = useToast();

  async function save() {
    setBusy("save");
    try {
      const d = await api.setSecret(item.name, value);
      setValue("");
      onSaved(d);
      if (item.name === "HF_TOKEN") {
        if (d.hf?.ok) toast(`Hugging Face Token 已保存，当前登录账号：${d.hf.user}`);
        else toast(d.hf?.error ?? "已保存，但无法验证该 Token", "error");
      } else {
        toast(`${info.label} 已保存`);
      }
    } catch (e) {
      toast(e instanceof Error ? e.message : "保存失败", "error");
    } finally {
      setBusy(null);
    }
  }

  async function clear() {
    setBusy("clear");
    try {
      onSaved(await api.clearSecret(item.name));
      toast(`${info.label} 已移除`);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="border-b border-dashed border-line py-4 first:pt-0 last:border-0 last:pb-0">
      <div className="mb-1 flex flex-wrap items-center gap-2">
        <span className="font-medium">{info.label}</span>
        <span
          className={cx(
            "rounded-[5px] px-1.5 py-px text-[11px] font-medium",
            item.set ? "bg-signal-soft text-signal" : "bg-panel-3 text-fg-3",
          )}
        >
          {item.set ? (SOURCE_LABEL[item.source ?? ""] ?? "已设置") : "未设置"}
        </span>
        {info.link && (
          <a href={info.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[12px] text-fg-3 hover:text-fg">
            前往获取 <ExternalLink className="size-3" />
          </a>
        )}
      </div>
      <p className="mb-2.5 text-[12.5px] text-fg-3">{info.help}</p>
      {item.name === "HF_TOKEN" && item.set && hf && (hf.ok || hf.error) && (
        <div className={cx("mb-2.5 flex items-center gap-1.5 text-[12.5px]", hf.ok ? "text-signal" : "text-worst")}>
          {hf.ok ? <Check className="size-3.5" /> : <CircleAlert className="size-3.5" />}
          {hf.ok ? `已登录 Hugging Face：${hf.user}` : hf.error}
        </div>
      )}
      <form
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          if (value.trim()) save();
        }}
      >
        <Input
          type={item.name.endsWith("DOMAIN") || item.name.endsWith("HOSTNAME") || item.name.endsWith("URL") ? "text" : "password"}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={item.set ? "粘贴新值以替换" : (info.placeholder ?? "粘贴内容")}
          autoComplete="off"
          spellCheck={false}
          className="font-mono text-[12.5px]"
        />
        <div className="flex gap-2">
          <Button type="submit" variant={value.trim() ? "primary" : "outline"} busy={busy === "save"} disabled={!value.trim()}>
            保存
          </Button>
          {item.set && (
            <Button type="button" variant="ghost" busy={busy === "clear"} onClick={clear} title="移除">
              <Trash2 className="size-4" />
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}

export function SecretsCard() {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ["secrets"], queryFn: api.secrets });
  const [reloading, setReloading] = useState(false);

  function apply(d: SecretDetails) {
    qc.setQueryData<SecretDetails>(["secrets"], (prev) => ({ ...d, hf: d.hf ?? prev?.hf }));
    // Gated-model warnings and fit tags depend on the HF token.
    qc.invalidateQueries({ queryKey: ["search"] });
    qc.invalidateQueries({ queryKey: ["detail"] });
  }

  async function reload() {
    setReloading(true);
    try {
      const d = await api.reloadSecrets();
      apply(d);
      if (d.added?.length) toast(`已从 Kaggle 加载：${d.added.join(", ")}`);
      else if (d.kaggle.state !== "available") toast(d.kaggle.error ?? "当前环境无法使用 Kaggle Secrets", "error");
      else toast("没有发现新的 Kaggle Secret。请确认已在本 Notebook 中打开对应 Secret（Add-ons → Secrets）。", "error");
    } catch (e) {
      toast(e instanceof Error ? e.message : "重新加载失败", "error");
    } finally {
      setReloading(false);
    }
  }

  const items = (q.data?.items ?? []).filter((i) => i.editable);
  const kaggle = q.data?.kaggle;
  return (
    <section id="secrets" className="panel min-w-0 scroll-mt-24 p-5 sm:p-6 xl:col-span-2">
      <div className="mb-1.5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="readout mb-1.5">Hugging Face、隧道、通知</div>
          <h2 className="display text-[30px]">密钥与令牌</h2>
        </div>
        <Button size="sm" onClick={reload} busy={reloading}>
          <RefreshCw className="size-3.5" /> 重新加载 Kaggle Secrets
        </Button>
      </div>
      <p className="mb-5 max-w-3xl text-[13px] text-fg-2">
        Paste keys here, or add them as Kaggle secrets (<b>Add-ons → Secrets</b>, 并为当前 Notebook 逐个<b>开启</b>) 然后点击“重新加载”。在此输入的值只保存在本次会话的临时磁盘中，不会写入 <code className="font-mono text-[12px]">/kaggle/working</code>{" "}或 Notebook 输出，也不会回传到浏览器。
        {kaggle && kaggle.state !== "available" && <span className="mt-1 block text-fg-3">Kaggle Secrets：{kaggle.error ?? kaggle.state}</span>}
      </p>
      {q.isLoading ? (
        <div className="h-40 animate-pulse rounded-lg bg-panel-2" />
      ) : (
        <div className="grid gap-x-8 lg:grid-cols-2">
          <div>
            {items.slice(0, 3).map((i) => (
              <Row key={i.name} item={i} hf={q.data?.hf} onSaved={apply} />
            ))}
          </div>
          <div className="border-t border-dashed border-line pt-4 lg:border-0 lg:pt-0">
            {items.slice(3).map((i) => (
              <Row key={i.name} item={i} hf={q.data?.hf} onSaved={apply} />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
