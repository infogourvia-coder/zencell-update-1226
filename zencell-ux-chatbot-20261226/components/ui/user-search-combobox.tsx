"use client";

import { useState, useEffect, useTransition } from "react";
import { Check, ChevronsUpDown } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import useDebounce from "@/hooks/useDebounce";
import { searchUsers } from "@/actions/user/search-users";
import { getUserById } from "@/actions/user/get-user-by-id";

type User = { id: string; name: string | null; avatar: string | null };

interface UserSearchComboboxProps {
  value: string;
  onChange: (id: string) => void;
  placeholder?: string;
  disabled?: boolean;
  name?: string;
}

const PAGE_SIZE = 50;

export function UserSearchCombobox({
  value,
  onChange,
  placeholder = "Select user",
  disabled,
  name,
}: UserSearchComboboxProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [skip, setSkip] = useState(0);
  const [accumulatedUsers, setAccumulatedUsers] = useState<User[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [singleUser, setSingleUser] = useState<User | null>(null);
  const [isPending, startTransition] = useTransition();

  const debouncedSearch = useDebounce(search, 300);

  const selectedInList = accumulatedUsers.find((u) => u.id === value);

  // Load list of users when open
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    startTransition(() => {
      void (async () => {
        const data = await searchUsers({
          search: debouncedSearch,
          skip,
          take: PAGE_SIZE,
        });
        if (cancelled) return;
        setHasMore(data.hasMore);
        setAccumulatedUsers((prev) =>
          skip === 0 ? data.users : [...prev, ...data.users]
        );
      })();
    });
    return () => {
      cancelled = true;
    };
  }, [open, debouncedSearch, skip]);

  // Load selected user if not in list
  useEffect(() => {
    if (!value || selectedInList) return;
    let cancelled = false;
    startTransition(() => {
      void (async () => {
        const user = await getUserById(value);
        if (!cancelled) setSingleUser(user);
      })();
    });
    return () => {
      cancelled = true;
    };
  }, [value, selectedInList]);

  const displayUser = selectedInList ?? (value ? singleUser : null);

  const handleSearchChange = (next: string) => {
    setSearch(next);
    setSkip(0);
    setAccumulatedUsers([]);
    setHasMore(false);
  };

  const handleSelect = (userId: string) => {
    onChange(userId === value ? "" : userId);
    setOpen(false);
  };

  const isLoading = isPending && skip === 0 && accumulatedUsers.length === 0;

  return (
    <>
      {name && <input type="hidden" name={name} value={value} />}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className="w-full justify-between font-normal"
            disabled={disabled}
          >
            <span className="truncate">
              {displayUser?.name ?? placeholder}
            </span>
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
          <Command shouldFilter={false}>
            <CommandInput
              placeholder="Search users..."
              value={search}
              onValueChange={handleSearchChange}
            />
            <CommandList>
              {isLoading ? (
                <div className="py-6 text-center text-sm text-muted-foreground">
                  Loading...
                </div>
              ) : (
                <>
                  <CommandEmpty>No users found.</CommandEmpty>
                  <CommandGroup>
                    {accumulatedUsers.map((user) => (
                      <CommandItem
                        key={user.id}
                        value={user.id}
                        onSelect={() => handleSelect(user.id)}
                      >
                        <Check
                          className={cn(
                            "mr-2 h-4 w-4",
                            value === user.id ? "opacity-100" : "opacity-0"
                          )}
                        />
                        {user.name ?? "Unnamed user"}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                  {hasMore && (
                    <div className="p-1 border-t">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="w-full text-xs"
                        disabled={isPending}
                        onClick={() => setSkip((prev) => prev + PAGE_SIZE)}
                      >
                        {isPending ? "Loading..." : "Load more"}
                      </Button>
                    </div>
                  )}
                </>
              )}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </>
  );
}
