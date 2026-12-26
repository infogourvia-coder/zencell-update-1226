import React from "react";
import Container from "../components/ui/Container";
import { getStaffDirectory } from "@/actions/staff/get-staff-directory";
import { STAFF_DEPARTMENT_LABELS } from "@/lib/staff";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { getSession } from "@/lib/auth-server";

export default async function EmployeesDirectoryPage() {
  const [staff, session] = await Promise.all([getStaffDirectory(), getSession()]);
  const canSeeOthersNumbers =
    session?.user?.role === "admin" || session?.user?.role === "manager";

  return (
    <Container
      title="Staff Directory"
      description="Team members by department, designation, and reporting line."
    >
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Directory ({staff.length})</CardTitle>
          <p className="text-sm text-muted-foreground">
            {canSeeOthersNumbers
              ? "WhatsApp numbers are visible only to admins, managers, or the staff member themselves."
              : "For privacy, only your own WhatsApp number is visible here."}
          </p>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Designation</TableHead>
                  <TableHead>Reports To</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>WhatsApp</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {staff.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-muted-foreground">
                      No staff records found.
                    </TableCell>
                  </TableRow>
                ) : (
                  staff.map((person) => (
                    <TableRow key={person.id}>
                      <TableCell>
                        <div className="font-medium">{person.name || "—"}</div>
                        <div className="text-xs text-muted-foreground">{person.email}</div>
                      </TableCell>
                      <TableCell>
                        {person.department ? (
                          <Badge variant="outline">
                            {STAFF_DEPARTMENT_LABELS[person.department] ?? person.department}
                          </Badge>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell>{person.designation || "—"}</TableCell>
                      <TableCell>{person.manager_name || "—"}</TableCell>
                      <TableCell className="capitalize">{person.role}</TableCell>
                      <TableCell>
                        {person.whatsapp_number ? (
                          <div className="space-y-0.5">
                            <div className="font-mono text-xs">{person.whatsapp_number}</div>
                            <div className="text-[11px] text-muted-foreground">
                              {person.whatsapp_consent ? "Consent recorded" : "No consent"}
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            {person.can_view_whatsapp ? "—" : "Restricted"}
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        {person.active && person.userStatus === "ACTIVE" ? (
                          <Badge variant="secondary">Active</Badge>
                        ) : (
                          <Badge variant="destructive">Inactive</Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </Container>
  );
}
