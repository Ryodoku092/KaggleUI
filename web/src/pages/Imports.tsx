import { useState } from "react";
import { useLocation, useNavigate } from "react-router";

import { ModelDetail } from "../components/ModelDetail";
import { Abliterator, ModelImporter } from "../components/ModelImporter";
import { Drawer, SectionTitle } from "../components/ui";
import type { CatalogItem } from "../lib/types";

export default function Imports() {
  const location = useLocation();
  const nav = useNavigate();
  const [open, setOpen] = useState<CatalogItem | null>(null);
  const state = location.state as { abliterate?: string; abliterateFrom?: string } | null;
  return <div>
    <SectionTitle title="导入" description="你导入的模型权重，与公共目录分开管理。" />
    <div className="max-w-3xl space-y-8">
      <Abliterator key={state?.abliterate} initialRepo={state?.abliterate} from={state?.abliterateFrom} />
      <ModelImporter initialUrl={(location.state as { url?: string } | null)?.url} onCustomize={setOpen} />
    </div>
    <Drawer open={!!open} onClose={() => setOpen(null)} title="自定义导入的模型">
      {open && <ModelDetail key={open.key} item={open} actionLabel="继续部署" onAction={choice => nav("/deploy/new", { state: { choice } })} />}
    </Drawer>
  </div>;
}
