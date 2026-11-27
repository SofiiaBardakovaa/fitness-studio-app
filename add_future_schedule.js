const fitnessDb = db.getSiblingDB("fitness_studio_db");

const trainings = fitnessDb.getCollection("trainings");
const schedules = fitnessDb.getCollection("schedules");
const clients = fitnessDb.getCollection("clients");
const bookings = fitnessDb.getCollection("bookings");

// Find Strength Training
const training = trainings.findOne({
    name: "Strength Training"
});

if (!training) {
    throw new Error("Strength Training not found");
}

// Find session on November 30, 2026, at 18:30
const schedule = schedules.findOne({
    trainingId: training._id,
    date: {
        $gte: ISODate("2026-11-30T00:00:00.000Z"),
        $lt: ISODate("2026-12-01T00:00:00.000Z")
    },
    time: "18:30"
});

if (!schedule) {
    throw new Error("Scheduled session not found");
}

// Check capacity
const confirmedCount = bookings.countDocuments({
    scheduleId: schedule._id,
    status: "Confirmed"
});

const freeSeats = training.capacity - confirmedCount;

if (freeSeats < 5) {
    throw new Error(
        `Not enough free seats. Available: ${freeSeats}`
    );
}

// Find 5 clients who are not already registered
const availableClients = clients.find().toArray();

let added = 0;

for (const client of availableClients) {
    if (added >= 5) break;

    const existingBooking = bookings.findOne({
        clientId: client._id,
        scheduleId: schedule._id
    });

    if (existingBooking) continue;

    bookings.insertOne({
        clientId: client._id,
        scheduleId: schedule._id,
        createdAt: new Date(),
        status: "Confirmed"
    });

    print(`Registered: ${client.name}`);
    added++;
}

print(`New bookings added: ${added}`);
print(
    `Total confirmed bookings: ${
        bookings.countDocuments({
            scheduleId: schedule._id,
            status: "Confirmed"
        })
    }/${training.capacity}`
);