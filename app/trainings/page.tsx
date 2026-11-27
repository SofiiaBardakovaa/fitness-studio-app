import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getCurrentUser } from "../actions/auth";
import { getTrainingCards } from "../actions/trainings";
import TrainingsManager from "./TrainingsManager";
import Header from "../components/Header";

type TrainingsPageProps = {
    searchParams: Promise<{
        studio?: string;
    }>;
};

async function TrainingsData({ searchParams }: TrainingsPageProps) {
    await connection();

    const user = await getCurrentUser();

    if (!user) {
        redirect("/login");
    }

    const params = await searchParams;
    const initialStudio = params.studio ?? "";

    // Load all trainings to get the available studio names.
    const allTrainings = await getTrainingCards();

    // Apply the selected studio filter when opening the page.
    const initialTrainings = initialStudio
        ? await getTrainingCards({ studioName: initialStudio })
        : allTrainings;

    const studioOptions = Array.from(
        new Set(
            allTrainings
                .map((training) => training.studioName)
                .filter((name) => name && name !== "Studio not specified"),
        ),
    ).sort();

    return (
        <>
            <Header
                userName={user.name}
                role={user.role}
                activePage="trainings"
            />

            <main className="mx-auto max-w-6xl px-6 py-8">
                <p className="mb-8 text-gray-500">Training schedule</p>

                <TrainingsManager
                    initialTrainings={initialTrainings}
                    studioOptions={studioOptions}
                    initialStudio={initialStudio}
                    role={user.role}
                />
            </main>
        </>
    );
}

export default function TrainingsPage({ searchParams }: TrainingsPageProps) {
    return (
        <div className="min-h-screen bg-gray-50">
            <Suspense
                fallback={
                    <div className="mx-auto max-w-6xl px-6 py-8 text-gray-500">
                        Loading trainings...
                    </div>
                }
            >
                <TrainingsData searchParams={searchParams} />
            </Suspense>
        </div>
    );
}
