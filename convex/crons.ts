import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();
crons.interval("Remove expired files from trash", { minutes: 15 }, internal.files.deleteAllFile);
export default crons;
