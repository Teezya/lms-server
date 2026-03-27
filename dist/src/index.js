import "dotenv/config";
import cors from "cors";
import express from "express";
import path from "node:path";
import { authRouter } from "./routes/auth.js";
import { adminRouter } from "./routes/admin.js";
import { studentRouter } from "./routes/student.js";
const app = express();
app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use("/uploads", express.static(path.resolve("uploads")));
app.get("/health", (_req, res) => {
    res.json({ ok: true });
});
app.use("/auth", authRouter);
app.use("/admin", adminRouter);
app.use("/student", studentRouter);
app.use((err, _req, res, _next) => {
    return res.status(500).json({ message: err.message || "Внутренняя ошибка" });
});
const port = Number(process.env.PORT || 4000);
app.listen(port, () => {
    console.log(`Server started on http://localhost:${port}`);
});
