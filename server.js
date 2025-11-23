import express from "express";
import authRoutes from "./routes/authRoutes.js";
import memberRotes from "./routes/memberRoutes.js"

const app = express();
app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api/mem/",memberRotes)

app.listen(3000, () => {
    console.log("Server running on port 3000");
});
