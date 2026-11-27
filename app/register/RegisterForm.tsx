"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { registerAccount } from "../actions/auth";
import { useRouter } from "next/navigation";

export default function RegisterForm() {
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [loading, setLoading] = useState(false);
    const router = useRouter();

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        setError("");
        setSuccess("");

        const formElement = event.currentTarget;
        const form = new FormData(formElement);

        const password = String(form.get("password") ?? "");
        const confirmPassword = String(form.get("confirmPassword") ?? "");

        if (password !== confirmPassword) {
            setError("Passwords do not match.");
            return;
        }

        setLoading(true);

        try {
            const result = await registerAccount({
                name: String(form.get("name") ?? ""),
                email: String(form.get("email") ?? ""),
                password,
                phone: String(form.get("phone") ?? ""),
                dateOfBirth: String(form.get("dateOfBirth") ?? ""),
                homeAddress: String(form.get("homeAddress") ?? ""),
            });

            if (result.role === "client") {
                router.push("/login?registered=1");
                return;
            }

            setSuccess("Administrator account successfully created!");
            formElement.reset();
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Registration failed.",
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
                            Create an account
                        </h1>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-5">
                        {/* Personal information */}

                        <div>
                            <label htmlFor="name" className={labelClass}>
                                Full name *
                            </label>

                            <input
                                id="name"
                                name="name"
                                type="text"
                                className={inputClass}
                                placeholder="Anna Smith"
                                autoComplete="name"
                                required
                            />
                        </div>

                        <div>
                            <label htmlFor="email" className={labelClass}>
                                Email *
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
                            <label htmlFor="phone" className={labelClass}>
                                Phone number *
                            </label>

                            <input
                                id="phone"
                                name="phone"
                                type="tel"
                                className={inputClass}
                                placeholder="+372 5550 1234"
                                autoComplete="tel"
                            />

                            <p className="mt-1 text-xs text-gray-400">
                                Required for client accounts.
                            </p>
                        </div>

                        <div>
                            <label htmlFor="dateOfBirth" className={labelClass}>
                                Date of birth
                            </label>

                            <input
                                id="dateOfBirth"
                                name="dateOfBirth"
                                type="date"
                                className={inputClass}
                            />
                        </div>

                        {/* Location */}

                        <div className="border-t border-gray-100 pt-5">
                            <h2 className="mb-1 font-semibold text-gray-900">
                                Home location
                            </h2>

                            <p className="mb-4 text-sm text-gray-500">
                                Enter your address to find nearby trainings.
                            </p>

                            <input
                                id="homeAddress"
                                name="homeAddress"
                                type="text"
                                className={inputClass}
                                placeholder="Street, city, country"
                                autoComplete="street-address"
                            />
                        </div>

                        {/* Password */}

                        <div className="border-t border-gray-100 pt-5">
                            <h2 className="mb-4 font-semibold text-gray-900">
                                Account security
                            </h2>

                            <div className="space-y-4">
                                <div>
                                    <label
                                        htmlFor="password"
                                        className={labelClass}
                                    >
                                        Password *
                                    </label>

                                    <input
                                        id="password"
                                        name="password"
                                        type="password"
                                        minLength={8}
                                        autoComplete="new-password"
                                        className={inputClass}
                                        required
                                    />

                                    <p className="mt-1 text-xs text-gray-400">
                                        At least 8 characters.
                                    </p>
                                </div>

                                <div>
                                    <label
                                        htmlFor="confirmPassword"
                                        className={labelClass}
                                    >
                                        Confirm password *
                                    </label>

                                    <input
                                        id="confirmPassword"
                                        name="confirmPassword"
                                        type="password"
                                        minLength={8}
                                        autoComplete="new-password"
                                        className={inputClass}
                                        required
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Messages */}

                        {error && (
                            <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                                {error}
                            </div>
                        )}

                        {success && (
                            <div className="rounded-lg bg-green-50 p-3 text-sm text-green-700">
                                {success}
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full rounded-lg bg-blue-600 px-4 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
                        >
                            {loading ? "Creating account..." : "Create account"}
                        </button>
                    </form>
                </div>
            </div>
        </main>
    );
}
