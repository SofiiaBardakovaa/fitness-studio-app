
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

    const trainings = await database
      .collection("trainings")
      .aggregate([
        {
          $lookup: {
            from: "trainers",
            localField: "trainerId",
            foreignField: "_id",
            as: "trainer"
          }
        },
        {
          $unwind: {
            path: "$trainer",
            preserveNullAndEmptyArrays: true
          }
        },
        {
          $project: {
            _id: 0,
            id: { $toString: "$_id" },
            name: 1,
            duration: 1,
            price: { $toString: "$price" },
            capacity: 1,
            locationName: "$location.name",
            locationAddress: "$location.address",
            trainerName: {
              $ifNull: ["$trainer.name", "Not assigned"]
            },
            specializations: {
              $ifNull: ["$trainer.specialization", []]
            }
          }
        },
        {
          $sort: { name: 1 }
        }
      ])
      .toArray();

    return NextResponse.json({
      success: true,
      data: trainings
    });

  } catch (error) {
    console.error("GET /api/trainings error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to load trainings"
      },
      { status: 500 }
    );
  }
}
