import express from "express";
import route from "./routes/routes";
import { connectDatabase } from "./libs/mongoose/connection/mongoose.connection";
import { userRoutes } from "./routes/user.route";
import { scheduleRoutes } from "./routes/schedules.routes";
import { priceRoutes } from "./routes/price.routes";
import { invoiceRoute } from "./routes/invoice.routes";
import { airportRoutes } from "./routes/airport.routes";
import cors from "cors"
import dotenv from "dotenv";

dotenv.config()

const app = express();

const NODE_ENV = process.env.NODE_ENV;

app.use(
  cors({
    origin: NODE_ENV === "development" ? ["http://localhost:3000", "http://192.168.66.251:3000"] : ["https://japanitip.id", "https://web-sukses-berkah.vercel.app/"],
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  }),
);

app.use(express.json());

app.use("/", route);
app.use("/", scheduleRoutes);
app.use("/", userRoutes);
app.use("/", priceRoutes);
app.use("/", invoiceRoute);
app.use("/", airportRoutes)

const PORT = 3001
const start = async () => {
    await connectDatabase()
    app.listen(PORT, async () => {
        console.log(`Server running on PORT ${PORT}`)
    })
}

start()
