import { NextResponse, type NextRequest } from "next/server";
import { ensureDbReady } from "@/db/bootstrap";
import { requireCustomerUser } from "@/lib/customerAuth";
import { getCustomerOrderById } from "@/lib/server/order-service";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, private" };

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await requireCustomerUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  await ensureDbReady();
  const { id } = await context.params;
  const order = await getCustomerOrderById(user, id);
  if (!order) {
    return NextResponse.json(
      { error: "Order not found." },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }

  return NextResponse.json({ order }, { headers: NO_STORE_HEADERS });
}
