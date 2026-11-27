"use server";

import clientPromise, { dbName } from "@/lib/mongodb";
import { getCurrentUser, geocodeAddress } from "./auth";

export async function saveHomeAddress(addressInput: string) {
    const user = await getCurrentUser();

    if (!user || user.role !== "client") {
        throw new Error("Only clients can save a home address.");
    }

    const address = addressInput.trim();

    if (!address) {
        throw new Error("Please enter your home address.");
    }

    const mongo = await clientPromise;
    const db = mongo.db(dbName);

    // Find coordinates for the entered address.
    const location = await geocodeAddress(address, db);

    // Save the address and GeoJSON coordinates in the client profile.
    const result = await db.collection("clients").updateOne(
        { email: user.email },
        {
            $set: {
                homeAddress: {
                    address,
                    point: {
                        type: "Point",
                        coordinates: [location.longitude, location.latitude],
                    },
                },
            },
        },
    );

    if (result.matchedCount === 0) {
        throw new Error("Client profile not found.");
    }

    return { success: true };
}

type Coordinates = {
    latitude: number;
    longitude: number;
};

export async function getMapStudios(
    searchAddress?: string,
    radiusKm: number = 10,
) {
    const user = await getCurrentUser();

    if (!user) {
        throw new Error("You must be logged in.");
    }

    const mongo = await clientPromise;
    const db = mongo.db(dbName);

    let origin: Coordinates | null = null;
    let originLabel = "";

    // If the user selected another address,
    // use it only for the current search.
    if (searchAddress?.trim()) {
        const location = await geocodeAddress(searchAddress.trim(), db);

        origin = {
            latitude: location.latitude,
            longitude: location.longitude,
        };

        originLabel = location.displayName;
    } else if (user.role === "client") {
        // Otherwise, use the home address saved in the profile.
        const client = await db.collection("clients").findOne({
            email: user.email,
        });

        const coordinates = client?.homeAddress?.point?.coordinates;

        if (client && Array.isArray(coordinates) && coordinates.length === 2) {
            origin = {
                longitude: coordinates[0],
                latitude: coordinates[1],
            };

            originLabel = client.homeAddress?.address ?? "";
        }
    }

    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    const scheduleLookup = {
        $lookup: {
            from: "schedules",
            let: { trainingId: "$_id" },
            pipeline: [
                {
                    $match: {
                        $expr: {
                            $and: [
                                { $eq: ["$trainingId", "$$trainingId"] },
                                { $gte: ["$date", today] },
                            ],
                        },
                    },
                },
                {
                    $count: "count",
                },
            ],
            as: "futureSchedules",
        },
    };

    const addScheduleCount = {
        $addFields: {
            futureScheduleCount: {
                $ifNull: [{ $arrayElemAt: ["$futureSchedules.count", 0] }, 0],
            },
        },
    };

    const trainings = db.collection("trainings");

    let documents: any[];

    if (origin) {
        documents = await trainings
            .aggregate([
                {
                    $geoNear: {
                        near: {
                            type: "Point",
                            coordinates: [origin.longitude, origin.latitude],
                        },
                        key: "location.point",
                        distanceField: "distance",
                        spherical: true,
                    },
                },
                scheduleLookup,
                addScheduleCount,
                {
                    $project: {
                        name: 1,
                        duration: 1,
                        price: 1,
                        location: 1,
                        distance: 1,
                        futureScheduleCount: 1,
                    },
                },
            ])
            .toArray();
    } else {
        documents = await trainings
            .aggregate([
                {
                    $match: {
                        "location.point.type": "Point",
                    },
                },
                scheduleLookup,
                addScheduleCount,
            ])
            .toArray();
    }

    // Group trainings with the same address
    // so that only one marker is displayed per studio.
    const studiosMap = new Map<string, any>();

    for (const training of documents) {
        const coordinates = training.location?.point?.coordinates;

        if (!Array.isArray(coordinates) || coordinates.length !== 2) {
            continue;
        }

        const key = [
            training.location.address,
            coordinates[0],
            coordinates[1],
        ].join("|");

        if (!studiosMap.has(key)) {
            studiosMap.set(key, {
                name: training.location.name,
                address: training.location.address,
                latitude: coordinates[1],
                longitude: coordinates[0],
                distance: origin ? training.distance : null,
                trainings: [],
                futureSessionsCount: 0,
            });
        }
        studiosMap.get(key).trainings.push({
            id: training._id.toString(),
            name: training.name,
            duration: training.duration,
            price: training.price?.toString(),
        });

        studiosMap.get(key).futureSessionsCount +=
            training.futureScheduleCount ?? 0;
    }

    const studios = Array.from(studiosMap.values()).map((studio) => ({
        ...studio,
        nearby: studio.distance !== null && studio.distance <= radiusKm * 1000,
    }));

    return {
        studios,
        origin,
        originLabel,
        radius: radiusKm * 1000,
    };
}
