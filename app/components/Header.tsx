"use client";

import Link from "next/link";
import { logoutAccount } from "../actions/auth";

type HeaderProps = {
    userName: string;
    role: string;
    activePage: "dashboard" | "trainings" | "clients";
};

export default function Header({ userName, role, activePage }: HeaderProps) {
    const isAdmin = role === "admin";

    const navItems = [
        { label: "Dashboard", href: "/dashboard", id: "dashboard" },
        { label: "Trainings", href: "/trainings", id: "trainings" },
        ...(isAdmin
            ? [{ label: "Clients", href: "/clients", id: "clients" }]
            : []),
    ];

    return (
        <header className="border-b border-gray-200 bg-white">
            <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-6 px-6">
                <Link
                    href="/dashboard"
                    className="shrink-0 text-xl font-bold text-gray-900"
                >
                    Fitness Studio
                </Link>

                <nav className="flex flex-1 items-center justify-center gap-2">
                    {navItems.map((item) => (
                        <Link
                            key={item.id}
                            href={item.href}
                            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                                activePage === item.id
                                    ? "bg-blue-50 text-blue-700"
                                    : "text-gray-600 hover:bg-gray-50 hover:text-blue-600"
                            }`}
                        >
                            {item.label}
                        </Link>
                    ))}
                </nav>

                <div className="flex shrink-0 items-center gap-3">
                    <div className="hidden text-right sm:block">
                        <p className="text-sm font-medium text-gray-800">
                            {userName}
                        </p>
                        <p className="text-xs capitalize text-gray-500">
                            {role}
                        </p>
                    </div>

                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gray-100 text-sm font-semibold text-gray-700">
                        {userName.charAt(0).toUpperCase()}
                    </div>

                    <form action={logoutAccount}>
                        <button
                            type="submit"
                            className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                        >
                            Log out
                        </button>
                    </form>
                </div>
            </div>
        </header>
    );
}
