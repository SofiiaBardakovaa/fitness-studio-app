import { Suspense } from "react";
import { connection } from "next/server";
import { getClients } from "../actions/clients";
import type { Client } from "../actions/clients";
import ClientManager from "./ClientManager";
import { redirect } from "next/navigation";
import { getCurrentUser } from "../actions/auth";
import Header from "../components/Header";

async function ClientsData() {
    await connection();

    const user = await getCurrentUser();

    if (!user) {
        redirect("/login");
    }

    if (user.role !== "admin") {
        redirect("/dashboard");
    }

    const clients: Client[] = await getClients();

    return (
        <>
            <Header
                userName={user.name}
                role={user.role}
                activePage="clients"
            />

            <main className="min-h-screen bg-slate-50">
                <section className="mx-auto max-w-7xl px-6 py-8">
                    <ClientManager initialClients={clients} />
                </section>
            </main>
        </>
    );
}

export default function ClientsPage() {
    return (
        <Suspense
            fallback={
                <main className="min-h-screen bg-gray-50 p-8">
                    <div className="mx-auto max-w-6xl rounded-xl bg-white p-6 text-gray-500">
                        Loading clients...
                    </div>
                </main>
            }
        >
            <ClientsData />
        </Suspense>
    );
}
