
import { NextResponse } from "next/server";
import clientPromise from "@/lib/mongodb";

export async function GET() {
  try {
    const dbName = process.env.MONGODB_DB;

    if (!dbName) {
      throw new Error("MONGODB_DB is not defined");
    }

    const client = await clientPromise;
    const database = client.db(dbName);

    const [
      clients,
      trainers,
      trainings,
      schedules,
      bookings,
      confirmedBookings,
      waitingBookings,
    ] = await Promise.all([
      database.collection("clients").countDocuments(),
      database.collection("trainers").countDocuments(),
      database.collection("trainings").countDocuments(),
      database.collection("schedules").countDocuments(),
      database.collection("bookings").countDocuments(),
      database.collection("bookings").countDocuments({
        status: "Confirmed",
      }),
      database.collection("bookings").countDocuments({
        status: "Waiting",
      }),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        clients,
        trainers,
        trainings,
        schedules,
        bookings,
        confirmedBookings,
        waitingBookings,
      },
    });
  } catch (error) {
    console.error("Dashboard API error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Could not load dashboard statistics",
      },
      { status: 500 }
    );
  }
}
