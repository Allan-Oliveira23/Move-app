import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const entries = await prisma.workoutHistory.findMany({ orderBy: { date: "desc" }, take: 50 });
  return NextResponse.json(entries);
}

export async function PUT(request: Request) {
  const { date, weekday, completed } = await request.json();
  const parsedDate = new Date(`${date}T12:00:00`);
  if (Number.isNaN(parsedDate.valueOf()) || !Number.isInteger(weekday) || weekday < 0 || weekday > 6 || typeof completed !== "boolean") {
    return NextResponse.json({ error: "Dados do histórico inválidos" }, { status: 400 });
  }
  const entry = await prisma.workoutHistory.upsert({
    where: { date_weekday: { date: parsedDate, weekday } },
    create: { date: parsedDate, weekday, completed },
    update: { completed }
  });
  return NextResponse.json(entry);
}
