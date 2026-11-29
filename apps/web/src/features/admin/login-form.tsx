"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { loginSchema, type LoginInput } from "@smile/shared";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, IS_MOCK } from "@/lib/api";
import { keys, useMe } from "@/lib/queries";

export function LoginForm() {
  const router = useRouter();
  const qc = useQueryClient();
  const me = useMe();

  // Already logged in (e.g. opened /admin/login from a bookmark): go straight in.
  useEffect(() => {
    if (me.data) router.replace("/admin/");
  }, [me.data, router]);

  const form = useForm<LoginInput>({ resolver: zodResolver(loginSchema), defaultValues: { username: "", password: "" } });
  const login = useMutation({
    mutationFn: api.login,
    onSuccess: (user) => {
      qc.setQueryData(keys.me, user);
      router.replace("/admin/");
    },
  });
  const { errors } = form.formState;

  return (
    <form onSubmit={form.handleSubmit((v) => login.mutate(v))} noValidate className="space-y-5">
      {login.error && (
        <Alert variant="destructive">
          <AlertDescription>{login.error.message}</AlertDescription>
        </Alert>
      )}
      <div>
        <Label htmlFor="username" className="mb-2">
          Username
        </Label>
        <Input id="username" autoComplete="username" autoFocus className="h-11" aria-invalid={Boolean(errors.username)} {...form.register("username")} />
        {errors.username && <p className="mt-1.5 text-sm text-destructive">{errors.username.message}</p>}
      </div>
      <div>
        <Label htmlFor="password" className="mb-2">
          Password
        </Label>
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          className="h-11"
          aria-invalid={Boolean(errors.password)}
          {...form.register("password")}
        />
        {errors.password && <p className="mt-1.5 text-sm text-destructive">{errors.password.message}</p>}
      </div>
      <Button type="submit" size="lg" className="h-11 w-full" disabled={login.isPending}>
        {login.isPending && <Loader2 className="animate-spin" />}
        Log in
      </Button>
      {IS_MOCK && <p className="text-center text-sm text-muted-foreground">Demo mode: use admin / admin123</p>}
    </form>
  );
}
