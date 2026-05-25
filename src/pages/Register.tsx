import { useState } from "react";
import { useNavigate, Link } from "react-router";
import { trpc } from "@/providers/trpc";
import { useSetAuth } from "@/hooks/useAuth";

export default function Register() {
  const navigate = useNavigate();
  const { setAuth } = useSetAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const registerMutation = trpc.auth.register.useMutation({
    onSuccess: (data) => {
      setAuth(data.token);
      navigate("/app");
    },
    onError: (err) => {
      setError(err.message || "注册失败");
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!email.trim() || !password) {
      setError("请填写邮箱和密码");
      return;
    }
    if (password.length < 6) {
      setError("密码至少需要6位");
      return;
    }
    registerMutation.mutate({
      email: email.trim(),
      password,
      name: name.trim() || undefined,
    });
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center px-6"
      style={{ background: "var(--ft-bg)", color: "var(--ft-text)" }}
    >
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="text-3xl mb-3" style={{ animation: "float 6s ease-in-out infinite" }}>
            🌊
          </div>
          <h1
            className="text-2xl font-bold"
            style={{
              background:
                "linear-gradient(135deg, var(--ft-primary-light), var(--ft-accent))",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              fontFamily: "var(--font-display)",
            }}
          >
            FlowTime
          </h1>
          <p className="text-xs mt-1" style={{ color: "var(--ft-text-sec)" }}>
            创建你的账户
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs font-medium mb-1.5 block" style={{ color: "var(--ft-text-sec)" }}>
              昵称 <span style={{ color: "var(--ft-text-ter)" }}>(可选)</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="怎么称呼你？"
              className="ft-input"
            />
          </div>

          <div>
            <label className="text-xs font-medium mb-1.5 block" style={{ color: "var(--ft-text-sec)" }}>
              邮箱
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="your@email.com"
              className="ft-input"
              required
            />
          </div>

          <div>
            <label className="text-xs font-medium mb-1.5 block" style={{ color: "var(--ft-text-sec)" }}>
              密码
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="至少6位密码"
              className="ft-input"
              required
              minLength={6}
            />
            <p className="text-[10px] mt-1" style={{ color: "var(--ft-text-ter)" }}>
              密码长度至少6位
            </p>
          </div>

          {error && (
            <div
              className="text-xs px-3 py-2 rounded-lg"
              style={{ background: "rgba(255,107,138,0.1)", color: "var(--ft-accent)", border: "1px solid rgba(255,107,138,0.2)" }}
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={registerMutation.isPending}
            className="w-full py-3 rounded-xl text-sm font-semibold text-white transition-all disabled:opacity-50"
            style={{
              background: "linear-gradient(135deg, var(--ft-primary), var(--ft-primary-dark))",
            }}
          >
            {registerMutation.isPending ? "注册中..." : "注 册"}
          </button>
        </form>

        {/* Footer */}
        <div className="text-center mt-6">
          <span className="text-xs" style={{ color: "var(--ft-text-ter)" }}>
            已有账号？
          </span>
          <Link
            to="/login"
            className="text-xs font-medium ml-1"
            style={{ color: "var(--ft-primary-light)" }}
          >
            去登录
          </Link>
        </div>
      </div>
    </div>
  );
}
