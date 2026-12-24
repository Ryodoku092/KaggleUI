export const EFFORT_LABELS: Record<string, string> = {
  default: "自动", none: "关闭", on: "开启", minimal: "极低", low: "低", medium: "中",
  high: "高", xhigh: "超高", max: "最高",
};

export function effortLabel(value: string): string {
  return EFFORT_LABELS[value] ?? value.replace(/[_-]/g, " ").replace(/^./, c => c.toUpperCase());
}

export interface ReasoningSupport {
  supported: boolean | null;
  efforts: string[];
  source: "metadata" | "template" | "family" | "unknown";
  default?: string | boolean | null;
}
