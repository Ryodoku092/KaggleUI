# KaggleUI（简体中文汉化版）

> 本仓库是 [UltraFEmotes/KaggleUI](https://github.com/UltraFEmotes/KaggleUI) v0.2.16 的第三方汉化 fork。界面文案以及主要部署、评估提示已翻译为简体中文，原有 API、路由和配置项保持不变。汉化版禁用了页面内的自动更新按钮，避免更新后被官方英文版覆盖。

只需一个 Notebook 单元格，就能把免费的 Kaggle GPU 变成模型托管服务器。运行后，在自己的电脑上打开链接，通过网页控制面板选择要提供服务的模型：

- **模型分类：** 文本（LLM）、图像、视频、语音合成（TTS）、音频生成、语音识别（STT）、世界模型和 3D 模型。引擎可用性与目录发现分开显示。
- **实时目录：** 来自 Hugging Face 和 Ollama，以及挂载在 `/kaggle/input` 下的模型。每个模型都会按*当前这台机器*的显存、内存和磁盘评估体积，并标注 **最佳适配**、**可运行**、**勉强** 或 **无法运行**，同时给出原因。可在 **全部模型** 与 **适合本机** 之间切换，按 **参数量从低到高** 或 **从高到低** 排序，并用 **加载更多** 浏览更深的结果。参数量排序以当前显示的变体为准，未知参数量排在最后。
- **准确的上下文窗口：** 每个文本模型都会在目录列表中显示真实的最大上下文长度——从模型配置和 GGUF 元数据读取，并应用 RoPE 扩展——还提供 **上下文窗口** 筛选（≥ 8K … ≥ 1M）来缩小范围；上下文长度选择器也会提供直到该上限的数值（例如 Llama 3.x 为 131K、Qwen3 为 256K、Qwen2.5-1M 为 1.01M）。在工作台中，每个部署的 **最大 Token 数** 滑块最高可调到启动时的上下文长度。
- **交互界面：** 内置工作台（Studio）、Gradio、Open WebUI（文本）、ComfyUI（图像/视频）或 SD WebUI（Forge，图像）。
- **界面密码锁**（自动生成、可开关）。控制面板始终需要管理员 Token。
- **API：** 兼容 OpenAI、Anthropic 和 Ollama 的接口，均可单独开关，并支持 API Key。
- **实时系统栏：** 每张 GPU 的显存占用、内存、磁盘以及本次会话剩余时间。

模型目录提供紧凑列表视图，分别展示参数量、下载大小和 GPU 适配情况，也可切换为网格视图。排序和布局选择会在下次访问时保留。点击 **重置筛选** 可重新开始搜索。

检测到相应能力时，模型会显示 **推理**、**视觉**、**工具调用** 和 **向量嵌入** 标签。模型详情会在不执行模型代码的前提下检查元数据与对话模板。按模型家族推测的信息会明确标注；实际可用的推理强度控制由加载后的运行引擎决定。

作者：**WeirdMM (iloveoliver.tree)** · [Discord 社区](https://discord.gg/7Kb6ScwvYG)

### 模型筛选

打开 **模型 → 筛选** 可组合以下条件：

- **参数量范围：** 可填可选的最小值/最大值，单位为十亿（B），支持小数，例如 `0.5` 表示 500M。常用尺寸有快捷预设。范围包含边界值，并以当前显示变体的参数量为准。启用范围筛选时，参数量未知的模型会被排除，除非勾选 **包含参数量未知的模型**。
- **能力：** 文本目录中的视觉、工具调用、推理和向量嵌入。**全部满足** 要求同时具备所有已选标签；**满足任一** 只需至少具备一项。没有检测到能力元数据的模型不会匹配对应筛选。
- **品牌 / 模型家族：** 企业及已知家族，如阿里/Qwen、Google/Gemma、Meta/Llama、腾讯/Hunyuan。社区变体会按识别出的家族归类；无法识别的 HF 仓库则按其发布者归类。
- **推理引擎**、**隐藏受限模型** 和 **隐藏实验性引擎**，并保留原有的来源、硬件适配与排序控件。

筛选在服务端分页之前生效。即使筛选后当前结果为空，**加载更多** 也能继续扩大搜索范围。实时目录按有限批次浏览，计数只描述已发现的结果，而不代表整个 Hub。已启用的筛选可以逐个移除，也可用 **重置筛选** 清空。偏好会被记住，引擎选择按分类分别保存。更改筛选会重置分页。

### 音频生成与 3D 模型

**音频生成** 将音乐、音效和混合声音场景与语音合成分开。MusicGen 和 MiDashengLM-Gen 已配好运行引擎；其他架构若仍需要引擎，会明确标注。工作台为音频生成提供提示词输入和下载，而不是音色选择器。`POST /v1/audio/generations` 接受 `model`、`prompt`（或 `input`）和 `response_format`，返回编码后的音频。为了兼容旧客户端，显式指定名称的音频模型仍可通过 `/v1/audio/speech` 调用。旧版 TTS 启动预设中已知的音频检查点会在加载时重新分类。

**3D 模型** 用于浏览图生 3D 和文生 3D 检查点，内置 TRELLIS、Hunyuan3D、TripoSR、Stable Fast 3D 等条目。本版本提供发现与下载；这些独立的 3D 架构目前**尚未**配置 KaggleUI 生成引擎。模型详情会显示 **引擎不可用**，而不是给出一个注定失败的启动按钮。已有的世界场景生成器单独列在 **世界模型** 分类中。

**世界模型发现** 会搜索 Hugging Face 上的标签与家族，包括 Matrix-Game、LingBot、Yume、Cosmos 和 HunyuanWorld。进入世界模型分类时会展示更广的目录；**仅显示可启动** 会筛选出已配置运行时的模型，**适合本机** 则应用硬件适配筛选。当实时搜索不可用时，内置目录仍会显示 20 个已发布的检查点。

世界模型引擎覆盖 14 个内置检查点：Oasis、Matrix-Game 2.0 / 3.0、LingBot World Base Camera、Cosmos 1.0 Text2World/Video2World 7B、Cosmos Predict 2.5 2B/14B、Cosmos 3 Edge/Nano/Super、HunyuanWorld 1.0、HY-WorldPlay 5B 和 HY-World 2.0。新增的引擎均为**实验性，尚未在真实 GPU 上验证推理**。Cosmos 使用官方 Diffusers 流水线，Predict 2.5 使用 `diffusers/base/post-trained`。Cosmos、Matrix-Game 3.0 和 LingBot 需要 Ampere 或更新的 GPU；T4/P100 会显示为不兼容。Matrix-Game 3.0 使用上游原生代码与 SDPA 注意力；上游建议 64 GB 内存。LingBot Base 下载体积很大（约 160 GB）。原生引擎生成的是有限时长的视频片段；其上游的实时控制尚未在工作台中开放。

Cosmos 1.0 Video2World 和 Cosmos 3 Edge 需要起始图像。Cosmos 3 Edge 在这里只开放图生视频；机器人动作预测和音频输出未开放。受限模型需要先在 Hugging Face 同意条款，并把 HF Token 保存到 **访问与 API → 密钥与令牌**。GPU 适配情况与引擎可用性分开判断。标注 **引擎不可用** 的模型可以下载，但尚未实现的架构仍然需要对应的运行引擎。

### 腾讯世界模型引擎

- **HunyuanWorld 1.0** 使用 PanoDiT-Text 处理文本提示、PanoDiT-Image 处理图像提示，并配合官方场景重建流水线。上传已有全景图可跳过全景图生成。可下载完整网格图层，并在工作台中查看较小的预览。完整流水线需要受限的 FLUX.1-dev 和 FLUX.1-Fill-dev 检查点、额外的重建模型、大量内存/磁盘，以及 Ampere 或更新的 GPU；该引擎采用保守的 32 GB 显存估算。
- **HY-WorldPlay 5B** 可从文本或图像生成有限时长的动作条件视频片段。工作台提供镜头位姿序列、分段数量和随机种子设置。该引擎集成了上游 WAN 5B 运行器；独立的 8B HunyuanVideo 运行器尚未实现。需要兼容的 CUDA/SageAttention 环境和 Ampere 或更新的 GPU。
- **HY-World 2.0** 结合 HY-Pano 2.0、路径规划、WorldStereo 扩展和高斯场景训练。请在工作台提供兼容 OpenAI、支持图像输入的视觉语言接口地址、模型名称和可选密钥。它还需要受限的 SAM3 权限。上游建议使用多张大型 GPU；48 GB 显存估算只是下限，并不保证单卡能够完成。T4/P100 不兼容。工作台支持查看全景图/网格/高斯场景，并下载原始场景文件。

这三个原生适配器分别遵循 [腾讯官方 HunyuanWorld 代码](https://github.com/Tencent-Hunyuan/HunyuanWorld-1.0)、[WorldPlay 代码](https://github.com/Tencent-Hunyuan/HY-WorldPlay) 和 [HY-World 2.0 代码](https://github.com/Tencent-Hunyuan/HY-World-2.0)。本版本中它们**尚未在真实 GPU 上实际运行验证**。目录包含已知基础检查点的体积；辅助模型、CUDA 构建和中间场景导出还需要额外磁盘空间。


### SD WebUI（Forge）界面

本 fork 在图像模型的 **界面** 选项里新增了 **SD WebUI（Forge）**，界面和操作方式与 AUTOMATIC1111 Stable Diffusion WebUI 基本一致，适合习惯 SD WebUI 的用户；原来的 **ComfyUI** 选项保留，两者按部署二选一。

使用方式：

1. **新建部署**，选择图像模型（需是 Hugging Face 上包含单文件 `.safetensors` / `.ckpt` 检查点的仓库，例如 SD 1.5、SDXL）。
2. 在 **界面 / UI** 中选择 **SD WebUI（Forge）**。
3. 启动部署。首次启动会克隆 Forge、创建独立的 Python 3.11 虚拟环境并安装 PyTorch 等依赖，通常需要 **10～20 分钟**；进度和日志可在部署页面查看。
4. 部署就绪后，在部署卡片或 **工作台** 点击 **打开 SD WebUI**，即可使用文生图、图生图、ControlNet、LoRA 等经典界面功能。

注意事项：

- 选择 SD WebUI 后会**替换内置 diffusers 引擎**，该部署不再提供 `/v1/images/generations` API；SD WebUI 自带的 API 已随 `--api` 启用，可通过界面中的 API 页面查看。
- 仅支持单文件检查点。若模型仓库只有 diffusers 目录格式（没有单文件 `.safetensors`），会直接报错提示，请改用 ComfyUI 或内置工作台。
- 模型文件会自动软链到 Forge 的 `models/Stable-diffusion/` 目录；LoRA、VAE、ControlNet 模型可在 SD WebUI 的模型目录中自行添加。
- SD WebUI 与 ComfyUI 都会占用整机 GPU，同一时间只运行一个；切换时先停止另一个部署。
- 首次安装依赖较慢且占用临时磁盘（约数 GB），重启 Kaggle 会话后临时环境会重置，需要重新安装。

### 下载自定义模型

打开 **导入**（或 **模型 → 从 URL 导入**），粘贴以下任意一种地址：

- Hugging Face 模型地址，例如 `https://huggingface.co/owner/model`。可选的修订版本用于指定分支；已知世界模型会自动使用其配置好的检查点分支。
- 直接文件地址，包括 Hugging Face `/resolve/` 指向 GGUF 的链接。
- ZIP 或 TAR 压缩包地址。KaggleUI 会解压并扫描其中的模型格式。
- HTTPS Git 仓库地址。如果自动识别无法判断来源，请选择 **Git 仓库**。Git LFS 仓库需要环境中有 `git-lfs`；未解析的 LFS 指针会作为错误报告。

下载过程会显示进度并可取消。`.stop()` 也会停止正在运行的下载进程。已完成的下载在 KaggleUI 重启后仍会被记住，保留在 **导入** 中，不会加入模型目录或 Notebook 附件。检测到检查点后，点击 **自定义 → 继续部署** 即可选择设置并启动。GGUF、Transformers、Whisper、Kokoro、Chatterbox、Diffusers 以及已配置的世界模型检查点会复用现有引擎。源代码仓库或没有可识别模型配置的独立权重只会作为文件下载，不会自动执行。重启 Kaggle Notebook 本身可能会清空 Notebook 存储。

### 需要自定义代码或特殊音频架构的检查点

**自定义 → 设置 → 允许运行模型自定义代码** 会向 Transformers 的文本/TTS/ASR 加载器传入 `trust_remote_code=True`，并在 vLLM 和 SGLang 中开启同一开关。该选项默认关闭：仅对信任代码来源的仓库开启，因为这些 Python 代码会在你的 Notebook 中运行。对于 Hugging Face 模型，**模型修订版本** 可固定到某个 commit SHA。加载失败后，可在 **部署 → 调整并重试** 中修改这些设置并复用已缓存的下载内容。

MiDashengLM-Gen 使用专用音频场景适配器，遵循 [发布者的 API](https://huggingface.co/mispeech/midashenglm-gen)，包括其嵌套 Python 模块、额外依赖以及必需的 float32 精度。该模型需要开启自定义代码。它可通过工作台或 `/v1/audio/speech` 接受普通场景描述，或结构化的 `<|caption|>`、`<|asr|>`、`<|speech|>`、`<|music|>`、`<|sfx|>` 和 `<|env|>` 提示。默认音色由提示词控制，没有命名音色库。其 Qwen 主干/分词器可能需要额外下载，体积会超过检查点本身。

VibeVoice TTS 会区分微软原始检查点格式与转换后的 `vibevoice/*-hf` 格式。原始权重使用 [微软固定版本的 TTS 实现](https://github.com/microsoft/VibeVoice/tree/6065c5224e1fee5b2eaeef15f79ee8ef7de947d0) 及兼容的 Transformers 版本；转换后的权重使用 [原生 Transformers API](https://huggingface.co/docs/transformers/model_doc/vibevoice)。两者各自运行在隔离环境中。工作台支持为 VibeVoice 和 Chatterbox 上传可选参考音频。VibeVoice 支持默认生成说话人或 `Speaker 1:` 脚本；没有内置的命名音色预设。独立的 VibeVoice Realtime 架构不在该 TTS 适配器支持范围内。

这些新增音频适配器均为**实验性，尚未在真实 GPU 上验证推理**。模型架构支持情况、可用内存和额外模型下载仍会决定检查点能否运行。未知架构会返回带有部署指引的运行时错误，而不是假设所有失败都需要安装 Transformers 源码。

> 非官方项目，与 Kaggle 或 Google 无关联。请遵守 Kaggle 的使用条款。

## 在 Kaggle 上运行（汉化版）

1. 在 [kaggle.com](https://www.kaggle.com/code) 创建 Notebook（**+ Create → New Notebook**）。
2. 在右侧边栏的 **Session options** 中设置：
   - **Accelerator：** `GPU T4 x2`（推荐；`GPU P100` 也可用）。`TPU VM v5e-8` 可通过 vLLM 的 TPU 后端提供文本模型服务——参见 [在 TPU 上运行](#在-tpu-上运行)。
   - **Internet：** **On**（需要已验证手机号的 Kaggle 账号）。
3. 也可以在 Kaggle Dataset 中上传本仓库 Release 里的 `kaggleui-0.2.16-py3-none-any.whl`，然后添加为 Notebook 输入。推荐直接运行下面的单元格，自动下载汉化版 wheel 并安装：

   ```python
   !pip install -q https://github.com/Ryodoku092/KaggleUI/releases/download/v0.2.16-zh.2/kaggleui-0.2.16-py3-none-any.whl
   import kaggleui
   kaggleui.launch()
   ```

4. 20–60 秒后，单元格会打印一张卡片，包含 `https://….trycloudflare.com/?token=…` 链接、管理员 Token、访问密码和 API Key。在电脑上打开链接，链接里的 Token 会自动完成登录。
5. 在面板中依次选择：**新建部署 → 选择类型 → 选择模型 → 设置界面/密码/API → 启动模型**。安装、下载和加载进度会实时显示在 **部署** 页面。显示 **就绪** 后，打开 **工作台** 或调用 API 即可。

该单元格会持续运行以保持会话存活。中断单元格可拿回 Notebook 控制权，服务端仍会在后台运行。调用 `kaggleui.stop()` 可将其关闭。

> 注意：不要运行官方 `install.sh`，否则会安装官方英文版并覆盖汉化版。

### 在 TPU 上运行

将 Kaggle 加速器设为 **TPU VM v5e-8**（或 `TPU VM v3-8` 会话），然后按上面的方式启动 KaggleUI。面板会检测芯片，按合并后的 HBM 容量（v5e-8 为 8 × 16 GiB）评估模型大小，并通过 **vLLM 的 TPU 后端** 将文本模型分片到所有芯片上提供服务（`PJRT_DEVICE=TPU`，张量并行度等于芯片数量）。

- 首次部署需要编译 XLA 图，可能要 **10–30 分钟** 才会显示就绪；之后启动会快很多。部署日志会显示编译进度。
- TPU 上只能运行**文本**模型。Ollama、Diffusers、TTS 和 ASR 引擎需要 CUDA GPU，因此在 TPU 会话中这些模型会在目录里标为 **无法运行**；如需使用，请用 `GPU T4 x2` 打开同一面板。
- vLLM 在 TPU 上以 **bf16** 运行，TPU 会话时长限制约为 **9 小时**（会话状态栏已按此计算）。
- Kaggle 的 TPU 使用量按周配额限制；如果 Notebook 设置中没有 TPU 选项，说明你的账号已没有剩余 TPU 配额。

### 链接打不开怎么办

从 v0.2.3 起，在同一个 Kaggle 会话内，主公网隧道可以跨应用服务端重启和应用内更新保持存活，无需账号或域名配置，且自动完成。请收藏当前链接。`kaggleui.stop()` 会刻意同时停止应用和隧道，包括服务端已崩溃但仍保留的隧道。

重新打开 Kaggle 会话、完全停止、更换隧道提供方/端口，或者隧道故障后必须启动新的 Cloudflare 进程时，仍会生成新的主机名。匿名 Cloudflare 地址无法永久保留。从 v0.2.2 或更早版本首次升级时也会生成新链接；后续更新可以复用该链接。如果地址发生变化，请使用 Notebook 最新打印的卡片。

如果 Safari 提示找不到服务器，但 Brave 能打开同一链接，请稍等 Safari 重新进行 DNS 查询，然后在新标签页中打开链接。

如果所有浏览器都无法打开链接，可在另一个 Notebook 单元格中重连隧道：

```python
import kaggleui
kaggleui.restart_tunnel()
```

它会打印新链接，并保持已部署的模型继续运行。启动过程会等待 Cloudflare 连接成功、新主机名可解析后才显示链接。

### 更新与兼容性

从 v0.2.0 起，当 GitHub 上有可安装的新版本 wheel 时，主机会看到 **更新到 …** 按钮；**系统** 页面也提供手动检查和更新日志。安装更新会重启服务端并重新拉起活跃部署，正在进行的请求会被中断。凭证、已导入的检查点和模型缓存会保留。从 v0.2.3 起，现有主隧道会在更新期间保持运行，页面会在同一地址自动重连。从更早版本更新时 URL 仍可能变化：重新运行 `kaggleui.launch()` 查看最新链接。若安装失败，请查看 KaggleUI 主目录下的 `logs/update.log`，或重新运行安装单元格。

`release-policy.json` 控制最低支持版本和显式的 `revoked_versions`。兼容版本会定期检查该策略，重启后保留上一次有效策略；被禁用时会停止模型部署，并在推理时返回 HTTP 426。主机登录和更新仍然可用。临时检查失败会沿用上一次已知策略，不会停用此前受支持的服务端。**v0.2.0 之前发布的版本没有兼容性检查器和更新按钮，无法追溯禁用。** 自托管安装也可以修改检查逻辑。

### 登录

公开根链接会为访客打开工作台访问页。访客输入**工作台密码**；主机使用带 Token 的 Notebook 链接或**主机登录**（`/host`）。API Key 用于 API 客户端认证。这些凭证彼此独立。登录会验证浏览器是否成功保存 Cookie，连接错误会与密码错误分开显示。

### 长时间托管（关闭浏览器）

交互式会话在空闲时会停止。需要长时间运行时，先配置好一次模型，然后点击 **部署 → 导出启动单元格**，把生成的单元格用于 **Save Version → Save & Run All**。批处理运行最长可持续约 12 小时，并会自动部署预设里的全部内容。批处理运行不会实时显示输出，因此可添加 `KAGGLEUI_NOTIFY_URL` Secret（[ntfy.sh](https://ntfy.sh) 主题地址或 Discord Webhook），让链接推送到你手上。

### 密钥与令牌（Hugging Face、ngrok 等）

最简单的方式：在面板中打开 **访问与 API → 密钥与令牌** 并粘贴密钥。Hugging Face Token 会立即校验，面板会显示对应账号。这里输入的密钥只保存在会话的临时磁盘中，不会写入 `/kaggle/working` 或 Notebook 输出。

也可以使用 Kaggle Secrets：在 **Add-ons → Secrets** 中添加，并**为当前 Notebook 逐个开启**。然后在面板中点击 **重新加载 Kaggle Secrets**，或直接重新运行启动单元格。常见的别名也可识别（`hf_token`、`HUGGINGFACE_TOKEN`、`NGROK_TOKEN` 等）。

| Secret | 作用 |
|---|---|
| `HF_TOKEN` | 受限的 Hugging Face 模型（FLUX、Llama、SD 3.5 等）。需先在 HF 页面同意许可协议。 |
| `NGROK_AUTHTOKEN`（+ `NGROK_DOMAIN`） | 使用 ngrok 替代 Cloudflare：支持实时 API 流式输出；设置免费静态域名后可获得稳定 URL。 |
| `CF_TUNNEL_TOKEN` + `CF_TUNNEL_HOSTNAME` | 在自有域名上使用 Cloudflare 命名隧道（将该域名的公网主机名指向 `http://localhost:8890`）。 |
| `KAGGLEUI_PASSWORD`、`KAGGLEUI_ADMIN_TOKEN`、`KAGGLEUI_API_KEY` | 在多次会话之间保持相同凭证。 |
| `KAGGLEUI_NOTIFY_URL` | 启动时将面板链接推送到 ntfy.sh 或 Discord Webhook。 |

## 使用 API

基础地址就是面板地址。示例使用面板中的 API Key：

```python
from openai import OpenAI
client = OpenAI(base_url="https://YOUR-URL/v1", api_key="kui-…")
print(client.chat.completions.create(model="qwen3:8b", messages=[{"role": "user", "content": "Hi"}]).choices[0].message.content)
```

```python
import anthropic
client = anthropic.Anthropic(base_url="https://YOUR-URL", api_key="kui-…")
print(client.messages.create(model="qwen3:8b", max_tokens=256, messages=[{"role": "user", "content": "Hi"}]).content[0].text)
```

### 思考 / 推理强度

思考模型（Qwen3、gpt-oss、DeepSeek-R1 等）会在回答前进行推理。工作台的 **推理** 菜单（也在 *设置 → 推理强度* 中）会根据已加载的模型和引擎动态调整。**超高** 和 **最高** 只有在运行时元数据或实际模型模板声明支持时才会出现。有些模型只有 **关闭 / 开启**，有些提供命名档位，也有些没有可调控制项。**自动** 会保持模型默认值。缺少控制元数据时只保留“自动”，不会凭空编造强度档位。

| API | 参数 |
|---|---|
| OpenAI | `"reasoning_effort": "none" \| "minimal" \| "low" \| "medium" \| "high" \| "xhigh" \| "max"`——仅支持已部署模型声明支持的选项 |
| Anthropic | `"thinking": {"type": "disabled"}` 或 `{"type": "enabled", "budget_tokens": 4096}`；`output_config.effort` 透传受支持的命名档位 |
| Ollama | `"think": false \| true`，或该引擎 `/api/show` 元数据声明的命名档位 |

`/v1/models` 和工作台模型接口会暴露 `capabilities` 与 `reasoning` 元数据。不支持的显式选项会返回明确错误；xhigh 绝不会被悄悄降级为 high 或被当作 max。运行引擎暴露推理内容时会单独流式返回（OpenAI 增量中的 `reasoning`、Anthropic 的 `thinking` 块、Ollama 的 `message.thinking`）。纯 Transformers 兜底模式可能会把思考文本放在 content 中返回。部分推理模型无法关闭思考。

| 接口类型 | 端点 |
|---|---|
| OpenAI | `/v1/chat/completions`、`/v1/embeddings`、`/v1/images/generations`、`/v1/audio/speech`、`/v1/audio/generations`、`/v1/audio/transcriptions`、`/v1/voices`、`/v1/videos`、`/v1/worlds`、`/v1/models` |
| 世界模型 | `/v1/videos`，带 `actions`，再加 `input_reference`（图像）或 `prompt`。提示词会由运行中的图像模型绘制成首帧（可用 `start_frame_model` 指定模型）。`/v1/start-frames` 可预览该首帧 |
| Anthropic | `/v1/messages`（工具调用、图像、流式输出） |
| Ollama | `/api/chat`、`/api/generate`、`/api/embed`、`/api/tags` |

**流式说明：** 默认的 Cloudflare *快速* 隧道会缓冲流式 HTTP 响应，因此 `stream: true` 的回复会在最后一次性整块到达。工作台使用 WebSocket 实现实时回复；如果 WebSocket 不可用，对话会改用普通 HTTP 请求，并在生成完成后一次性显示回复。需要 API 实时流式输出时，请使用 ngrok 或命名隧道。

### TTS 音色

可用音色取决于检查点。Kokoro 会列出其命名文件；Bark 会列出实际的处理器预设并下载对应嵌入；多说话人 VITS 模型会暴露数字说话人 ID。选中的预设/说话人会传给生成过程。单说话人 VITS 检查点只有一个固定说话人。Chatterbox 和 VibeVoice 使用生成/默认说话人，或可选的参考音频。没有受支持选择器的通用架构会标注为无可用音色列表，而不是暗示它们有音色库。

`GET /v1/audio/voices?model=...` 以及 `/v1/voices` 返回的每个 `models` 条目现在还会在可用时包含 `mode`、`note` 和 `supports_reference`。工作台会说明音色模式，并在音色发现失败时显示错误。音频生成模型不会出现在 TTS 音色列表中。

`GET /v1/voices` 会列出**所有已就绪的 TTS 部署**的音色。`?model=你的模型名` 可限制结果。音色 ID 会连同其模型名原样传给 `/v1/audio/speech`。原有的 `GET /v1/audio/voices?model=...` 端点仍然可用。

```json
{
  "object": "list",
  "data": [{"id": "af_heart", "object": "voice", "model": "kokoro"}],
  "models": [{"model": "kokoro", "voices": ["af_heart"]}],
  "errors": []
}
```

这只是结构示例；每个已部署模型会返回其真实音色列表。没有运行中的 TTS 模型时，列表为空。无法获取音色的引擎会记录在 `errors` 中，同时不会隐藏其他部署的音色。

### 3D 世界 API

提交 `POST /v1/worlds`，传入 `model`、`prompt`，以及可选的 `input_reference_b64` / 引擎设置。轮询 `GET /v1/worlds/{id}`，用 `GET /v1/worlds/{id}/assets` 列出导出文件，从 `/v1/worlds/{id}/assets/{path}` 流式读取单个文件，或从 `/v1/worlds/{id}/content` 下载场景 ZIP。这些端点使用与对话相同的 API 认证。WorldPlay 及其他视频引擎继续使用 `/v1/videos`。

## 各类模型使用哪些引擎

| 类型 | 引擎 |
|---|---|
| 文本 | Ollama（来自 Ollama 或任意 HF GGUF 仓库；可将大模型拆分到两张 T4）、vLLM（T4 上为实验性）、SGLang（另一款高速引擎，实验性，T4+）、Transformers。启动模型时可选择引擎 |
| TPU 会话上的文本 | 使用 TPU 后端的 vLLM（实验性；单个模型分片到全部芯片） |
| 图像 | Diffusers（SD 1.5/2/XL/3.5、带 4-bit + 卸载的 FLUX 等）、ComfyUI 或 SD WebUI（Forge） |
| 视频 | Diffusers（Wan 2.1/2.2、CogVideoX、LTX-Video 等），在 T4 上较慢 |
| 语音合成 | Kokoro、Chatterbox、Transformers TTS |
| 语音识别 | faster-whisper、Transformers ASR |
| 世界模型 | Oasis、Matrix-Game、LingBot、Cosmos、HunyuanWorld 1.0、HY-WorldPlay 5B 和 HY-World 2.0。部分生成视频；腾讯场景引擎导出 3D 资源。部署前请确认模型的 GPU 要求 |

体积较大或可能冲突的环境（vLLM、SGLang、Open WebUI、Chatterbox、SD WebUI）会安装到独立的 `uv` 环境中，因此不会破坏 Kaggle 预装的 PyTorch。权重存放在临时磁盘，而不是 `/kaggle/working`。

## 本地开发（无需 GPU）

```bash
uv venv --python 3.11 && uv pip install -e ".[dev]"
cd web && pnpm install && pnpm build && cd ..
.venv/bin/python -m kaggleui serve --mock-engines --fake-hw t4x2 --tunnel none
# 打开 http://127.0.0.1:8890/?token=<输出的 token>
.venv/bin/python -m pytest
.venv/bin/python -m kaggleui selftest --mock-engines --fake-hw t4x2
```

`--fake-hw` 可模拟 `t4x2`、`p100`、`tpu` 或 `cpu`；`--mock-engines` 可模拟安装、下载和输出。在真实 GPU 上，`kaggleui selftest` 会部署每种类型中最小的模型，并检查所有 API 接口。

## 许可证

MIT。内置的企业/模型 SVG 标志来自 [LobeHub Icons](https://github.com/lobehub/lobe-icons)，遵循其 MIT 许可证；商标归各自所有者所有。详见 `web/public/brands/LICENSE.txt`。