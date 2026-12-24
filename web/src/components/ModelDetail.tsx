import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { AlertTriangle, ExternalLink, Loader } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";

import { api } from "../lib/api";
import { bytes, cx, ENGINE_LABEL, memoryPool, params, tokens } from "../lib/format";
import { useDebounced } from "../lib/hooks";
import { useLive } from "../lib/live";
import type { CatalogItem, DeploymentSpec, Variant } from "../lib/types";
import { FitGauge } from "./meters";
import { ModelLogo } from "./ModelLogo";
import { CapabilityTags } from "./CapabilityTags";
import { effortLabel } from "../lib/capabilities";
import { Button, Field, Input, Select, Toggle, VerdictTag } from "./ui";

export interface ModelChoice {
  item: CatalogItem;
  spec: DeploymentSpec;
}

/** Settings that change a model's size or fit, re-checked by the server as they change. */
const FIT_OPTIONS = ["ctx", "offload", "quantize", "weights"];

const CTX = [2048, 4096, 8192, 16384, 32768, 65536];

/** Selector options: the standard steps up to this model's window, then the window itself. */
function ctxOptions(max?: number | null): number[] {
  if (!max) return CTX;
  return [...CTX.filter((c) => c < max), max];
}

/** Engine options shown per modality. Values are merged into spec.options. */
function EngineOptions({
  item,
  options,
  onChange,
}: {
  item: Pick<CatalogItem, "modality" | "engine" | "source" | "custom_code" | "context_length" | "bf16_saved">;
  options: Record<string, any>;
  onChange: (o: Record<string, any>) => void;
}) {
  const set = (k: string, v: unknown) => onChange({ ...options, [k]: v === "" ? undefined : v });
  const m = item.modality;
  if (m === "text") {
    const fallback = Math.min(8192, item.context_length ?? 8192);
    return (
      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          label="上下文长度"
          hint={
            item.context_length
              ? `该模型最多支持 ${tokens(item.context_length)} 个 Token。上下文越长，KV 缓存占用的显存越多。`
              : "上下文越长，KV 缓存占用的显存越多。"
          }
        >
          <Select value={String(options.ctx ?? fallback)} onChange={(e) => set("ctx", Number(e.target.value))}>
            {ctxOptions(item.context_length).map((c) => (
              <option key={c} value={c}>
                {c.toLocaleString()} 个 Token
              </option>
            ))}
          </Select>
        </Field>
        {item.engine === "vllm" && (
          <Field label="GPU 显存占用" hint="vLLM 预留的显存比例。">
            <Select value={String(options.gpu_memory_utilization ?? 0.9)} onChange={(e) => set("gpu_memory_utilization", Number(e.target.value))}>
              {[0.8, 0.85, 0.9, 0.95].map((v) => (
                <option key={v} value={v}>
                  {Math.round(v * 100)}%
                </option>
              ))}
            </Select>
          </Field>
        )}
        {item.engine === "sglang" && (
          <Field label="GPU 显存占用" hint="SGLang 为权重和 KV 缓存预留的显存比例。">
            <Select value={String(options.mem_fraction_static ?? 0.88)} onChange={(e) => set("mem_fraction_static", Number(e.target.value))}>
              {[0.7, 0.8, 0.85, 0.88, 0.9, 0.95].map((v) => (
                <option key={v} value={v}>
                  {Math.round(v * 100)}%
                </option>
              ))}
            </Select>
          </Field>
        )}
      </div>
    );
  }
  if (m === "image" || m === "video" || (m === "world" && item.engine === "diffusers_world")) {
    return (
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="内存模式" hint="卸载会把暂时不用的部分放到内存：速度较慢，但能装下更大的模型。">
          <Select value={String(options.offload ?? (m === "video" ? "model" : "none"))} onChange={(e) => set("offload", e.target.value)}>
            <option value="none">全部放 GPU（最快）</option>
            <option value="model">模型卸载（均衡）</option>
            <option value="sequential">顺序卸载（最省显存，最慢）</option>
          </Select>
        </Field>
        <Field label="权重精度" hint="4-bit 可把 FLUX、Wan 14B 等大模型压缩到能放进 T4。">
          <Select value={String(options.quantize ?? "")} onChange={(e) => set("quantize", e.target.value)}>
            <option value="">16-bit（完整画质）</option>
            <option value="nf4">4-bit nf4 (bitsandbytes)</option>
          </Select>
        </Field>
        {item.bf16_saved ? (
          <Field label="下载格式" hint="仓库原版为 fp32；无论哪种，运行引擎都按 16-bit 加载。">
            <Select value={String(options.weights ?? "bf16")} onChange={(e) => set("weights", e.target.value === "bf16" ? "" : e.target.value)}>
              <option value="bf16">BF16（节省 {bytes(item.bf16_saved)}）</option>
              <option value="original">原始 fp32 文件</option>
            </Select>
          </Field>
        ) : null}
        <Field label="默认步数">
          <Input type="number" min={1} max={100} value={options.steps ?? ""} placeholder="模型默认值" onChange={(e) => set("steps", e.target.value ? Number(e.target.value) : "")} />
        </Field>
        {m === "image" ? (
          <Field label="默认引导系数">
            <Input type="number" step={0.5} min={0} max={20} value={options.guidance ?? ""} placeholder="模型默认值" onChange={(e) => set("guidance", e.target.value ? Number(e.target.value) : "")} />
          </Field>
        ) : (
          <Field label="默认帧数">
            <Input type="number" min={5} max={241} value={options.frames ?? ""} placeholder="模型默认值" onChange={(e) => set("frames", e.target.value ? Number(e.target.value) : "")} />
          </Field>
        )}
      </div>
    );
  }
  if (m === "world") {
    if (options.recipe === "hunyuan_world_1" || options.recipe === "hy_world_2") {
      return <p className="text-[13px] text-fg-2">场景描述、全景图输入与重建设置在启动后可在工作台中使用。</p>;
    }
    return (
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="默认帧数">
          <Input type="number" min={4} max={600} value={options.frames ?? ""} placeholder="配方默认值" onChange={(e) => set("frames", e.target.value ? Number(e.target.value) : "")} />
        </Field>
        <Field label="默认步数">
          <Input type="number" min={1} max={50} value={options.steps ?? ""} placeholder="配方默认值" onChange={(e) => set("steps", e.target.value ? Number(e.target.value) : "")} />
        </Field>
      </div>
    );
  }
  return <p className="text-[13px] text-fg-3">该引擎没有额外设置。</p>;
}

export function OptionsForm(props: Parameters<typeof EngineOptions>[0]) {
  const { item, options, onChange } = props;
  const customCode = ["vllm", "sglang", "transformers", "transformers_tts", "transformers_audio", "transformers_asr"].includes(item.engine ?? "");
  return <div className="space-y-4">
    <EngineOptions {...props} />
    {customCode && <div className="space-y-3 border-t border-line pt-4">
      <Toggle checked={options.trust_remote_code === true}
        onChange={v => onChange({ ...options, trust_remote_code: v })}
        label="允许运行模型自定义代码"
        hint={item.custom_code ? "该模型声明需要自定义代码。仅在信任其来源时开启；其中的 Python 代码会在你的 Notebook 中运行。" : "用于需要自带 Python 代码的模型。请仅在信任来源时开启。"} />
      {item.source === "hf" && <Field label="模型修订版本" hint="可选的分支、标签或 commit SHA。使用 commit SHA 可固定模型及其代码。">
        <Input value={options.revision ?? ""} placeholder="main" onChange={e => onChange({ ...options, revision: e.target.value || undefined })} />
      </Field>}
    </div>}
  </div>;
}

function VariantRow({ v, active, onPick }: { v: Variant; active: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      onClick={onPick}
      className={cx(
        "flex w-full items-center gap-3 rounded-lg border px-3 py-2 text-left transition-colors",
        active ? "border-signal bg-signal-soft" : "border-line hover:border-line-2",
      )}
    >
      <span className={cx("size-3 shrink-0 rounded-full border-2", active ? "border-signal bg-signal" : "border-line-2")} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-mono text-[12.5px]">{v.label}</span>
        {v.fit?.reasons?.[0] && <span className="block truncate text-[11.5px] text-fg-3">{v.fit.reasons[0]}</span>}
      </span>
      <span className="font-mono text-[11.5px] text-fg-2">{bytes(v.size)}</span>
      {v.fit && <VerdictTag verdict={v.fit.verdict} size="sm" />}
    </button>
  );
}

export function ModelDetail({
  item: base,
  actionLabel,
  onAction,
  busy,
  secondary,
  onImport,
}: {
  item: CatalogItem;
  actionLabel: string;
  onAction: (choice: ModelChoice) => void;
  busy?: boolean;
  secondary?: (choice: ModelChoice) => React.ReactNode;
  onImport?: (url: string) => void;
}) {
  const { overview } = useLive();
  const nav = useNavigate();
  const pool = overview ? memoryPool(overview.system) : null;
  const devices = pool?.devices ?? [];
  const canDetail = base.source === "hf" || base.source === "ollama";
  const detail = useQuery({
    queryKey: ["detail", base.key],
    queryFn: () => api.detail(base.key),
    enabled: canDetail,
    staleTime: 10 * 60_000,
  });
  const loaded = detail.data;
  // "Best" is relative to the list it came from; keep it when the detail view agrees the model fits well.
  const item =
    loaded && base.fit.verdict === "best" && loaded.fit.verdict === "good" ? { ...loaded, fit: { ...loaded.fit, verdict: "best" as const } } : (loaded ?? base);
  const [variant, setVariant] = useState<string | null>(base.variant);
  const [engine, setEngine] = useState<string | null>(base.engine);
  const [options, setOptions] = useState<Record<string, any>>({ ...(base.spec?.options ?? {}) });
  const [name, setName] = useState("");

  useEffect(() => {
    if (detail.data) {
      setVariant((v) => v ?? detail.data.variant);
      setOptions((o) => ({ ...(detail.data.spec?.options ?? {}), ...o }));
    }
  }, [detail.data]);

  const engines = useMemo(() => {
    if (item.modality === "text" && item.source === "hf" && item.engine !== "ollama")
      return pool?.tpu ? ["vllm", "transformers"] : ["vllm", "sglang", "transformers"];
    return item.engine ? [item.engine] : [];
  }, [item, pool?.tpu]);

  const picked = item.variants.find((v) => v.id === variant);
  // Re-check size and fit whenever a setting that changes them does (variant, engine, context, memory mode).
  const current = JSON.stringify({
    variant: variant ?? item.variant,
    engine: engine ?? item.engine,
    options: Object.fromEntries(FIT_OPTIONS.map((k) => [k, options[k]]).filter(([, v]) => v !== undefined && v !== "")),
  });
  const request = useDebounced(current, 200);
  const assessed = useQuery({
    queryKey: ["assess", base.key, request],
    queryFn: () => api.assess({ key: base.key, ...JSON.parse(request) }),
    enabled: canDetail && !!item.engine && detail.isSuccess,
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
    retry: false,
  });
  const assessedFit = assessed.data?.fit;
  const fit = assessedFit ? { ...assessedFit, verdict: assessedFit.verdict === "good" && item.fit.verdict === "best" ? ("best" as const) : assessedFit.verdict } : item.fit;
  const size = assessed.data?.size ?? picked?.size ?? item.size;
  const updating = assessed.isFetching || request !== current;
  const choice: ModelChoice | null = item.spec
    ? {
        item: { ...item, size, fit, variant: variant ?? item.variant },
        spec: {
          ...item.spec,
          model: { ...item.spec.model, variant: variant ?? item.spec.model.variant, engine: engine ?? item.spec.model.engine },
          name: name.trim() || null,
          options: Object.fromEntries(
            Object.entries<unknown>({
              ...options,
              // Placement hint for the GPU scheduler; a different variant than the default changes it.
              vram_estimate: fit.vram_needed ?? undefined,
            }).filter(([, v]) => v !== undefined && v !== ""),
          ),
        },
      }
    : null;

  return (
    <div className="flex min-h-full flex-col">
      <div className="space-y-6 p-5 sm:p-6">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            {item.engine ? <VerdictTag verdict={fit.verdict} /> : <span className="text-[12px] text-fg-2">引擎不可用</span>}
            {item.experimental && <span className="rounded-[5px] bg-tight-soft px-1.5 py-px text-[11px] font-medium text-tight">实验性</span>}
            {detail.isFetching && <Loader className="size-3.5 animate-spin text-fg-3" />}
          </div>
          <div className="flex items-start gap-4"><ModelLogo id={item.id} name={item.name} source={item.source} className="size-12" /><h2 className="display min-w-0 break-words text-[32px] leading-tight">{item.name}</h2></div>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11.5px] text-fg-2">
            <span>{item.id}</span>
            {item.brand && <span>{item.brand.label}</span>}
            {item.params ? <span>{params(item.params)} 参数</span> : null}
            {item.context_length ? <span>{tokens(item.context_length)} 上下文</span> : null}
            {item.engine_label && <span>{item.engine_label}</span>}
            {item.url && (
              <a href={item.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-fg-2 hover:text-signal">
                模型主页 <ExternalLink className="size-3" />
              </a>
            )}
          </div>
          {item.description && <p className="mt-3 text-[14px] text-fg-2">{item.description}</p>}
          {item.capabilities.length > 0 && <div className="mt-4"><CapabilityTags capabilities={item.capabilities} /></div>}
          {item.reasoning?.supported && <p className="mt-2 text-[12px] text-fg-3">推理强度：{item.reasoning.efforts.length ? item.reasoning.efforts.map(effortLabel).join(" · ") : "模型默认"}。{item.reasoning.source === "family" ? "根据模型家族推测，加载后由引擎验证。" : "根据模型元数据或对话模板识别。"}</p>}
          {!!item.runtime_repos?.length && <div className="mt-3 text-[12px] text-fg-3"><p>下载体积估算包含以下基础模型：</p><div className="mt-1 flex flex-wrap gap-x-3 gap-y-1">{item.runtime_repos.map(repo => <a key={repo} href={`https://huggingface.co/${repo}`} target="_blank" rel="noreferrer" className="text-fg-2 hover:text-signal hover:underline">{repo}</a>)}</div></div>}
        </div>

        {!item.engine ? (
          <div className="rounded-xl border border-line bg-bg-2 p-4">
            <div className="mb-2 text-[14px] font-medium">暂无可用的运行引擎</div>
            <p className="text-[13px] text-fg-2">该模型已发布在 Hugging Face，但 KaggleUI 目前还没有适配它的运行引擎，因此无法从此面板部署。</p>
            {item.url && <a href={item.url} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-[13px] text-signal hover:underline">打开模型文档 <ExternalLink className="size-3.5" /></a>}
            {item.url && onImport && <div className="mt-3"><Button onClick={() => onImport(item.url!)}>下载模型文件</Button></div>}
          </div>
        ) : <div className="rounded-xl border border-line bg-bg-2 p-4">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <span className="readout">按当前设置评估</span>
            <span className={cx("font-mono text-[11.5px] text-fg-2 transition-opacity", updating && "opacity-50")}>
              {size ? `下载 ${bytes(size)}` : "体积未知"}
              {updating && <Loader className="ml-1.5 inline size-3 animate-spin align-[-2px]" />}
            </span>
          </div>
          <div className={cx("transition-opacity", updating && "opacity-60")}>
          <FitGauge fit={fit} devices={devices} />
          <ul className="mt-3 space-y-1 text-[13px]">
            {fit.reasons.map((r) => (
              <li key={r} className="text-fg-2">
                {r}
              </li>
            ))}
            {fit.warnings.map((w) => (
              <li key={w} className="flex items-start gap-1.5 text-tight">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                <span>
                  {w}
                  {(w.startsWith("Gated") || w.startsWith("受限")) && (
                    <Link to="/access#secrets" className="ml-2 whitespace-nowrap font-medium underline underline-offset-4">
                      Add token →
                    </Link>
                  )}
                </span>
              </li>
            ))}
          </ul>
          </div>
          {assessed.error && <p className="mt-2 text-[12px] text-tight">无法重新评估此配置：{(assessed.error as Error).message}</p>}
          {item.bf16_saved && options.weights !== "original" ? (
            <p className="mt-3 text-[12.5px] text-fg-2">
              原始发布为 fp32。KaggleUI 下载时会以 BF16 存储权重，可节省 {bytes(item.bf16_saved)} 磁盘空间；生成质量不受影响，运行引擎无论如何都按 16-bit 加载权重。
            </p>
          ) : null}
          {Object.keys(fit.suggest ?? {}).length > 0 && (
            <div className="mt-3 font-mono text-[11px] text-fg-3">已自动应用：{Object.entries(fit.suggest).map(([k, v]) => `${k}=${v}`).join(", ")}</div>
          )}
        </div>}

        {item.variants.length > 1 && (
          <div>
            <div className="readout mb-2">{item.source === "ollama" ? "尺寸 / 标签" : "量化版本"}</div>
            <div className="max-h-[300px] space-y-1.5 overflow-y-auto pr-1 scroll-thin">
              {item.variants.map((v) => (
                <VariantRow key={v.id} v={v} active={v.id === (variant ?? item.variant)} onPick={() => setVariant(v.id)} />
              ))}
            </div>
            {picked?.context && <div className="mt-2 font-mono text-[11px] text-fg-3">上下文窗口 {picked.context}</div>}
          </div>
        )}

        {engines.length > 1 && (
          <Field label="引擎" hint="vLLM 和 SGLang 速度最快（在 T4 上属于实验性支持）；Transformers 是稳妥的兜底方案。">
            <Select value={engine ?? ""} onChange={(e) => setEngine(e.target.value)}>
              {engines.map((e) => (
                <option key={e} value={e}>
                  {ENGINE_LABEL[e] ?? e}
                </option>
              ))}
            </Select>
          </Field>
        )}

        {item.engine && (
          <div>
            <div className="readout mb-2">参数设置</div>
            <OptionsForm
              item={{ ...item, engine: engine ?? item.engine, context_length: picked?.context_length ?? item.context_length }}
              options={options}
              onChange={setOptions}
            />
          </div>
        )}

        {item.engine && (
          <Field label="API 模型名称（可选）" hint="客户端请求时填写的 model 字段，默认使用简短名称。">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={item.source === "ollama" ? `${item.id}:${variant ?? "latest"}` : item.id.split("/").pop()?.toLowerCase()} />
          </Field>
        )}
      </div>

      <div className="sticky bottom-0 mt-auto flex flex-wrap items-center justify-end gap-2 border-t border-line bg-panel/95 px-5 py-4 backdrop-blur sm:px-6">
        {!item.engine ? (
          <span className="mr-auto text-[13px] text-fg-3">该架构需要专用的运行引擎。</span>
        ) : (
          <>
            {item.modality === "text" && (item.source === "hf" || item.source === "ollama") && (
              <button
                type="button"
                className="mr-auto text-[13px] text-fg-2 underline-offset-4 hover:text-fg hover:underline"
                onClick={async () => {
                  // Ollama/GGUF can't be edited: start from the original full-precision repo.
                  let repo = item.abliterate_source ?? "";
                  let guessed = Boolean(item.abliterate_guessed);
                  if (item.source === "ollama") {
                    repo = (await api.original(item.id, variant ?? item.variant ?? "").catch(() => ({ repo: null }))).repo ?? "";
                    guessed = true;
                  }
                  nav("/imports", { state: { abliterate: repo, abliterateFrom: guessed || repo !== item.id ? item.name : undefined } });
                }}
              >
                去拒绝消融…
              </button>
            )}
            {choice && secondary?.(choice)}
            <button
              disabled={!choice || busy}
              onClick={() => choice && onAction(choice)}
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-signal px-5 text-[15px] font-semibold text-signal-ink transition hover:brightness-110 disabled:opacity-50"
            >
              {busy && <Loader className="size-4 animate-spin" />}
              {actionLabel}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
