import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    { error: "Public signup is disabled. Access the vault directly from the home page." },
    { status: 403 }
  );
}
