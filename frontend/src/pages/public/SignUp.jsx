import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { z } from "zod";

import { authApi } from "@/api/endpoints";
import { errorMessage } from "@/api/client";
import { Button, Input } from "@/components/ui/ui";
import AuthExperience from "@/components/common/AuthExperience";
import Logo, { Wordmark } from "@/components/common/Logo";


const schema = z.object({
  name: z.string().min(2, "Enter your name"),
  company_name: z.string().min(2, "Enter the company name"),
  email: z.string().email("Enter a valid email"),
  password: z
    .string()
    .min(8, "At least 8 characters")
    .regex(/[A-Za-z]/, "Add a letter")
    .regex(/\d/, "Add a number"),
});


export default function SignUp() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(schema) });

  const onSubmit = async (values) => {
    const startedAt = Date.now();
    setBusy(true);

    try {
      const email = values.email.trim().toLowerCase();
      await authApi.signup({ ...values, email });

      await new Promise((resolve) =>
        setTimeout(resolve, Math.max(0, 850 - (Date.now() - startedAt))),
      );

      toast.success("Account created. Check your email for the code.");
      navigate("/verify-otp", { state: { email } });
    } catch (error) {
      await new Promise((resolve) =>
        setTimeout(resolve, Math.max(0, 700 - (Date.now() - startedAt))),
      );
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthExperience wide>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
        <Link to="/" className="mb-1 flex items-center justify-center gap-2 text-lg font-semibold tracking-tight">
          <Logo className="h-9 w-9" />
          <Wordmark />
        </Link>

        <h1 className="text-center text-xl font-semibold leading-tight">
          Create your company account
        </h1>

        <p className="text-center text-xs leading-5 text-muted">
          Use your company mailbox to sign in. Passwords need 8+ characters, including a letter and a number.
        </p>

        <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
          <Input
            label="Your name"
            autoComplete="name"
            {...register("name")}
            error={errors.name?.message}
          />

          <Input
            label="Company name"
            autoComplete="organization"
            {...register("company_name")}
            error={errors.company_name?.message}
          />

          <Input
            label="Company main mail ID"
            type="email"
            autoComplete="email"
            {...register("email")}
            error={errors.email?.message}
          />

          <Input
            label="Password"
            type="password"
            autoComplete="new-password"
            {...register("password")}
            error={errors.password?.message}
          />
        </div>

        <div className="flex justify-center">
          <Button type="submit" loading={busy} className="w-44 py-1.5">
            Create account
          </Button>
        </div>

        <p className="text-center text-sm text-muted">
          Already have an account?{" "}
          <Link to="/signin" className="text-text underline">
            Sign in
          </Link>
        </p>
      </form>
    </AuthExperience>
  );
}
