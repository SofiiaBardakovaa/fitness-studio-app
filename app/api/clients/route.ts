
import { NextRequest, NextResponse } from "next/server";
import clientPromise from "@/lib/mongodb";

function validateClient(body: any) {
  const { name, email, phone } = body;

  if (
    typeof name !== "string" || !name.trim() ||
    typeof email !== "string" || !email.trim() ||
    typeof phone !== "string" || !phone.trim()
  ) {
    return "Ім'я, email та телефон є обов'язковими";
  }

  const hasAddress = Boolean(body.address?.trim());
  const hasLongitude = body.longitude !== "" &&
    body.longitude !== null && body.longitude !== undefined;
  const hasLatitude = body.latitude !== "" &&
    body.latitude !== null && body.latitude !== undefined;

  if (hasAddress || hasLongitude || hasLatitude) {
    if (!hasAddress || !hasLongitude || !hasLatitude) {
      return "Для адреси потрібно заповнити адресу, довготу та широту";
    }

    const longitude = Number(body.longitude);
    const latitude = Number(body.latitude);

    if (
      !Number.isFinite(longitude) ||
      !Number.isFinite(latitude) ||
      longitude < -180 || longitude > 180 ||
      latitude < -90 || latitude > 90
    ) {
      return "Некоректні координати. Перевірте довготу та широту";
    }
  }

  if (body.dateOfBirth) {
    const date = new Date(body.dateOfBirth);

    if (Number.isNaN(date.getTime())) {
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
        coordinates: [
          Number(body.longitude),
          Number(body.latitude),
        ],
      },
    };
  }

  if (body.notes?.trim()) {
    data.notes = body.notes.trim();
  }

  return data;
}

export async function GET() {
  try {
    const client = await clientPromise;
    const db = client.db(process.env.MONGODB_DB);

    const clients = await db
      .collection("clients")
      .find({})
      .sort({ name: 1 })
      .toArray();

    return NextResponse.json(
      clients.map((item) => ({
        ...item,
        _id: item._id.toString(),
        dateOfBirth: item.dateOfBirth
          ? new Date(item.dateOfBirth).toISOString().slice(0, 10)
          : "",
      }))
    );
  } catch (error) {
    console.error("GET clients error:", error);

    return NextResponse.json(
      { error: "Не вдалося завантажити клієнтів" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validationError = validateClient(body);

    if (validationError) {
      return NextResponse.json(
        { error: validationError },
        { status: 400 }
      );
    }

    const client = await clientPromise;
    const db = client.db(process.env.MONGODB_DB);

    const result = await db.collection("clients").insertOne(
      buildClientData(body)
    );

    return NextResponse.json(
      {
        message: "Клієнта додано",
        insertedId: result.insertedId.toString(),
      },
      { status: 201 }
    );
  } catch (error: any) {
    if (error?.code === 11000) {
      return NextResponse.json(
        { error: "Клієнт із таким email або телефоном уже існує" },
        { status: 409 }
      );
    }

    console.error("POST client error:", error);

    return NextResponse.json(
      { error: "Не вдалося додати клієнта" },
      { status: 500 }
    );
  }
}
