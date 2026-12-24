import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { api } from "../lib/api";
import { bytes, MODALITY_LABEL } from "../lib/format";
import type { CatalogItem } from "../lib/types";
import { ProgressBar } from "./meters";
import { Button, Field, Input, Segmented, Select, Toggle, useToast } from "./ui";

const ACTIVE = ["queued", "downloading", "extracting", "scanning", "abliterating"];
const KIND_LABEL: Record<string, string> = { hf: "Hugging Face", git: "Git", file: "文件", abliterate: "去拒绝消融" };
const STATUS_LABEL: Record<string, string> = { queued: "排队中", downloading: "下载中", extracting: "解压中", scanning: "扫描中", abliterating: "消融中", complete: "已完成", error: "失败", cancelled: "已取消" };

/** Remove a text model's refusal behaviour and save the result as an import. */
export function Abliterator({ initialRepo = "", from }: { initialRepo?: string; from?: string }) {
  const [repo, setRepo] = useState(initialRepo);
  const [method, setMethod] = useState<"quick" | "heretic">("quick");
  const [trials, setTrials] = useState(40);
  const [quantize, setQuantize] = useState(false);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const cache = useQueryClient();
  return <form className="panel space-y-4 p-5" onSubmit={async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      await api.abliterate({ repo, method, trials, quantize });
      await cache.invalidateQueries({ queryKey: ["model-imports"] });
      toast("已开始消融，任务会显示在下方下载列表中。");
    } catch (error) { toast(error instanceof Error ? error.message : "无法开始消融", "error"); }
    finally { setBusy(false); }
  }}>
    <div>
      <h3 className="text-[16px] font-semibold">消融模型（去除拒绝行为）</h3>
      <p className="mt-1 max-w-[65ch] text-[13px] text-fg-2">通过把“拒绝方向”从权重中投影剔除，移除文本模型的拒绝行为，并将结果保存到这里以便部署。仅支持 safetensors 格式的 Hugging Face 对话模型，不支持 GGUF/Ollama、图像或视频模型。运行会占用 GPU，请先停止其他部署。</p>
    </div>
    <Field label="Hugging Face 模型" hint={from ? (initialRepo
      ? `${from} 是量化版本，无法直接编辑，这里填入其原始全精度仓库（自动推测，开始前请核对是否一致）。`
      : `${from} 是量化版本，无法直接编辑，且未找到其原始仓库。请填写全精度 Hugging Face 仓库。`) : undefined}>
      <Input required value={repo} onChange={e => setRepo(e.target.value)} placeholder="Qwen/Qwen3-4B-Instruct-2507" />
    </Field>
    {/* Not a <Field>: a <label> around buttons forwards clicks to the first one. */}
    <div role="group" aria-labelledby="abliterate-method">
      <span id="abliterate-method" className="mb-1.5 block text-[13px] font-medium">方法</span>
      <Segmented value={method} onChange={v => setMethod(v as "quick" | "heretic")} options={[
        { value: "quick", label: "快速" },
        { value: "heretic", label: "精细（Heretic）" },
      ]} />
    </div>
    <p className="text-[12.5px] text-fg-3">{method === "quick"
      ? "用 128 组提示词对测量拒绝方向，测试若干层后修改权重。4–8B 模型约需 5–15 分钟。"
      : "Heretic 会搜索在尽量少改动模型的前提下移除最多拒绝行为的编辑方案。在 T4 上每轮试验至少一分钟，预计需要一小时以上；其运行环境会在首次使用时自动安装。"}</p>
    <div className="grid gap-3 sm:grid-cols-2">
      {method === "heretic" && <Field label="试验轮数" hint="轮数越多编辑效果越好，但耗时更长（Heretic 默认 100）。">
        <Input type="number" min={10} max={300} value={trials} onChange={e => setTrials(Number(e.target.value) || 40)} />
      </Field>}
      <div className="sm:col-span-2"><Toggle checked={quantize} onChange={setQuantize} label="分析时以 4-bit 加载" hint="适合 16-bit 下超出 GPU 容量的模型；保存的模型仍保持全精度。" /></div>
    </div>
    <Button type="submit" variant="primary" busy={busy} disabled={!repo.trim()}>开始消融</Button>
  </form>;
}

export function ModelImporter({ initialUrl = "", onCustomize }: { initialUrl?: string; onCustomize: (item: CatalogItem) => void }) {
  const [url, setUrl] = useState(initialUrl);
  const [kind, setKind] = useState("auto");
  const [name, setName] = useState("");
  const [revision, setRevision] = useState("");
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const cache = useQueryClient();
  const [customizing, setCustomizing] = useState<string | null>(null);
  const query = useQuery({ queryKey: ["model-imports"], queryFn: api.modelImports,
    refetchInterval: q => q.state.data?.some(j => ACTIVE.includes(j.status)) ? 2000 : false });

  return <div className="space-y-6">
    <form className="space-y-4" onSubmit={async (event) => {
      event.preventDefault();
      setBusy(true);
      try {
        await api.importModel({ url, kind, name, revision: revision || undefined });
        await cache.invalidateQueries({ queryKey: ["model-imports"] });
        setUrl("");
        toast("已开始下载模型");
      } catch (error) { toast(error instanceof Error ? error.message : "下载失败", "error"); }
      finally { setBusy(false); }
    }}>
      <p className="max-w-[65ch] text-[14px] text-fg-2">可以从 Hugging Face、Git 仓库或直接文件 URL 导入模型权重。下载完成后点击“自定义”进行配置并部署。</p>
      <Field label="模型 URL"><Input required type="url" value={url} onChange={e => setUrl(e.target.value)} placeholder="https://huggingface.co/owner/model" /></Field>
      <Field label="下载类型"><Select value={kind} onChange={e => setKind(e.target.value)}>
        <option value="auto">自动识别</option><option value="hf">Hugging Face 仓库</option>
        <option value="git">Git 仓库</option><option value="file">直接文件 / 压缩包</option>
      </Select></Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="名称（可选）"><Input value={name} onChange={e => setName(e.target.value)} placeholder="我的模型" /></Field>
        <Field label="修订版本 / 分支（可选）"><Input value={revision} onChange={e => setRevision(e.target.value)} placeholder="默认版本" /></Field>
      </div>
      <p className="text-[12px] text-fg-3">受限的 Hugging Face 模型会使用你保存的 HF Token。Git LFS 仓库需要安装 git-lfs。仅下载源码不会自动创建模型运行引擎。</p>
      <Button type="submit" variant="primary" busy={busy} disabled={!url.trim()}>下载模型</Button>
    </form>
    <section className="space-y-3" aria-label="模型下载">
      <h3 className="text-[15px] font-semibold">下载列表</h3>
      {query.error && <p role="alert" className="text-[13px] text-worst">{String(query.error.message)}</p>}
      {query.isLoading && <p className="text-[13px] text-fg-3">正在加载下载列表…</p>}
      {query.data?.length === 0 && <p className="text-[13px] text-fg-3">下载任务会显示在这里。</p>}
      {query.data?.map(job => {
        const active = ACTIVE.includes(job.status);
        return <div key={job.id} className="border-t border-line pt-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0"><h4 className="break-words text-[14px] font-medium">{job.name}</h4><p className="mt-1 text-[12px] text-fg-3">{KIND_LABEL[job.kind] ?? job.kind} · {STATUS_LABEL[job.status] ?? job.status} · {bytes(job.bytes)}</p></div>
            {active && <Button size="sm" variant="ghost" onClick={async () => {
              try { await api.cancelImport(job.id); await cache.invalidateQueries({ queryKey: ["model-imports"] }); }
              catch (error) { toast(error instanceof Error ? error.message : "取消失败", "error"); }
            }}>取消</Button>}
          </div>
          {active && <div className="my-2"><ProgressBar value={job.progress} /></div>}
          <p className={`mt-2 break-words text-[12px] ${job.status === "error" ? "text-worst" : "text-fg-2"}`} role="status">{job.message}</p>
          {job.status === "complete" && job.models.map((model, index) => <div key={model.path} className="mt-3 flex items-center justify-between gap-3 rounded-lg bg-panel-2 px-3 py-2.5">
            <div className="min-w-0"><span className="block truncate text-[13px] font-medium">{model.name}</span><span className="text-[12px] text-fg-3">{MODALITY_LABEL[model.modality as keyof typeof MODALITY_LABEL] ?? model.modality} · {model.engine || "未检测到兼容的引擎"}</span></div>
            {model.engine && <Button size="sm" busy={customizing === `${job.id}:${index}`} onClick={async () => {
              setCustomizing(`${job.id}:${index}`);
              try { onCustomize(await api.customizeImport(job.id, index)); }
              catch (error) { toast(error instanceof Error ? error.message : "无法读取模型权重", "error"); }
              finally { setCustomizing(null); }
            }}>自定义 →</Button>}
          </div>)}
        </div>;
      })}
    </section>
  </div>;
}
