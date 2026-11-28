"use server";

import { revalidatePath } from "next/cache";
import { Db } from "mongodb";
import clientPromise, { dbName } from "@/lib/mongodb";

import {
    createHash,
    randomBytes,
    scryptSync,
    timingSafeEqual,
} from "node:crypto";

import { cookies } from "next/headers";

import { redirect } from "next/navigation";

type RegistrationInput = {
    name: string;
    email: string;
    password: string;
    phone?: string;
    dateOfBirth?: string;
    homeAddress?: string;
};

type GeocodingResult = {
    latitude: number;
    longitude: number;
    displayName: string;
};

type GeocodingCacheDocument = {
    _id: string;
    latitude: number;
    longitude: number;
    displayName: string;
    searchedAddress: string;
    createdAt: Date;
};

// Limit the request rate to the public Nominatim service.
// This limit applies within a single server process.
const globalForNominatim = globalThis as typeof globalThis & {
    __nominatimNextRequestAt?: number;
};

async function waitForNominatimSlot() {
    const now = Date.now();
    const scheduledAt = Math.max(
        now,
        globalForNominatim.__nominatimNextRequestAt ?? now,
    );

    globalForNominatim.__nominatimNextRequestAt = scheduledAt + 1100;

    const delay = scheduledAt - now;

    if (delay > 0) {
        await new Promise((resolve) => setTimeout(resolve, delay));
    }
}

export async function geocodeAddress(
    address: string,
    db: Db,
): Promise<GeocodingResult> {
    const cache = db.collection<GeocodingCacheDocument>("geocoding_cache");

    // Create a key for looking up the address in the cache.
    const cacheKey = address.trim().toLowerCase();

    // First, check whether this address has been searched before.
    const cached = await cache.findOne({
        _id: cacheKey,
    });

    if (cached) {
        return {
            latitude: cached.latitude,
            longitude: cached.longitude,
            displayName: cached.displayName,
        };
    }

    const contactEmail = process.env.NOMINATIM_CONTACT_EMAIL;

    if (!contactEmail) {
        throw new Error("NOMINATIM_CONTACT_EMAIL is not configured.");
    }

    await waitForNominatimSlot();

    const baseUrl = (
        process.env.NOMINATIM_BASE_URL || "https://nominatim.openstreetmap.org"
    ).replace(/\/+$/, "");

    const addressVariants = [
        address,
        address.replace(/\bP\.\s*Pinna\b/i, "P. Pinna tn"),
        address.replace(/\bP\.\s*Pinna\b/i, "Paul Pinna tn"),
    ];

    let results: Array<{
        lat: string;
        lon: string;
        display_name: string;
    }> = [];

    for (const addressVariant of addressVariants) {
        const params = new URLSearchParams({
            q: addressVariant,
            format: "jsonv2",
            limit: "1",
            email: process.env.NOMINATIM_CONTACT_EMAIL ?? "",
        });

        const response = await fetch(`${baseUrl}/search?${params.toString()}`, {
            headers: {
                "User-Agent": `FitnessStudioApp/1.0 (${contactEmail})`,
                Accept: "application/json",
            },
            cache: "no-store",
        });

        if (response.status === 429 || response.status === 403) {
            throw new Error(
                "Address search is temporarily unavailable. Please try again later.",
            );
        }

        if (!response.ok) {
            throw new Error("Could not connect to the address search service.");
        }

        results = await response.json();

        if (results.length > 0) {
            break;
        }

        // Respect the Nominatim rate limit between requests.
        await waitForNominatimSlot();
    }

    if (!results.length) {
        throw new Error(
            "Address not found. Please check the address and try again.",
        );
    }

    const latitude = Number(results[0].lat);
    const longitude = Number(results[0].lon);

    if (
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        latitude < -90 ||
        latitude > 90 ||
        longitude < -180 ||
        longitude > 180
    ) {
        throw new Error("The address service returned invalid coordinates.");
    }

    const result: GeocodingResult = {
        latitude,
        longitude,
        displayName: results[0].display_name,
    };

    // Save the result to the cache.
    await cache.updateOne(
        { _id: cacheKey },
        {
            $set: {
                ...result,
                searchedAddress: address,
                createdAt: new Date(),
            },
        },
        { upsert: true },
    );

    return result;
}

function hashPassword(password: string, salt: string) {
    return scryptSync(password, salt, 64).toString("hex");
}

export async function registerAccount(input: RegistrationInput) {
    const name = input.name?.trim();
    const email = input.email?.trim().toLowerCase();
    const password = input.password ?? "";

    if (!name || !email || !password) {
        throw new Error("Name, email and password are required.");
    }

    if (!/^\S+@\S+\.\S+$/.test(email)) {
        throw new Error("Enter a valid email address.");
    }

    if (password.length < 8) {
        throw new Error("Password must contain at least 8 characters.");
    }

    // Determine the role on the server using the administrator email list.
    const adminEmails = (process.env.ADMIN_EMAILS ?? "")
        .split(",")
        .map((value) => value.trim().toLowerCase())
        .filter(Boolean);

    const role: "admin" | "client" = adminEmails.includes(email)
        ? "admin"
        : "client";

    if (role === "client" && !input.phone?.trim()) {
        throw new Error("Phone number is required for a client profile.");
    }

    const mongo = await clientPromise;
    const db = mongo.db(dbName);
    const users = db.collection("users");

    await users.createIndex({ email: 1 }, { unique: true });

    const existing = await users.findOne({ email });

    if (existing) {
        throw new Error("An account with this email already exists.");
    }

    const address = role === "client" ? input.homeAddress?.trim() : undefined;

    let homeAddress:
        | {
              address: string;
              point: {
                  type: "Point";
                  coordinates: [number, number];
              };
          }
        | undefined;

    if (role === "client" && address) {
        // Retrieve coordinates only if an address was provided.
        const location = await geocodeAddress(address, db);

        homeAddress = {
            address,
            point: {
                type: "Point",
                coordinates: [location.longitude, location.latitude],
            },
        };
    }

    const salt = randomBytes(16).toString("hex");
    const passwordHash = hashPassword(password, salt);

    let clientId: string | undefined;

    if (role === "client") {
        const result = await db.collection("clients").insertOne({
            name,
            email,
            phone: input.phone!.trim().startsWith("+")
                ? input.phone!.trim()
                : `+372${input.phone!.trim()}`,
            ...(input.dateOfBirth
                ? { dateOfBirth: new Date(input.dateOfBirth) }
                : {}),
            ...(homeAddress ? { homeAddress } : {}),
        });

        clientId = result.insertedId.toString();
    }

    try {
        await users.insertOne({
            name,
            email,
            role,
            passwordHash,
            passwordSalt: salt,
            ...(clientId ? { clientId } : {}),
            createdAt: new Date(),
        });
    } catch (error) {
        if (clientId) {
            const { ObjectId } = await import("mongodb");

            await db.collection("clients").deleteOne({
                _id: new ObjectId(clientId),
            });
        }

        throw error;
    }

    revalidatePath("/clients");

    return { success: true, role };
}

export async function loginAccount(emailInput: string, password: string) {
    const email = emailInput.trim().toLowerCase();

    if (!email || !password) {
        throw new Error("Email and password are required.");
    }

    const mongo = await clientPromise;
    const db = mongo.db(dbName);

    const user = await db.collection("users").findOne({ email });

    if (
        !user ||
        typeof user.passwordHash !== "string" ||
        typeof user.passwordSalt !== "string"
    ) {
        throw new Error("Invalid email or password.");
    }

    // Verify the password using the same algorithm used during registration.
    const enteredHash = scryptSync(password, user.passwordSalt, 64);

    const storedHash = Buffer.from(user.passwordHash, "hex");

    if (
        storedHash.length !== enteredHash.length ||
        !timingSafeEqual(enteredHash, storedHash)
    ) {
        throw new Error("Invalid email or password.");
    }

    // Generate a random session token.
    const sessionToken = randomBytes(32).toString("hex");

    // Store only the token hash in the database, not the original token.
    const tokenHash = createHash("sha256").update(sessionToken).digest("hex");

    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const sessions = db.collection("sessions");

    await sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });

    await sessions.insertOne({
        tokenHash,
        userId: user._id,
        createdAt: new Date(),
        expiresAt,
    });

    // Store the token in a secure browser cookie.
    const cookieStore = await cookies();

    cookieStore.set("fitness_session", sessionToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        expires: expiresAt,
    });

    return {
        success: true,
        role: user.role as "admin" | "client",
    };
}

export async function getCurrentUser() {
    const cookieStore = await cookies();
    const token = cookieStore.get("fitness_session")?.value;

    if (!token) {
        return null;
    }

    const tokenHash = createHash("sha256").update(token).digest("hex");

    const mongo = await clientPromise;
    const db = mongo.db(dbName);

    // Get the current time after connecting to MongoDB.
    const now = new Date();

    const session = await db.collection("sessions").findOne({
        tokenHash,
        expiresAt: { $gt: now },
    });

    if (!session) {
        return null;
    }

    const user = await db.collection("users").findOne({
        _id: session.userId,
    });

    if (!user) {
        return null;
    }

    return {
        name: user.name,
        email: user.email,
        role: user.role as "admin" | "client",
        clientId: user.clientId ? String(user.clientId) : null,
    };
}

export async function logoutAccount() {
    const cookieStore = await cookies();
    const token = cookieStore.get("fitness_session")?.value;

    if (token) {
        const tokenHash = createHash("sha256").update(token).digest("hex");

        const mongo = await clientPromise;
        const db = mongo.db(dbName);

        await db.collection("sessions").deleteOne({ tokenHash });
    }

    cookieStore.delete("fitness_session");

    redirect("/");
}
