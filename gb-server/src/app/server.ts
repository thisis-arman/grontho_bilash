import app from "./app";
import config from "./config";
import mongoose from "mongoose"; // Use import instead of require

const port = config.port || 5000;
const RETRY_MS = 2000;

// Mongoose reconnects by itself once connected, but not when the very first
// attempt fails, so that one is retried here.
const connect = async (): Promise<void> => {
  try {
    await mongoose.connect(config.database_url as string, {
      serverSelectionTimeoutMS: 8000,
      // Vercel may run several copies of the server, and the free database
      // allows 500 connections in total. The default is 100 for each copy.
      maxPoolSize: 10,
    });
  } catch (error) {
    console.error("Failed to connect to MongoDB, trying again", error);
    setTimeout(connect, RETRY_MS);
  }
};

// Listen before the database is ready. Vercel stops a function that has not
// started listening in time, which turned a slow or refused connection into
// an error on every page. Queries wait for the connection meanwhile.
app.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});

connect();
