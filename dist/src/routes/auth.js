import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/auth.js";
const loginSchema = z.object({
    email: z.string().email(),
    password: z.string().min(4)
});
export const authRouter = Router();
authRouter.post("/login", async (req, res) => {
    const parseResult = loginSchema.safeParse(req.body);
    if (!parseResult.success) {
        return res.status(400).json({ message: "Некорректные данные" });
    }
    const { email, password } = parseResult.data;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
        return res.status(401).json({ message: "Неверные учетные данные" });
    }
    const passwordOk = await bcrypt.compare(password, user.passwordHash);
    if (!passwordOk) {
        return res.status(401).json({ message: "Неверные учетные данные" });
    }
    await prisma.user.update({
        where: { id: user.id },
        data: { lastLogin: new Date() }
    });
    const token = jwt.sign({
        id: user.id,
        role: user.role
    }, process.env.JWT_SECRET, { expiresIn: "8h" });
    return res.json({
        token,
        user: {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            groupId: user.groupId
        }
    });
});
authRouter.get("/me", requireAuth, async (req, res) => {
    const user = await prisma.user.findUnique({
        where: { id: req.user.id },
        include: { group: true }
    });
    if (!user) {
        return res.status(404).json({ message: "Пользователь не найден" });
    }
    return res.json({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        group: user.group
    });
});
