import { redirect } from "next/navigation";

export default function EmployeeBoardRedirectPage() {
  redirect("/employee/tasks");
}
