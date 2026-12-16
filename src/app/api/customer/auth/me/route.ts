import { NextResponse } from "next/server";
import { requireCustomerUser } from "@/lib/customerAuth";

export async function GET() {
  const user = await requireCustomerUser();
  return NextResponse.json({ user: user ?? null });
}
