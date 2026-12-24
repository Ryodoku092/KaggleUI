"""vLLM engine (isolated venv; tensor-parallel across both T4s, or across all chips of a Kaggle TPU)."""

from __future__ import annotations

import asyncio

import httpx

from ..capabilities import local_profile
from ..catalog import hf
from ..proc import ManagedProcess
from ..schemas import DeploymentSpec
from ..util import free_port
from .base import OpenAIUpstream
from .context import DeployError, EngineContext
from .download import hf_download, repo_files
from .install import ensure_venv
from .model_support import model_config


async def deploy(spec: DeploymentSpec, ctx: EngineContext) -> tuple[OpenAIUpstream, dict]:
    tpu = ctx.hw.accelerator == "tpu" and bool(ctx.hw.tpus)
    if tpu:
        if spec.modality != "text":
            raise DeployError("在 TPU 上，KaggleUI 只提供文本模型服务。该模型请将加速器切换为 GPU T4 ×2。")
    elif (ctx.hw.min_sm or 0) < 70:
        raise DeployError("vLLM 需要 T4 或更新的 GPU，请改用 Ollama 或 Transformers 引擎。")
    if spec.model.source == "attached":
        path = spec.model.id
    else:
        revision = spec.options.get("revision")
        sel = hf.transformers_files(await repo_files(spec.model.id, revision=revision))
        path = await hf_download(ctx, spec.model.id, sel["files"], sel["size"], revision=revision)
    if tpu:
        # vllm-tpu bundles tpu-inference (the TPU backend) for a matching torch; keep it isolated like vLLM.
        py = await ensure_venv(ctx, "vllm-tpu", ["vllm-tpu"], python="3.11", label="vLLM TPU")
        tp = max(1, len(ctx.hw.tpus))
        extra_env: dict[str, str] | None = {"PJRT_DEVICE": "TPU"}
        ready_timeout = 5400  # first start compiles XLA graphs, which can take well over 30 minutes
    else:
        py = await ensure_venv(ctx, "vllm", ["vllm"], python="3.12", label="vLLM")
        tp = max(1, len(ctx.gpus))
        extra_env = None
        ready_timeout = 1800
    port = free_port()
    opts = spec.options
    detected = local_profile(path, spec.model.id)
    cmd = [py, "-m", "vllm.entrypoints.openai.api_server", "--model", path,
           "--served-model-name", ctx.served_name, "--host", "127.0.0.1", "--port", str(port),
           "--max-model-len", str(int(opts.get("ctx") or 8192)),
           "--tensor-parallel-size", str(tp)]
    if tpu:
        # TPUs are bf16-first and the TPU scheduler manages HBM across the sharded chips itself.
        cmd += ["--dtype", str(opts.get("dtype") or "bfloat16")]
    else:
        cmd += ["--dtype", str(opts.get("dtype") or ("half" if (ctx.hw.min_sm or 0) < 80 else "auto")),
                "--gpu-memory-utilization", str(float(opts.get("gpu_memory_utilization") or 0.90))]
        if opts.get("enforce_eager", (ctx.hw.min_sm or 0) < 80):
            cmd.append("--enforce-eager")
    if opts.get("quantization"):
        cmd += ["--quantization", str(opts["quantization"])]
    if opts.get("trust_remote_code") is True:
        cmd.append("--trust-remote-code")
    parser = opts.get("reasoning_parser")
    if not parser and detected["reasoning"].get("supported") and str(model_config(path).get("model_type", "")).startswith("qwen3"):
        parser = "qwen3"
    if parser:
        cmd += ["--reasoning-parser", str(parser)]
    proc = ManagedProcess(f"vllm-{ctx.dep_id}", cmd, env=ctx.env(extra_env),
                          log_path=ctx.paths.logs / f"{ctx.dep_id}-vllm.log", on_line=ctx.log)
    ctx.processes.append(proc)
    ctx.progress("loading", None, "正在 TPU 上启动 vLLM（加载权重并编译 XLA 图；"
                                  "the first start can take 10–30 minutes)" if tpu else
                "正在启动 vLLM（加载权重并预热）")
    await proc.start()
    base = f"http://127.0.0.1:{port}"
    async with httpx.AsyncClient(timeout=5) as c:
        for _ in range(ready_timeout):
            if not proc.running:
                raise DeployError("vLLM 已退出：" + " | ".join(list(proc.tail)[-5:]))
            try:
                r = await c.get(f"{base}/health")
                if r.status_code == 200:
                    break
            except httpx.HTTPError:
                pass
            await asyncio.sleep(1)
        else:
            limit = "90 minutes" if tpu else "30 minutes"
            raise DeployError(f"vLLM 在 {limit} 内未能就绪")
    return OpenAIUpstream(base, ctx.served_name, template_thinking=True, profile=detected), {
        "port": port, "tensor_parallel": tp, "path": path, "device": "tpu" if tpu else "gpu", **detected}
