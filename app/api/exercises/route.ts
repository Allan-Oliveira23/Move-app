import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  const body = await request.json();
  const { weekday, name, sets = 3, repetitions = "10–12", description, mediaUrl, mediaType, media = [] } = body;
  if (!name?.trim() || !Number.isInteger(weekday)) return NextResponse.json({ error: "Nome e dia são obrigatórios" }, { status: 400 });
  const day = await prisma.workoutDay.upsert({ where: { weekday }, update: {}, create: { weekday } });
  const exercise = await prisma.exercise.create({ data: { name: name.trim(), sets: Number(sets), repetitions, description, mediaUrl, mediaType, workoutDayId: day.id, media: Array.isArray(media) && media.length ? { create: media.map((item: { url: string; type: string }, position: number) => ({ url: item.url, type: item.type, position })) } : undefined }, include: { media: true } });
  return NextResponse.json(exercise, { status: 201 });
}
