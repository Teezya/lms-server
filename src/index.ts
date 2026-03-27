import "dotenv/config";
import cors from "cors";
import express from "express";
import path from "node:path";
import { authRouter } from "./routes/auth.js";
import { adminRouter } from "./routes/admin.js";
import { studentRouter } from "./routes/student.js";

const app = express();

app.use(cors({
  origin: true,
  credentials: true,
  methods: "GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS",
  allowedHeaders: "Origin,X-Requested-With,Content-Type,Accept,Authorization"
}));
app.options("*", cors());
app.use(express.json({ limit: "10mb" }));
app.use("/uploads", express.static(path.resolve("uploads")));

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.use("/auth", authRouter);
app.use("/admin", adminRouter);
app.use("/student", studentRouter);

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  return res.status(500).json({ message: err.message || "Внутренняя ошибка" });
});

const port = Number(process.env.PORT || 4000);
app.listen(port, () => {
  console.log(`Server started on http://localhost:${port}`);
});
