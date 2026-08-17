import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await request.json();
  const exercise = await prisma.exercise.update({ where: { id }, data: { ...(typeof body.isCompleted === "boolean" ? { isCompleted: body.isCompleted } : {}), ...(body.description !== undefined ? { description: body.description } : {}), ...(body.mediaUrl !== undefined ? { mediaUrl: body.mediaUrl, mediaType: body.mediaType } : {}) } });
  return NextResponse.json(exercise);
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await prisma.exercise.delete({ where: { id } });
  return new NextResponse(null, { status: 204 });
}
