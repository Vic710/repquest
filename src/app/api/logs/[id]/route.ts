import { deleteSetLogForRequest } from "@/lib/deleteSetLogHandler";
import { patchSetLogForRequest } from "@/lib/patchSetLogHandler";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const { id } = await context.params;
  return patchSetLogForRequest(request, id);
}

export async function DELETE(request: Request, context: RouteContext) {
  const { id } = await context.params;
  return deleteSetLogForRequest(request, id);
}