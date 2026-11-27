"use server";

import { Decimal128, ObjectId, type Document } from "mongodb";
import clientPromise, { dbName } from "@/lib/mongodb";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "./auth";

export type TrainingCard = {
    _id: string;
    trainingName: string;
    description: string;
    trainerName: string;
    specialization: string;
    studioName: string;
    duration: number;
    price: string;
    capacity: number;
    date: string;
    time: string;
    availableSeats: number;
    isBooked: boolean;
};

export type TrainingFilters = {
    trainingName?: string;
    trainerName?: string;
    studioName?: string;
    date?: string;
    maxPrice?: string;
};

// Захист від спеціальних символів у регулярному виразі
function escapeRegex(value: string) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function getTrainingCards(
    filters: TrainingFilters = {},
): Promise<TrainingCard[]> {
    const client = await clientPromise;
    const db = client.db(dbName);
    const user = await getCurrentUser();

    if (!user) {
        throw new Error("You must be logged in.");
    }

    const pipeline: Document[] = [
        // 1. Приєднуємо інформацію про тренування
        {
            $lookup: {
                from: "trainings",
                localField: "trainingId",
                foreignField: "_id",
                as: "training",
            },
        },
        { $unwind: "$training" },

        // 2. Приєднуємо інформацію про тренера
        {
            $lookup: {
                from: "trainers",
                localField: "training.trainerId",
                foreignField: "_id",
                as: "trainer",
            },
        },
        {
            $unwind: {
                path: "$trainer",
                preserveNullAndEmptyArrays: true,
            },
        },
    ];

    // 3. Формуємо умови фільтрації
    const match: Document = {};

    if (filters.trainingName?.trim()) {
        match["training.name"] = {
            $regex: escapeRegex(filters.trainingName.trim()),
            $options: "i",
        };
    }

    if (filters.trainerName?.trim()) {
        match["trainer.name"] = {
            $regex: escapeRegex(filters.trainerName.trim()),
            $options: "i",
        };
    }

    if (filters.studioName?.trim()) {
        match["training.location.name"] = filters.studioName.trim();
    }

    if (filters.date) {
        const startDate = new Date(`${filters.date}T00:00:00.000Z`);
        const endDate = new Date(startDate);
        endDate.setUTCDate(endDate.getUTCDate() + 1);

        match.date = {
            $gte: startDate,
            $lt: endDate,
        };
    }

    if (filters.maxPrice?.trim()) {
        const maxPrice = Number(filters.maxPrice);

        if (!Number.isFinite(maxPrice) || maxPrice < 0) {
            throw new Error("Invalid maximum price");
        }

        match["training.price"] = {
            $lte: Decimal128.fromString(maxPrice.toFixed(2)),
        };
    }

    // 4. Для клієнтів показуємо тільки майбутні заняття
    if (user.role === "client") {
        const now = new Date();

        // Отримуємо поточну дату в часовому поясі Таллінна
        const dateParts = new Intl.DateTimeFormat("en-GB", {
            timeZone: "Europe/Tallinn",
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
        }).formatToParts(now);

        const getPart = (type: string) =>
            dateParts.find((part) => part.type === type)?.value ?? "";

        const today = new Date(
            `${getPart("year")}-${getPart("month")}-${getPart("day")}T00:00:00.000Z`,
        );

        const timeParts = new Intl.DateTimeFormat("en-GB", {
            timeZone: "Europe/Tallinn",
            hour: "2-digit",
            minute: "2-digit",
            hourCycle: "h23",
        }).formatToParts(now);

        const currentTime = `${timeParts.find((p) => p.type === "hour")?.value}:${timeParts.find((p) => p.type === "minute")?.value}`;

        match.$and = [
            {
                $or: [
                    { date: { $gt: today } },
                    {
                        date: today,
                        time: { $gte: currentTime },
                    },
                ],
            },
        ];
    }

    // 5. Застосовуємо фільтрацію
    if (Object.keys(match).length > 0) {
        pipeline.push({ $match: match });
    }

    // 5. Вибираємо поля для картки
    pipeline.push(
        {
            $project: {
                _id: { $toString: "$_id" },
                trainingName: "$training.name",
                trainerName: "$trainer.name",
                studioName: "$training.location.name",
                description: "$training.description",
                specialization: "$trainer.specialization",
                duration: "$training.duration",
                price: { $toString: "$training.price" },
                capacity: "$training.capacity",
                date: "$date",
                time: "$time",
            },
        },

        // 6. Сортуємо за датою та часом
        {
            $sort: {
                date: 1,
                time: 1,
            },
        },
    );

    const result = await db
        .collection("schedules")
        .aggregate<Document>(pipeline)
        .toArray();

    const scheduleIds = result.map((item) => new ObjectId(String(item._id)));

    const bookings = db.collection("bookings");

    const confirmedBookings = await bookings
        .aggregate<{
            _id: ObjectId;
            count: number;
        }>([
            {
                $match: {
                    scheduleId: { $in: scheduleIds },
                    status: "Confirmed",
                },
            },
            {
                $group: {
                    _id: "$scheduleId",
                    count: { $sum: 1 },
                },
            },
        ])
        .toArray();

    const bookingCounts = new Map(
        confirmedBookings.map((booking) => [
            booking._id.toString(),
            booking.count,
        ]),
    );

    let clientBookings = new Set<string>();

    if (user.role === "client" && user.clientId) {
        const personalBookings = await bookings
            .find({
                clientId: new ObjectId(user.clientId),
                scheduleId: { $in: scheduleIds },
                status: "Confirmed",
            })
            .toArray();

        clientBookings = new Set(
            personalBookings.map((booking) => booking.scheduleId.toString()),
        );
    }

    return result.map((item): TrainingCard => {
        const scheduleId = String(item._id);
        const capacity = Number(item.capacity ?? 0);
        const bookedCount = bookingCounts.get(scheduleId) ?? 0;

        return {
            _id: scheduleId,
            date:
                item.date instanceof Date
                    ? item.date.toISOString().split("T")[0]
                    : String(item.date ?? ""),
            time: String(item.time ?? ""),
            trainingName: String(item.trainingName ?? ""),
            description: String(item.description ?? ""),
            trainerName: String(item.trainerName ?? "Trainer not assigned"),
            studioName: String(item.studioName ?? "Studio not specified"),
            specialization: Array.isArray(item.specialization)
                ? item.specialization.join(", ")
                : String(item.specialization ?? ""),
            duration: Number(item.duration ?? 0),
            price: String(item.price ?? "0"),
            capacity,
            availableSeats: Math.max(0, capacity - bookedCount),
            isBooked: clientBookings.has(scheduleId),
        };
    });
}

export async function registerForTraining(scheduleId: string) {
    const user = await getCurrentUser();

    if (!user || user.role !== "client" || !user.clientId) {
        throw new Error("Only clients can register for trainings.");
    }

    if (!ObjectId.isValid(scheduleId)) {
        throw new Error("Invalid training schedule.");
    }

    const client = await clientPromise;
    const db = client.db(dbName);

    const scheduleObjectId = new ObjectId(scheduleId);
    const clientObjectId = new ObjectId(user.clientId);

    // Find the selected schedule.
    const schedule = await db.collection("schedules").findOne({
        _id: scheduleObjectId,
    });

    if (!schedule) {
        throw new Error("Training session not found.");
    }

    // Find the training to get its capacity.
    const training = await db.collection("trainings").findOne({
        _id: schedule.trainingId,
    });

    if (!training) {
        throw new Error("Training not found.");
    }

    // Check that the session has not started yet.
    const now = new Date();
    const sessionDate = new Date(schedule.date);
    const [hours, minutes] = String(schedule.time).split(":").map(Number);

    sessionDate.setUTCHours(hours, minutes, 0, 0);

    if (sessionDate <= now) {
        throw new Error("Registration for this training is closed.");
    }

    const bookings = db.collection("bookings");

    // Check whether this client has already booked this session.
    const existingBooking = await bookings.findOne({
        clientId: clientObjectId,
        scheduleId: scheduleObjectId,
    });

    if (existingBooking?.status === "Confirmed") {
        throw new Error("You are already registered for this training.");
    }

    // Count confirmed bookings.
    const bookedCount = await bookings.countDocuments({
        scheduleId: scheduleObjectId,
        status: "Confirmed",
    });

    if (bookedCount >= Number(training.capacity)) {
        throw new Error("Sorry, there are no available seats.");
    }

    if (existingBooking) {
        // Restore a previously cancelled booking.
        await bookings.updateOne(
            { _id: existingBooking._id },
            {
                $set: {
                    status: "Confirmed",
                    createdAt: new Date(),
                },
            },
        );
    } else {
        await bookings.insertOne({
            clientId: clientObjectId,
            scheduleId: scheduleObjectId,
            createdAt: new Date(),
            status: "Confirmed",
        });
    }

    revalidatePath("/trainings");

    return { success: true };
}

export async function increaseAllTrainingPrices(amount: string) {
    const user = await getCurrentUser();

    if (!user || user.role !== "admin") {
        throw new Error("Only administrators can increase training prices.");
    }

    const normalizedAmount = amount.trim();

    if (!/^\d+(\.\d{1,2})?$/.test(normalizedAmount)) {
        throw new Error("Enter a valid positive amount");
    }

    if (Number(normalizedAmount) <= 0) {
        throw new Error("Amount must be greater than zero");
    }

    const client = await clientPromise;
    const db = client.db(dbName);

    const result = await db.collection("trainings").updateMany(
        {},
        {
            $inc: {
                price: Decimal128.fromString(normalizedAmount),
            },
        },
    );

    revalidatePath("/trainings");

    return result.modifiedCount;
}
