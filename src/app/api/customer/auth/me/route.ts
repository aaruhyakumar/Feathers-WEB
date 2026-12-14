import { NextResponse } from "next/server";
import { requireCustomerUser } from "@/lib/customerAuth";

export async function GET() {
  const user = await requireCustomerUser();
  if (!user) {
    return NextResponse.json({ user: null }, { status: 401 });
  }
  return NextResponse.json({ user });
}
