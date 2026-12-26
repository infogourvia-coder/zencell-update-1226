"use client";

import { Row, Table } from "@tanstack/react-table";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { adminUserSchema } from "../table-data/schema";
import { useRouter } from "next/navigation";
import AlertModal from "@/components/modals/alert-modal";
import { useState } from "react";
import { toast } from "sonner";

import { Copy, KeyRound, MoreHorizontal, Pencil, Shield, Trash, UserCheck, UserX } from "lucide-react";
import { deleteUser } from "@/actions/admin/users/delete-user";
import { activateUser } from "@/actions/admin/users/activate-user";
import { deactivateUser } from "@/actions/admin/users/deactivate-user";
import { setUserRole } from "@/actions/admin/users/set-role";
import { setUserPassword } from "@/actions/admin/users/set-user-password";
import { EditStaffDialog } from "../components/EditStaffDialog";

interface DataTableRowActionsProps<TData> {
  row: Row<TData>;
  table?: Table<TData>;
}

export function DataTableRowActions<TData>({
  row,
  table,
}: DataTableRowActionsProps<TData>) {
  const router = useRouter();
  const data = adminUserSchema.parse(row.original);
  const managerOptions = (table?.getCoreRowModel().rows ?? []).map((r) => {
    const u = r.original as { id: string; name?: string | null; email: string };
    return { id: u.id, label: u.name ? `${u.name} (${u.email})` : u.email };
  });

  const [open, setOpen] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [password, setPassword] = useState("");

  const onCopy = (id: string) => {
    navigator.clipboard.writeText(id);
    toast.success("The URL has been copied to your clipboard.");
  };

  const onDelete = async () => {
    try {
      setLoading(true);
      const result = await deleteUser(data.id);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      router.refresh();
      toast.success("User has been deleted");
    } catch (error) {
      toast.error("Something went wrong: " + error + ". Please try again.");
    } finally {
      setLoading(false);
      setOpen(false);
    }
  };

  const onActivate = async () => {
    try {
      setLoading(true);
      const result = await activateUser(data.id);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      router.refresh();
      toast.success("User has been activated.");
    } catch (error) {
      toast.error("Something went wrong while activating user. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const onDeactivate = async () => {
    try {
      setLoading(true);
      const result = await deactivateUser(data.id);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      router.refresh();
      toast.success("User has been deactivated.");
    } catch (error) {
      toast.error("Something went wrong while deactivating user. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const onSetRole = async (role: "admin" | "manager" | "user") => {
    try {
      setLoading(true);
      const result = await setUserRole(data.id, role);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      router.refresh();
      toast.success(`User role changed to ${role}.`);
    } catch (error) {
      toast.error("Something went wrong while changing role. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const onSetPassword = async () => {
    if (password.length < 8) {
      toast.error("Password must be at least 8 characters");
      return;
    }
    try {
      setLoading(true);
      const result = await setUserPassword({ userId: data.id, password });
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Password updated. User sessions were signed out.");
      setPassword("");
      setPwOpen(false);
      router.refresh();
    } catch (error) {
      toast.error("Something went wrong while setting password. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <AlertModal
        isOpen={open}
        onClose={() => setOpen(false)}
        onConfirm={onDelete}
        loading={loading}
      />
      <EditStaffDialog
        user={data}
        open={editOpen}
        onOpenChange={setEditOpen}
        managerOptions={managerOptions}
      />
      <Dialog
        open={pwOpen}
        onOpenChange={(v) => {
          if (!loading) {
            setPwOpen(v);
            if (!v) setPassword("");
          }
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Set password</DialogTitle>
            <DialogDescription>
              Set a login password for {data.email}. This signs the user out of existing sessions.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor={`pw-${data.id}`}>New password</Label>
            <Input
              id={`pw-${data.id}`}
              type="text"
              autoComplete="off"
              minLength={8}
              placeholder="Minimum 8 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={loading}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={loading} onClick={() => setPwOpen(false)}>
              Cancel
            </Button>
            <Button type="button" disabled={loading} onClick={onSetPassword}>
              Save password
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant={"ghost"} className="h-8 w-8 p-0">
            <span className="sr-only">Open menu</span>
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuLabel>Actions</DropdownMenuLabel>
          <DropdownMenuItem onClick={() => onCopy(data?.id)}>
            <Copy className="mr-2 w-4 h-4" />
            Copy ID
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setEditOpen(true)}>
            <Pencil className="mr-2 w-4 h-4" />
            Edit staff details
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => setPwOpen(true)}>
            <KeyRound className="mr-2 w-4 h-4" />
            {data.hasPassword ? "Reset password" : "Set password"}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => onActivate()}>
            <UserCheck className="mr-2 w-4 h-4" />
            Activate
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => onDeactivate()}>
            <UserX className="mr-2 w-4 h-4" />
            Deactivate
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <Shield className="mr-2 w-4 h-4" />
              Set Role
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <DropdownMenuItem onClick={() => onSetRole("admin")}>
                Admin
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onSetRole("manager")}>
                Manager
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onSetRole("user")}>
                User
              </DropdownMenuItem>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => setOpen(true)}>
            <Trash className="mr-2 w-4 h-4" />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
