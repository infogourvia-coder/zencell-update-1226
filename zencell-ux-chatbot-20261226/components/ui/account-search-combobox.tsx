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
import { searchAccounts } from "@/actions/crm/accounts/search-accounts";
import { getAccountById } from "@/actions/crm/accounts/get-account-by-id";

type Account = { id: string; name: string };

interface AccountSearchComboboxProps {
  value: string;
  onChange: (id: string) => void;
  placeholder?: string;
  disabled?: boolean;
  name?: string;
}

const PAGE_SIZE = 50;

export function AccountSearchCombobox({
  value,
  onChange,
  placeholder = "Select account",
  disabled,
  name,
}: AccountSearchComboboxProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [skip, setSkip] = useState(0);
  const [accumulatedAccounts, setAccumulatedAccounts] = useState<Account[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [selectedAccount, setSelectedAccount] = useState<Account | null>(null);
  const [isPending, startTransition] = useTransition();

  const debouncedSearch = useDebounce(search, 300);

  const selectedInList = accumulatedAccounts.find((a) => a.id === value);

  // Load list when open
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    startTransition(() => {
      void (async () => {
        const data = await searchAccounts({
          search: debouncedSearch,
          skip,
          take: PAGE_SIZE,
        });
        if (cancelled) return;
        setHasMore(data.hasMore);
        setAccumulatedAccounts((prev) =>
          skip === 0 ? data.accounts : [...prev, ...data.accounts]
        );
      })();
    });
    return () => {
      cancelled = true;
    };
  }, [open, debouncedSearch, skip]);

  // Load selected account name if not in list
  useEffect(() => {
    if (!value || selectedInList) return;
    let cancelled = false;
    startTransition(() => {
      void (async () => {
        const account = await getAccountById(value);
        if (!cancelled) setSelectedAccount(account);
      })();
    });
    return () => {
      cancelled = true;
    };
  }, [value, selectedInList]);

  const displayAccount = selectedInList ?? (value ? selectedAccount : null);

  const handleSearchChange = (next: string) => {
    setSearch(next);
    setSkip(0);
    setAccumulatedAccounts([]);
    setHasMore(false);
  };

  const handleSelect = (accountId: string) => {
    onChange(accountId === value ? "" : accountId);
    setOpen(false);
  };

  const isLoading = isPending && skip === 0 && accumulatedAccounts.length === 0;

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
              {displayAccount?.name ?? placeholder}
            </span>
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
          <Command shouldFilter={false}>
            <CommandInput
              placeholder="Search accounts..."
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
                  <CommandEmpty>No accounts found.</CommandEmpty>
                  <CommandGroup>
                    {accumulatedAccounts.map((account) => (
                      <CommandItem
                        key={account.id}
                        value={account.id}
                        onSelect={() => handleSelect(account.id)}
                      >
                        <Check
                          className={cn(
                            "mr-2 h-4 w-4",
                            value === account.id ? "opacity-100" : "opacity-0"
                          )}
                        />
                        {account.name}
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
