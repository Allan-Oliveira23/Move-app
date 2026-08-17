import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const workouts = await prisma.workoutDay.findMany({ include: { exercises: { include: { media: { orderBy: { position: "asc" } } }, orderBy: { createdAt: "asc" } } }, orderBy: { weekday: "asc" } });
  return NextResponse.json(workouts);
}

export async function POST(request: Request) {
  const body = await request.json();
  const weekday = Number(body.weekday);
  if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) return NextResponse.json({ error: "Dia da semana inválido" }, { status: 400 });
  const workout = await prisma.workoutDay.upsert({ where: { weekday }, update: {}, create: { weekday } });
  return NextResponse.json(workout, { status: 201 });
}
