import { NextResponse } from "next/server";
import { ensureDbReady } from "@/db/bootstrap";
import { requireCustomerUser } from "@/lib/customerAuth";
import { listCustomerReturns } from "@/lib/server/return-service";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, private" };

export async function GET() {
  const user = await requireCustomerUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  await ensureDbReady();
  const returns = await listCustomerReturns(user);
  return NextResponse.json({ returns }, { headers: NO_STORE_HEADERS });
}
