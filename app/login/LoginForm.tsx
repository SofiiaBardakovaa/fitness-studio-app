"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { loginAccount } from "../actions/auth";

export default function LoginForm() {
    const router = useRouter();

    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        setError("");
        setLoading(true);

        const form = new FormData(event.currentTarget);

        const email = String(form.get("email") ?? "");
        const password = String(form.get("password") ?? "");

        try {
            const result = await loginAccount(email, password);

            router.push("/dashboard");
            router.refresh();

            router.refresh();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Login failed. Please try again.",
            );
        } finally {
            setLoading(false);
        }
    }

    const inputClass =
        "w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

    const labelClass = "mb-1.5 block text-sm font-medium text-gray-700";

    return (
        <main className="min-h-screen bg-gray-50 px-4 py-10">
            <div className="mx-auto max-w-xl">
                <Link
                    href="/"
                    className="text-sm text-blue-600 hover:underline"
                >
                    ← Back to dashboard
                </Link>

                <div className="mt-6 rounded-2xl bg-white p-6 shadow-sm sm:p-8">
                    <div className="mb-8 text-center">
                        <h1 className="text-3xl font-bold text-gray-900">
                            Welcome back
                        </h1>

                        <p className="mt-2 text-sm text-gray-500">
                            Sign in to your Fitness Studio account
                        </p>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-5">
                        <div>
                            <label htmlFor="email" className={labelClass}>
                                Email
                            </label>

                            <input
                                id="email"
                                name="email"
                                type="email"
                                className={inputClass}
                                placeholder="anna@example.com"
                                autoComplete="email"
                                required
                            />
                        </div>

                        <div>
                            <label htmlFor="password" className={labelClass}>
                                Password
                            </label>

                            <input
                                id="password"
                                name="password"
                                type="password"
                                className={inputClass}
                                autoComplete="current-password"
                                required
                            />
                        </div>

                        {error && (
                            <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                                {error}
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full rounded-lg bg-blue-600 px-4 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
                        >
                            {loading ? "Signing in..." : "Sign in"}
                        </button>
                    </form>

                    <p className="mt-6 text-center text-sm text-gray-500">
                        Don't have an account?{" "}
                        <Link
                            href="/register"
                            className="font-medium text-blue-600 hover:underline"
                        >
                            Register
                        </Link>
                    </p>
                </div>
            </div>
        </main>
    );
}
