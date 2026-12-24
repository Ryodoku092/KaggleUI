import { useState } from "react";
import { useNavigate } from "react-router";

import { ModelBrowser } from "../components/ModelBrowser";
import { ModelDetail } from "../components/ModelDetail";
import { Button, Drawer, SectionTitle, useToast } from "../components/ui";
import { api } from "../lib/api";
import { MODALITY_LABEL } from "../lib/format";
import type { CatalogItem, Modality } from "../lib/types";

export default function Models() {
  const [modality, setModality] = useState<Modality>("text");
  const [open, setOpen] = useState<CatalogItem | null>(null);
  const [busy, setBusy] = useState(false);
  const nav = useNavigate();
  const toast = useToast();

  return (
    <div>
      <SectionTitle title="模型" description="实时来自 Hugging Face 与 Ollama。每个模型在下载前都会按本机 GPU、内存和磁盘评估是否装得下。">
        <Button onClick={() => nav("/imports")}>从 URL 导入</Button>
      </SectionTitle>
      <ModelBrowser modality={modality} onModality={setModality} onOpen={setOpen} />
      <Drawer open={!!open} onClose={() => setOpen(null)} title={open ? `${MODALITY_LABEL[open.modality]}模型` : ""}>
        {open && (
          <ModelDetail
            key={open.key}
            item={open}
            busy={busy}
            actionLabel="立即部署"
            onImport={url => nav("/imports", { state: { url } })}
            onAction={async (c) => {
              setBusy(true);
              try {
                const dep = await api.deploy({ ...c.spec, interface: "studio" });
                toast(`正在启动 ${dep.name}…`);
                nav(`/deployments#${dep.id}`);
              } catch (e) {
                toast(e instanceof Error ? e.message : "部署失败", "error");
              } finally {
                setBusy(false);
              }
            }}
            secondary={(c) => (
              <Button variant="ghost" onClick={() => nav("/deploy/new", { state: { choice: c } })}>
                自定义…
              </Button>
            )}
          />
        )}
      </Drawer>
    </div>
  );
}
