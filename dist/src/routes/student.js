import { Router } from "express";
import dayjs from "dayjs";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/auth.js";
import { requireRole } from "../middleware/roles.js";
import { upload } from "../middleware/upload.js";
import { calculateTestScore } from "../utils/score.js";
const studentRouter = Router();
studentRouter.use(requireAuth, requireRole("STUDENT"));
studentRouter.get("/courses", async (req, res) => {
    const student = await prisma.user.findUnique({
        where: { id: req.user.id },
        include: { group: true }
    });
    if (!student?.groupId) {
        return res.json([]);
    }
    const course = await prisma.course.findUnique({
        where: { id: student.group.courseId },
        include: {
            themes: {
                include: {
                    assignments: {
                        where: { groupId: student.groupId },
                        include: {
                            category: true,
                            submissions: {
                                where: { studentId: student.id }
                            }
                        }
                    }
                }
            }
        }
    });
    if (!course) {
        return res.json([]);
    }
    const normalized = {
        ...course,
        themes: course.themes.map((theme) => ({
            ...theme,
            assignments: theme.assignments.map((assignment) => {
                const submission = assignment.submissions[0];
                let status = "NOT_STARTED";
                if (submission)
                    status = "COMPLETED";
                else if (dayjs().isAfter(dayjs(assignment.deadline)))
                    status = "OVERDUE";
                else if (dayjs().isAfter(dayjs(assignment.startDate)))
                    status = "IN_PROGRESS";
                return {
                    ...assignment,
                    status
                };
            })
        }))
    };
    return res.json([normalized]);
});
studentRouter.post("/assignments/:id/submit-document", upload.single("file"), async (req, res) => {
    const assignmentId = Number(req.params.id);
    const assignment = await prisma.assignment.findUnique({ where: { id: assignmentId } });
    if (!assignment || assignment.type !== "DOCUMENT") {
        return res.status(404).json({ message: "Задание не найдено" });
    }
    if (!req.file) {
        return res.status(400).json({ message: "Файл ответа обязателен" });
    }
    const submission = await prisma.submission.create({
        data: {
            studentId: req.user.id,
            assignmentId,
            filePath: req.file.filename,
            score: 0
        }
    });
    await prisma.grade.upsert({
        where: {
            studentId_assignmentId: {
                studentId: req.user.id,
                assignmentId
            }
        },
        update: {
            score: submission.score
        },
        create: {
            studentId: req.user.id,
            assignmentId,
            score: submission.score
        }
    });
    return res.status(201).json(submission);
});
studentRouter.post("/assignments/:id/submit-test", async (req, res) => {
    const assignmentId = Number(req.params.id);
    const assignment = await prisma.assignment.findUnique({
        where: { id: assignmentId },
        include: {
            test: {
                include: {
                    questions: {
                        include: {
                            answers: true
                        }
                    }
                }
            }
        }
    });
    if (!assignment || assignment.type !== "TEST" || !assignment.test) {
        return res.status(404).json({ message: "Тест не найден" });
    }
    const responseItems = req.body.answers;
    if (!Array.isArray(responseItems)) {
        return res.status(400).json({ message: "Некорректные ответы" });
    }
    const score = calculateTestScore(assignment.test.questions, responseItems);
    const submission = await prisma.submission.create({
        data: {
            studentId: req.user.id,
            assignmentId,
            score
        }
    });
    await prisma.grade.upsert({
        where: {
            studentId_assignmentId: {
                studentId: req.user.id,
                assignmentId
            }
        },
        update: {
            score
        },
        create: {
            studentId: req.user.id,
            assignmentId,
            score
        }
    });
    return res.status(201).json({ submissionId: submission.id, score });
});
studentRouter.get("/assignments/:id", async (req, res) => {
    const assignment = await prisma.assignment.findUnique({
        where: { id: Number(req.params.id) },
        include: {
            test: {
                include: {
                    questions: {
                        include: {
                            answers: {
                                select: {
                                    id: true,
                                    text: true
                                }
                            }
                        }
                    }
                }
            },
            category: true
        }
    });
    if (!assignment) {
        return res.status(404).json({ message: "Задание не найдено" });
    }
    return res.json(assignment);
});
studentRouter.get("/grades", async (req, res) => {
    const grades = await prisma.grade.findMany({
        where: { studentId: req.user.id },
        include: {
            assignment: {
                include: {
                    theme: true,
                    category: true
                }
            }
        },
        orderBy: { updatedAt: "desc" }
    });
    return res.json(grades);
});
export { studentRouter };
