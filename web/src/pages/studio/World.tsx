import { ImageIcon, Paintbrush, Wand2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router";

import { Button, Field, Input, Segmented, Select, Slider, Textarea, useToast } from "../../components/ui";
import { gateway } from "../../lib/api";
import type { StudioModel } from "../../lib/types";
import { ActionBuilder, ClipList, fileToB64, ImagePick, JobProgress, runVideoJob, type Segment } from "./Media";

type Start = "text" | "describe" | "upload" | "default";

/**
 * World models (Oasis, Matrix-Game) are driven by a starting frame plus actions, not text.
 * "Describe it" paints that frame with a running image model first.
 */
export default function WorldStudio({ model, imageModels, admin }: { model: StudioModel; imageModels: StudioModel[]; admin: boolean }) {
  const o = model.options ?? {};
  const toast = useToast();
  const minecraft = model.controls === "minecraft";
  const canPaint = imageModels.length > 0;
  const [start, setStart] = useState<Start>(model.text_input ? "text" : canPaint ? "describe" : "default");
  const [prompt, setPrompt] = useState("");
  const [motionPrompt, setMotionPrompt] = useState("");
  const [painter, setPainter] = useState(imageModels[0]?.name ?? "");
  const [painted, setPainted] = useState<string | null>(null);
  const [painting, setPainting] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [frames, setFrames] = useState<number>(Number(o.frames ?? 32));
  const [steps, setSteps] = useState<number>(Number(o.steps ?? 10));
  const [seed, setSeed] = useState("");
  const [segments, setSegments] = useState<Segment[]>([]);
  const [chunks, setChunks] = useState<number>(Number(o.chunks ?? 1));
  const [pose, setPose] = useState<string>(String(o.pose ?? "w-4"));
  const [job, setJob] = useState<{ id: string; progress: number; message: string } | null>(null);
  const [videos, setVideos] = useState<{ url: string; prompt: string; frame?: string }[]>([]);
  const segFrames = segments.reduce((sum, x) => sum + x.frames, 0);

  useEffect(() => {
    if (minecraft && segFrames > 0) setFrames(segFrames);
  }, [minecraft, segFrames]);
  useEffect(() => {
    if (!imageModels.some((m) => m.name === painter)) setPainter(imageModels[0]?.name ?? "");
  }, [imageModels, painter]);
  useEffect(() => setPainted(null), [prompt, painter]);

  async function paint(): Promise<string> {
    setPainting(true);
    try {
      const res = await gateway.post("/v1/start-frames", {
        model: model.name, prompt, start_frame_model: painter || undefined, seed: seed ? Number(seed) : undefined,
      });
      const data = await res.json();
      const url = `data:image/png;base64,${data.b64_json}`;
      setPainted(url);
      return url;
    } finally {
      setPainting(false);
    }
  }

  async function generate() {
    try {
      const body: Record<string, unknown> = { model: model.name, frames, steps, seed: seed ? Number(seed) : undefined };
      if (model.prompt_conditioning) body.prompt = motionPrompt || "A coherent scene with natural motion.";
      if (start === "text") body.prompt = prompt;
      if (model.controls === "pose") { body.chunks = chunks; body.pose = pose; }
      if (minecraft) body.actions = segments.map(({ keys, camera, frames }) => ({ keys, camera, frames }));
      let frame: string | undefined;
      if (start === "describe") {
        frame = painted ?? (await paint());
        body.input_reference_b64 = frame.split(",", 2)[1];
      } else if (start === "upload" && file) {
        body.input_reference_b64 = await fileToB64(file);
        frame = URL.createObjectURL(file);
      }
      const label = start === "text" || start === "describe" ? prompt : minecraft ? segments.map((x) => x.label).join(", ") : motionPrompt;
      const url = await runVideoJob(body, setJob);
      setVideos((vs) => [{ url, prompt: label || "默认起始帧", frame }, ...vs]);
    } catch (e) {
      toast(e instanceof Error ? e.message : "生成失败", "error");
    } finally {
      setJob(null);
    }
  }

  const blocked = start === "text" ? !prompt.trim() : start === "describe" ? !prompt.trim() || !canPaint : start === "upload" ? !file : false;

  return (
    <div className="grid gap-4 lg:grid-cols-[400px_minmax(0,1fr)]">
      <div className="panel space-y-4 p-4">
        <div>
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="readout">{model.text_input ? "世界模型输入" : "起始帧"}</span>
            <Segmented<Start>
              size="sm"
              value={start}
              onChange={setStart}
              options={model.text_input ? [
                { value: "text", label: "文本" }, { value: "upload", label: "图片" },
              ] : [
                { value: "describe", label: "文字生成首帧" },
                { value: "upload", label: "上传图片" },
                { value: "default", label: "默认首帧" },
              ]}
            />
          </div>
          {start === "text" && <Field label="描述场景"><Textarea rows={4} value={prompt} onChange={e => setPrompt(e.target.value)} placeholder="第一人称视角走过宁静的山村…" /></Field>}
          {start === "describe" &&
            (canPaint ? (
              <div className="space-y-2.5">
                <Textarea
                  rows={3}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder={minecraft ? "日落时分的雪地针叶林与结冰湖泊" : "夜晚霓虹闪烁的城市街道，潮湿的柏油路面"}
                />
                <div className="flex items-end gap-2">
                  {imageModels.length > 1 && (
                    <Field label="绘制模型">
                      <Select value={painter} onChange={(e) => setPainter(e.target.value)} className="h-9">
                        {imageModels.map((m) => (
                          <option key={m.id}>{m.name}</option>
                        ))}
                      </Select>
                    </Field>
                  )}
                  <Button size="sm" onClick={() => paint().catch((e) => toast(e.message, "error"))} busy={painting} disabled={!prompt.trim() || !!job}>
                    <Paintbrush className="size-3.5" /> {painted ? "重新绘制" : "预览首帧"}
                  </Button>
                </div>
                {painted && <img src={painted} alt="起始帧" className="w-full rounded-lg border border-line" />}
                <p className="text-[12px] text-fg-3">
                  {model.name} 无法直接读取文字；先由 {painter || "你的图像模型"} 绘制起始帧，世界模型再据此继续生成。
                  {minecraft && " Oasis 是用 Minecraft 画面训练的，因此类 Minecraft 的场景效果最好。"}
                </p>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-line-2 p-3.5 text-[13px] text-fg-2">
                <div className="mb-1 flex items-center gap-2 font-medium text-fg">
                  <ImageIcon className="size-4" /> 没有运行中的图像模型
                </div>
                {model.name} 需要从图像而不是文字开始。同时部署一个图像模型（SD Turbo 仅 2.6 GB，速度也快）后，就可以在这里用文字描述起始画面。
                {admin && (
                  <Link to="/deploy/new" className="mt-2 block font-medium text-signal underline underline-offset-4">
                    部署一个图像模型 →
                  </Link>
                )}
              </div>
            ))}
          {start === "upload" && <ImagePick file={file} onFile={setFile} label="图片" />}
          {start === "default" && <p className="text-[12.5px] text-fg-3">使用模型自带的示例画面作为起始帧。</p>}
        </div>

        {model.prompt_conditioning && start !== "text" && <Field label="场景与运动提示词"><Textarea rows={3} value={motionPrompt} onChange={e => setMotionPrompt(e.target.value)} placeholder="描述场景内容以及镜头/画面如何运动…" /></Field>}
        {minecraft && <ActionBuilder segments={segments} onChange={setSegments} />}
        {model.controls === "pose" ? <>
          <Field label="视频分段数" hint="每段生成 16 帧"><Select value={chunks} onChange={e => { const n = Number(e.target.value); setChunks(n); if (/^w-\d+$/.test(pose)) setPose(`w-${n*4}`); }}>{[1,2,4,8,16].map(n => <option key={n} value={n}>{n} 段 · {n*16} 帧</option>)}</Select></Field>
          <Field label="镜头动作" hint={`移动：w/a/s/d；转向：up/down/left/right。各动作时长之和必须为 ${chunks*4}。`}><Input value={pose} onChange={e => setPose(e.target.value)} placeholder={`w-${chunks*4}`} /></Field>
        </> : <Slider label="帧数" value={frames} min={4} max={300} onChange={setFrames} />}
        <Slider label="步数" value={steps} min={1} max={60} onChange={setSteps} />
        <Field label="随机种子">
          <Input value={seed} onChange={(e) => setSeed(e.target.value.replace(/\D/g, ""))} placeholder="随机" />
        </Field>
        <Button variant="primary" size="lg" className="w-full" busy={!!job || painting} onClick={generate} disabled={!!job || painting || blocked}>
          <Wand2 className="size-4" /> 生成
        </Button>
        {job && <JobProgress job={job} />}
        <p className="text-[12px] text-fg-3">世界模型每生成一段都会调用上游推理脚本，通常需要一分钟甚至更久。</p>
      </div>
      <ClipList videos={videos} placeholder={model.name} />
    </div>
  );
}
