import { Eye, EyeOff, KeyRound, Lock } from "lucide-react";
import { useState, type FormEvent } from "react";

import { Brand } from "../components/Shell";
import { Button, Input } from "../components/ui";
import { api } from "../lib/api";
import { CommunityLinks } from "../components/CommunityLinks";

function Frame({ children, footer }: { children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div className="login-page">
      <header className="login-header"><Brand /><span className="text-[12px] text-fg-3">{__APP_VERSION__}</span></header>
      <main className="login-layout page-enter">
        <section className="login-intro"><span className="eyebrow">一个 Notebook，一块 GPU，就是你的工作区。</span><h2 className="display mt-5 text-[38px] sm:text-[48px]">开源模型，<br />触手可及。</h2><p className="mt-5 max-w-sm text-[15px] leading-relaxed text-fg-2">对话、图像、视频、语音与 3D 世界。在 Notebook 上运行模型，从任意浏览器使用。</p><div className="mt-8 flex gap-3" aria-label="支持的模型家族">{["qwen-color", "deepseek-color", "mistral-color", "meta-color", "hunyuan-color"].map(brand => <span key={brand} className="model-logo size-11"><img src={`/brands/${brand}.svg`} width="28" height="28" alt={`${brand.replace("-color", "")} 标志`} /></span>)}</div><p className="mt-5 text-[12px] text-fg-3">开源项目 · 由你的 Notebook 会话驱动</p></section>
        <section className="login-form"><div>{children}</div>{footer && <div className="mt-6 border-t border-line pt-5 text-[13px] text-fg-3">{footer}</div>}</section>
      </main>
      <footer className="login-footer"><CommunityLinks /></footer>
    </div>
  );
}

export function AdminLogin() {
  const bad = new URLSearchParams(location.search).has("bad_token");
  const [token, setToken] = useState("");
  const [error, setError] = useState(bad ? "链接中的 Token 不匹配。请粘贴 Notebook 输出里的管理员 Token。" : "");
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.login(token.trim());
      if (!(await api.session()).admin) throw new Error("浏览器未能保存登录 Cookie。请在普通浏览器标签页中直接打开此链接后重试。");
      location.assign("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "登录失败");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Frame
      footer={
        <>
          想使用别人分享的模型？<a className="text-fg-2 underline underline-offset-4 hover:text-fg" href="/login?next=/studio">打开工作台</a>
        </>
      }
    >
      <div className="mb-1 flex items-center gap-2 text-signal">
        <KeyRound className="size-4" />
        <span className="readout text-signal">控制面板</span>
      </div>
      <h1 className="display mb-2 text-4xl">管理员 Token</h1>
      <p className="mb-5 text-[14px] text-fg-2">
        粘贴 Kaggle Notebook 中打印的 Token，或直接打开该单元格输出的链接，即可登录。
      </p>
      <form onSubmit={submit} className="space-y-3">
        <label className="block text-[12px] font-medium text-fg-2" htmlFor="admin-token">主机 Token</label>
        <div className="relative"><Input
          id="admin-token"
          autoFocus
          value={token}
          onChange={(e) => setToken(e.target.value)}
          placeholder="管理员 Token"
          autoComplete="current-password"
          type={shown ? "text" : "password"}
          className="pr-11 font-mono"
        /><button type="button" onClick={() => setShown(!shown)} className="absolute right-3 top-3 text-fg-3" aria-label={shown ? "隐藏 Token" : "显示 Token"}>{shown ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button></div>
        {error && <div role="alert" className="text-[13px] text-worst">{error}</div>}
        <Button variant="primary" size="lg" className="w-full" busy={busy} disabled={!token.trim()}>
          以主机身份登录
        </Button>
      </form>
    </Frame>
  );
}

export function AccessLogin() {
  const next = new URLSearchParams(location.search).get("next") || "/studio";
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.accessLogin(password);
      if (!(await api.session()).access) throw new Error("浏览器未能保存登录 Cookie。请在普通浏览器标签页中直接打开此链接后重试。");
      location.assign(next.startsWith("/") && !next.startsWith("//") && !next.includes("\\") ? next : "/studio");
    } catch (err) {
      setError(err instanceof Error ? err.message : "密码错误");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Frame footer={<a className="underline underline-offset-4 hover:text-fg" href="/host">主机用户？登录控制面板</a>}>
      <div className="mb-1 flex items-center gap-2 text-signal">
        <Lock className="size-4" />
        <span className="readout text-signal">密码保护</span>
      </div>
      <h1 className="display mb-2 text-4xl">工作台访问</h1>
      <p className="mb-5 text-[14px] text-fg-2">主机已为这个 KaggleUI 设置了访问密码，请向主机索取。</p>
      <form onSubmit={submit} className="space-y-3">
        <label className="block text-[12px] font-medium text-fg-2" htmlFor="studio-password">工作台密码</label>
        <div className="relative"><Input id="studio-password" autoFocus autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="输入主机设置的密码" type={shown ? "text" : "password"} className="pr-11" /><button type="button" onClick={() => setShown(!shown)} className="absolute right-3 top-3 text-fg-3" aria-label={shown ? "隐藏密码" : "显示密码"}>{shown ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button></div>
        {error && <div role="alert" className="text-[13px] text-worst">{error}</div>}
        <Button variant="primary" size="lg" className="w-full" busy={busy} disabled={!password.trim()}>
          进入工作台
        </Button>
      </form>
    </Frame>
  );
}
