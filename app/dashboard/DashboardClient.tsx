"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { getMapStudios, saveHomeAddress } from "../actions/geo";
import Header from "../components/Header";

const MapView = dynamic(() => import("./MapView"), {
    ssr: false,
    loading: () => (
        <div className="flex h-[480px] items-center justify-center rounded-2xl bg-slate-100 text-sm text-slate-500">
            Loading map...
        </div>
    ),
});

type Studio = {
    name: string;
    address: string;
    latitude: number;
    longitude: number;
    distance: number | null;
    nearby: boolean;
    futureSessionsCount: number;
    trainings: {
        id: string;
        name: string;
        duration: number;
        price?: string;
    }[];
};

type MapData = {
    studios: Studio[];
    origin: {
        latitude: number;
        longitude: number;
    } | null;
    originLabel: string;
    radius: number;
};

type Props = {
    initialData: MapData;
    userName: string;
    role: string;
};

export default function DashboardClient({
    initialData,
    userName,
    role,
}: Props) {
    const [data, setData] = useState(initialData);
    const [locationMode, setLocationMode] = useState<"home" | "custom">("home");
    const [address, setAddress] = useState("");
    const [radius, setRadius] = useState(10);
    const [error, setError] = useState("");
    const [isPending, startTransition] = useTransition();

    const [hasHomeAddress, setHasHomeAddress] = useState(
        initialData.origin !== null,
    );

    const [showAddAddressButton, setShowAddAddressButton] = useState(false);

    const [isAddressModalOpen, setIsAddressModalOpen] = useState(false);
    const [homeAddressInput, setHomeAddressInput] = useState("");
    const [isSavingHomeAddress, setIsSavingHomeAddress] = useState(false);
    const [addressModalError, setAddressModalError] = useState("");

    const [selectedStudio, setSelectedStudio] = useState<{
        latitude: number;
        longitude: number;
        key: string;
    } | null>(null);

    const nearbyStudios =
        role === "admin"
            ? data.studios
            : data.studios.filter((studio) => studio.nearby);

    function searchStudios(customAddress?: string) {
        setError("");
        setSelectedStudio(null);

        startTransition(async () => {
            try {
                const result = await getMapStudios(customAddress, radius);
                setData(result);
            } catch (err) {
                setError(
                    err instanceof Error
                        ? err.message
                        : "Could not search for studios.",
                );
            }
        });
    }

    function selectHome() {
        setLocationMode("home");
        setAddress("");

        if (role === "client" && !hasHomeAddress) {
            setShowAddAddressButton(true);
            return;
        }

        setShowAddAddressButton(false);
        searchStudios();
    }

    function selectCustom() {
        setLocationMode("custom");
        setError("");

        setData((prev) => ({
            ...prev,
            origin: null,
            originLabel: "",
            radius: 0,
        }));
    }

    function clearCustomSearch() {
        setAddress("");
        setError("");

        setData((prev) => ({
            ...prev,
            origin: null,
            originLabel: "",
        }));
    }

    function handleSearch(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (!address.trim()) {
            setError("Please enter an address.");
            return;
        }

        searchStudios(address.trim());
    }

    function changeRadius(value: number) {
        setRadius(value);

        setError("");

        startTransition(async () => {
            try {
                const result = await getMapStudios(
                    locationMode === "custom"
                        ? address.trim() || undefined
                        : undefined,
                    value,
                );

                setData(result);
            } catch (err) {
                setError(
                    err instanceof Error
                        ? err.message
                        : "Could not update the search radius.",
                );
            }
        });
    }

    async function handleSaveHomeAddress(
        event: React.FormEvent<HTMLFormElement>,
    ) {
        event.preventDefault();

        const trimmedAddress = homeAddressInput.trim();

        if (!trimmedAddress) {
            setAddressModalError("Please enter your home address.");
            return;
        }

        setIsSavingHomeAddress(true);
        setAddressModalError("");

        try {
            await saveHomeAddress(trimmedAddress);

            // Reload studios using the newly saved home address.
            const result = await getMapStudios(undefined, radius);

            setData(result);
            setHasHomeAddress(true);
            setShowAddAddressButton(false);
            setLocationMode("home");
            setAddress("");
            setHomeAddressInput("");
            setIsAddressModalOpen(false);
        } catch (err) {
            setAddressModalError(
                err instanceof Error
                    ? err.message
                    : "Could not save your home address.",
            );
        } finally {
            setIsSavingHomeAddress(false);
        }
    }

    return (
        <main className="min-h-screen bg-slate-50">
            {/* Header */}
            <Header userName={userName} role={role} activePage="dashboard" />

            <section className="mx-auto max-w-7xl px-6 py-10">
                <div className="mb-8">
                    <h1 className="text-3xl font-semibold text-gray-900">
                        Welcome, {userName}!
                    </h1>

                    <p className="mt-2 text-gray-500">
                        {role === "admin"
                            ? "Fitness studios in the system"
                            : "Find fitness studios and training sessions near you."}
                    </p>
                </div>

                {/* Location and radius controls */}
                {role === "client" && (
                    <>
                        <div className="mb-6 grid gap-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:grid-cols-[1fr_280px]">
                            <div>
                                <h2 className="mb-3 text-sm font-semibold text-slate-800">
                                    Search location
                                </h2>

                                <div className="grid gap-3 sm:grid-cols-2">
                                    <button
                                        type="button"
                                        onClick={selectHome}
                                        className={`rounded-xl border p-4 text-left transition ${
                                            locationMode === "home"
                                                ? "border-blue-500 bg-blue-50 ring-2 ring-blue-100"
                                                : "border-slate-200 hover:border-blue-300"
                                        }`}
                                    >
                                        <span className="flex items-center gap-2 font-semibold text-slate-800">
                                            My home
                                        </span>
                                        <span className="mt-1 block text-xs text-slate-500">
                                            {hasHomeAddress
                                                ? "Use the address saved in your profile"
                                                : "Add your home address to find nearby studios"}
                                        </span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={selectCustom}
                                        className={`rounded-xl border p-4 text-left transition ${
                                            locationMode === "custom"
                                                ? "border-blue-500 bg-blue-50 ring-2 ring-blue-100"
                                                : "border-slate-200 hover:border-blue-300"
                                        }`}
                                    >
                                        <span className="flex items-center gap-2 font-semibold text-slate-800">
                                            Another location
                                        </span>
                                        <span className="mt-1 block text-xs text-slate-500">
                                            Search near a different address
                                        </span>
                                    </button>
                                </div>

                                {role === "client" &&
                                    !hasHomeAddress &&
                                    showAddAddressButton && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setAddressModalError("");
                                                setIsAddressModalOpen(true);
                                            }}
                                            className="mt-4 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-semibold text-blue-700 transition hover:bg-blue-100"
                                        >
                                            + Add home address
                                        </button>
                                    )}

                                {locationMode === "custom" && (
                                    <form
                                        onSubmit={handleSearch}
                                        className="mt-4 flex flex-col gap-2 sm:flex-row"
                                    >
                                        <input
                                            value={address}
                                            onChange={(event) =>
                                                setAddress(event.target.value)
                                            }
                                            placeholder="Enter street, city, country"
                                            className="min-w-0 flex-1 rounded-lg border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                                        />
                                        <button
                                            type="submit"
                                            disabled={isPending}
                                            className="rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
                                        >
                                            Search
                                        </button>
                                        <button
                                            type="button"
                                            onClick={clearCustomSearch}
                                            disabled={isPending}
                                            className="rounded-lg border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                                        >
                                            Clear
                                        </button>
                                    </form>
                                )}

                                {locationMode === "home" &&
                                    data.originLabel && (
                                        <p className="mt-3 text-xs text-slate-500">
                                            Searching near: {data.originLabel}
                                        </p>
                                    )}

                                {locationMode === "custom" &&
                                    address.trim() && (
                                        <p className="mt-3 text-xs text-slate-500">
                                            Searching near: {address.trim()}
                                        </p>
                                    )}
                            </div>

                            <div className="border-t border-slate-100 pt-4 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
                                <label
                                    htmlFor="radius"
                                    className="text-sm font-semibold text-slate-800"
                                >
                                    Search radius
                                </label>
                                <div className="mt-3 flex items-center justify-between">
                                    <span className="text-sm text-slate-500">
                                        Distance from location
                                    </span>
                                    <span className="text-lg font-bold text-blue-600">
                                        {radius} km
                                    </span>
                                </div>
                                <input
                                    id="radius"
                                    type="range"
                                    min="2"
                                    max="30"
                                    step="1"
                                    value={radius}
                                    onChange={(event) =>
                                        changeRadius(Number(event.target.value))
                                    }
                                    className="mt-4 w-full accent-blue-600"
                                />
                                <div className="flex justify-between text-xs text-slate-400">
                                    <span>2 km</span>
                                    <span>30 km</span>
                                </div>
                            </div>
                        </div>
                    </>
                )}

                {error && (
                    <div
                        role="alert"
                        className="mb-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700"
                    >
                        {error}
                    </div>
                )}

                {/* Map */}
                <div className="mb-6 overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="font-semibold text-slate-900">
                                Fitness studios map
                            </h2>
                            <p className="mt-1 text-xs text-slate-500">
                                {role === "admin"
                                    ? "All fitness studio locations."
                                    : "Blue markers are within your selected search radius."}
                            </p>
                        </div>

                        {role === "client" && (
                            <div className="flex flex-wrap gap-4 text-xs text-slate-600">
                                <span className="flex items-center gap-2">
                                    <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />
                                    Nearby
                                </span>
                                <span className="flex items-center gap-2">
                                    <span className="h-2.5 w-2.5 rounded-full bg-slate-400" />
                                    Other studios
                                </span>
                            </div>
                        )}
                    </div>

                    <div className={isPending ? "opacity-60 transition" : ""}>
                        <MapView
                            studios={data.studios}
                            origin={data.origin}
                            radius={radius * 1000}
                            focusLocation={selectedStudio}
                            selectedStudioKey={selectedStudio?.key ?? null}
                        />
                    </div>
                </div>

                {/* Results */}
                <div>
                    <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
                        <div>
                            <h2 className="text-xl font-bold text-slate-900">
                                {role === "admin"
                                    ? "All Studios"
                                    : "Nearby studios"}
                            </h2>
                            <p className="mt-1 text-sm text-slate-500">
                                {role === "admin"
                                    ? "All fitness studios in the system"
                                    : `Studios within ${radius} km of your selected location`}
                            </p>
                        </div>
                        <span className="rounded-full bg-blue-50 px-3 py-1.5 text-sm font-semibold text-blue-700">
                            {nearbyStudios.length} found
                        </span>
                    </div>

                    {isPending && (
                        <p className="mb-3 text-sm text-slate-500">
                            Updating search results...
                        </p>
                    )}

                    {nearbyStudios.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                            <p className="font-semibold text-slate-800">
                                No studios found nearby
                            </p>
                            <p className="mt-2 text-sm text-slate-500">
                                Try increasing the search radius or choosing
                                another location.
                            </p>
                        </div>
                    ) : (
                        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                            {nearbyStudios
                                .slice()
                                .sort(
                                    (a, b) =>
                                        (a.distance ?? 0) - (b.distance ?? 0),
                                )
                                .map((studio, index) => (
                                    <article
                                        key={`${studio.address}-${index}`}
                                        onClick={() => {
                                            setSelectedStudio({
                                                latitude: studio.latitude,
                                                longitude: studio.longitude,
                                                key: `${studio.address}-${index}`,
                                            });
                                        }}
                                        className="cursor-pointer rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-400 hover:shadow-md"
                                    >
                                        <div className="flex items-start justify-between gap-3">
                                            <div>
                                                <h3 className="font-semibold text-slate-900">
                                                    {studio.name}
                                                </h3>
                                                <p className="mt-1 text-sm text-slate-500">
                                                    {studio.address}
                                                </p>
                                            </div>
                                            <span className="shrink-0 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
                                                {role === "admin"
                                                    ? "Studio"
                                                    : "Nearby"}
                                            </span>
                                        </div>

                                        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
                                            <span className="text-sm text-slate-500">
                                                {studio.futureSessionsCount}{" "}
                                                upcoming session(s)
                                            </span>
                                            <span className="text-sm font-semibold text-blue-600">
                                                {studio.distance !== null
                                                    ? `${(studio.distance / 1000).toFixed(1)} km`
                                                    : ""}
                                            </span>
                                        </div>

                                        {role === "client" && (
                                            <Link
                                                href={`/trainings?studio=${encodeURIComponent(studio.name)}`}
                                                className="mt-4 block w-full rounded-lg bg-blue-600 px-4 py-3 text-center text-sm font-semibold text-white transition hover:bg-blue-700"
                                            >
                                                Book a training
                                            </Link>
                                        )}
                                    </article>
                                ))}
                        </div>
                    )}
                </div>
            </section>

            {isAddressModalOpen && (
                <div
                    className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 p-4"
                    onClick={() => {
                        if (!isSavingHomeAddress) {
                            setIsAddressModalOpen(false);
                        }
                    }}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="home-address-title"
                        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <h2
                            id="home-address-title"
                            className="text-xl font-semibold text-gray-900"
                        >
                            Add your home address
                        </h2>

                        <p className="mt-2 text-sm text-gray-500">
                            Enter your address to find fitness studios and
                            training sessions near your home.
                        </p>

                        <form onSubmit={handleSaveHomeAddress} className="mt-5">
                            <label
                                htmlFor="homeAddress"
                                className="mb-2 block text-sm font-medium text-gray-700"
                            >
                                Home address
                            </label>

                            <input
                                id="homeAddress"
                                type="text"
                                value={homeAddressInput}
                                onChange={(event) =>
                                    setHomeAddressInput(event.target.value)
                                }
                                placeholder="Street, city, country"
                                disabled={isSavingHomeAddress}
                                className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                            />

                            {addressModalError && (
                                <p
                                    role="alert"
                                    className="mt-2 text-sm text-red-600"
                                >
                                    {addressModalError}
                                </p>
                            )}

                            <div className="mt-6 flex justify-end gap-3">
                                <button
                                    type="button"
                                    onClick={() => setIsAddressModalOpen(false)}
                                    disabled={isSavingHomeAddress}
                                    className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-600 transition hover:bg-gray-50 disabled:opacity-50"
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    disabled={isSavingHomeAddress}
                                    className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
                                >
                                    {isSavingHomeAddress
                                        ? "Saving..."
                                        : "Save address"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </main>
    );
}
