import { connection, NextResponse, type NextRequest } from "next/server";
import { listDevAuthOutbox } from "@/lib/server/mailer";

export async function GET(request: NextRequest) {
  await connection();
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const email = request.nextUrl.searchParams.get("email") || undefined;
  return NextResponse.json({
    messages: listDevAuthOutbox(email),
  });
}
