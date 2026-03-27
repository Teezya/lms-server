import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/auth.js";
import { requireRole } from "../middleware/roles.js";
import { upload } from "../middleware/upload.js";
const adminRouter = Router();
adminRouter.use(requireAuth, requireRole("ADMIN"));
const courseSchema = z.object({
    title: z.string().min(1),
    description: z.string().min(1)
});
const themeSchema = z.object({
    courseId: z.number().int(),
    title: z.string().min(1),
    description: z.string().min(1)
});
const groupSchema = z.object({
    name: z.string().min(1),
    courseId: z.number().int()
});
const categorySchema = z.object({
    name: z.string().min(1),
    description: z.string().optional()
});
adminRouter.get("/courses", async (_req, res) => {
    const courses = await prisma.course.findMany({
        include: {
            groups: true,
            themes: {
                include: {
                    assignments: {
                        include: {
                            category: true
                        }
                    }
                }
            }
        },
        orderBy: { createdAt: "desc" }
    });
    return res.json(courses);
});
adminRouter.post("/courses", async (req, res) => {
    const parsed = courseSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ message: "Некорректные данные" });
    }
    const course = await prisma.course.create({ data: parsed.data });
    return res.status(201).json(course);
});
adminRouter.patch("/courses/:id", async (req, res) => {
    const parsed = courseSchema.partial().safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ message: "Некорректные данные" });
    }
    const course = await prisma.course.update({
        where: { id: Number(req.params.id) },
        data: parsed.data
    });
    return res.json(course);
});
adminRouter.delete("/courses/:id", async (req, res) => {
    await prisma.course.delete({ where: { id: Number(req.params.id) } });
    return res.status(204).send();
});
adminRouter.post("/themes", async (req, res) => {
    const parsed = themeSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ message: "Некорректные данные" });
    }
    const theme = await prisma.theme.create({ data: parsed.data });
    return res.status(201).json(theme);
});
adminRouter.patch("/themes/:id", async (req, res) => {
    const parsed = themeSchema.partial().safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ message: "Некорректные данные" });
    }
    const theme = await prisma.theme.update({
        where: { id: Number(req.params.id) },
        data: parsed.data
    });
    return res.json(theme);
});
adminRouter.delete("/themes/:id", async (req, res) => {
    await prisma.theme.delete({ where: { id: Number(req.params.id) } });
    return res.status(204).send();
});
adminRouter.post("/groups", async (req, res) => {
    const parsed = groupSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ message: "Некорректные данные" });
    }
    const group = await prisma.group.create({ data: parsed.data });
    return res.status(201).json(group);
});
adminRouter.post("/categories", async (req, res) => {
    const parsed = categorySchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ message: "Некорректные данные" });
    }
    const category = await prisma.category.create({ data: parsed.data });
    return res.status(201).json(category);
});
adminRouter.get("/categories", async (_req, res) => {
    const categories = await prisma.category.findMany({ orderBy: { name: "asc" } });
    return res.json(categories);
});
adminRouter.patch("/categories/:id", async (req, res) => {
    const parsed = categorySchema.partial().safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ message: "Некорректные данные" });
    }
    const category = await prisma.category.update({
        where: { id: Number(req.params.id) },
        data: parsed.data
    });
    return res.json(category);
});
adminRouter.delete("/categories/:id", async (req, res) => {
    await prisma.category.delete({ where: { id: Number(req.params.id) } });
    return res.status(204).send();
});
const testAssignmentSchema = z.object({
    themeId: z.number().int(),
    groupId: z.number().int(),
    categoryId: z.number().int(),
    title: z.string().min(1),
    description: z.string().optional(),
    startDate: z.string().datetime(),
    deadline: z.string().datetime(),
    questions: z.array(z.object({
        text: z.string().min(1),
        image: z.string().optional(),
        answers: z.array(z.object({
            text: z.string().min(1),
            isCorrect: z.boolean()
        })).min(2)
    })).min(1)
});
adminRouter.post("/assignments/test", async (req, res) => {
    const parsed = testAssignmentSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ message: "Некорректные данные", issues: parsed.error.flatten() });
    }
    const payload = parsed.data;
    const assignment = await prisma.assignment.create({
        data: {
            themeId: payload.themeId,
            groupId: payload.groupId,
            categoryId: payload.categoryId,
            type: "TEST",
            title: payload.title,
            description: payload.description,
            startDate: new Date(payload.startDate),
            deadline: new Date(payload.deadline),
            maxScore: 100,
            test: {
                create: {
                    questions: {
                        create: payload.questions.map((question) => ({
                            text: question.text,
                            image: question.image,
                            answers: {
                                create: question.answers
                            }
                        }))
                    }
                }
            }
        }
    });
    return res.status(201).json(assignment);
});
adminRouter.post("/assignments/document", upload.single("file"), async (req, res) => {
    const schema = z.object({
        themeId: z.coerce.number().int(),
        groupId: z.coerce.number().int(),
        categoryId: z.coerce.number().int(),
        title: z.string().min(1),
        description: z.string().optional(),
        startDate: z.string().datetime(),
        deadline: z.string().datetime()
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ message: "Некорректные данные", issues: parsed.error.flatten() });
    }
    if (!req.file) {
        return res.status(400).json({ message: "Файл задания обязателен" });
    }
    const payload = parsed.data;
    const assignment = await prisma.assignment.create({
        data: {
            themeId: payload.themeId,
            groupId: payload.groupId,
            categoryId: payload.categoryId,
            type: "DOCUMENT",
            title: payload.title,
            description: payload.description,
            startDate: new Date(payload.startDate),
            deadline: new Date(payload.deadline),
            maxScore: 100,
            filePath: req.file.filename
        }
    });
    return res.status(201).json(assignment);
});
adminRouter.get("/grades", async (req, res) => {
    const groupId = req.query.groupId ? Number(req.query.groupId) : undefined;
    const grades = await prisma.grade.findMany({
        where: groupId
            ? {
                student: {
                    groupId
                }
            }
            : undefined,
        include: {
            student: true,
            assignment: true
        },
        orderBy: { updatedAt: "desc" }
    });
    return res.json(grades);
});
adminRouter.patch("/grades/:id", async (req, res) => {
    const score = Number(req.body.score);
    if (Number.isNaN(score) || score < 0 || score > 100) {
        return res.status(400).json({ message: "Оценка должна быть от 0 до 100" });
    }
    const grade = await prisma.grade.update({
        where: { id: Number(req.params.id) },
        data: { score }
    });
    return res.json(grade);
});
adminRouter.post("/grades/recalculate/:assignmentId", async (req, res) => {
    const assignmentId = Number(req.params.assignmentId);
    const submissions = await prisma.submission.findMany({ where: { assignmentId } });
    const updates = submissions.map((submission) => prisma.grade.upsert({
        where: {
            studentId_assignmentId: {
                studentId: submission.studentId,
                assignmentId
            }
        },
        update: {
            score: submission.score
        },
        create: {
            studentId: submission.studentId,
            assignmentId,
            score: submission.score
        }
    }));
    await prisma.$transaction(updates);
    return res.json({ message: "Оценки пересчитаны" });
});
adminRouter.post("/assignments/:id/reopen", async (req, res) => {
    const assignmentId = Number(req.params.id);
    const assignment = await prisma.assignment.update({
        where: { id: assignmentId },
        data: {
            reopenedCount: {
                increment: 1
            },
            deadline: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000)
        }
    });
    return res.json(assignment);
});
adminRouter.get("/dashboard", async (_req, res) => {
    const students = await prisma.user.findMany({
        where: { role: "STUDENT" },
        include: {
            group: true,
            grades: true,
            submissions: {
                include: {
                    assignment: true
                }
            }
        }
    });
    const groups = await prisma.group.findMany({
        include: {
            users: {
                where: { role: "STUDENT" }
            }
        }
    });
    const byGroup = await Promise.all(groups.map(async (group) => {
        const groupGrades = await prisma.grade.findMany({
            where: {
                student: {
                    groupId: group.id
                }
            }
        });
        const average = groupGrades.length > 0
            ? Math.round(groupGrades.reduce((sum, current) => sum + current.score, 0) /
                groupGrades.length)
            : 0;
        return {
            groupId: group.id,
            groupName: group.name,
            students: group.users.length,
            averageScore: average
        };
    }));
    const studentStats = students.map((student) => {
        const completed = student.submissions.filter((submission) => submission.score >= 0).length;
        const overdue = student.submissions.filter((submission) => submission.submittedAt > submission.assignment.deadline).length;
        return {
            studentId: student.id,
            studentName: student.name,
            lastLogin: student.lastLogin,
            grades: student.grades,
            completedAssignments: completed,
            overdueAssignments: overdue
        };
    });
    return res.json({
        groups: byGroup,
        students: studentStats
    });
});
adminRouter.get("/lookup", async (_req, res) => {
    const [themes, groups, categories, students] = await Promise.all([
        prisma.theme.findMany(),
        prisma.group.findMany(),
        prisma.category.findMany(),
        prisma.user.findMany({ where: { role: "STUDENT" }, include: { group: true } })
    ]);
    return res.json({ themes, groups, categories, students });
});
export { adminRouter };
