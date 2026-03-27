import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
async function createUser(name, email, password, role, groupId) {
    const passwordHash = await bcrypt.hash(password, 10);
    return prisma.user.upsert({
        where: { email },
        update: { name, passwordHash, role, groupId },
        create: { name, email, passwordHash, role, groupId }
    });
}
async function main() {
    const categoryExam = await prisma.category.upsert({
        where: { name: "Экзамен" },
        update: {},
        create: { name: "Экзамен", description: "Итоговая аттестация" }
    });
    const categoryLab = await prisma.category.upsert({
        where: { name: "Лабораторная" },
        update: {},
        create: { name: "Лабораторная" }
    });
    const categoryPractice = await prisma.category.upsert({
        where: { name: "Практическая" },
        update: {},
        create: { name: "Практическая" }
    });
    const course = await prisma.course.create({
        data: {
            title: "Веб-разработка",
            description: "Курс по современному web-стеку"
        }
    });
    const group = await prisma.group.create({
        data: {
            name: "WD-101",
            courseId: course.id
        }
    });
    const theme = await prisma.theme.create({
        data: {
            courseId: course.id,
            title: "Основы JavaScript",
            description: "Синтаксис, функции, объекты"
        }
    });
    await createUser("Администратор", "admin@lms.local", "admin123", "ADMIN");
    const student = await createUser("Иван Студент", "student@lms.local", "student123", "STUDENT", group.id);
    const testAssignment = await prisma.assignment.create({
        data: {
            themeId: theme.id,
            groupId: group.id,
            type: "TEST",
            categoryId: categoryExam.id,
            title: "Тест: основы JS",
            description: "Проверка базовых знаний",
            startDate: new Date(),
            deadline: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
            maxScore: 100,
            test: {
                create: {
                    questions: {
                        create: [
                            {
                                text: "Что выведет typeof null?",
                                answers: {
                                    create: [
                                        { text: "null", isCorrect: false },
                                        { text: "object", isCorrect: true },
                                        { text: "undefined", isCorrect: false }
                                    ]
                                }
                            },
                            {
                                text: "Какие из них примитивы?",
                                answers: {
                                    create: [
                                        { text: "string", isCorrect: true },
                                        { text: "number", isCorrect: true },
                                        { text: "object", isCorrect: false }
                                    ]
                                }
                            }
                        ]
                    }
                }
            }
        }
    });
    await prisma.assignment.create({
        data: {
            themeId: theme.id,
            groupId: group.id,
            type: "DOCUMENT",
            categoryId: categoryLab.id,
            title: "Лабораторная №1",
            description: "Скачайте файл, выполните и загрузите ответ",
            startDate: new Date(),
            deadline: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
            maxScore: 100,
            filePath: "sample-task.pdf"
        }
    });
    await prisma.grade.upsert({
        where: {
            studentId_assignmentId: {
                studentId: student.id,
                assignmentId: testAssignment.id
            }
        },
        update: { score: 75 },
        create: {
            studentId: student.id,
            assignmentId: testAssignment.id,
            score: 75
        }
    });
    await prisma.category.upsert({
        where: { name: "Контрольная" },
        update: {},
        create: { name: "Контрольная" }
    });
    await prisma.category.upsert({
        where: { name: "Практикум" },
        update: {},
        create: { name: "Практикум", description: categoryPractice.description ?? undefined }
    });
}
main()
    .then(async () => {
    await prisma.$disconnect();
})
    .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
});
