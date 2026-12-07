import { Suspense } from "react";

import { TaskBoard } from "@/components/tasks/task-board";

export default function TasksPage() {
  // The board reads ?task= to open a card, which needs a Suspense boundary.
  return (
    <Suspense>
      <TaskBoard />
    </Suspense>
  );
}
