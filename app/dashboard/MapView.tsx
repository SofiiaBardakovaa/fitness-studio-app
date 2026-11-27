"use client";

import L from "leaflet";
import {
    MapContainer,
    TileLayer,
    Circle,
    Marker,
    Popup,
    useMap,
} from "react-leaflet";

import { useEffect, useRef } from "react";

type Studio = {
    name: string;
    address: string;
    latitude: number;
    longitude: number;
    distance: number | null;
    nearby: boolean;
    trainings: {
        id: string;
        name: string;
        duration: number;
        price?: string;
    }[];
};

type Props = {
    studios: Studio[];
    radius: number;
    origin: {
        latitude: number;
        longitude: number;
    } | null;
    focusLocation: {
        latitude: number;
        longitude: number;
    } | null;
    selectedStudioKey: string | null;
};

function MapUpdater({
    center,
    zoom,
}: {
    center: [number, number] | null;
    zoom: number;
}) {
    const map = useMap();

    useEffect(() => {
        if (
            !center ||
            !Number.isFinite(center[0]) ||
            !Number.isFinite(center[1])
        ) {
            return;
        }

        let cancelled = false;

        map.whenReady(() => {
            if (cancelled) return;

            const container = map.getContainer();

            if (!container || !container.isConnected) return;

            map.setView(center, zoom, { animate: false });
        });

        return () => {
            cancelled = true;
        };
    }, [center?.[0], center?.[1], zoom, map]);

    return null;
}

// Fitness studio marker
const studioIcon = L.divIcon({
    className: "custom-map-icon",
    html: `
        <div class="studio-map-marker">
            <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="white"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
            >
                <path d="m6.5 6.5 11 11"/>
                <path d="m21 21-1-1"/>
                <path d="m3 3 1 1"/>
                <path d="m18 22 4-4"/>
                <path d="m2 6 4-4"/>
                <path d="m3 10 7-7"/>
                <path d="m14 21 7-7"/>
            </svg>
        </div>
    `,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
});

// Selected location marker
const locationIcon = L.divIcon({
    className: "custom-map-icon",
    html: `
        <div class="location-map-marker">
            <svg
                width="19"
                height="19"
                viewBox="0 0 24 24"
                fill="none"
                stroke="white"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
            >
                <path d="m3 10 9-7 9 7"/>
                <path d="M5 9v12h14V9"/>
                <path d="M9 21v-7h6v7"/>
            </svg>
        </div>
    `,
    iconSize: [38, 38],
    iconAnchor: [19, 19],
});

function StudioMarker({
    studio,
    index,
    selected,
}: {
    studio: Studio;
    index: number;
    selected: boolean;
}) {
    const markerRef = useRef<L.Marker | null>(null);

    useEffect(() => {
        if (selected) {
            markerRef.current?.openPopup();
        }
    }, [selected]);

    return (
        <Marker
            ref={markerRef}
            position={[studio.latitude, studio.longitude]}
            icon={studioIcon}
        >
            <Popup>
                <div className="min-w-40">
                    <strong>{studio.name}</strong>
                    <p>{studio.address}</p>

                    {studio.distance !== null && (
                        <p>{(studio.distance / 1000).toFixed(1)} km away</p>
                    )}

                    <p>{studio.trainings.length} training(s)</p>
                </div>
            </Popup>
        </Marker>
    );
}

export default function MapView({
    studios,
    origin,
    radius,
    focusLocation,
    selectedStudioKey,
}: Props) {
    const defaultCenter: [number, number] = [59.437, 24.7536];

    const center: [number, number] | null = focusLocation
        ? [focusLocation.latitude, focusLocation.longitude]
        : origin
          ? [origin.latitude, origin.longitude]
          : null;

    return (
        <div className="h-[480px] w-full overflow-hidden rounded-2xl border border-slate-200 shadow-sm">
            <MapContainer
                center={center ?? defaultCenter}
                zoom={12}
                scrollWheelZoom
                className="h-full w-full"
            >
                <MapUpdater center={center} zoom={focusLocation ? 16 : 12} />

                <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />

                {/* Search radius */}
                {origin && (
                    <Circle
                        center={[origin.latitude, origin.longitude]}
                        radius={radius}
                        pathOptions={{
                            color: "#2563EB",
                            fillColor: "#3B82F6",
                            fillOpacity: 0.12,
                            weight: 2,
                        }}
                    />
                )}

                {/* Selected location */}
                {origin && (
                    <Marker
                        position={[origin.latitude, origin.longitude]}
                        icon={locationIcon}
                        zIndexOffset={1000}
                    >
                        <Popup>
                            <strong>Selected location</strong>
                            <p>Your search starting point</p>
                        </Popup>
                    </Marker>
                )}

                {/* Fitness studios */}
                {studios.map((studio, index) => {
                    const studioKey = `${studio.address}-${index}`;

                    return (
                        <StudioMarker
                            key={studioKey}
                            studio={studio}
                            index={index}
                            selected={selectedStudioKey === studioKey}
                        />
                    );
                })}
            </MapContainer>
        </div>
    );
}
