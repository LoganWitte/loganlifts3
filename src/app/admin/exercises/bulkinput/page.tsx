import type { Metadata } from "next";
import ExerciseImporter from "./ExerciseImporter";

export const metadata: Metadata = { title: "Bulk input exercises" };

// Admin access to this page is enforced by middleware, and '/api/exercises/create' verifies admin status itself
export default function AdminBulkInputPage() {
    return <ExerciseImporter />;
}
