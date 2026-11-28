import { NextRequest, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import clientPromise from "@/lib/mongodb";

type RouteContext = {
    params: Promise<{ id: string }>;
};

function validateClient(body: any) {
    if (
        typeof body.name !== "string" ||
        !body.name.trim() ||
        typeof body.email !== "string" ||
        !body.email.trim() ||
        typeof body.phone !== "string" ||
        !body.phone.trim()
    ) {
        return "Ім'я, email та телефон є обов'язковими";
    }

    const hasAddress = Boolean(body.address?.trim());
    const hasLongitude =
        body.longitude !== "" &&
        body.longitude !== null &&
        body.longitude !== undefined;
    const hasLatitude =
        body.latitude !== "" &&
        body.latitude !== null &&
        body.latitude !== undefined;

    if (hasAddress || hasLongitude || hasLatitude) {
        if (!hasAddress || !hasLongitude || !hasLatitude) {
            return "Для адреси потрібно заповнити адресу, довготу та широту";
        }

        const longitude = Number(body.longitude);
        const latitude = Number(body.latitude);

        if (
            !Number.isFinite(longitude) ||
            !Number.isFinite(latitude) ||
            longitude < -180 ||
            longitude > 180 ||
            latitude < -90 ||
            latitude > 90
        ) {
            return "Некоректні координати";
        }
    }

    if (body.dateOfBirth) {
        if (Number.isNaN(new Date(body.dateOfBirth).getTime())) {
            return "Некоректна дата народження";
        }
    }

    return null;
}

function buildClientData(body: any) {
    const data: Record<string, any> = {
        name: body.name.trim(),
        email: body.email.trim().toLowerCase(),
        phone: body.phone.trim(),
    };

    if (body.dateOfBirth) {
        data.dateOfBirth = new Date(body.dateOfBirth);
    }

    if (body.address?.trim()) {
        data.homeAddress = {
            address: body.address.trim(),
            point: {
                type: "Point",
                coordinates: [Number(body.longitude), Number(body.latitude)],
            },
        };
    }

    if (body.notes?.trim()) {
        data.notes = body.notes.trim();
    }

    return data;
}

export async function PUT(request: NextRequest, { params }: RouteContext) {
    try {
        const { id } = await params;

        if (!ObjectId.isValid(id)) {
            return NextResponse.json(
                { error: "Некоректний ID клієнта" },
                { status: 400 },
            );
        }

        const body = await request.json();
        const validationError = validateClient(body);

        if (validationError) {
            return NextResponse.json(
                { error: validationError },
                { status: 400 },
            );
        }

        const client = await clientPromise;
        const db = client.db(process.env.MONGODB_DB);

        const data = buildClientData(body);
        const unsetFields: Record<string, ""> = {};

        if (!body.dateOfBirth) unsetFields.dateOfBirth = "";
        if (!body.address?.trim()) unsetFields.homeAddress = "";
        if (!body.notes?.trim()) unsetFields.notes = "";

        const update: Record<string, any> = { $set: data };

        if (Object.keys(unsetFields).length > 0) {
            update.$unset = unsetFields;
        }

        const result = await db
            .collection("clients")
            .updateOne({ _id: new ObjectId(id) }, update);

        if (result.matchedCount === 0) {
            return NextResponse.json(
                { error: "Клієнта не знайдено" },
                { status: 404 },
            );
        }

        return NextResponse.json({ message: "Дані клієнта оновлено" });
    } catch (error: any) {
        if (error?.code === 11000) {
            return NextResponse.json(
                { error: "Такий email або телефон уже використовується" },
                { status: 409 },
            );
        }

        console.error("PUT client error:", error);

        return NextResponse.json(
            { error: "Не вдалося оновити клієнта" },
            { status: 500 },
        );
    }
}

export async function DELETE(_request: NextRequest, { params }: RouteContext) {
    try {
        const { id } = await params;

        if (!ObjectId.isValid(id)) {
            return NextResponse.json(
                { error: "Некоректний ID клієнта" },
                { status: 400 },
            );
        }

        const client = await clientPromise;
        const db = client.db(process.env.MONGODB_DB);
        const clientId = new ObjectId(id);

        // Перевіряємо, чи існує клієнт
        const existingClient = await db.collection("clients").findOne({
            _id: clientId,
        });

        if (!existingClient) {
            return NextResponse.json(
                { error: "Клієнта не знайдено" },
                { status: 404 },
            );
        }

        // Знаходимо акаунт клієнта
        const user = await db.collection("users").findOne({
            clientId: clientId.toString(),
        });

        // Видаляємо всі бронювання клієнта
        await db.collection("bookings").deleteMany({
            clientId,
        });

        // Видаляємо сесії та акаунт
        if (user) {
            await db.collection("sessions").deleteMany({
                userId: user._id,
            });

            await db.collection("users").deleteOne({
                _id: user._id,
            });
        }

        // Видаляємо профіль клієнта
        await db.collection("clients").deleteOne({
            _id: clientId,
        });

        return NextResponse.json({
            message: "Клієнта, його акаунт та бронювання видалено",
        });
    } catch (error) {
        console.error("DELETE client error:", error);

        return NextResponse.json(
            { error: "Не вдалося видалити клієнта" },
            { status: 500 },
        );
    }
}
