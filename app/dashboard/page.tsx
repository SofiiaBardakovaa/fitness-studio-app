import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

import { getCurrentUser } from "../actions/auth";
import { getMapStudios } from "../actions/geo";
import DashboardClient from "./DashboardClient";

async function DashboardContent() {
    await connection();

    const user = await getCurrentUser();

    if (!user) {
        redirect("/login");
    }

    const initialData = await getMapStudios(undefined, 10);

    return (
        <DashboardClient
            initialData={initialData}
            userName={user.name}
            role={user.role}
        />
    );
}

export default function DashboardPage() {
    return (
        <Suspense
            fallback={
                <main className="flex min-h-screen items-center justify-center bg-slate-50">
                    <p className="text-sm text-slate-500">
                        Loading your fitness dashboard...
                    </p>
                </main>
            }
        >
            <DashboardContent />
        </Suspense>
    );
}
