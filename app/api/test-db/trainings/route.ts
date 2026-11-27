import { NextResponse } from "next/server";
import clientPromise from "@/lib/mongodb";

export async function GET() {
  try {
    const client = await clientPromise;

    const dbName = process.env.MONGODB_DB;

    if (!dbName) {
      throw new Error("MONGODB_DB is not defined");
    }

    const db = client.db(dbName);

    await db.command({ ping: 1 });

    const collections = await db.listCollections().toArray();

    return NextResponse.json({
      success: true,
      message: "Successfully connected to MongoDB!",
      database: dbName,
      collections: collections.map((collection) => collection.name),
    });
  } catch (error) {
    console.error("MongoDB connection error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to connect to MongoDB",
      },
      { status: 500 }
    );
  }
}