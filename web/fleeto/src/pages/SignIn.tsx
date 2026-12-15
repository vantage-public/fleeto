// Password sign-in. Where the environment's settings list demo accounts (local development
// only; docs/demo-accounts.md), one button per role fills them in.
import { useState, type FormEvent } from "react";
import { signIn } from "@/auth";
import { useDb } from "@/data";
import { useSettings } from "@/settings";
import { FleetoMark } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";

export function SignIn() {
  const db = useDb();
  const demos = useSettings().demo ?? [];
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const problem = await signIn(db, email.trim(), password);
    setBusy(false);
    if (problem) setError(problem);
  }

  return (
    <div className="flex min-h-full items-center justify-center bg-sidebar p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex justify-center text-xl text-white">
          <FleetoMark />
        </div>
        <Card>
          <CardContent className="p-6">
            <h1 className="mb-4 text-base font-semibold">Sign in to Fleeto</h1>
            <form onSubmit={submit} className="grid gap-3">
              <div className="grid gap-1">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>
              <div className="grid gap-1">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              {error && (
                <p role="alert" className="rounded-md bg-red-50 p-2 text-red-800">
                  {error}
                </p>
              )}
              <Button type="submit" size="lg" disabled={busy}>
                {busy ? "Signing in…" : "Sign in"}
              </Button>
            </form>
            {demos.length > 0 && (
              <div className="mt-6 border-t border-border pt-4">
                <p className="mb-2 text-xs text-muted-foreground">Demo accounts: fill in one role</p>
                <div className="grid grid-cols-2 gap-2">
                  {demos.map((d) => (
                    <Button
                      key={d.email}
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setEmail(d.email);
                        setPassword(d.password);
                        setError(null);
                      }}
                    >
                      {d.role}
                    </Button>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
